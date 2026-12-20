// Background run of the position learner (owner 2026-12-02: 10_CHARACTERS first, then Letöltések;
// 2026-12-03: "do it locally"). Replaces pose-library\run-all.cmd: four crashes on 1–2 Dec under long
// full-CPU runs, and a Ctrl+C from another program ended the cmd run on 2026-12-03 11:04. So every step
// runs at below-normal priority with 2 threads and a rest after each still, in its own hidden console,
// and this runner ignores Ctrl+C. Resumable (already read stills are skipped); skeleton numbers only.
// Start: node ops/run-position-learning.mjs   Log: %LOCALAPPDATA%\LivingUniverse\pose-library\run.log
import {spawn} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const root=path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/,'$1')),'..');
const dir=path.join(process.env.LOCALAPPDATA,'LivingUniverse','pose-library');fs.mkdirSync(dir,{recursive:true});
const note=s=>fs.appendFileSync(path.join(dir,'run.log'),`=== ${s} ${new Date().toISOString()}\n`);
process.on('SIGINT',()=>note('Ctrl+C ignored'));
process.on('SIGBREAK',()=>note('Ctrl+Break ignored'));
const gentle=['--threads','2','--pause','400'];

function step(args){
  return new Promise((resolve,reject)=>{
    const out=fs.openSync(path.join(dir,'run.log'),'a'),err=fs.openSync(path.join(dir,'run.err.log'),'a');
    const child=spawn(process.execPath,args,{cwd:root,detached:true,windowsHide:true,stdio:['ignore',out,err]});
    try{os.setPriority(child.pid,os.constants.priority.PRIORITY_BELOW_NORMAL);}catch{}
    child.on('exit',(code,signal)=>{fs.closeSync(out);fs.closeSync(err);
      code===0?resolve():reject(Error(`${args[0]} ended with ${signal||code}`));});
  });
}

const characters=path.join(os.homedir(),'Music','10_CHARACTERS'),downloads=path.join(os.homedir(),'Downloads');
try{
  note('10_CHARACTERS start');
  await step(['ops/learn-positions.mjs',...gentle,'--folders','--folder',characters,'--group']);
  await step(['ops/position-sheet.mjs']);
  for(const ext of ['json','png'])fs.copyFileSync(path.join(dir,'positions-v1.'+ext),path.join(dir,'positions-10_characters.'+ext));
  note('10_CHARACTERS done');
  await step(['ops/learn-positions.mjs',...gentle,'--read','--folders','--folder',downloads,'--group']);
  await step(['ops/position-sheet.mjs']);
  note('all done');
}catch(error){note('stopped: '+error.message);process.exitCode=1;}
