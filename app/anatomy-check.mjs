// Local, offline anatomy check for explicit snapshots (owner decision 2026-12-01): nothing leaves
// the laptop. NudeNet v3.4 "640m" (YOLOv8m detector, notAI-tech, AGPL-3.0, used locally only) marks
// exposed body parts; this module counts exposed penises per generated picture and compares the count
// with the number of men in the scene. It only labels a picture: it never deletes, edits, approves,
// reorders or regenerates anything. A count is a hint, not a certificate: two merged penises can
// still read as one, and a direction error is not measured.
// The runtime (onnxruntime-node, sharp) is the one local-identity uses; the model file lives outside
// OneDrive and Git in %LOCALAPPDATA%\LivingUniverse\vision-local\models\nudenet.
import path from 'node:path';
import {createRequire} from 'node:module';
import {existsSync} from 'node:fs';
import {localDir} from './local-identity.mjs';

export const ANATOMY_CHECK_METHOD='local-nudenet-640m-v3.4';
// GitHub release v3.4-weights, asset 640m.onnx, 103,538,690 bytes (downloaded 2026-12-01).
export const ANATOMY_MODEL_SHA256='04fe3d77980780c1f8297dc6d7f942fd5b3abe6942a188f742a85241e4f634eb';
export const NUDENET_LABELS=['FEMALE_GENITALIA_COVERED','FACE_FEMALE','BUTTOCKS_EXPOSED','FEMALE_BREAST_EXPOSED',
  'FEMALE_GENITALIA_EXPOSED','MALE_BREAST_EXPOSED','ANUS_EXPOSED','FEET_EXPOSED','BELLY_COVERED','FEET_COVERED',
  'ARMPITS_COVERED','ARMPITS_EXPOSED','FACE_MALE','BELLY_EXPOSED','MALE_GENITALIA_EXPOSED','ANUS_COVERED',
  'FEMALE_BREAST_COVERED','BUTTOCKS_COVERED'];
const modelFile=dir=>path.join(dir,'models','nudenet','640m.onnx');

export function anatomyCheckAvailable(dir=localDir()){
  return ['node/node_modules/onnxruntime-node','node/node_modules/sharp'].every(p=>existsSync(path.join(dir,p)))&&existsSync(modelFile(dir));
}

function iou(a,b){const w=Math.max(0,Math.min(a[2],b[2])-Math.max(a[0],b[0])),h=Math.max(0,Math.min(a[3],b[3])-Math.max(a[1],b[1])),i=w*h;return i/((a[2]-a[0])*(a[3]-a[1])+(b[2]-b[0])*(b[3]-b[1])-i||1);}

// YOLOv8 head: [1, 4+classes, anchors], box as centre/size in input pixels. NMS per class, so a penis
// box that overlaps an anus box during penetration is never suppressed by it.
export function decodeDetections(data,anchors,{scale=1,width=Infinity,height=Infinity,threshold=0.25,nms=0.45}={}){
  const classes=NUDENET_LABELS.length,found=[];
  for(let i=0;i<anchors;i++){
    let best=-1,score=threshold;
    for(let c=0;c<classes;c++){const s=data[(4+c)*anchors+i];if(s>=score){score=s;best=c;}}
    if(best<0)continue;
    const cx=data[i],cy=data[anchors+i],w=data[2*anchors+i],h=data[3*anchors+i];
    const box=[cx-w/2,cy-h/2,cx+w/2,cy+h/2].map(v=>v*scale);
    box[0]=Math.max(0,box[0]);box[1]=Math.max(0,box[1]);box[2]=Math.min(width,box[2]);box[3]=Math.min(height,box[3]);
    found.push({label:NUDENET_LABELS[best],score,box});
  }
  found.sort((a,b)=>b.score-a.score);
  const kept=[];
  for(const d of found)if(!kept.some(k=>k.label===d.label&&iou(k.box,d.box)>nms))kept.push(d);
  return kept;
}

export async function createAnatomyCheck(dir=localDir(),{threads=0}={}){
  if(!anatomyCheckAvailable(dir))throw Object.assign(Error('The local anatomy check is not installed.'),{code:'ANATOMY_CHECK_UNAVAILABLE'});
  const req=createRequire(path.join(dir,'node','package.json'));
  const ort=req('onnxruntime-node'),sharp=req('sharp');
  const session=await ort.InferenceSession.create(modelFile(dir),{executionProviders:['cpu'],graphOptimizationLevel:'all',...(threads>0?{intraOpNumThreads:threads,interOpNumThreads:1}:{})});
  const S=640;
  async function detect(source,{threshold=0.25}={}){
    const {data,info}=await sharp(source,{limitInputPixels:40e6}).rotate().removeAlpha().toColourspace('srgb').raw().toBuffer({resolveWithObject:true});
    // Letterbox like NudeNet: pad right/bottom to a square, then scale the square to 640.
    const side=Math.max(info.width,info.height),nw=Math.max(1,Math.round(info.width*S/side)),nh=Math.max(1,Math.round(info.height*S/side));
    const small=await sharp(data,{raw:{width:info.width,height:info.height,channels:3}}).resize(nw,nh,{fit:'fill'})
      .extend({right:S-nw,bottom:S-nh,background:{r:0,g:0,b:0}}).raw().toBuffer();
    const input=new Float32Array(3*S*S);
    for(let p=0;p<S*S;p++){input[p]=small[p*3]/255;input[S*S+p]=small[p*3+1]/255;input[2*S*S+p]=small[p*3+2]/255;}
    const out=await session.run({[session.inputNames[0]]:new ort.Tensor('float32',input,[1,3,S,S])});
    const head=out[session.outputNames[0]];
    return decodeDetections(head.data,head.dims[2],{scale:side/S,width:info.width,height:info.height,threshold});
  }
  return {detect,method:ANATOMY_CHECK_METHOD};
}

const overlapOfSmaller=(a,b)=>{const w=Math.max(0,Math.min(a[2],b[2])-Math.max(a[0],b[0])),h=Math.max(0,Math.min(a[3],b[3])-Math.max(a[1],b[1]));
  return w*h/(Math.min((a[2]-a[0])*(a[3]-a[1]),(b[2]-b[0])*(b[3]-b[1]))||1);};

// One organ per box; a box mostly inside another (shaft and testicles found apart) is the same organ.
export function organsOf(found,minScore){
  const organs=[];
  for(const d of found.filter(d=>d.label==='MALE_GENITALIA_EXPOSED'&&d.score>=minScore).sort((a,b)=>b.score-a.score))
    if(!organs.some(o=>overlapOfSmaller(o.box,d.box)>=0.5))organs.push(d);
  return organs;
}
// Two floors (benchmark 2026-12-01): a second, partly hidden penis often scores 0.25–0.35, while a
// foot once read as a penis at 0.31. A smaller count cannot distinguish contact, framing,
// occlusion or a missed detection. The cast size is an upper bound, never a visibility quota.
// 'fewer' is retained on older orders. Do not edit or resubmit them to reinterpret their count.
export const limitedVisibility=check=>check?.verdict==='partial'||check?.verdict==='fewer';
export function judgeAnatomy(found,{men,minScore=0.25,extraScore=0.35}={}){
  const low=organsOf(found,minScore),high=organsOf(found,Math.max(minScore,extraScore)),known=Number.isInteger(men)&&men>=1;
  const verdict=!known?'unknown':high.length>men?'extra':low.length>=men?'ok':'partial';
  const organs=verdict==='extra'?high:low,penises=verdict==='ok'?men:organs.length;
  return {method:ANATOMY_CHECK_METHOD,penises,men:men??null,verdict,boxes:organs.map(o=>({score:Math.round(o.score*100)/100,box:o.box.map(Math.round)}))};
}

// Server side: the session loads on first use and stays; a missing install answers 'unavailable'.
export function installAnatomyCheck({one,safeFile,dir=localDir(),create=createAnatomyCheck}){
  let ready=null;
  async function check(mediaId,{men}={}){
    if(!anatomyCheckAvailable(dir))return {method:ANATOMY_CHECK_METHOD,verdict:'unavailable'};
    const media=one("SELECT * FROM active_media WHERE id=? AND kind='image'",mediaId);if(!media)return {method:ANATOMY_CHECK_METHOD,verdict:'unavailable'};
    try{ready??=create(dir);const detector=await ready;return judgeAnatomy(await detector.detect(await safeFile(media)),{men});}
    catch{ready=null;return {method:ANATOMY_CHECK_METHOD,verdict:'unavailable'};}
  }
  // The loaded detector, shared with the anatomy repair (anatomy-repair.mjs).
  const detector=async()=>{if(!anatomyCheckAvailable(dir))throw Object.assign(Error('The local anatomy check is not installed.'),{code:'ANATOMY_CHECK_UNAVAILABLE'});try{ready??=create(dir);return await ready;}catch(error){ready=null;throw error;}};
  return {check,detector,available:()=>anatomyCheckAvailable(dir)};
}
