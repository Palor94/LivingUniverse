// Vast.ai helper for the private GPU pilot (docs/PRIVATE_GPU_PILOT.md). The API key is read from the
// owner's DPAPI-encrypted file only in memory and is never printed. Read-only by default:
//   node ops/vast-gpu.mjs --account      credit only (no other account details are printed)
//   node ops/vast-gpu.mjs --offers       verified on-demand RTX 4090/5090 offers, cheapest first
// Starting, stopping or deleting a server is a separate, owner-approved step.
import path from 'node:path';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
const exec=promisify(execFile),args=process.argv.slice(2);
const isCli=process.argv[1]&&pathToFileURL(path.resolve(process.argv[1])).href===import.meta.url;
async function apiKey(){
  const keyFile=path.join(process.env.LOCALAPPDATA,'LivingUniverse','desktop-catalogue','vast-key.dpapi');
  // Use Windows PowerShell's own DPAPI module even when the parent runs PowerShell 7.
  const script=`$ErrorActionPreference='Stop';Import-Module (Join-Path $PSHOME 'Modules/Microsoft.PowerShell.Security/Microsoft.PowerShell.Security.psd1');$s=Get-Content -LiteralPath '${keyFile.replace(/'/g,"''")}' | ConvertTo-SecureString;$b=[Runtime.InteropServices.Marshal]::SecureStringToBSTR($s);try{[Runtime.InteropServices.Marshal]::PtrToStringBSTR($b)}finally{[Runtime.InteropServices.Marshal]::ZeroFreeBSTR($b)}`;
  try{
    const {stdout}=await exec('powershell.exe',['-NoProfile','-NonInteractive','-Command',script],{windowsHide:true,timeout:10000});
    const key=stdout.trim();
    if(key.length>=16&&!/\s/.test(key))return key;
  }catch{}
  throw Error('The saved Vast key could not be read with this Windows account.');
}
export async function vast(route,{method='GET',body}={}){
  // Routes starting with /v1/ use the newer API version (v0 /instances/ answers 410 deprecated).
  const response=await fetch('https://console.vast.ai/api'+(route.startsWith('/v1/')?route:'/v0'+route),{method,redirect:'error',signal:AbortSignal.timeout(60000),
    headers:{Authorization:'Bearer '+await apiKey(),'Content-Type':'application/json',Accept:'application/json'},...(body?{body:JSON.stringify(body)}:{})});
  const text=await response.text();let data;try{data=JSON.parse(text);}catch{data={raw:text.slice(0,300)};}
  if(!response.ok)throw Error('Vast API '+response.status+': '+JSON.stringify(data).slice(0,300));
  return data;
}
export async function recordedGpu(){
  const file=path.join(process.env.LOCALAPPDATA,'LivingUniverse','gpu','instance.json');
  const {id}=JSON.parse(await readFile(file,'utf8'));
  if(!Number.isSafeInteger(id)||id<1)throw Error('No server recorded.');
  const result=await vast('/v1/instances/');
  const instance=result.instances?.find(item=>item.id===id);
  if(!instance)throw Error('The saved GPU server is missing from this account.');
  return instance;
}

export function gpuSshArgs(instance){
  const keys=path.join(process.env.LOCALAPPDATA,'LivingUniverse','keys');
  return ['-i',path.join(keys,'vast_ed25519'),'-p',String(instance.ssh_port),'-o','BatchMode=yes',
    '-o','IdentitiesOnly=yes','-o','StrictHostKeyChecking=accept-new','-o','UserKnownHostsFile='+path.join(keys,'known_hosts'),
    '-o','ServerAliveInterval=15','-o','ServerAliveCountMax=2','-o','ConnectTimeout=12'];
}

if(isCli&&args.includes('--account')){
  const me=await vast('/users/current/');
  console.log(JSON.stringify({credit_usd:me.credit??null,balance:me.balance??null,can_pay:me.can_pay??null}));
}
if(isCli&&args.includes('--offers')){
  const query={gpu_name:{in:['RTX 4090','RTX 5090']},num_gpus:{eq:1},verified:{eq:true},rentable:{eq:true},rented:{eq:false},
    reliability2:{gte:.98},disk_space:{gte:80},inet_down:{gte:200},cuda_max_good:{gte:12.4},type:'on-demand',order:[['dph_total','asc']],limit:40};
  const data=await vast('/bundles/',{method:'POST',body:query});
  const rows=(data.offers||[]).map(o=>({id:o.id,gpu:o.gpu_name,vram_gb:Math.round((o.gpu_ram||0)/1024),usd_hour:+(o.dph_total||0).toFixed(3),
    datacenter:!!(o.hosting_type===1||o.datacenter||o.is_datacenter),reliability:+(o.reliability2||o.reliability||0).toFixed(3),
    country:(o.geolocation||'').slice(-2),disk_gb:Math.round(o.disk_space||0),down_mbps:Math.round(o.inet_down||0),storage_usd_gb_month:o.storage_cost!=null?+o.storage_cost.toFixed(3):null}));
  console.log('offers',rows.length);for(const r of rows.slice(0,25))console.log(JSON.stringify(r));
}
