import {createHash} from 'node:crypto';
import {constants,promises as fs} from 'node:fs';
import path from 'node:path';
import {referenceImage} from '../mcp/images.mjs';
import {cloudAvailability,cloudAvailabilityMany} from './duplicates.mjs';
import {GenerationError} from './image-providers.mjs';
import {validateMedia} from './media-imports.mjs';
import {referenceCrop} from './reference-crop.mjs';
import {imageDecoderPool} from './windows-image-decoder.mjs';

const limit=20*1024*1024;
const fail=(code,message,status=409)=>{throw new GenerationError(code,message,status);};

// Keep one idle PowerShell process briefly between handoffs, never its results.
// A dedicated queue keeps the 10 s availability timeout independent of decoding.
const attributeWorker=imageDecoderPool({workers:1,idle:3000,timeout:10000,unrefIdle:true,
  workerScript:new URL('./generation-availability-worker.ps1',import.meta.url)});
export async function referenceAvailabilityMany(files,read=attributeWorker){
  let flags;
  try{({flags}=await read({paths:files}));}catch{/* Unknown availability blocks all content reads. */}
  if(!Array.isArray(flags)||flags.length!==files.length)flags=[];
  return new Map(files.map((file,i)=>{
    const bits=flags[i];
    return [file,!Number.isInteger(bits)||bits<0||bits>0xffffffff?'unknown':(bits&0x441000)?'online':'local'];
  }));
}
const defaultAvailabilityMany=process.platform==='win32'?referenceAvailabilityMany:cloudAvailabilityMany;

// Each validation takes a fresh snapshot of OneDrive availability and reads the
// original bytes. Only deterministic decoding and approved crops can be reused.
export function generationInputs({root,lookup,decodeImage,cropImage=referenceImage,
  availability=cloudAvailability,availabilityMany=availability===cloudAvailability?defaultAvailabilityMany:null}){
  // Keep at most one recent order in RAM. The database enforces unique request
  // keys. A different order evicts the cache and providers get their own bytes.
  let recent;
  function forget(key){
    if(recent&&recent.key===key){clearTimeout(recent.timer);recent=null;}
  }
  function cacheFor(key){
    if(!key)return null;
    if(recent?.key!==key){
      forget(recent?.key);
      recent={key,entries:new Map(),size:0,timer:setTimeout(()=>forget(key),300000).unref()};
    }
    return recent;
  }
  function location(item){
    const name=lookup(item)?.relative_path;
    if(!name||typeof name!=='string'||path.isAbsolute(name)||path.win32.isAbsolute(name)||/[\x00:]/.test(name))
      fail('REFERENCE_UNAVAILABLE','An approved reference has no safe active original.');
    const parts=name.split(/[\\/]/);
    if(parts.some(p=>!p||p.startsWith('.'))||['app','mcp','docs','tests','backups','node_modules'].includes(parts[0].toLowerCase()))
      fail('UNSAFE_REFERENCE','Reference storage is not permitted.',403);
    return {file:path.join(root,...parts),parts};
  }
  async function checkPath({parts},realRoot){
    let file=root;
    for(const part of parts){
      file=path.join(file,part);
      const stat=await fs.lstat(file).catch(()=>null);
      if(!stat||stat.isSymbolicLink())fail('REFERENCE_UNAVAILABLE','Reference paths must be available without symbolic links.');
    }
    const relative=path.relative(realRoot,await fs.realpath(file));
    if(!relative||relative==='..'||relative.startsWith('..'+path.sep)||path.isAbsolute(relative))
      fail('UNSAFE_REFERENCE','Reference storage escaped the media root.',403);
  }
  function stillActive(item){
    if(location(item).file!==item.file)fail('REFERENCE_UNAVAILABLE','The selected reference moved during validation.');
  }
  async function load(item,cache,realRoot){
    // The Windows query may have taken a while. A replaced parent directory
    // or a relinked catalogue entry must not direct reads outside the root.
    await checkPath(item,realRoot);
    stillActive(item);
    const {file,character_id,revision_id,ref}=item;
    const handle=await fs.open(file,constants.O_RDONLY|(constants.O_NOFOLLOW||0));
    let bytes;
    try{
      const stat=await handle.stat();
      if(!stat.isFile()||stat.size>limit)fail('REFERENCE_LIMIT','Each reference must be a regular image up to 20 MiB.',400);
      bytes=await handle.readFile();
    }finally{await handle.close();}
    if(bytes.length>limit||createHash('sha256').update(bytes).digest('hex')!==ref.sha256)
      fail('REFERENCE_CHANGED','Reference bytes differ from approved canon. No generation was sent.');
    const crop=referenceCrop(ref.crop);
    const id=JSON.stringify([character_id,revision_id,ref.media_id,ref.reference_id,ref.sprite_id,ref.role,ref.sha256,crop]);
    const hit=cache?.entries.get(id);
    if(hit)return {bytes:hit.crop?Buffer.from(hit.crop):bytes,contentType:hit.contentType};
    // Both operations use the same validated System.Drawing decoder. For a
    // crop, the actual outgoing JPEG is also the proof of decoding. Avoid
    // sending the original through PowerShell twice to discard a thumbnail.
    // Keep separately configured validators and converters independent.
    const singlePass=crop&&decodeImage===undefined&&cropImage===referenceImage;
    const type=await validateMedia(bytes,{decodeImage:singlePass?source=>referenceImage(source,crop):decodeImage});
    if(type.kind!=='image')fail('REFERENCE_FORMAT','Only approved PNG/JPEG reference originals are supported.',400);
    let contentType=type.contentType;
    if(crop){
      const image=singlePass?type.preview:await cropImage(bytes,crop);
      bytes=Buffer.from(image.data,'base64');contentType=image.mimeType;
    }
    const cost=crop?bytes.length:0;
    if(cache&&cache.entries.size<16&&cache.size+cost<=limit){
      cache.entries.set(id,{contentType,crop:crop?Buffer.from(bytes):null});
      cache.size+=cost;
    }
    return {bytes,contentType};
  }
  async function read(items,requestKey){
    if(!items.length)return [];
    const realRoot=await fs.realpath(root),inputs=items.map(item=>({...item,...location(item)}));
    for(const item of inputs)await checkPath(item,realRoot);
    const files=[...new Set(inputs.map(item=>item.file))];
    const states=availabilityMany?await availabilityMany(files):new Map();
    for(const file of files){
      const status=availabilityMany?states.get(file):await availability(file);
      if(status!=='local')fail('REFERENCE_OFFLINE','Make the selected reference available locally before preparing generation.');
    }
    const cache=cacheFor(requestKey),references=[];
    let total=0;
    // Two slots match the laptop's decoder pool. Preserve manifest order and
    // wait for both reads to finish even if the other one fails.
    for(let i=0;i<inputs.length;i+=2){
      const pair=await Promise.allSettled(inputs.slice(i,i+2).map(item=>load(item,cache,realRoot)));
      for(const result of pair){
        if(result.status==='rejected')throw result.reason;
        total+=result.value.bytes.length;
        if(total>limit)fail('REFERENCE_LIMIT','Combined reference originals must be at most 20 MiB.',400);
        references.push(result.value);
      }
    }
    for(const item of inputs)stillActive(item);
    return references;
  }
  return {read,forget};
}
