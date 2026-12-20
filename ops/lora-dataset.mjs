// LoRA training sets for one character (owner 2026-12-02: "train Pákozdi and Palor"). Local and free:
// reads the catalogue (read-only) and writes cropped copies, captions and a provenance manifest to
// %LOCALAPPDATA%\LivingUniverse\lora-training\<slug>. Nothing is uploaded here; the training run on a
// rented GPU is a separate, owner-approved step. The adapter that comes out is a derived asset, never canon.
// Usage: node ops/lora-dataset.mjs --character <id> --slug pakozdi --trigger pkzdi [--max 40] [--threads 4]
import path from 'node:path';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {DatabaseSync} from 'node:sqlite';
import {localDir} from '../app/local-identity.mjs';
import {createPoseReader} from '../app/pose-library.mjs';
import {createAnatomyCheck} from '../app/anatomy-check.mjs';

const args=process.argv.slice(2),arg=(k,d)=>args.includes('--'+k)?args[args.indexOf('--'+k)+1]:d;
const cid=arg('character'),slug=arg('slug'),trigger=arg('trigger'),max=Number(arg('max',40)),threads=Number(arg('threads',4));
if(!cid||!/^[a-z0-9_-]{2,40}$/.test(slug||'')||!/^[a-z]{3,12}$/.test(trigger||''))throw Error('Give --character, --slug and --trigger.');
const root=path.resolve(new URL('..',import.meta.url).pathname.replace(/^\/([A-Za-z]:)/,'$1'));
const appData=path.join(process.env.LOCALAPPDATA,'LivingUniverse');
const db=new DatabaseSync(path.join(appData,'desktop-catalogue','universe.sqlite'),{readOnly:true});
const sharp=createRequire(path.join(localDir(),'node','package.json'))('sharp');
const METHOD='local-insightface-buffalo_l+dinov2-small-v1',GATE=.65,MARGIN=.10;// owner-accepted identity gate
const sha=b=>createHash('sha256').update(b).digest('hex');
const vec=blob=>{const f=new Float32Array(blob.buffer,blob.byteOffset,blob.byteLength/4);let n=0;for(const x of f)n+=x*x;n=Math.sqrt(n)||1;return Float32Array.from(f,x=>x/n);};
const cos=(a,b)=>{let s=0;for(let i=0;i<a.length;i++)s+=a[i]*b[i];return s;};
const facesOf=mid=>db.prepare('SELECT face_index,box_json,det_score,face_px,embedding FROM identity_faces WHERE media_id=? AND method=? AND face_index>=0').all(mid,METHOD).map(f=>({...f,box:JSON.parse(f.box_json),e:vec(f.embedding)}));
const inside=(box,crop)=>{const cx=box.x+box.w/2,cy=box.y+box.h/2;return !crop||(cx>=crop.x&&cx<=crop.x+crop.w&&cy>=crop.y&&cy<=crop.y+crop.h);};
const approved=id=>JSON.parse(db.prepare('SELECT references_json FROM canon WHERE character_id=? ORDER BY rowid DESC LIMIT 1').get(id)?.references_json||'[]');
// A character's face: the mean of the faces in his approved face references (inside their crop).
const faceCache=new Map();
function faceOf(id){
  if(faceCache.has(id))return faceCache.get(id);
  const es=[];for(const r of approved(id).filter(r=>r.role==='face')){const f=facesOf(r.media_id).filter(f=>inside(f.box,r.crop)).sort((a,b)=>b.face_px-a.face_px)[0];if(f)es.push(f.e);}
  const mean=es.length?vec(Buffer.from(Float32Array.from(es[0].map((_,i)=>es.reduce((t,e)=>t+e[i],0)/es.length)).buffer)):null;
  faceCache.set(id,mean);return mean;
}
const me=faceOf(cid);if(!me)throw Error('No approved face reference with a face scan for this character.');
const fileOf=mid=>{const m=db.prepare("SELECT relative_path FROM active_media WHERE id=? AND kind='image'").get(mid);return m&&path.join(root,m.relative_path);};
const others=mid=>db.prepare('SELECT character_id FROM depictions WHERE media_id=? AND character_id<>?').all(mid,cid).map(r=>r.character_id);

// Candidates: approved references first, then every picture he is marked in.
const refs=approved(cid);
const marked=db.prepare("SELECT m.id FROM active_media m JOIN depictions d ON d.media_id=m.id WHERE d.character_id=? AND m.kind='image'").all(cid).map(r=>r.id);
const picks=[],seen=new Set();
for(const r of refs){if(seen.has(r.media_id))continue;seen.add(r.media_id);picks.push({media_id:r.media_id,why:'approved '+r.role,crop:r.crop||null,score:2});}
for(const mid of marked){
  if(seen.has(mid))continue;seen.add(mid);
  const faces=facesOf(mid),co=others(mid).map(faceOf).filter(Boolean);
  const best=faces.map(f=>({f,s:cos(f.e,me),o:Math.max(-1,...co.map(e=>cos(f.e,e)),...faces.filter(g=>g!==f).map(()=>-1))})).sort((a,b)=>b.s-a.s)[0];
  if(best&&best.s>=GATE&&best.s-best.o>=MARGIN)picks.push({media_id:mid,why:'face '+best.s.toFixed(2),face:best.f.box,shared:co.length>0,score:best.s});
  // Owner check 2026-12-02: unscanned pictures showed him with a creature the person detector does not count; every picture is face-verified.
}
picks.sort((a,b)=>b.score-a.score);
const out=path.join(appData,'lora-training',slug),img=path.join(out,'img','10_'+trigger+' man');
fs.rmSync(path.join(out,'img'),{recursive:true,force:true});fs.mkdirSync(img,{recursive:true});
const reader=await createPoseReader(undefined,{threads}),nude=await createAnatomyCheck(undefined,{threads});
const manifest={version:1,character_id:cid,slug,trigger,created_at:new Date().toISOString(),identity:{method:METHOD,gate:GATE,margin:MARGIN},
  note:'Training copies only; originals untouched. The LoRA trained from these is a derived asset, never canon.',items:[]};
let n=0,noFace=0;
// dHash of a picture: near-identical copies (the same shot saved twice) are trained once.
const dhash=async buf=>{const px=await sharp(buf).greyscale().resize(9,8,{fit:'fill'}).raw().toBuffer();let h=0n;for(let y=0;y<8;y++)for(let x=0;x<8;x++)h=(h<<1n)|(px[y*9+x]>px[y*9+x+1]?1n:0n);return h;};
const hamming=(a,b)=>{let x=a^b,c=0;while(x){c+=Number(x&1n);x>>=1n;}return c;};
const hashes=[];
for(const p of picks){
  if(n>=max)break;if(p.why==='alone, no face'&&noFace>=Math.ceil(max/5))continue;// mostly face-verified pictures
  const file=fileOf(p.media_id);if(!file||!fs.existsSync(file))continue;
  try{
    // Upright first: face boxes were measured on the upright picture.
    const bytes=fs.readFileSync(file),upright=await sharp(bytes).rotate().png().toBuffer(),{width:W,height:H}=await sharp(upright).metadata();
    const faces=facesOf(p.media_id),mine=faces.filter(f=>inside(f.box,p.crop)).map(f=>({f,s:cos(f.e,me)})).sort((a,b)=>b.s-a.s)[0]?.f||null;
    const read=await reader.read(upright),people=read.people.filter(q=>q.score>=.5);
    let box=p.crop?{x:p.crop.x*W,y:p.crop.y*H,w:p.crop.w*W,h:p.crop.h*H}:{x:0,y:0,w:W,h:H};
    if(!mine)continue;
    // A slanted shot (eye line more than 35° off level) teaches odd head angles; approved references stay as they are.
    {const fx=(mine.box.x+mine.box.w/2)*W,fy=(mine.box.y+mine.box.h/2)*H,who=people.find(q=>fx>=q.box[0]&&fx<=q.box[2]&&fy>=q.box[1]&&fy<=q.box[3]),l=who?.keypoints?.[1],r=who?.keypoints?.[2];
      if(!p.why.startsWith('approved')&&l&&r&&l[2]>=.3&&r[2]>=.3){const deg=Math.abs(Math.atan2(r[1]-l[1],r[0]-l[0])*180/Math.PI);if(Math.min(deg,180-deg)>35)continue;}}
    if(faces.length>1||people.length>1){
      // Anyone else in the picture: only the person whose box holds his face, and no other face inside it.
      const fx=(mine.box.x+mine.box.w/2)*W,fy=(mine.box.y+mine.box.h/2)*H;
      const person=people.filter(q=>fx>=q.box[0]&&fx<=q.box[2]&&fy>=q.box[1]&&fy<=q.box[3]).sort((a,b)=>(a.box[2]-a.box[0])*(a.box[3]-a.box[1])-(b.box[2]-b.box[0])*(b.box[3]-b.box[1]))[0];
      if(!person)continue;
      const [x0,y0,x1,y1]=person.box,pad=.04*Math.max(x1-x0,y1-y0);
      box={x:Math.max(0,x0-pad),y:Math.max(0,y0-pad),w:Math.min(W,x1+pad)-Math.max(0,x0-pad),h:Math.min(H,y1+pad)-Math.max(0,y0-pad)};
      if(faces.some(f=>f!==mine&&inside(f.box,{x:box.x/W,y:box.y/H,w:box.w/W,h:box.h/H})))continue;
    }
    const crop={left:Math.max(0,Math.round(box.x)),top:Math.max(0,Math.round(box.y))};crop.width=Math.max(64,Math.min(W-crop.left,Math.round(box.w)));crop.height=Math.max(64,Math.min(H-crop.top,Math.round(box.h)));
    const png=await sharp(upright).extract(crop).resize({width:1024,height:1024,fit:'inside',withoutEnlargement:true}).png().toBuffer();
    const h=await dhash(png);if(hashes.some(o=>hamming(o,h)<=6))continue;hashes.push(h);
    const found=await nude.detect(png,{threshold:.4}),naked=found.some(d=>['MALE_GENITALIA_EXPOSED','BUTTOCKS_EXPOSED','ANUS_EXPOSED'].includes(d.label));
    const name=String(++n).padStart(3,'0');fs.writeFileSync(path.join(img,name+'.png'),png);
    fs.writeFileSync(path.join(img,name+'.txt'),trigger+' man'+(naked?', naked':''));
    if(p.why==='alone, no face')noFace++;
    manifest.items.push({file:name+'.png',media_id:p.media_id,source_sha256:sha(bytes),why:p.why,crop,naked,output_sha256:sha(png)});
  }catch(e){console.log('skipped',p.media_id,String(e.message).slice(0,80));}
}
fs.writeFileSync(path.join(out,'manifest.json'),JSON.stringify(manifest,null,1));
console.log(slug,'candidates',picks.length,'written',n,'(approved',manifest.items.filter(i=>i.why.startsWith('approved')).length+', face-verified',manifest.items.filter(i=>i.why.startsWith('face')).length+', alone without face',noFace+')','->',out);
