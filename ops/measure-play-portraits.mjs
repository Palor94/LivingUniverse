// Local, read-only catalogue audit. No external API or media writes.
// Measurements in this file are advisory. Only within-character comparisons
// and scalar nearest-neighbour scores leave memory. No embeddings are stored.
import {DatabaseSync} from 'node:sqlite';
import {lstat,realpath,readFile,open,mkdir,writeFile,rename} from 'node:fs/promises';
import {randomUUID,createHash} from 'node:crypto';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createCharacterOrigin} from '../app/character-origin.mjs';
import {spriteReferences} from '../app/sprite-references.mjs';
import {cloudAvailabilityMany} from '../app/duplicates.mjs';
import {createLocalIdentity} from '../app/local-identity.mjs';
import {MIN_FACE_PX,MIN_DET} from '../app/identity-suggest.mjs';
import {referenceCrop} from '../app/reference-crop.mjs';
import {portraitKey,PORTRAIT_METHOD,PORTRAIT_FILE,cropped,soloReference} from '../app/play/portrait-index.mjs';

const round=n=>+n.toFixed(5);
const outfits=new Set(['dressed','shirtless','intimate','underwear','swimwear','nude']);
const expressions=new Set(['alap','mosoly','nevet','flortol','figyel','szomoru','ideges','meglepett']);
export function portraitInventory({one,all,root}){
  const origin=createCharacterOrigin({one,all,root});
  const actors=all(`SELECT c.id,c.name FROM characters c LEFT JOIN character_ui u ON u.character_id=c.id
    WHERE u.merged_into IS NULL AND NOT EXISTS(SELECT 1 FROM character_groups g WHERE g.character_id=c.id)
    ORDER BY c.id`);
  for(const a of actors){
    const revision=one('SELECT id FROM canon WHERE character_id=? ORDER BY rowid DESC LIMIT 1',a.id)?.id??null;
    const refs=origin.allowedReferences(a.id);
    const sprites=spriteReferences(all,a.id).filter(s=>outfits.has(s.outfit)&&expressions.has(s.expression));
    a.revision=revision;
    a.items=[...refs,...sprites].map(ref=>{
      const row=ref.sprite_id?one('SELECT relative_path FROM character_sprites WHERE id=? AND character_id=?',ref.sprite_id,a.id):
        one('SELECT relative_path FROM active_media WHERE id=?',ref.media_id);
      const parts=row?.relative_path?.split(/[\\/]/);
      const file=parts?.length&&!parts.some(s=>!s||s==='..'||s==='.'||s.includes(':'))?path.resolve(root,...parts):null;
      const shared=!ref.sprite_id&&!!one('SELECT 1 FROM depictions WHERE media_id=? AND character_id<>?',ref.media_id,a.id);
      return {key:portraitKey(a.id,revision,ref),file,ref,shared,solo:!ref.sprite_id&&soloReference(one,ref)};
    });
  }
  return actors;
}

async function verifiedBytes(file,root,expected){
  if(!file?.startsWith(root+path.sep)||!/^[a-f0-9]{64}$/.test(expected||''))return;
  let p=root;
  for(const part of path.relative(root,file).split(path.sep)){
    p=path.join(p,part);
    if((await lstat(p)).isSymbolicLink())return;
  }
  if(!(await realpath(file)).startsWith(root+path.sep))return;
  const handle=await open(file,'r');
  try{
    const stat=await handle.stat();
    if(!stat.isFile()||stat.size>20*1024*1024)return;
    const bytes=await handle.readFile();
    if(createHash('sha256').update(bytes).digest('hex')!==expected)return;
    return bytes;
  }finally{await handle.close();}
}
function region(img,crop){
  if(!crop)return img;
  const {x,y,w,h}=referenceCrop(crop);
  const x0=Math.round(x*img.width),y0=Math.round(y*img.height);
  // Match scene-output-worker's local comparison of the approved region.
  const width=Math.min(img.width-x0,Math.round(w*img.width)),height=Math.min(img.height-y0,Math.round(h*img.height));
  if(!width||!height)throw Error('Empty region');
  const data=Buffer.alloc(width*height*3);
  for(let i=0;i<height;i++){
    const start=((y0+i)*img.width+x0)*3;
    img.data.copy(data,i*width*3,start,start+width*3);
  }
  return {width,height,data};
}
export async function inspectPortrait(engine,bytes,crop){
  const img=region(await engine.load(bytes),crop);
  const found=await engine.faces(img);
  const clear=found.filter(f=>f.score>=MIN_DET&&Math.min(f.box[2]-f.box[0],f.box[3]-f.box[1])>=MIN_FACE_PX);
  if(clear.length!==1)return {state:clear.length>1?'multiple':found.length?'weak':'none'};
  const f=clear[0],px=Math.round(Math.min(f.box[2]-f.box[0],f.box[3]-f.box[1]));
  const [le,re,n,lm,rm]=f.kps,x=(le[0]+lm[0])/2,y=(le[1]+lm[1])/2;
  const dx=(re[0]+rm[0])/2-x,dy=(re[1]+rm[1])/2-y;
  const angle=Math.abs(((n[0]-x)*dx+(n[1]-y)*dy)/Math.max(1,dx*dx+dy*dy)-.5);
  const vector=await engine.faceEmbedding(img,f);
  if(!vector.every(Number.isFinite))return {state:'weak'};
  return {state:'clear',px,confidence:round(f.score),side:round(angle),vector};
}

export async function measure(actors,root,{concurrency=2,progress=()=>{}}={}){
  const engine=await createLocalIdentity(undefined,{threads:2});
  const work=actors.flatMap(a=>a.items).sort((a,b)=>priority(a.ref)-priority(b.ref));
  function priority(r){return !r.sprite_id?0:r.expression==='alap'?1:r.outfit==='dressed'?2:3;}
  let done=0;
  const paths=[...new Set(work.map(w=>w.file).filter(Boolean))],availability=new Map();
  for(let i=0;i<paths.length;i+=75)for(const [p,v] of await cloudAvailabilityMany(paths.slice(i,i+75)))availability.set(p,v);
  const cache=new Map();
  async function scan({ref,file}){
    if(availability.get(file)!=='local')return {state:'offline'};
    try{
      const data=await verifiedBytes(file,root,ref.sha256);
      if(!data)return {state:'unverified'};
      const key=JSON.stringify([ref.sha256,ref.crop||null]);
      if(!cache.has(key))cache.set(key,inspectPortrait(engine,data,ref.crop));
      return await cache.get(key);
    }catch{return {state:'unavailable'};}
  }
  const iterator=work.values();
  async function worker(){
    for(const entry of iterator){
      entry.reading=await scan(entry);
      done++;if(done%50===0||done===work.length)progress(done,work.length,cache.size);
    }
  }
  await Promise.all(Array.from({length:concurrency},worker));
  const bases=actors.flatMap(a=>a.items.filter(i=>i.reading.vector&&i.ref.role==='face'&&(!i.shared||cropped(i.ref))).map(i=>({id:a.id,item:i})));
  const entries={};
  for(const a of actors){
    const anchors=a.items.filter(i=>i.reading.vector&&(!i.ref.sprite_id||i.ref.expression==='alap'||i.ref.outfit==='dressed'));
    for(const i of a.items){
      const {vector,...summary}=i.reading;
      const record=entries[i.key]=summary;
      if(!vector)continue;
      let other=-1;
      for(const b of bases)if(b.id!==a.id)other=Math.max(other,engine.cosine(vector,b.item.reading.vector));
      if(other>-1)record.other=round(other);
      record.scores={};
      for(const j of anchors)if(i!==j&&i.ref.sha256!==j.ref.sha256){
        record.scores[j.key]=round(engine.cosine(vector,j.reading.vector));
      }
    }
  }
  return {method:PORTRAIT_METHOD,created_at:new Date().toISOString(),entries};
}
export const defaultRoot=fileURLToPath(new URL('../',import.meta.url));
export function readInventory(root,dataDir){
  const db=new DatabaseSync(path.join(dataDir,'universe.sqlite'),{readOnly:true});
  try{
    db.exec('PRAGMA query_only=ON;PRAGMA temp_store=MEMORY;PRAGMA busy_timeout=1000;BEGIN');
    const one=(s,...a)=>db.prepare(s).get(...a),all=(s,...a)=>db.prepare(s).all(...a);
    return portraitInventory({one,all,root});
  }finally{db.close();}
}

if(import.meta.main){
  const root=await realpath(defaultRoot);
  const dataDir=await realpath(path.join(process.env.LOCALAPPDATA,'LivingUniverse','desktop-catalogue'));
  const start=Date.now(),actors=readInventory(root,dataDir);
  console.log(actors.length,'characters',actors.flatMap(a=>a.items).length,'inputs');
  const result=await measure(actors,root,{concurrency:3,progress:(done,total,unique)=>console.log(done,total,unique,Math.round((Date.now()-start)/1000))});
  const counts={};
  for(const entry of Object.values(result.entries))counts[entry.state]=(counts[entry.state]||0)+1;
  console.log(counts);
  const folder=path.join(dataDir,'portrait-audit');
  await mkdir(folder,{recursive:true});
  if(await realpath(folder)!==folder)throw Error('Invalid audit directory');
  const pending=path.join(folder,randomUUID()+'.tmp');
  await writeFile(pending,JSON.stringify(result),{flag:'wx'});
  await rename(pending,path.join(folder,PORTRAIT_FILE));
}
