// Isolated, offline CPU work. Only bounded observations leave the process.
import {readFile,stat} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {freemem} from 'node:os';
import {createRequire} from 'node:module';
import {createLocalIdentity,LOCAL_IDENTITY_METHOD} from './local-identity.mjs';
import {createPoseReader,POSE_METHOD} from './pose-library.mjs';
import {createAnatomyCheck,judgeAnatomy,ANATOMY_CHECK_METHOD} from './anatomy-check.mjs';
import {createWDTagger,LOCAL_MODELS,localRuntime} from './local-media-analysis.mjs';
import {bodyProportions,proportionSimilarity} from './body-proportions.mjs';
import {sceneFaceEvidence,uniquePerson,clearFace,visiblePosture,variantReferenceMemo} from './scene-output-review.mjs';

const round=n=>Number.isFinite(n)?Math.round(n*1000)/1000:null;
const optional=async fn=>{try{return await fn();}catch{return null;}};
const key=bytes=>createHash('sha256').update(bytes).digest('hex');
async function load({file,sha256}){
  if((await stat(file)).size>20*1024*1024)throw Error('LIMIT');
  const bytes=await readFile(file);
  if(sha256&&key(bytes)!==sha256)throw Error('CHANGED');
  return bytes;
}
function proportions(p,{width,height}){
  const landmarks=[];
  for(const [i,k] of [[11,5],[12,6],[23,11],[24,12]]){
    const [x,y,visibility]=p.keypoints[k];landmarks[i]={x:x/width,y:y/height,visibility};
  }
  return bodyProportions({landmarks:[landmarks],width,height});
}
function intersects(a,b){
  const w=Math.min(a[2],b[2])-Math.max(a[0],b[0]),h=Math.min(a[3],b[3])-Math.max(a[1],b[1]);
  const area=box=>(box[2]-box[0])*(box[3]-box[1]);
  return w>0&&h>0&&w*h>.12*Math.min(area(a),area(b));
}
const limits={threads:2};
const referenceBatch=variantReferenceMemo();
let modelsReady;
async function loadModels(){
  const identity=await optional(()=>createLocalIdentity(undefined,limits));
  const reader=await optional(()=>createPoseReader(undefined,limits));
  const wd=freemem()>2.4e9&&await optional(()=>createWDTagger());
  return {identity,reader,wd};
}
async function inspect(input){
  const bytes=await load(input),sha256=key(bytes),models=[];
  const sharp=createRequire(localRuntime())('sharp');
  const info=await sharp(bytes,{limitInputPixels:40e6}).metadata();
  if(Math.min(info.width,info.height)<80)throw Error('INSUFFICIENT_PIXELS');
  const {identity,reader,wd}=await (modelsReady??=loadModels());
  const image=identity&&await identity.load(bytes);
  const detected=identity?(await identity.faces(image)).filter(clearFace):[];
  if(identity)models.push(LOCAL_IDENTITY_METHOD);
  const poses=reader&&await optional(()=>reader.read(bytes,{minScore:.65,maxPeople:input.actors.length+1}));
  if(poses)models.push(POSE_METHOD);
  const people=poses?.people||[];
  const vectors=[];
  for(const f of detected.slice(0,8))vectors.push(await identity.faceEmbedding(image,f));
  const cached=referenceBatch(input.batch);
  async function reference(kind,r,compute){
    const raw=await load(r);
    if(key(raw)===sha256)throw Error('SAME_IMAGE');
    return cached(kind,r,async()=>{
      if(!r.crop)return compute(raw);
      const {x,y,w,h}=r.crop;
      const {data,info}=await sharp(raw,{limitInputPixels:40e6}).rotate().toColourspace('srgb').raw().toBuffer({resolveWithObject:true});
      const left=Math.round(x*info.width),top=Math.round(y*info.height);
      const crop=await sharp(data,{raw:{width:info.width,height:info.height,channels:info.channels}})
        .extract({left,top,width:Math.min(info.width-left,Math.round(w*info.width)),height:Math.min(info.height-top,Math.round(h*info.height))})
        .png({compressionLevel:1}).toBuffer();
      return compute(crop);
    });
  }
  async function score(portrait){
    const v=portrait&&vectors.length&&await optional(()=>reference('face',portrait,async crop=>{
      const img=await identity.load(crop),faces=(await identity.faces(img)).filter(clearFace);
      return faces.length===1?identity.faceEmbedding(img,faces[0]):null;
    }));
    return v?vectors.map(f=>identity.cosine(v,f)):[];
  }
  const scores=[],second=[];
  for(const actor of input.actors){
    const primary=await score(actor.face);
    scores.push(primary);
    second.push(primary.length?await score(actor.secondFace):[]);
  }
  const evidence=sceneFaceEvidence(scores,detected,second);
  const actors=[];
  for(const [i,actor] of input.actors.entries()){
    const {index:j,...face}=evidence[i];
    const result={slot:actor.slot,...face,body:'unknown'};
    actors.push(result);
    if(j==null||!reader)continue;
    const k=uniquePerson(detected[j],people),person=people[k];
    if(!person||detected.filter(f=>uniquePerson(f,people)===k).length!==1||
        people.some(p=>p!==person&&intersects(person.box,p.box)))continue;
    result.posture=visiblePosture(person.keypoints);
    if(!actor.body)continue;
    const measure=await optional(async()=>{
      const bodyVector=async(img,[l,t,r,b])=>identity.bodyEmbedding(img,
        {x:l/img.width,y:t/img.height,width:(r-l)/img.width,height:(b-t)/img.height},{preserveAspect:true});
      const sample=await reference('body',actor.body,async body=>{
        const posed=await reader.read(body,{minScore:.5});
        if(posed.people.length!==1)return null;
        const original=posed.people[0];
        return {shape:proportions(original,posed),vector:await bodyVector(await identity.load(body),original.box)};
      });
      if(!sample)return null;
      const shape=proportionSimilarity(proportions(person,poses),sample.shape);
      const match=identity.cosine(await bodyVector(image,person.box),sample.vector);
      return {body:'advisory',body_similarity:round(match),proportion_similarity:round(shape)};
    });
    if(measure)Object.assign(result,measure);
  }
  let anatomy;
  if(input.explicit){
    const result=await optional(async()=>judgeAnatomy(await (await createAnatomyCheck(undefined,limits)).detect(bytes),{men:actors.length}));
    if(result){anatomy=result.verdict;models.push(ANATOMY_CHECK_METHOD);}
  }
  // WD's general vocabulary is supporting evidence, never a character label.
  const tagged=wd&&await optional(()=>wd.analyze(bytes));
  if(tagged)models.push(LOCAL_MODELS.tagger.model+'@'+LOCAL_MODELS.tagger.revision);
  return {actors,models,sha256,faces:identity?detected.length:null,people:poses?people.length:null,
    anatomy,tags:tagged?.tags||[]};
}
process.on('disconnect',()=>process.exit(0));
process.on('message',async input=>{
  if(input.warm){modelsReady??=loadModels();return;}
  try{process.send({ok:true,result:await inspect(input)});}catch{process.send({ok:false});}
});
