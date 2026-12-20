// Private GPU server control (owner 2026-12-03: RTX PRO 6000, "auto start and stop, yeah but keep the
// stopped server"). Uses ops/vast-gpu.mjs for the API key (DPAPI, in memory only) and the local SSH key
// %LOCALAPPDATA%\LivingUniverse\keys\vast_ed25519 (its public half is on the owner's Vast account).
//   node ops/gpu-server.mjs create <offerId> [--disk 100]   rent it (billing starts)
//   node ops/gpu-server.mjs status | wait | start | stop      stop keeps the disk; nothing here deletes
//   node ops/gpu-server.mjs ssh "<command>"                   run a command on the server
//   node ops/gpu-server.mjs put <local> <remote> | get <remote> <local>
import path from 'node:path';
import fs from 'node:fs';
import {spawn} from 'node:child_process';
import {vast,recordedGpu as instance,gpuSshArgs as sshArgs} from './vast-gpu.mjs';
const app=path.join(process.env.LOCALAPPDATA,'LivingUniverse'),stateFile=path.join(app,'gpu','instance.json');
const key=path.join(app,'keys','vast_ed25519'),known=path.join(app,'keys','known_hosts');
const IMAGE='pytorch/pytorch:2.9.1-cuda12.8-cudnn9-runtime';
const [cmd,...rest]=process.argv.slice(2);
const saved=()=>fs.existsSync(stateFile)?JSON.parse(fs.readFileSync(stateFile,'utf8')):null;
const save=v=>{fs.mkdirSync(path.dirname(stateFile),{recursive:true});fs.writeFileSync(stateFile,JSON.stringify(v,null,1));};
const brief=i=>({id:i.id,status:i.actual_status,intended:i.intended_status,gpu:i.gpu_name,usd_h:i.dph_total,ssh:i.ssh_host?i.ssh_host+':'+i.ssh_port:null,disk_gb:i.disk_space,status_msg:(i.status_msg||'').slice(0,120)});
const run=(bin,args)=>new Promise((resolve,reject)=>{const p=spawn(bin,args,{stdio:'inherit',windowsHide:true});p.on('exit',c=>c===0?resolve():reject(Error(bin+' exited '+c)));});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
if(cmd==='create'){
  if(saved()?.id)throw Error('A server is already recorded ('+saved().id+'); start it instead of renting another.');
  const offer=Number(rest[0]),disk=Number(rest[rest.indexOf('--disk')+1])||100;if(!offer)throw Error('Give the offer id.');
  const r=await vast('/asks/'+offer+'/',{method:'PUT',body:{client_id:'me',image:IMAGE,disk,label:'living-universe-gpu',runtype:'ssh',onstart:'mkdir -p /workspace'}});
  if(!r.success||!r.new_contract)throw Error('Rent failed: '+JSON.stringify(r).slice(0,200));
  save({id:r.new_contract,offer,image:IMAGE,disk,created_at:new Date().toISOString()});console.log('rented, instance',r.new_contract);
}else if(cmd==='status'){console.log(JSON.stringify(brief(await instance())));}
else if(cmd==='wait'){
  for(let n=0;n<60;n++){const i=await instance();if(i.actual_status==='running'&&i.ssh_host){
      try{await run('ssh',[...sshArgs(i),'root@'+i.ssh_host,'nvidia-smi --query-gpu=name,memory.total --format=csv,noheader']);console.log('READY',JSON.stringify(brief(i)));process.exit(0);}catch{}}
    console.log(new Date().toISOString().slice(11,19),JSON.stringify(brief(i)));await sleep(15000);}
  throw Error('Not ready after 15 minutes.');
}else if(cmd==='start'||cmd==='stop'){
  const id=saved()?.id;if(!id)throw Error('No server recorded.');
  const r=await vast('/instances/'+id+'/',{method:'PUT',body:{state:cmd==='start'?'running':'stopped'}});console.log(cmd,JSON.stringify(r).slice(0,160));
}else if(cmd==='ssh'){const i=await instance();await run('ssh',[...sshArgs(i),'root@'+i.ssh_host,rest.join(' ')]);}
else if(cmd==='put'||cmd==='get'){
  const i=await instance(),[a,b]=rest,remote=s=>'root@'+i.ssh_host+':'+s;
  await run('scp',['-r','-P',String(i.ssh_port),'-i',key,'-o','StrictHostKeyChecking=accept-new','-o','UserKnownHostsFile='+known,cmd==='put'?a:remote(a),cmd==='put'?remote(b):b]);
}else console.log('Commands: create <offer> | status | wait | start | stop | ssh "<cmd>" | put <local> <remote> | get <remote> <local>');
