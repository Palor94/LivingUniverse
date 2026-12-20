// Two-person position library (owner 2026-12-01: "an AI which can learn sex positions", "from just
// the other medias", "Install everything"). DWPose (YOLOX-L person detector + RTMPose whole-body,
// 133 keypoints) runs locally on the CPU with the onnxruntime-node and sharp installed for the face
// identity method. Only skeleton numbers are kept: no pixels, no uploads, no canon or tag writes.
// The positions are learned by grouping similar two-person skeletons; the owner names the groups.
import path from 'node:path';
import {poses,posePair,compatible} from './pose-templates.mjs';
import {existsSync} from 'node:fs';
import {createRequire} from 'node:module';
import {localDir} from './local-identity.mjs';

export const POSE_METHOD='local-dwpose-yolox_l+dw-ll_ucoco_384-v1';
const MODEL_FILES=['yolox_l.onnx','dw-ll_ucoco_384.onnx'];
export function poseReaderAvailable(dir=localDir()){
  return ['node/node_modules/onnxruntime-node','node/node_modules/sharp'].every(p=>existsSync(path.join(dir,p)))&&MODEL_FILES.every(f=>existsSync(path.join(dir,'models','dwpose',f)));
}

// COCO body keypoints 0..16, then feet 17..22 (the rest are face and hands, not needed for positions).
export const BODY=Object.freeze({nose:0,lShoulder:5,rShoulder:6,lElbow:7,rElbow:8,lWrist:9,rWrist:10,lHip:11,rHip:12,lKnee:13,rKnee:14,lAnkle:15,rAnkle:16});
export const LIMBS=Object.freeze([[5,6],[5,7],[7,9],[6,8],[8,10],[5,11],[6,12],[11,12],[11,13],[13,15],[12,14],[14,16],[0,5],[0,6]]);
const iou=(a,b)=>{const w=Math.max(0,Math.min(a[2],b[2])-Math.max(a[0],b[0])),h=Math.max(0,Math.min(a[3],b[3])-Math.max(a[1],b[1])),i=w*h;return i/((a[2]-a[0])*(a[3]-a[1])+(b[2]-b[0])*(b[3]-b[1])-i||1);};

export async function createPoseReader(dir=localDir(),{threads=0}={}){
  if(!poseReaderAvailable(dir))throw Object.assign(Error('The local pose model is not installed.'),{code:'POSE_READER_UNAVAILABLE'});
  const req=createRequire(path.join(dir,'node','package.json')),ort=req('onnxruntime-node'),sharp=req('sharp');
  // threads: a cap for long background runs (owner's laptop restarted under a full-load run, 2026-12-02); 0 = all cores.
  const opts={executionProviders:['cpu'],graphOptimizationLevel:'all',...(threads>0?{intraOpNumThreads:threads,interOpNumThreads:1}:{})};
  const det=await ort.InferenceSession.create(path.join(dir,'models','dwpose',MODEL_FILES[0]),opts);
  const pose=await ort.InferenceSession.create(path.join(dir,'models','dwpose',MODEL_FILES[1]),opts);
  const load=async source=>{const {data,info}=await sharp(source,{limitInputPixels:60e6}).rotate().removeAlpha().toColourspace('srgb').raw().toBuffer({resolveWithObject:true});return {data,width:info.width,height:info.height};};
  const raw=img=>sharp(img.data,{raw:{width:img.width,height:img.height,channels:3}});
  // YOLOX: 640×640, top-left letterbox padded with 114, unnormalised RGB as DWPose feeds it; anchor-free decode.
  async function people(img,{minScore=.3,nms=.65,maxPeople=4}={}){
    const S=640,r=Math.min(S/img.width,S/img.height),nw=Math.max(1,Math.round(img.width*r)),nh=Math.max(1,Math.round(img.height*r));
    const small=await raw(img).resize(nw,nh,{fit:'fill'}).raw().toBuffer(),input=new Float32Array(3*S*S).fill(114);
    for(let y=0;y<nh;y++)for(let x=0;x<nw;x++){const s=(y*nw+x)*3;for(let c=0;c<3;c++)input[c*S*S+y*S+x]=small[s+c];}
    const out=(await det.run({[det.inputNames[0]]:new ort.Tensor('float32',input,[1,3,S,S])}))[det.outputNames[0]].data,found=[];
    let i=0;for(const stride of [8,16,32]){const g=S/stride;for(let gy=0;gy<g;gy++)for(let gx=0;gx<g;gx++,i++){const o=i*85,score=out[o+4]*out[o+5];if(score<minScore)continue;
      const cx=(out[o]+gx)*stride,cy=(out[o+1]+gy)*stride,w=Math.exp(out[o+2])*stride,h=Math.exp(out[o+3])*stride;
      found.push({score,box:[Math.max(0,(cx-w/2)/r),Math.max(0,(cy-h/2)/r),Math.min(img.width,(cx+w/2)/r),Math.min(img.height,(cy+h/2)/r)]});}}
    found.sort((a,b)=>b.score-a.score);const keep=[];for(const f of found)if(keep.every(k=>iou(k.box,f.box)<nms))keep.push(f);
    return keep.slice(0,Math.min(6,Math.max(1,maxPeople)));
  }
  // RTMPose: the box widened ×1.25 to a 3:4 crop, 288×384, ImageNet-normalised RGB; SimCC decode (split ratio 2).
  async function keypoints(img,box){
    const W=288,H=384,cx=(box[0]+box[2])/2,cy=(box[1]+box[3])/2;let sw=(box[2]-box[0])*1.25,sh=(box[3]-box[1])*1.25;
    if(sw>sh*W/H)sh=sw*H/W;else sw=sh*W/H;
    const left=Math.round(cx-sw/2),top=Math.round(cy-sh/2),cw=Math.max(2,Math.round(sw)),ch=Math.max(2,Math.round(sh));
    const pad={left:Math.max(0,-left),top:Math.max(0,-top),right:Math.max(0,left+cw-img.width),bottom:Math.max(0,top+ch-img.height)};
    // sharp runs extract before extend within one pipeline, so the black border is added first.
    let base=raw(img);
    if(pad.left||pad.top||pad.right||pad.bottom){const p=await raw(img).extend({...pad,background:{r:0,g:0,b:0}}).raw().toBuffer({resolveWithObject:true});base=sharp(p.data,{raw:{width:p.info.width,height:p.info.height,channels:3}});}
    const crop=await base.extract({left:left+pad.left,top:top+pad.top,width:cw,height:ch}).resize(W,H,{fit:'fill'}).raw().toBuffer();
    const mean=[123.675,116.28,103.53],std=[58.395,57.12,57.375],input=new Float32Array(3*W*H);
    for(let p=0;p<W*H;p++)for(let c=0;c<3;c++)input[c*W*H+p]=(crop[p*3+c]-mean[c])/std[c];
    const out=await pose.run({[pose.inputNames[0]]:new ort.Tensor('float32',input,[1,3,H,W])});
    const sx=out[pose.outputNames[0]],sy=out[pose.outputNames[1]],nx=sx.dims[2],ny=sy.dims[2],K=Math.min(23,sx.dims[1]),points=[];
    for(let k=0;k<K;k++){let bx=0,vx=-Infinity,by=0,vy=-Infinity;
      for(let j=0;j<nx;j++){const v=sx.data[k*nx+j];if(v>vx){vx=v;bx=j;}}for(let j=0;j<ny;j++){const v=sy.data[k*ny+j];if(v>vy){vy=v;by=j;}}
      points.push([+(left+bx/2/W*cw).toFixed(1),+(top+by/2/H*ch).toFixed(1),+Math.min(vx,vy).toFixed(3)]);}
    return points;
  }
  async function read(source,options={}){const img=await load(source),found=await people(img,options),out=[];for(const p of found)out.push({...p,keypoints:await keypoints(img,p.box)});return {width:img.width,height:img.height,people:out};}
  return {read,method:POSE_METHOD};
}

// ---- positions from two skeletons ----------------------------------------------------------------
const mid=(a,b)=>[(a[0]+b[0])/2,(a[1]+b[1])/2];
const ok=(p,i,min=.3)=>p[i]&&p[i][2]>=min;
function anchors(points){
  const need=[5,6,11,12];if(!need.every(i=>ok(points,i,.2)))return null;
  const neck=mid(points[5],points[6]),pelvis=mid(points[11],points[12]),torso=Math.hypot(neck[0]-pelvis[0],neck[1]-pelvis[1]);if(torso<4)return null;
  const head=ok(points,0)?points[0].slice(0,2):[neck[0]+(neck[0]-pelvis[0])*.4,neck[1]+(neck[1]-pelvis[1])*.4];
  const knee=ok(points,13)&&ok(points,14)?mid(points[13],points[14]):ok(points,13)?points[13].slice(0,2):ok(points,14)?points[14].slice(0,2):pelvis;
  return {neck,pelvis,head,knee,torso};
}
// The two people of a sex scene: the two strongest detections whose boxes touch, both with a torso.
export function pairOf(read){
  const people=(read?.people||[]).map(p=>({...p,a:anchors(p.keypoints)})).filter(p=>p.a);
  for(let i=0;i<people.length;i++)for(let j=i+1;j<people.length;j++){
    const a=people[i].box,b=people[j].box,gap=Math.max(0,Math.max(a[0],b[0])-Math.min(a[2],b[2]),Math.max(a[1],b[1])-Math.min(a[3],b[3]));
    if(gap<=.1*Math.max(people[i].a.torso,people[j].a.torso))return [people[i],people[j]];
  }
  return null;
}
// Translation-, scale- and mirror-free description of how two bodies are arranged. A is the one whose
// head is higher in the picture; the picture is mirrored so that B's pelvis is never left of A's.
export function pairFeatures(pair){
  let [A,B]=pair[0].a.head[1]<=pair[1].a.head[1]?pair:[pair[1],pair[0]];
  const unit=(A.a.torso+B.a.torso)/2,o=A.a.pelvis,flip=B.a.pelvis[0]<o[0]?-1:1;
  const rel=(p,from=o)=>[flip*(p[0]-from[0])/unit,(p[1]-from[1])/unit];
  const axis=x=>{const dx=flip*(x.a.neck[0]-x.a.pelvis[0]),dy=x.a.neck[1]-x.a.pelvis[1],n=Math.hypot(dx,dy)||1;return [dx/n,dy/n];};
  // Facing: where the head sits across the torso line (face up and face down lie on opposite sides).
  const facing=x=>{const [ax,ay]=axis(x),[hx,hy]=rel(x.a.head,x.a.neck);return ax*hy-ay*hx;};
  const v=[...axis(A),...axis(B),...rel(B.a.pelvis),...rel(B.a.head,A.a.pelvis),...rel(A.a.head,B.a.pelvis),...rel(A.a.knee,A.a.pelvis),...rel(B.a.knee,B.a.pelvis),facing(A),facing(B)];
  const clamp=x=>Math.max(-3,Math.min(3,x));
  // Normalised skeletons for drawing: same unit, A's pelvis at the origin, the same mirroring.
  const sketch=p=>p.keypoints.slice(0,17).map(k=>k[2]>=.3?[+(flip*(k[0]-o[0])/unit).toFixed(3),+((k[1]-o[1])/unit).toFixed(3)]:null);
  return {vector:v.map(x=>+clamp(x).toFixed(4)),sketch:[sketch(A),sketch(B)]};
}
// The stored stick figures are already ordered, scaled and mirrored, so the description can be
// recomputed from them when the features change, without reading any picture again.
export function pairFromSketch(sketch){
  // ×100: stored figures are scaled to a torso of about 1; the torso check wants pixel-sized numbers.
  const pair=sketch.map(points=>{const keypoints=points.map(p=>p?[p[0]*100,p[1]*100,.9]:[0,0,0]);return {score:1,keypoints,a:anchors(keypoints)};});
  return pair.every(p=>p.a)?pair:null;
}
// k-means with k-means++ starts and a fixed seed, so a rerun on the same data gives the same groups.
export function kmeans(vectors,k,{restarts=12,iterations=60,seed=1}={}){
  // Park–Miller: exact in double precision (the old LCG overflowed and could pick no start point).
  let s=Math.max(1,Math.floor(seed))%2147483647||1;const rand=()=>((s=s*48271%2147483647)-1)/2147483646;
  const d2=(a,b)=>a.reduce((t,x,i)=>t+(x-b[i])**2,0);let best=null;
  for(let r=0;r<restarts;r++){
    const centers=[vectors[Math.floor(rand()*vectors.length)]];
    while(centers.length<k){const dist=vectors.map(v=>Math.min(...centers.map(c=>d2(v,c))));const sum=dist.reduce((a,b)=>a+b,0);let t=rand()*sum,i=0;while(i<dist.length-1&&(t-=dist[i])>0)i++;centers.push(vectors[i]);}
    let labels=[];
    for(let it=0;it<iterations;it++){
      const next=vectors.map(v=>{let bi=0,bd=Infinity;centers.forEach((c,i)=>{const d=d2(v,c);if(d<bd){bd=d;bi=i;}});return bi;});
      const same=next.every((l,i)=>l===labels[i]);labels=next;if(same)break;
      for(let c=0;c<k;c++){const members=vectors.filter((_,i)=>labels[i]===c);if(members.length)centers[c]=members[0].map((_,j)=>members.reduce((t,m)=>t+m[j],0)/members.length);}
    }
    const inertia=vectors.reduce((t,v,i)=>t+d2(v,centers[labels[i]]),0);
    if(!best||inertia<best.inertia)best={inertia,centers:centers.map(c=>c.slice()),labels};
  }
  return best;
}
// A first guess at a group's name from its centre; the owner's name always replaces it.
export function proposeName(v){
  const [ax,ay,bx,by,px,py,bhx,bhy,ahx,ahy,akx,aky,bkx,bky,fa=0,fb=0]=v;
  const flatA=Math.abs(ay)<.5,flatB=Math.abs(by)<.5,uprightA=ay<-.7,uprightB=by<-.7;
  const headAtPelvis=(x,y)=>Math.hypot(x,y)<.7,close=Math.hypot(px,py)<1;
  if(headAtPelvis(bhx,bhy)&&headAtPelvis(ahx,ahy))return '69';
  if(headAtPelvis(bhx,bhy)||headAtPelvis(ahx,ahy))return uprightA?'orális, állva / térdelve':'orális';
  // Lying together: one face up and one face down is one on the other; both the same way is spooning.
  if(flatA&&flatB)return fa*fb<0?'misszionárius / egymáson':'kanalazás';
  // The lower man's knees under his hips: on all fours (from behind); otherwise lying (riding him).
  if(uprightA&&flatB&&close)return bky>.4?'kutyapóz / hátulról':'lovaglás';
  if(uprightA&&flatB)return 'térdelve, ő fekszik';
  if(uprightA&&uprightB)return close?'állva, szemben / átölelve':'állva';
  if(uprightA&&!flatB&&close)return 'állva, hátulról (előrehajolva)';
  if(!uprightA&&!flatA&&flatB&&close)return bky>.4?'kutyapóz / hátulról':'térdelve, ő fekszik';
  return 'egyéb';
}

// ---- using the library -----------------------------------------------------------------------------
// The nearest learned position for a pair description (squared distance: larger means less sure).
export function classifyVector(vector,clusters){
  let best=null;
  for(const c of clusters||[]){if(c.center?.length!==vector?.length)continue;const distance=c.center.reduce((t,x,i)=>t+(x-vector[i])**2,0);
    if(!best||distance<best.distance)best={id:c.id,name:c.owner_name||c.proposed_name,named:!!c.owner_name,distance:+distance.toFixed(3)};}
  return best;
}
// The position check for a picture (a generated one before it is shown, for example).
export async function positionOf(reader,source,clusters){
  const read=await reader.read(source,{minScore:.2,nms:.65}),pair=pairOf(read);
  if(!pair)return {position:null,people:read.people.length};
  const f=pairFeatures(pair);return {position:classifyVector(f.vector,clusters),people:read.people.length,vector:f.vector,sketch:f.sketch};
}
// A stick-figure guide of one position (SVG), each figure labelled with who he is, for a picture order.
export function guideSVG(sketch,{width=768,height=512,labels=['',''],colors=['#185fa5','#d85a30']}={}){
  const pts=sketch.flat().filter(Boolean);if(!pts.length)return null;
  const xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1]),minX=Math.min(...xs),maxX=Math.max(...xs),minY=Math.min(...ys),maxY=Math.max(...ys);
  const s=Math.min((width-80)/Math.max(maxX-minX,.5),(height-80)/Math.max(maxY-minY,.5)),ox=(width-(maxX-minX)*s)/2-minX*s,oy=(height-(maxY-minY)*s)/2-minY*s;
  const esc=t=>String(t).replace(/&/g,'&amp;').replace(/</g,'&lt;'),parts=[],captions=[];
  sketch.forEach((person,i)=>{
    for(const [a,b] of LIMBS)if(person[a]&&person[b])parts.push(`<line x1="${(ox+person[a][0]*s).toFixed(1)}" y1="${(oy+person[a][1]*s).toFixed(1)}" x2="${(ox+person[b][0]*s).toFixed(1)}" y2="${(oy+person[b][1]*s).toFixed(1)}" stroke="${colors[i]}" stroke-width="10" stroke-linecap="round"/>`);
    const head=person[0]||person[5];if(head){parts.push(`<circle cx="${(ox+head[0]*s).toFixed(1)}" cy="${(oy+head[1]*s).toFixed(1)}" r="18" fill="${colors[i]}"/>`);
      if(labels[i]){
        const label=String(labels[i]),length=Math.min(width-20,Math.max(20,[...label].length*16));
        const x=Math.max(10+length/2,Math.min(width-10-length/2,ox+head[0]*s));
        let y=Math.max(32,oy+head[1]*s-28);
        if(captions.some(c=>Math.abs(c.x-x)<(c.length+length)/2+4&&Math.abs(c.y-y)<31))y=Math.min(height-8,y+34);
        captions.push({x,y,length,svg:`<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="middle" textLength="${length}" lengthAdjust="spacingAndGlyphs" font-family="Segoe UI, sans-serif" font-size="28" font-weight="700" fill="${colors[i]}">${esc(label)}</text>`});
      }
    }
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><rect width="100%" height="100%" fill="#ffffff"/>${parts.join('')}${captions.map(c=>c.svg).join('')}</svg>`;
}

// ---- from the scene to a learned position ----------------------------------------------------------
// One fixed vocabulary, so the owner's own Hungarian group names and the first guesses both map onto it.
export const POSITION_KEYS=Object.freeze(['seated_lap','reverse_riding','prone','oral_seated','missionary','doggy','riding','standing_behind','oral_standing','oral_lying','sixty_nine','spooning']);
export function positionKey(name){
  const n=String(name||'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
  if(/forditott lovag|reverse.riding/.test(n))return 'reverse_riding';
  if(/olben|seated.lap/.test(n))return 'seated_lap';
  if(/hason fekve, egymason|^prone$/.test(n))return 'prone';
  if(/oral.*ulve|oral.seated|ulve es terdelve/.test(n))return 'oral_seated';
  if(/kolcsonosen, fejjel/.test(n))return 'sixty_nine';
  if(/69|hatvankilenc/.test(n))return 'sixty_nine';
  if(/oral|szop/.test(n))return /all|terdel/.test(n)?'oral_standing':'oral_lying';
  if(/missz|egymason|hanyatt|terdelve, o fekszik/.test(n))return 'missionary';
  if(/kutya|negykezlab|doggy/.test(n))return 'doggy';
  if(/lovagl|cowboy|riding|ra ul/.test(n))return 'riding';
  if(/allva.*hatul|elorehajol|hatulrol.*all/.test(n))return 'standing_behind';
  if(/kanal|spoon/.test(n))return 'spooning';
  if(/hatulrol/.test(n))return 'doggy';
  return null;
}
// 2026-12-06: the tracker also writes "végbél" (rectum) or "fenék" for anal sex; "végbél" once left a
// doggy-style picture without its pose guide.
export const ANAL_TARGET=/^\s*(ánusz|végbél|segg(lyuk)?|fenék|lyuk)\s*$/i;
// What the tracked body state asks for. body: the tracker's stored state (acts with by/to ids, people with postures).
export function wantedPosition(body){
  if(body?.owner?.text)return null;
  const acts=(body?.acts||[]).filter(a=>a?.by&&a?.to&&a.by!==a.to);
  const act=acts.find(a=>a.act==='behatol'&&(!a.with||a.with==='pénisz')&&(!a.target||ANAL_TARGET.test(a.target)))||acts.find(a=>a.act==='szop');if(!act)return null;
  const pair=posePair(body,[act.by,act.to]);
  const chosen=poses.find(p=>p.key===body.template);
  if(chosen&&compatible(chosen,pair))return {key:chosen.key,kind:act.act==='szop'?'oral':'penetration',giver:act.by,receiver:act.to,manual:true};
  if(act.act==='szop'&&acts.some(a=>a.act==='szop'&&a.by===act.to&&a.to===act.by))return {key:'sixty_nine',kind:'oral',giver:act.by,receiver:act.to};

  const posture=id=>(body.people||[]).find(p=>p.id===id)?.posture||'',r=posture(act.to),g=posture(act.by);
  if(act.act==='szop'){
    const key=r==='ül'?'oral_seated':r==='áll'?'oral_standing':['hanyatt fekszik','hason fekszik','oldalt fekszik'].includes(r)?'oral_lying':null;
    return key&&{key,kind:'oral',giver:act.by,receiver:act.to};
  }
  const key=r==='hason fekszik'&&g==='hason fekszik'?'prone':r==='ül'&&g==='ül'&&/ölben|szemben/iu.test(body.position||'')?'seated_lap':g==='hanyatt fekszik'&&r==='ül'&&/fordított/iu.test(body.position||'')?'reverse_riding':r==='négykézláb'?'doggy':r==='előrehajol'&&(!g||g==='áll')||(r==='áll'&&g==='áll'&&(body.people||[]).some(p=>p.id===act.by&&p.relative==='mögötte'||p.id===act.to&&p.relative==='előtte'))?'standing_behind':r==='oldalt fekszik'?'spooning':
    g==='hanyatt fekszik'&&['ül','térdel','guggol'].includes(r)?'riding':r==='hanyatt fekszik'?'missionary':null;
  return key&&{key,kind:'penetration',giver:act.by,receiver:act.to};
}
// Who is who in a stick figure: in oral the giver's head is at the other's pelvis; in penetration the
// receiver's torso points away from the giver's pelvis. Returns [giverIndex, receiverIndex].
export function rolesOf(sketch,kind,key){
  const a=sketch.map(points=>anchors(points.map(p=>p?[p[0]*100,p[1]*100,.9]:[0,0,0])));if(!a[0]||!a[1])return null;
  if(key==='riding'){
    const upright=p=>Math.abs(p.neck[1]-p.pelvis[1])/(Math.hypot(p.neck[0]-p.pelvis[0],p.neck[1]-p.pelvis[1])||1);
    const diff=upright(a[0])-upright(a[1]);if(Math.abs(diff)<.15)return null;
    return diff>0?[1,0]:[0,1];
  }
  if(kind==='oral'){const d=i=>Math.hypot(a[i].head[0]-a[1-i].pelvis[0],a[i].head[1]-a[1-i].pelvis[1]);return d(0)<=d(1)?[0,1]:[1,0];}
  const away=i=>{const ax=a[i].neck[0]-a[i].pelvis[0],ay=a[i].neck[1]-a[i].pelvis[1],dx=a[i].pelvis[0]-a[1-i].pelvis[0],dy=a[i].pelvis[1]-a[1-i].pelvis[1],n=(Math.hypot(ax,ay)*Math.hypot(dx,dy))||1;return (ax*dx+ay*dy)/n;};
  return away(0)>=away(1)?[1,0]:[0,1];
}
// A cluster label describes its average. Check the visible joints of the actual example too.
function fitsGuide(sketch,roles,key){
  const pair=pairFromSketch(sketch);if(!pair)return false;
  const giver=pair[roles[0]],receiver=pair[roles[1]],unit=(giver.a.torso+receiver.a.torso)/2;
  const distance=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1])/unit;
  const stands=p=>[[13,15],[14,16]].some(([k,f])=>ok(p.keypoints,k)&&ok(p.keypoints,f)
    &&p.keypoints[f][1]-p.a.pelvis[1]>.95*p.a.torso&&p.keypoints[f][1]-p.keypoints[k][1]>.32*p.a.torso);
  const lies=p=>Math.abs(p.a.neck[1]-p.a.pelvis[1])<.52*p.a.torso
    &&[13,14].some(k=>ok(p.keypoints,k)&&p.keypoints[k][1]-p.a.pelvis[1]<.3*p.a.torso);
  if(key==='standing_behind')return stands(giver)&&stands(receiver);
  if(key==='riding')return lies(giver)&&Math.abs(giver.a.pelvis[0]-receiver.a.pelvis[0])<.58*unit
    &&receiver.a.pelvis[1]<=giver.a.pelvis[1]+.12*unit&&distance(giver.a.pelvis,receiver.a.pelvis)<.9;
  if(key==='oral_standing'||key==='oral_lying')return !!(ok(giver.keypoints,0)&&distance(giver.a.head,receiver.a.pelvis)<.65
    &&(key==='oral_standing'?stands(receiver):lies(receiver)));
  if(key==='sixty_nine')return !!(ok(giver.keypoints,0)&&ok(receiver.keypoints,0)&&distance(giver.a.head,receiver.a.pelvis)<.65&&distance(receiver.a.head,giver.a.pelvis)<.65);
  return true;
}
// The learned stick figure for a wanted position, labelled: the most typical example of the largest
// group of that key (the owner's name first, then the first guess). Null when nothing learned fits.
export function guideFor(want,clusters,names){
  if(!want)return null;
  if(!names[want.giver]||!names[want.receiver])return null;
  const groups=(clusters||[]).filter(c=>positionKey(c.owner_name||c.reviewed_name||c.proposed_name)===want.key&&c.examples?.length)
    .sort((a,b)=>Number(!!b.owner_name)-Number(!!a.owner_name)||Number(!!b.reviewed_name)-Number(!!a.reviewed_name)||b.size-a.size);
  for(const group of groups)for(const example of group.examples){
    const sketch=example?.sketch;
    if(!Array.isArray(sketch)||sketch.length!==2||!sketch.every(points=>Array.isArray(points)&&points.length===17&&points.every(p=>p===null||Array.isArray(p)&&p.length>=2&&p.every(Number.isFinite))))continue;
    const roles=rolesOf(sketch,want.kind,want.key);if(!roles||!fitsGuide(sketch,roles,want.key))continue;
    const labels=['',''];labels[roles[0]]=names[want.giver];labels[roles[1]]=names[want.receiver];
    return {position:{key:want.key,group:group.id,name:group.owner_name||group.reviewed_name||group.proposed_name,named:!!group.owner_name},sketch,labels,svg:guideSVG(sketch,{labels})};
  }
  return null;
}

// ---- OpenPose control images ------------------------------------------------------------------------
// The SDXL openpose ControlNet was trained on the classic 18-point OpenPose drawing: coloured limbs and
// joints on black. Our figures are COCO-17; the neck is the midpoint of the shoulders.
const OP_FROM_COCO=[0,null,6,8,10,5,7,9,12,14,16,11,13,15,2,1,4,3];
const OP_LIMBS=[[1,2],[1,5],[2,3],[3,4],[5,6],[6,7],[1,8],[8,9],[9,10],[1,11],[11,12],[12,13],[1,0],[0,14],[14,16],[0,15],[15,17]];
const OP_COLORS=[[255,0,0],[255,85,0],[255,170,0],[255,255,0],[170,255,0],[85,255,0],[0,255,0],[0,255,85],[0,255,170],[0,255,255],[0,170,255],[0,85,255],[0,0,255],[85,0,255],[170,0,255],[255,0,255],[255,0,170],[255,0,85]];
export function openposeSVG(sketch,{width=1216,height=832,margin=.08}={}){
  const pts=sketch.flat().filter(Boolean);if(!pts.length)return null;
  const xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1]),minX=Math.min(...xs),maxX=Math.max(...xs),minY=Math.min(...ys),maxY=Math.max(...ys);
  const s=Math.min(width*(1-2*margin)/Math.max(maxX-minX,.5),height*(1-2*margin)/Math.max(maxY-minY,.5));
  const ox=(width-(maxX-minX)*s)/2-minX*s,oy=(height-(maxY-minY)*s)/2-minY*s,stick=Math.max(4,Math.round(Math.min(width,height)/128)),parts=[];
  for(const person of sketch){
    const op=OP_FROM_COCO.map(i=>i===null?(person[5]&&person[6]?[(person[5][0]+person[6][0])/2,(person[5][1]+person[6][1])/2]:null):person[i]).map(p=>p&&[ox+p[0]*s,oy+p[1]*s]);
    OP_LIMBS.forEach(([a,b],k)=>{if(op[a]&&op[b])parts.push(`<line x1="${op[a][0].toFixed(1)}" y1="${op[a][1].toFixed(1)}" x2="${op[b][0].toFixed(1)}" y2="${op[b][1].toFixed(1)}" stroke="rgb(${OP_COLORS[k].map(c=>Math.round(c*.6)).join(',')})" stroke-width="${stick}" stroke-linecap="round"/>`);});
    op.forEach((p,k)=>{if(p)parts.push(`<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="${stick}" fill="rgb(${OP_COLORS[k].join(',')})"/>`);});
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect width="100%" height="100%" fill="#000"/>${parts.join('')}</svg>`;
}
