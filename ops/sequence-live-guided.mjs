// Multi-turn real-Grok run (2026-11-23): the first batch asked every question in a fresh
// conversation, so the anti-repeat opener guard (app/reply-check.mjs openerLine) could never fire.
// Here each of the 5 synthetic characters gets the 5 scenarios IN ONE conversation, through the
// real /api/play/talk route, so every later prompt is built with his own earlier replies. Synthetic
// world only (temp database, no private character data, no images).
//   node ops/sequence-live-guided.mjs [model] [--mock] [--prepare-only]
// Cost guard: a hard ceiling; before each call the worst-case cost (input bytes + 256, full output
// cap) must still fit under it; any provider error stops the run, no retry. A receipt file with every
// call is created exclusively and rewritten after each call. --mock uses an offline fake model
// (no cost, no key) to check the plumbing. Typed YES is required before real spend.
import {mkdtemp,mkdir,writeFile,rm,open} from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import readline from 'node:readline/promises';
import {pathToFileURL} from 'node:url';
import {createApp} from '../app/server.mjs';
import {createMockProvider,createXaiProvider,readXaiKey,priceOf,TEXT_MODELS} from '../app/world-ai.mjs';
import {directAnswer,repeatedPhrases,openerOf} from '../app/reply-check.mjs';
import {SCENARIOS} from './distinctness-live.mjs';
import {CAST} from '../tests/fixtures/distinctness-cast.mjs';

export const CEILING_USD=0.25;
const usd=n=>'$'+Number(n).toFixed(4);

// Wrap a provider: ceiling, per-call reservation, receipt, no retry, stop after the first failure.
export function guardedProvider(inner,{prices,ceiling,onCall}){
  const state={spent:0,calls:[],stopped:null};
  const provider=Object.assign(Object.create(inner),{async complete(req){
    if(state.stopped)throw Error('RUN_STOPPED: '+state.stopped);
    const bound=Buffer.byteLength(req.system+'\n'+req.user,'utf8')+256,reserve=priceOf({input:bound,output:req.maxTokens||1000},prices);
    if(state.spent+reserve>ceiling){state.stopped='CEILING';throw Error('CEILING_REACHED');}
    const entry={n:state.calls.length+1,reserve_usd:reserve,guard_line:/(^|\n)(NYITÁS|FORDULATOK):/.test(req.user),question_line:req.user.includes('PALOR MOSTANI KÉRDÉSE'),boundary_line:req.user.includes('PALOR HATÁRT HÚZOTT'),no_past_line:req.user.includes('NINCS KÖZÖS MÚLT'),user:req.user};
    state.calls.push(entry);
    try{
      const r=await inner.complete(req);entry.actual_usd=priceOf(r.usage||{},prices);state.spent+=entry.actual_usd;
      if(r.finish==='length'){state.stopped='TRUNCATED';entry.error='TRUNCATED_NO_RETRY';}
      try{entry.reply=JSON.parse(r.text).reply||'';}catch{entry.reply='';}
      await onCall?.(state,entry);return r;
    }catch(e){state.stopped=e.code||e.message;entry.error=state.stopped;await onCall?.(state,entry);throw e;}
  }});
  return {provider,state};
}

export async function runSequences({provider,state,scenarios=SCENARIOS,cast=CAST}){
  const temp=await mkdtemp(path.join(os.tmpdir(),'lu-live-seq-'));let app;
  try{
    const root=path.join(temp,'media');await mkdir(root);
    app=await createApp({root,dataDir:path.join(temp,'data'),mcpWrites:null,privateAccess:null,imageGeneration:{},grokConfig:null,worldProvider:provider,worldClock:()=>new Date('2026-11-23T10:00:00+01:00')});
    await new Promise(r=>app.server.listen(0,'127.0.0.1',r));
    const api=async(route,body)=>{const r=await fetch('http://127.0.0.1:'+app.server.address().port+route,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});if(!r.ok)throw Error(route+' '+r.status);return r.json();};
    // One AI call per turn is budgeted here: the Palor-side suggestion call and the reply-guard rewrite stay off.
    await api('/api/play/settings',{palor_suggestions:'inline',reply_guard:'off'});
    await api('/api/characters',{name:'Palor',gender:'férfi'});
    const cafe=await api('/api/locations',{name:'Szintetikus kávézó',kind:'tag'});
    const people=[];
    for(const [name,values] of Object.entries(cast)){
      const c=await api('/api/characters',{name,gender:'férfi'});people.push(c);
      app.db.prepare('INSERT INTO application_settings(key,value) VALUES(?,?)').run('ghost:character:'+c.id,JSON.stringify({version:1,values:Object.fromEntries(Object.entries(values).map(([k,value])=>[k,{value,kind:'hypothesis',source:'synthetic benchmark',visibility:'creator'}])),history:[],proposals:[]}));
      await api('/api/world-engine/places',{character_id:c.id,location_id:cafe.id,role:'work'});
    }
    await writeFile(path.join(temp,'data','location-canvas.json'),JSON.stringify({schema:1,head:'r1',approved_head:'r1',revisions:[{id:'r1',parent_id:null,kind:'approved',state:{schema:1,types:[],nodes:[{id:'n-cafe',name:cafe.name,parent_id:null,kind:'place',source_id:cafe.id,placed:true,archived:false,order:0}]}}]}));
    await api('/api/play/travel',{node_id:'n-cafe'});
    const turns=[];
    for(const c of people){
      app.db.prepare("UPDATE play_conversations SET rewound_at='synthetic-case-isolation' WHERE rewound_at IS NULL").run();
      for(const [i,s] of scenarios.entries()){
        const before=state.calls.length;
        await api('/api/play/talk',{character_id:c.id,channel:'in_person',text:s.text});
        const call=state.calls[before];if(!call||state.calls.length!==before+1)throw Error('UNEXPECTED_CALL_COUNT');
        turns.push({character:c.name,turn:i+1,scenario:s.id,palor:s.text,reply:call.reply,guard_line:call.guard_line,question_line:call.question_line,boundary_line:call.boundary_line,no_past_line:call.no_past_line,
          check:directAnswer({question:s.text,reply:call.reply,context:call.user})});
      }
    }
    return turns;
  }finally{await app?.close();await rm(temp,{recursive:true,force:true});}
}

export function reportOf({turns,model,spent,status,stamp}){
  const L=[`# Multi-turn Grok run ${stamp}`,`Model ${model}; status ${status}; spent ${usd(spent)}.`,'',
    'Each character gets the five scenarios in ONE conversation, so his own earlier replies are in the later prompts. "guard" = the NYITÁS line (do not open with X again) was in that prompt; "opened again" = the reply still began like one of his earlier replies. Flags are a screen (app/reply-check.mjs): read flagged ones by hand.',''];
  let guard=0,again=0,flagged=0;const names=[...new Set(turns.map(t=>t.character))];
  for(const n of names){
    const mine=turns.filter(t=>t.character===n);L.push(`## ${n}`);
    mine.forEach((t,i)=>{
      const prev=mine.slice(0,i).map(x=>openerOf(x.reply)).filter(Boolean),o=openerOf(t.reply),repeat=!!o&&prev.includes(o);
      if(t.guard_line)guard++;if(repeat)again++;
      const f=[t.check.answers===false?'OFF-TOPIC':'',t.check.unsupported.length?'UNSUPPORTED: '+t.check.unsupported.join(', '):'',t.check.inventedPast.length?'INVENTED PAST: '+t.check.inventedPast.join(', '):'',repeat?'OPENED AGAIN':''].filter(Boolean);if(f.length)flagged++;
      L.push(`${t.turn}. ${t.scenario}${t.guard_line?' [guard]':''}${t.question_line?' [question rule]':''}${t.boundary_line?' [boundary rule]':''}${t.no_past_line?' [no-past rule]':''}${f.length?' ['+f.join(' | ')+']':''}`,`   Palor: ${t.palor}`,`   ${n}: ${String(t.reply).replace(/\s+/g,' ')}`);
    });
    const rp=repeatedPhrases(mine.map(t=>t.reply),{min:2});
    L.push(rp.length?`   Repeated phrases: ${rp.map(r=>`„${r.phrase}” ×${r.count}`).join('; ')}`:'   Repeated phrases: none','');
  }
  L.splice(3,0,`SUMMARY: guard line appeared in ${guard} prompts; ${again} replies still opened like an earlier one; ${flagged} of ${turns.length} replies flagged.`,'');
  return {text:L.join('\n'),guard,again,flagged};
}

async function main(){
  const args=process.argv.slice(2),mock=args.includes('--mock'),prepareOnly=args.includes('--prepare-only'),modelArg=args.find(a=>!a.startsWith('--'));
  const model=mock?'mock':(modelArg||'grok-4.20-non-reasoning');
  const prices=mock?{input:0,cached_input:0,output:0}:TEXT_MODELS[model]?.prices;if(!prices)throw Error('Unknown model: '+model);
  const local=process.env.LOCALAPPDATA||path.join(os.tmpdir(),'lu-local'),dir=path.join(local,'LivingUniverse','distinctness-reports');
  console.log(`Plan: ${Object.keys(CAST).length} characters x ${SCENARIOS.length} scenarios in one conversation each = ${Object.keys(CAST).length*SCENARIOS.length} replies, model ${model}.\nHard ceiling: ${usd(mock?0:CEILING_USD)} (the first, independent batch cost about $0.08; longer prompts make this one somewhat dearer).`);
  if(prepareOnly)return;
  let inner;
  if(mock){let k=0;inner=createMockProvider(()=>({reply:`Drága barátom, ez a ${++k}. szintetikus válasz.`,choices:[]}));}
  else{
    const rl=readline.createInterface({input:process.stdin,output:process.stdout});
    const a=(await rl.question(`\nSpend up to ${usd(CEILING_USD)} on 25 real Grok replies? Type YES to start: `)).trim();rl.close();
    if(a!=='YES'){console.log('Cancelled. Nothing was spent.');return;}
    inner=createXaiProvider({key:await readXaiKey(path.join(local,'LivingUniverse','desktop-catalogue')),model});
  }
  await mkdir(dir,{recursive:true});
  const stamp=new Date().toISOString().replace(/[:.]/g,'-'),base=path.join(dir,'sequence-'+(mock?'MOCK-':'')+stamp),receipt=base+'.receipt.json';
  const lock=await open(receipt,'wx');await lock.close();
  const {provider,state}=guardedProvider(inner,{prices,ceiling:mock?1:CEILING_USD,onCall:(s)=>writeFile(receipt,JSON.stringify({model,spent_usd:s.spent,stopped:s.stopped,calls:s.calls.map(({user,...c})=>c)},null,2))});
  let turns=[],status='complete';
  try{turns=await runSequences({provider,state});}catch(e){status='STOPPED: '+(e.code||e.message);console.error(status);}
  if(!turns.length){console.log('No replies were produced. Receipt: '+receipt);process.exitCode=1;return;}
  const rep=reportOf({turns,model,spent:state.spent,status,stamp});
  await writeFile(base+'.md',rep.text);await writeFile(base+'.json',JSON.stringify({model,status,spent_usd:state.spent,turns},null,2));
  console.log(`\nDone (${status}). Spent ${usd(state.spent)}. Guard line in ${rep.guard} prompts; ${rep.again} replies still opened like an earlier one; ${rep.flagged} of ${turns.length} flagged.\nReport: ${base}.md`);
}
if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href)main().catch(e=>{console.error('STOPPED: '+(e.code||e.message));process.exitCode=1;});
