// Owner-requested local caption/tag models. Public downloads only; no media upload.
import path from 'node:path';
import {promises as fs,createReadStream} from 'node:fs';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';

export const MODEL_ROOT=path.join(process.env.LOCALAPPDATA||'', 'LivingUniverse','vision-caption-local');
export const JOY_REVISION='ac4397064c13d6695566ed8e01ffaefe09b0d29e';
export const WD_REVISION='b25b82a03f7282e41aa2f257a52c7583b710bd1c';
const joyRepo='cinnabrad/llama-joycaption-beta-one-hf-llava-mmproj-gguf';
const wdRepo='SmilingWolf/wd-eva02-large-tagger-v3';
const hf=(repo,rev,file)=>`https://huggingface.co/${repo}/resolve/${rev}/${file}`;
export const ARTIFACTS=[
 {file:'wd/model.onnx',bytes:1260435999,sha256:'9e768793060c7939b277ccb382783e8670e8a042d29d77aa736be0c8cc898bfc',url:hf(wdRepo,WD_REVISION,'model.onnx')},
 {file:'wd/selected_tags.csv',bytes:308468,sha256:'298633d94d0031d2081c0893f29c82eab7f0df00b08483ba8f29d1e979441217',url:hf(wdRepo,WD_REVISION,'selected_tags.csv')},
 {file:'koboldcpp-nocuda.exe',bytes:93204495,sha256:'eb2bf8f8ef81745592c8a3d6032676871ffe708e17c6cd3e6698484b8605c5f4',url:'https://github.com/LostRuins/koboldcpp/releases/download/v1.125.1/koboldcpp-nocuda.exe'},
 {file:'joy/model-q4_k_m.gguf',bytes:4920735936,sha256:'e8ae55dd07e61d541ab741d6ed63e7810192cea65d7ef8cda69b2a99fb06dc15',url:hf(joyRepo,JOY_REVISION,'Llama-Joycaption-Beta-One-Hf-Llava-Q4_K_M.gguf')},
 {file:'joy/mmproj-f16.gguf',bytes:877771808,sha256:'94002cb5c354c7c9e538e64f37d593db9eceeca2e94573bae6cd3b2bd8bb1952',url:hf(joyRepo,JOY_REVISION,'llama-joycaption-beta-one-llava-mmproj-model-f16.gguf')}
];
export async function hashFile(file){const h=createHash('sha256');for await(const c of createReadStream(file))h.update(c);return h.digest('hex');}
export function externalRoot(root=MODEL_ROOT){const resolved=path.resolve(root);if(!path.isAbsolute(root)||resolved.toLowerCase().includes('onedrive'))throw Error('LOCAL_RUNTIME_OUTSIDE_ONEDRIVE_REQUIRED');return resolved;}
export async function installModels(root=MODEL_ROOT){
 root=externalRoot(root);await fs.mkdir(root,{recursive:true});
 const ledgerFile=path.join(root,'installation.json');let ledger;
 try{ledger=JSON.parse(await fs.readFile(ledgerFile,'utf8'));}catch(e){if(e.code!=='ENOENT')throw e;ledger={schema:1,created_at:new Date().toISOString(),artifacts:{}};}
 const save=()=>fs.writeFile(ledgerFile,JSON.stringify(ledger,null,2));
 for(const a of ARTIFACTS){
  const target=path.join(root,a.file);await fs.mkdir(path.dirname(target),{recursive:true});
  try{const s=await fs.stat(target);if(s.size!==a.bytes||await hashFile(target)!==a.sha256)throw Error('EXISTING_MODEL_HASH_MISMATCH');console.log(JSON.stringify({file:a.file,status:'verified_existing'}));continue;}catch(e){if(e.code!=='ENOENT')throw e;}
  // Do not conceal/retry failed downloads. A later explicit install resumes a public transfer.
  const part=target+'.part';let offset=0;try{offset=(await fs.stat(part)).size;}catch(e){if(e.code!=='ENOENT')throw e;}
  if(offset>a.bytes)throw Error('PARTIAL_MODEL_TOO_LARGE');
  ledger.artifacts[a.file]={...a,status:'downloading',downloaded_bytes:offset};await save();
  if(offset<a.bytes){
   const res=await fetch(a.url,{headers:offset?{Range:`bytes=${offset}-`}:{},signal:AbortSignal.timeout(3600000)});
   if(!res.ok||offset&&res.status!==206)throw Error('MODEL_DOWNLOAD_HTTP_'+res.status);
   if(offset&&!res.headers.get('content-range')?.startsWith(`bytes ${offset}-`))throw Error('MODEL_RANGE_MISMATCH');
   const h=await fs.open(part,offset?'a':'wx');let last=Date.now();
   try{for await(const chunk of res.body){if(offset+chunk.length>a.bytes)throw Error('MODEL_SIZE_EXCEEDED');await h.writeFile(chunk);offset+=chunk.length;if(Date.now()-last>15000){ledger.artifacts[a.file].downloaded_bytes=offset;await save();console.log(JSON.stringify({file:a.file,bytes:offset,total:a.bytes}));last=Date.now();}}}finally{await h.close();}
  }
  if(offset!==a.bytes||await hashFile(part)!==a.sha256)throw Error('MODEL_DOWNLOAD_HASH_MISMATCH');
  // Hard-link is an atomic no-overwrite publication on this local disk.
  await fs.link(part,target);await fs.unlink(part);
  ledger.artifacts[a.file]={...a,status:'verified',downloaded_bytes:offset};await save();
  console.log(JSON.stringify({file:a.file,status:'verified',bytes:offset}));
 }
 ledger.status='installed';ledger.finished_at=new Date().toISOString();await save();return ledger;
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 if(process.argv.length!==3||process.argv[2]!=='--install')throw Error('USE_EXPLICIT_INSTALL');
 installModels().catch(e=>{console.error(e.message);process.exitCode=1;});
}
