// Explicit operator approval only (--ack-install). Public pinned artifacts, each checked by size and
// SHA-256 before it is written into %LOCALAPPDATA%\LivingUniverse. Nothing is uploaded or paid.
import {readFile,writeFile,mkdir,rename,rm} from 'node:fs/promises';
import {existsSync,createWriteStream} from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
const plan=JSON.parse(await readFile(new URL('./pose-learning-install-plan.json',import.meta.url),'utf8'));
if(!process.argv.includes('--ack-install'))throw Error('EXPLICIT_MODEL_INSTALL_APPROVAL_REQUIRED');
const base=path.resolve(process.env.LOCALAPPDATA,plan.install_root);
const inside=p=>p.toLowerCase().startsWith(base.toLowerCase()+path.sep);
const exec=promisify(execFile);let total=0;const done=[];
// Windows' own bsdtar reads zip files and drive-letter paths (Git Bash's GNU tar does neither).
const TAR=process.platform==='win32'?path.join(process.env.SystemRoot||'C:\\Windows','System32','tar.exe'):'tar';
const sha256Of=async file=>createHash('sha256').update(await readFile(file)).digest('hex');
for(const file of plan.files){
  const target=path.resolve(base,file.target);if(!inside(target))throw Error('INSTALL_PATH_ESCAPE');
  if(file.unzip?existsSync(path.join(target,'installation.json')):existsSync(target)){console.log('already installed',file.name);continue;}
  await mkdir(file.unzip?path.dirname(target):path.dirname(target),{recursive:true});
  const temp=path.join(base,'downloads',file.name+'.part');await mkdir(path.dirname(temp),{recursive:true});
  let bytes=0,sha='';
  // A finished, verified download from an interrupted run is reused instead of fetched again.
  if(existsSync(temp)&&(await readFile(temp)).length===file.bytes&&await sha256Of(temp)===file.sha256){bytes=file.bytes;sha=file.sha256;}
  else{
  const response=await fetch(file.url,{redirect:'follow',signal:AbortSignal.timeout(900000)});if(!response.ok)throw Error('DOWNLOAD_'+response.status+' '+file.name);
  const hash=createHash('sha256'),out=createWriteStream(temp);
  for await(const chunk of response.body){bytes+=chunk.length;total+=chunk.length;if(bytes>file.bytes||total>plan.maximum_download_bytes)throw Error('DOWNLOAD_TOO_LARGE '+file.name);hash.update(chunk);if(!out.write(chunk))await new Promise(r=>out.once('drain',r));}
  await new Promise((resolve,reject)=>out.end(e=>e?reject(e):resolve()));
  sha=hash.digest('hex');}if(bytes!==file.bytes||sha!==file.sha256){await rm(temp,{force:true});throw Error('CHECKSUM_MISMATCH '+file.name+' '+bytes+' '+sha);}
  if(file.unzip){
    const {stdout}=await exec(TAR,['-tf',temp],{windowsHide:true,maxBuffer:1<<24});
    for(const entry of stdout.trim().split(/\r?\n/)){const s=entry.replaceAll('\\','/');if(s.startsWith('/')||s.split('/').includes('..')||s.includes(':'))throw Error('ARCHIVE_PATH_ESCAPE '+entry);}
    await mkdir(target,{recursive:true});await exec(TAR,['-xf',temp,'-C',target],{windowsHide:true});
    await writeFile(path.join(target,'installation.json'),JSON.stringify({file,installed_at:new Date().toISOString(),sha256:sha},null,1));await rm(temp,{force:true});
  }else await rename(temp,target);
  done.push({name:file.name,bytes,sha256:sha});console.log('installed',file.name,bytes);
}
await writeFile(path.join(base,'pose-learning-installation.json'),JSON.stringify({plan,installed_at:new Date().toISOString(),downloaded_bytes:total,files:done},null,1));
console.log(JSON.stringify({downloaded_bytes:total,paid_usd:0,private_uploads:0}));
