import {spawn} from 'node:child_process';
import {readFile,lstat} from 'node:fs/promises';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {createServer} from 'node:net';
import {setTimeout as delay} from 'node:timers/promises';
import {gpuSshArgs,recordedGpu} from '../ops/vast-gpu.mjs';

const problem=(message,status=503)=>Object.assign(new Error(message),{status});
const running=i=>i.actual_status==='running'&&i.intended_status==='running';

// The desktop review folder contains only the exported gallery and its numbered plates.
// Never serve a path supplied by a model, catalogue entry or browser.
export async function gpuGalleryFile(name,root=path.join(process.env.LOCALAPPDATA||'','LivingUniverse','gpu','review')){
  if(!path.isAbsolute(root)||!(name==='index.html'||/^[a-f0-9]{64}\.(png|jpg)$/.test(name)))return null;
  const file=path.join(root,name);
  try{
    if(!(await lstat(root)).isDirectory()||!(await lstat(file)).isFile())return null;
    const data=await readFile(file);
    if(name!=='index.html'&&createHash('sha256').update(data).digest('hex')!==name.slice(0,64))return null;
    return {data,type:name==='index.html'?'text/html; charset=utf-8':name.endsWith('.png')?'image/png':'image/jpeg'};
  }catch(e){if(e.code==='ENOENT')return null;throw e;}
}

// Start the already installed service after a cold boot. The foreground cat ties the
// forward to the parent process's stdin, including when Windows stops the catalogue.
const serviceCommand=[
  'cd /workspace || exit 1',
  'if pgrep -f "^[^ ]*(python|accelerate|torchrun)[^ ]* .*(train_network|cache_latents|cache_text_encoder_outputs)[.]py|^bash (pipeline|train)[.]sh( |$)" >/dev/null; then echo LU_TRAINING; exit 1; fi',
  'if ! curl -sS -o /dev/null --max-time 3 http://127.0.0.1:8188/ && ! pgrep -f "^python[^ ]* .*ComfyUI/main.py" >/dev/null; then',
  '  nohup flock -n /tmp/lu-comfyui.lock python ComfyUI/main.py --listen 127.0.0.1 --port 8188 >>comfy.log 2>&1 </dev/null &',
  'fi',
  'echo LU_FORWARD_READY',
  'exec cat >/dev/null'
].join('\n');

async function availablePort(){
  const socket=createServer();
  await new Promise((resolve,reject)=>socket.once('error',reject).listen(0,'127.0.0.1',resolve));
  const {port}=socket.address();
  await new Promise(resolve=>socket.close(resolve));
  return port;
}

async function stats(url){
  const response=await fetch(url+'/system_stats',{redirect:'error',signal:AbortSignal.timeout(2500)});
  if(!response.ok)throw Error();
  const {system,devices}=await response.json();
  if(typeof system?.comfyui_version!=='string'||!Array.isArray(devices))throw Error();
  const gpu=devices.find(device=>device.type==='cuda');
  return {version:system.comfyui_version,device:gpu?.name??null};
}

async function openForward(instance){
  if(!/^[a-z0-9.-]+$/i.test(instance.ssh_host??'')||!Number.isInteger(instance.ssh_port)||instance.ssh_port<1||instance.ssh_port>65535)
    throw problem('A szolgáltató még nem adott elérhető SSH-címet.');
  const port=await availablePort(),url='http://127.0.0.1:'+port;
  const child=spawn('ssh',[...gpuSshArgs(instance),'-T','-o','ExitOnForwardFailure=yes','-L',
    '127.0.0.1:'+port+':127.0.0.1:8188','root@'+instance.ssh_host,serviceCommand],
    {stdio:['pipe','pipe','ignore'],windowsHide:true});
  let alive=true;
  const closed=new Promise((_,reject)=>{
    const end=()=>{alive=false;reject(problem('Megszakadt az SSH-kapcsolat. Ellenőrizd a szerver állapotát és az SSH-kulcsot.'));};
    child.once('error',end);
    child.once('exit',end);
  });
  const close=()=>{child.stdin.destroy();child.kill();};
  let timer;
  try{
    await Promise.race([closed,new Promise((resolve,reject)=>{
      timer=setTimeout(()=>reject(problem('Az SSH-kapcsolat időtúllépés miatt megszakadt.')),20000);
      let output='';
      child.stdout.on('data',chunk=>{
        output=(output+chunk).slice(-200);
        if(output.includes('LU_TRAINING'))reject(problem('A GPU éppen tanítást végez. Várd meg a végét.',409));
        if(output.includes('LU_FORWARD_READY'))resolve();
      });
    })]);
    // ExitOnForwardFailure plus the remote marker proves this child owns the port.
    for(let n=0;n<35;n++){
      if(!alive)throw problem('Megszakadt az SSH-kapcsolat.');
      const info=await stats(url).catch(()=>null);
      if(info&&alive)return {url,info,alive:()=>alive,close};
      await delay(800);
    }
    throw problem('Az SSH-kapcsolat létrejött, de a ComfyUI még nem válaszol.');
  }catch(error){close();throw error;}
  finally{clearTimeout(timer);}
}

export function privateGpuAccess({lookup=recordedGpu,forward=openForward,probe=stats}={}){
  let active,pending,closed=false;
  async function instance(){
    try{return await lookup();}
    catch{throw problem('A mentett Vast.ai-szerver állapota nem olvasható. Ellenőrizd a helyi hozzáférést.');}
  }
  const target=i=>[i.id,i.ssh_host,i.ssh_port].join('/');
  function discard(){active?.close();active=null;}
  function reconcile(i){
    if(active&&(!running(i)||active.target!==target(i)||!active.alive()))discard();
  }
  async function current(i){
    reconcile(i);
    const tunnel=active;
    if(!tunnel)return null;
    const info=await probe(tunnel.url).catch(()=>null);
    if(active!==tunnel)return null;
    if(!info||!tunnel.alive()){discard();return null;}
    return {url:tunnel.url,...info};
  }
  async function status(){
    const i=await instance();
    return {state:i.actual_status,intended:i.intended_status,gpu:i.gpu_name,rate:i.dph_total,
      connectable:running(i),connection:await current(i)};
  }
  async function connect(){
    const i=await instance();
    const existing=await current(i);
    if(closed||!running(i))throw problem('A szerver jelenleg nem fogad kapcsolatot.',409);
    if(existing)return existing;
    const tunnel=await forward(i);
    if(closed){tunnel.close();throw problem('Az alkalmazás leáll.');}
    active={...tunnel,target:target(i)};
    return {url:active.url,...active.info};
  }
  return {status,connect:()=>pending??=(connect().finally(()=>{pending=null;})),close(){closed=true;discard();}};
}
