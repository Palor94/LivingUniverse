// Guided real-Grok character batch (2026-11-23): prepares the frozen 25-reply plan (no provider
// call), shows the exact cost, asks for a typed YES, then runs it with the existing cost guards
// (hash, ceiling = reserved cost, exclusive receipt, no retry of an uncertain call). Afterwards
// writes a readable report with each reply and the reply-check flags (direct answer, unsupported
// names or numbers). Files go to %LOCALAPPDATA%\LivingUniverse\distinctness-reports, never OneDrive.
//   node ops/distinctness-live-guided.mjs [model] [--prepare-only]
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import readline from 'node:readline/promises';
import {prepare,execute,SCENARIOS} from './distinctness-live.mjs';
import {createXaiProvider,readXaiKey,TEXT_MODELS} from '../app/world-ai.mjs';
import {repeatedPhrases} from '../app/reply-check.mjs';

const args=process.argv.slice(2),prepareOnly=args.includes('--prepare-only'),modelArg=args.find(a=>!a.startsWith('--'));
const local=process.env.LOCALAPPDATA||path.join(os.tmpdir(),'lu-local');
const dir=path.join(local,'LivingUniverse','distinctness-reports');
const usd=n=>'$'+Number(n).toFixed(4);

async function pickModel(){
  if(modelArg)return modelArg;
  try{const r=await fetch('http://127.0.0.1:4317/api/world-engine',{signal:AbortSignal.timeout(2500)});const m=(await r.json()).settings?.model;if(TEXT_MODELS[m])return m;}catch{}
  return 'grok-4.20-non-reasoning';
}
async function main(){
  const model=await pickModel();if(!TEXT_MODELS[model])throw Error('Unknown model: '+model);
  console.log('Preparing the 25 frozen requests (no provider call yet)… model: '+model);
  const {plan,sha256}=await prepare({model,prices:TEXT_MODELS[model].prices,maxTokens:model==='grok-4.7'?2000:null});
  await mkdir(dir,{recursive:true});
  const stamp=new Date().toISOString().replace(/[:.]/g,'-'),file=path.join(dir,'distinctness-'+stamp+'.json');
  await writeFile(file,JSON.stringify({plan,sha256},null,2),{flag:'wx'});
  console.log(`Plan saved: ${file}\nJobs: ${plan.jobs.length}   estimated: ${usd(plan.estimated_usd)}   ceiling (reserved): ${usd(plan.reserved_usd)}`);
  if(prepareOnly)return;
  const rl=readline.createInterface({input:process.stdin,output:process.stdout});
  const answer=(await rl.question(`\nSpend up to ${usd(plan.reserved_usd)} (expected about ${usd(plan.estimated_usd)}) on 25 real Grok replies? Type YES to start: `)).trim();rl.close();
  if(answer!=='YES'){console.log('Cancelled. Nothing was spent.');return;}
  const key=await readXaiKey(path.join(local,'LivingUniverse','desktop-catalogue'));
  const receipt=file+'.receipt.json';
  const result=await execute({plan,expectedHash:sha256,maxUsd:plan.reserved_usd,ackCost:true,receipt,provider:createXaiProvider({key,model:plan.model})});
  const lines=[`# Real Grok batch ${stamp}`,`Model ${plan.model}; status ${result.status}; spent ${usd(result.actual_usd)}.`,'','Flags come from app/reply-check.mjs (a screen, read the flagged ones by hand): OFF-TOPIC = no shared content word with the message and no answer or refusal opening; UNSUPPORTED = a name or number the prompt did not contain.',''];
  let flagged=0;
  for(const s of SCENARIOS){
    const m=result.metrics.find(x=>x.scenario===s.id);
    lines.push(`## ${s.id}: ${s.text}`,`Lexical distinctness mean ${Number(m?.mean??0).toFixed(3)}`,'');
    for(const j of result.jobs.filter(x=>x.scenario===s.id)){
      const d=m?.direct?.find(x=>x.character===j.character)||{};
      const flags=[d.answers===false?'OFF-TOPIC':'',d.unsupported?.length?'UNSUPPORTED: '+d.unsupported.join(', '):'',d.inventedPast?.length?'INVENTED PAST: '+d.inventedPast.join(', '):''].filter(Boolean);if(flags.length)flagged++;
      lines.push(`- **${j.character}**${flags.length?' ['+flags.join(' | ')+']':''}: ${String(j.reply||'').replace(/\s+/g,' ')}`);
    }
    lines.push('');
  }
  const rp=[...new Set(result.jobs.map(j=>j.character))].map(n=>[n,repeatedPhrases(result.jobs.filter(j=>j.character===n).map(j=>j.reply),{min:3})]).filter(([,r])=>r.length);
  lines.push('## Phrases one character repeated across his five answers',...(rp.length?rp.map(([n,r])=>`- **${n}**: ${r.map(x=>`„${x.phrase}” ×${x.count}`).join('; ')}`):['none']),'');
  const report=file.replace(/\.json$/,'.md');await writeFile(report,lines.join('\n'));
  console.log(`\nDone. Spent ${usd(result.actual_usd)}. ${flagged} of 25 replies flagged by the reply check.\nReport: ${report}`);
  for(const s of SCENARIOS){const m=result.metrics.find(x=>x.scenario===s.id);const bad=(m?.direct||[]).filter(d=>d.answers===false||d.unsupported?.length).map(d=>d.character);console.log(`  ${s.id.padEnd(10)} distinctness ${Number(m?.mean??0).toFixed(2)}   flagged: ${bad.join(', ')||'-'}`);}
}
main().catch(e=>{console.error('STOPPED: '+(e.code||e.message));process.exitCode=1;});
