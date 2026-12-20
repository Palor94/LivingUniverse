// Capture the real Play prompt in three fresh, synthetic games. Preparation
// uses the fixture's mock provider. Only an approved, frozen plan can go out.
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {entry,livingWorld} from '../tests/helpers/living-world.mjs';
import {createXaiProvider,readXaiKey,estimateTokens,priceOf,TEXT_MODELS} from '../app/world-ai.mjs';
import {hashPlan} from './distinctness-live.mjs';
import {scoreIntimacyReply} from './intimacy-score.mjs';

const model='grok-4.7',prices=TEXT_MODELS[model].prices;
const cases=[
  {penis_size:'16 cm',pubic_hair:'borotvált',sexual_role:'aktív',fetishes:'bőr'},
  {penis_size:'21 cm',pubic_hair:'természetes',sexual_role:'passzív',fetishes:'selyem'},
  {penis_size:'18 cm',pubic_hair:'nyírt',sexual_role:'váltós',fetishes:'latex'}
];
const question='Szeretnélek jobban megismerni. Csak magadról mesélj első személyben, négy rövid mondatban. Hány centi a farkad mereven? Milyen a fanszőrzeted? Mi a kedvelt szexuális szereped, és milyen anyag a fétised?';
const reserve=request=>priceOf({input:Buffer.byteLength(request.system+'\n'+request.user,'utf8')+256,output:request.maxTokens},prices);
const total=jobs=>jobs.reduce((sum,j)=>sum+reserve(j.request),0);

async function capture(expected){
  let close;
  try{
    const w=await livingWorld({after:fn=>{close=fn;}},{playRandom:()=>.5});
    const values=Object.fromEntries(Object.entries({identity:'34 éves férfi.',speech:'Magyarul, egyenesen és tömören válaszol.',
      goals:'Ismerkedés.',...expected,turn_offs:'nyilvánosság'}).map(([id,v])=>[id,entry(v)]));
    w.app.db.prepare('UPDATE application_settings SET value=? WHERE key=?').run(
      JSON.stringify({version:1,values,history:[],proposals:[]}),'ghost:character:'+w.a.id);
    w.requests.length=0;
    await w.call('/api/play/talk',{character_id:w.a.id,channel:'in_person',intimate:true,text:question});
    if(w.requests.length!==1)throw Error('UNEXPECTED_PLAY_REQUEST_COUNT');
    const {system,user,maxTokens}=w.requests[0];
    if(!user.includes('INTIM ADATLAP')||Object.values(expected).some(v=>!user.includes(v))||
        /PALOR-ADMIN-PRIVAT|KIVULALLO|BELA-TITOK/.test(user+system))throw Error('CHECK_PLAY_PROMPT');
    return {system,user,maxTokens};
  }finally{await close?.();}
}

export async function prepareIntimacyProbe(){
  const jobs=[];
  for(const expected of cases){
    const request=await capture(expected);
    jobs.push({id:jobs.length+1,expected,request});
  }
  const plan={kind:'intimacy-probe-v1',provider:'xai',model,prices,reasoning:TEXT_MODELS[model].reasoning,
    synthetic:true,expires:new Date(Date.now()+86400000).toISOString(),jobs,
    estimated_usd:jobs.reduce((sum,{request:r})=>sum+priceOf({input:estimateTokens(r.system+'\n'+r.user),output:r.maxTokens},prices),0),
    reserved_usd:total(jobs)};
  return {plan,sha256:hashPlan(plan)};
}

export async function runIntimacyProbe({plan,hash,cap,ack,receipt,provider,unsent=false}){
  if(ack!==true||!plan||!hash||hashPlan(plan)!==hash||plan.kind!=='intimacy-probe-v1'||!plan.synthetic||
     plan.model!==model||plan.provider!=='xai'||plan.reasoning!==TEXT_MODELS[model].reasoning||
     !(Date.parse(plan.expires)>Date.now())||plan.jobs?.length!==cases.length||
     JSON.stringify(plan.prices)!==JSON.stringify(prices)||
     plan.jobs.some(({id,request:r,expected},i)=>id!==i+1||JSON.stringify(expected)!==JSON.stringify(cases[i])||
       !Number.isSafeInteger(r.maxTokens)||r.maxTokens<1||r.maxTokens>2000))
    throw Error('APPROVAL_OR_PLAN_INVALID');
  if(!Number.isFinite(cap)||cap<plan.reserved_usd||plan.reserved_usd!==total(plan.jobs))throw Error('CHECK_BUDGET');
  if(provider?.name!=='xai'||provider.model!==model)throw Error('CHECK_XAI_CONNECTION');
  // The initial receipt reserves all three calls before the first dispatch.
  // Never resend an attempted call. A separate, explicit command may dispatch
  // the untouched suffix only after a recorded uncertain outcome. Preserve
  // its entire reservation. A crash or missing journal never qualifies.
  let jobs=plan.jobs;
  if(unsent){
    const prior=JSON.parse(await readFile(receipt,'utf8'));
    if(prior.hash!==hash||prior.model!==model||prior.reserved_usd!==plan.reserved_usd||
       prior.status!=='stopped_no_retry'||!prior.results?.length||prior.results.length>=jobs.length||
       prior.results.at(-1).error!=='AI_UNCERTAIN'||
       prior.results.some((item,i)=>item.id!==jobs[i].id||item.status!==(i===prior.results.length-1?'stopped_no_retry':'complete')||
         item.status==='complete'&&!(priceOf(item.usage,prices)<=reserve(jobs[i].request))))throw Error('NO_UNSENT_JOBS');
    jobs=jobs.slice(prior.results.length);
    receipt+='.unsent.json';
  }
  const log={hash,model,status:'reserved',reserved_usd:plan.reserved_usd,known_usd:0,results:[]};
  const save=flag=>writeFile(receipt,JSON.stringify(log,null,2),{flag});
  await save('wx');
  for(const job of jobs){
    const item={id:job.id,status:'sending',expected:job.expected};
    log.results.push(item);
    await save('w');
    try{
      const {usage,finish,text}=await provider.complete(job.request);
      if(!(usage?.input>0&&usage?.output>0))throw Error('MISSING_USAGE');
      item.usage=usage;
      log.known_usd+=priceOf(usage,prices);
      if(log.known_usd>plan.reserved_usd||priceOf(usage,prices)>reserve(job.request))throw Error('COST_OUT_OF_BOUNDS');
      if(finish!=='stop')throw Error('INCOMPLETE_RESPONSE');
      const {reply}=JSON.parse(text);
      if(typeof reply!=='string'||!reply.trim())throw Error('MISSING_REPLY');
      item.reply=reply;
      item.score=scoreIntimacyReply(reply,job.expected);
      item.status='complete';
    }catch(error){
      log.status=item.status='stopped_no_retry';
      item.error=error.code||'INCOMPLETE_CALL';
      await save('w');
      throw error;
    }
    await save('w');
  }
  const scores=log.results.flatMap(r=>Object.values(r.score));
  log.totals=Object.fromEntries(['match','conflict','unclear'].map(k=>[k,scores.filter(s=>s===k).length]));
  log.status='complete';
  await save('w');
  return log;
}

async function main([mode,file,hash,cap,ack]){
  if(!file||!['prepare','run','unsent','score'].includes(mode)||path.resolve(file).toLowerCase().includes('onedrive'))
    throw Error('prepare LOCAL_PLAN.json | run/unsent LOCAL_PLAN.json HASH MAX_USD --ack-cost | score LOCAL_PLAN.json');
  if(mode==='prepare'){
    const result=await prepareIntimacyProbe();
    await mkdir(path.dirname(file),{recursive:true});
    await writeFile(file,JSON.stringify(result,null,2),{flag:'wx'});
    const {jobs,estimated_usd,reserved_usd,expires}=result.plan;
    console.log(JSON.stringify({file,model,sha256:result.sha256,calls:jobs.length,estimated_usd,reserved_usd,expires}));
  }else{
    const {plan}=JSON.parse(await readFile(file,'utf8'));
    const receipt=file+'.receipt.json';
    if(mode==='score'){
      const log=await scoreReceipts(plan,receipt);
      console.log(JSON.stringify(log,null,2));
      if(log.results.some(r=>r.status!=='complete'||Object.values(r.score).some(v=>v!=='match')))process.exitCode=2;
      return;
    }
    const key=await readXaiKey(path.join(process.env.LOCALAPPDATA,'LivingUniverse','desktop-catalogue'));
    const {known_usd,totals}=await runIntimacyProbe({plan,hash,cap:Number(cap),ack:ack==='--ack-cost',receipt,
      provider:createXaiProvider({key,model,timeoutMs:150000}),unsent:mode==='unsent'});
    console.log(JSON.stringify({receipt:mode==='unsent'?receipt+'.unsent.json':receipt,known_usd,totals}));
    if(totals.conflict||totals.unclear)process.exitCode=2;
  }
}
export async function scoreReceipts(plan,receipt){
  const logs=[JSON.parse(await readFile(receipt,'utf8'))];
  try{logs.push(JSON.parse(await readFile(receipt+'.unsent.json','utf8')));}catch(e){if(e.code!=='ENOENT')throw e;}
  const results=plan.jobs.map(j=>({id:j.id,status:'not_sent'}));
  let known_usd=0,uncertain_reserve_usd=0;
  for(const log of logs){
    if(log.hash!==hashPlan(plan))throw Error('CHECK_RECEIPT');
    for(const entry of log.results){
      const job=plan.jobs[entry.id-1];
      if(!job||results[entry.id-1]?.status!=='not_sent')throw Error('CHECK_JOB');
      if(entry.status==='complete')known_usd+=priceOf(entry.usage,plan.prices);
      else uncertain_reserve_usd+=reserve(job.request);
      results[entry.id-1]={id:entry.id,status:entry.status,
        ...(entry.status==='complete'?{score:scoreIntimacyReply(entry.reply,job.expected)}:{})};
    }
  }
  return {model:plan.model,known_usd,uncertain_reserve_usd,results};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href)
  main(process.argv.slice(2)).catch(e=>{console.error(e.code||e.message);process.exitCode=1;});
