// Private, single-purpose Play stills. No catalogue/canon writes, sprite
// selection, general media picker, provider access or HTTP upload route.
import fs from 'node:fs/promises';
import {constants} from 'node:fs';
import {createHash} from 'node:crypto';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {validateMedia} from './media-imports.mjs';
import {featuredIds,featuredKey} from './public/play-featured-cast.js';

const actors=new Map(featuredIds.map(id=>[featuredKey(id),id]));
const endpoint='/api/play/featured-photos';
const project=fileURLToPath(new URL('../',import.meta.url));
const maxImage=20*1024*1024,maxRecord=128*1024;
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const validHash=s=>typeof s==='string'&&/^[a-f0-9]{64}$/i.test(s);
const within=(dir,child)=>{
  const rel=path.relative(dir,child);
  return rel!=='..'&&!rel.startsWith('..'+path.sep)&&!path.isAbsolute(rel);
};

async function storage(dataDir,create=false){
  const dir=await fs.realpath(dataDir);
  const excluded=[project,process.env.OneDrive,process.env.OneDriveConsumer,process.env.OneDriveCommercial].filter(Boolean);
  if(excluded.some(base=>within(base,dir))||dir.split(path.sep).some(s=>/^OneDrive(?: - |$)/i.test(s))){
    throw Error('Project photos need a local catalogue outside the project and OneDrive.');
  }
  const root=path.join(dir,'featured-photos');
  if(create)await fs.mkdir(root,{mode:0o700}).catch(e=>{if(e.code!=='EEXIST')throw e;});
  if(!(await fs.lstat(root)).isDirectory()||path.relative(root,await fs.realpath(root)))throw Error('Unsafe project photo directory.');
  return root;
}

async function readFile(file,limit){
  const stat=await fs.lstat(file);
  if(!stat.isFile()||stat.size<1||stat.size>limit)throw Error('Expected a bounded regular file.');
  const handle=await fs.open(file,constants.O_RDONLY|constants.O_NOFOLLOW);
  try{
    const check=await handle.stat();
    if(check.ino!==stat.ino||check.dev!==stat.dev||check.size!==stat.size)throw Error('Project file changed.');
    const bytes=await handle.readFile();
    if(bytes.length!==check.size)throw Error('Project file changed.');
    return bytes;
  }finally{await handle.close();}
}

function validSources(provenance,id,outputHash){
  const refs=provenance?.references;
  return typeof provenance?.provider==='string'&&provenance.provider.trim()&&
    Array.isArray(refs)&&refs.length>0&&refs.every(ref=>ref?.character_id===id&&
      validHash(ref.sha256)&&ref.sha256.toLowerCase()!==outputHash);
}

// For a trusted local importer that has already verified the reference
// selection. Hashes document the exact inputs, not an approval or a likeness score.
export async function importFeaturedPhoto({dataDir,key,character_id,file,sha256,provenance,decodeImage}){
  if(!actors.has(key)||actors.get(key)!==character_id)throw Error('Unknown or mismatched project actor.');
  if(!validHash(sha256))throw Error('An expected output SHA-256 is required.');
  sha256=sha256.toLowerCase();
  const source=structuredClone(provenance);
  if(!validSources(source,character_id,sha256))throw Error('Supply the provider and actor-bound reference hashes, distinct from the output.');
  const bytes=await readFile(file,maxImage);
  if(hash(bytes)!==sha256)throw Error('Project photo SHA-256 mismatch.');
  const media=await validateMedia(bytes,{generated:true,decodeImage});
  if(media.kind!=='image')throw Error('Expected a JPEG or PNG project photo.');
  const record={v:1,key,character_id,sha256,size:bytes.length,content_type:media.contentType,
    width:media.width,height:media.height,imported_at:new Date().toISOString(),provenance:source};
  const json=JSON.stringify(record);
  if(Buffer.byteLength(json)>maxRecord)throw Error('Project provenance exceeds 128 KiB.');
  const root=await storage(dataDir,true);
  // Both slots are exclusive. Reusing an output for a different actor or
  // replacing a prior actor's photo must fail, even with concurrent imports.
  const asset=path.join(root,sha256+'.'+media.extension);
  const exclusive={flag:'wx',mode:0o600};
  await fs.writeFile(asset,bytes,exclusive);
  try{
    if(hash(await readFile(asset,maxImage))!==sha256)throw Error('Stored photo verification failed.');
    // The actor record is the last step. Unpublished files cannot be served.
    await fs.writeFile(path.join(root,character_id+'.json'),json,exclusive);
  }catch(error){
    await fs.unlink(asset);
    throw error;
  }
  return record;
}

export function installFeaturedPhotos({dataDir}){
  // Keep the presence check inexpensive. Every actual delivery still
  // verifies the bytes before sending them. No image data is cached here.
  const verified=new Map();
  async function photo(root,key,presenceOnly=false){
    const id=actors.get(key);
    if(!id||!root)return null;
    try{
      const m=JSON.parse(await readFile(path.join(root,id+'.json'),maxRecord));
      const ext=m.content_type==='image/png'?'png':m.content_type==='image/jpeg'?'jpg':null;
      if(!ext||m.v!==1||m.key!==key||m.character_id!==id||!validHash(m.sha256)
        ||!validSources(m.provenance,id,m.sha256))return null;
      const file=path.join(root,m.sha256+'.'+ext);
      const stat=await fs.lstat(file,{bigint:true});
      if(!stat.isFile()||Number(stat.size)!==m.size)return null;
      const stamp=[m.sha256,ext,stat.ino,stat.ctimeNs,stat.mtimeNs,stat.size].join(':');
      if(presenceOnly&&verified.get(id)===stamp)return true;
      const bytes=await readFile(file,maxImage);
      if(hash(bytes)!==m.sha256)return null;
      verified.set(id,stamp);
      return presenceOnly?true:{bytes,type:m.content_type};
    }catch{return null;}
  }
  async function handle({p,req,res,json}){
    if(p!==endpoint&&!p.startsWith(endpoint+'/'))return false;
    const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Cross-Origin-Resource-Policy':'same-origin'};
    if(req.method!=='GET'&&req.method!=='HEAD'){
      res.writeHead(405,{...headers,Allow:'GET, HEAD'});res.end();return true;
    }
    const root=await storage(dataDir).catch(()=>null);
    if(p===endpoint&&req.method==='GET'){
      const keys=[];
      if(root)for(const key of actors.keys())if(await photo(root,key,true))keys.push(key);
      json({keys});
      return true;
    }
    const item=await photo(root,p.slice(endpoint.length+1));
    if(!item){res.writeHead(404,headers);res.end();return true;}
    res.writeHead(200,{...headers,'Content-Type':item.type,'Content-Length':item.bytes.length});
    res.end(req.method==='HEAD'?undefined:item.bytes);
    return true;
  }
  return {handle};
}
