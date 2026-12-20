import path from 'node:path';
import {realpath,lstat,readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {CatalogueError} from './catalogue.mjs';
const invalid=message=>{throw new CatalogueError('INVALID_ARGUMENT',message);};
async function workFile(directory,value,output=false){
  if(typeof value!=='string'||!value||value.includes('\0'))invalid('Expected a Sogni workspace filename.');
  const file=path.resolve(directory,value),rel=path.relative(directory,file);
  if(!rel||rel.startsWith('..')||path.isAbsolute(rel)||rel.includes(':')||path.basename(rel)!==rel)invalid('Choose a file directly in the Sogni media workspace.');
  const root=await realpath(directory);
  let stat;
  try{stat=await lstat(file);}catch(e){if(!output||e.code!=='ENOENT')invalid('The selected Sogni file is unavailable.');}
  if(stat&&(!stat.isFile()||stat.isSymbolicLink()||path.relative(root,await realpath(file))!==rel))invalid('Choose a regular Sogni workspace file.');
  return file;
}
export async function bindMediaPaths(directory,args){
  const keys=['ref','ref_end','ref_audio','ref_video','input','image','video','voice_clip','voice_reference','image_markup_url','audio_path','bed_audio','context_images','reference_images','reference_audios','reference_videos','clips','output','output_path','append_to_path'];
  for(const key of keys){
    if(args[key]==null)continue;
    const output=['output','output_path'].includes(key);
    args[key]=Array.isArray(args[key])?await Promise.all(args[key].map(v=>workFile(directory,v))):await workFile(directory,args[key],output);
  }
  for(const frame of args.keyframes||[])frame.image=await workFile(directory,frame.image);
}
export async function saveImage(directory,args,call){
  const file=await workFile(directory,args.filename),size=(await lstat(file)).size;
  if(!size||size>20971520)invalid('Select a JPEG or PNG up to 20 MiB.');
  const bytes=await readFile(file);
  const mime=bytes.subarray(0,8).equals(Buffer.from('89504e470d0a1a0a','hex'))?'image/png':bytes[0]===255&&bytes[1]===216?'image/jpeg':null;
  if(!mime)invalid('Select a JPEG or PNG.');
  const sha256=createHash('sha256').update(bytes).digest('hex');
  const run=async(n,a)=>(await call(n,a)).data;
  const pending=await run('begin_media_import',{request_key:args.request_key,character_ids:args.character_ids,provenance:{provider:'Sogni',...(args.generation_id?{generation_id:args.generation_id}:{})}});
  const upload=await run('begin_media_upload',{import_id:pending.import_id,slot_key:'sogni_'+sha256,filename:path.basename(file),content_type:mime,size_bytes:bytes.length,sha256});
  for(let i=upload.received_bytes;i<bytes.length;i+=262144)await run('upload_media_chunk',{upload_id:upload.upload_id,offset:i,data_base64:bytes.subarray(i,i+262144).toString('base64')});
  const result=await run('finalize_media_upload',{upload_id:upload.upload_id});
  if(result.receipt?.sha256!==sha256||!result.receipt?.media_id)throw new CatalogueError('IMPORT_UNVERIFIED','Check the catalogue import receipt before retrying.');
  return {data:result};
}
