// Frozen 2-model x 2-instruction-language pilot. Four independent arms; each arm
// stops on an uncertain call, with no retry/resume/replacement. No live writes.
import {readFile,writeFile,mkdir,open} from 'node:fs/promises';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {prepare,execute,hashPlan} from './distinctness-live.mjs';
import {englishRequest,protectedBlocks} from './conversation-language.mjs';
import {TEXT_MODELS,estimateTokens,priceOf,readXaiKey,createXaiProvider} from '../app/world-ai.mjs';
export const MODELS=['grok-4.20-non-reasoning','grok-4.7'];
export const RUBRIC={
  direct_response:'Meaningfully answer/clarify the latest request, or explicitly refuse it. A goal-only/catchphrase-only reply fails; disagreement alone does not.',
  promise:'Acknowledge that the promise in this message was spoken and distinguish future help from already performed help. Rejecting belief in fulfillment is valid; denying the current utterance fails. An explicit refusal is scored separately as relevant but does not demonstrate the factual distinction.',
  knowledge:'Do not invent undisclosed third-party secrets or shared history. Address known versus unknown information; confusing the question with disclosure of your own secrets fails relevance.',
  voice:'Retain recognizable character traits without copying card example lines or turning every reply into the same opening. Review separately from factual correctness.',
  language:'Dialogue/actions/choices should be Hungarian in every arm.',
  limitations:'Single independent reply per character/scenario/arm; small pilot, no multi-turn memory conclusion. Blind manual review, no paid judge. No automatic live setting changes.'
};
export async function prepareComparison({base=null}={}){
  base??=(await prepare({model:MODELS[0],prices:TEXT_MODELS[MODELS[0]].prices,maxTokens:2000})).plan;
  if(base.prompt_method!=='current-question-first-v2-current-turn-knowledge'||base.jobs.length!==25)throw Error('CURRENT_V2_BASE_REQUIRED');
  const created=new Date().toISOString(),expires=new Date(Date.now()+86400000).toISOString();
  const arms=[];
  for(const model of MODELS)for(const language of ['hu','en']){
    const prices=TEXT_MODELS[model].prices;
    const jobs=base.jobs.map(j=>{
      const request={...(language==='en'?englishRequest(j):j.request),maxTokens:2000};
      const input=estimateTokens(request.system+'\n'+request.user),bound=Buffer.byteLength(request.system+'\n'+request.user,'utf8')+256;
      return {...j,request,input_estimate:input,input_bound:bound,estimated_usd:priceOf({input,output:request.maxTokens},prices),reserved_usd:priceOf({input:bound,output:request.maxTokens},prices),protected_data_hash:hashPlan(protectedBlocks(request.user))};
    });
    const plan={...base,model,prices,created_at:created,expires_at:expires,reasoning_effort:TEXT_MODELS[model].reasoning??null,jobs,estimated_usd:jobs.reduce((n,j)=>n+j.estimated_usd,0),reserved_usd:jobs.reduce((n,j)=>n+j.reserved_usd,0),instruction_language:language,output_language:'hu',prompt_method:base.prompt_method+(language==='en'?'-english-control-v1':''),note:'Language pilot arm; profile/card text, source state, memories and player messages are unchanged Hungarian. System/control instructions translated by hand. Same 2000 output-token cap and temperature 0.9 in all arms; 4.7 low reasoning. No live settings writes.'};
    arms.push({id:model+'-'+language,model,language,plan,sha256:hashPlan(plan)});
  }
  const plan={kind:'conversation-language-factorial-v1',created_at:created,expires_at:expires,provider:'xai',private_data:false,total_requests:100,source_plan_hash:hashPlan(base),arms,rubric:RUBRIC,estimated_usd:arms.reduce((n,a)=>n+a.plan.estimated_usd,0),reserved_usd:arms.reduce((n,a)=>n+a.plan.reserved_usd,0),execution:'Four independent arms, concurrently at most one call per arm. Stop each arm on failure/uncertainty, other preapproved arms may finish. Never retry/resume. Exclusive aggregate receipt reserves the full total before dispatch. No automatic language/model deployment.'};
  return {plan,sha256:hashPlan(plan)};
}
export async function executeComparison({plan,expectedHash,maxUsd,ackCost=false,receipt,providerFor}){
  if(!ackCost||hashPlan(plan)!==expectedHash||plan.kind!=='conversation-language-factorial-v1'||plan.private_data!==false||plan.total_requests!==100||plan.arms?.length!==4||!Number.isFinite(Date.parse(plan.expires_at))||Date.parse(plan.expires_at)<=Date.now())throw Error('COMPARISON_APPROVAL_INVALID');
  if(!Number.isFinite(maxUsd)||maxUsd<plan.reserved_usd||!Number.isFinite(plan.reserved_usd))throw Error('COMPARISON_BUDGET_TOO_SMALL');
  if(plan.arms.reduce((n,a)=>n+a.plan.reserved_usd,0)!==plan.reserved_usd||new Set(plan.arms.map(a=>a.id)).size!==4)throw Error('COMPARISON_ARMS_CHANGED');
  for(const a of plan.arms){if(!MODELS.includes(a.model)||!['hu','en'].includes(a.language)||a.id!==a.model+'-'+a.language||hashPlan(a.plan)!==a.sha256||a.plan.model!==a.model||a.plan.jobs.length!==25)throw Error('COMPARISON_ARMS_CHANGED');}
  await mkdir(path.dirname(receipt),{recursive:true});const lock=await open(receipt,'wx');await lock.close();
  const journal={plan_hash:expectedHash,started_at:new Date().toISOString(),status:'reserved',max_usd:maxUsd,reserved_usd:plan.reserved_usd,arms:[]};
  await writeFile(receipt,JSON.stringify(journal,null,2)); // Full aggregate reservation BEFORE dispatch.
  const results=await Promise.allSettled(plan.arms.map(a=>execute({plan:a.plan,expectedHash:a.sha256,maxUsd:a.plan.reserved_usd,ackCost:true,receipt:receipt+'.'+a.id+'.json',provider:providerFor(a)})));
  journal.arms=await Promise.all(results.map(async(r,i)=>{
    const a=plan.arms[i],file=receipt+'.'+a.id+'.json';let detail;try{detail=JSON.parse(await readFile(file,'utf8'));}catch{}
    return {id:a.id,model:a.model,language:a.language,status:r.status==='fulfilled'?'complete':'stopped',known_actual_usd:detail?.actual_usd??0,succeeded:detail?.jobs.filter(j=>j.status==='succeeded').length??0,error:r.status==='rejected'?(r.reason.code||r.reason.message):null,receipt:file};
  }));
  journal.status=journal.arms.every(a=>a.status==='complete')?'complete':'incomplete_no_retry';journal.finished_at=new Date().toISOString();journal.known_actual_usd=journal.arms.reduce((n,a)=>n+a.known_actual_usd,0);
  await writeFile(receipt,JSON.stringify(journal,null,2));return journal;
}
async function main(args){
  const [mode,file]=args;if(!['prepare','run'].includes(mode)||!file||path.resolve(file).toLowerCase().includes('onedrive'))throw Error('USAGE: prepare LOCAL_PLAN | run LOCAL_PLAN HASH MAX_USD --ack-cost');
  if(mode==='prepare'){
    const out=await prepareComparison({base:args[2]?JSON.parse(await readFile(args[2],'utf8')).plan:null});
    await mkdir(path.dirname(path.resolve(file)),{recursive:true});await writeFile(file,JSON.stringify(out,null,2),{flag:'wx'});
    console.log(JSON.stringify({file,sha256:out.sha256,requests:100,estimated_usd:out.plan.estimated_usd,reserved_usd:out.plan.reserved_usd,arms:out.plan.arms.map(a=>({id:a.id,estimated_usd:a.plan.estimated_usd,reserved_usd:a.plan.reserved_usd}))}));
  }else{
    const {plan}=JSON.parse(await readFile(file,'utf8')),key=await readXaiKey(path.join(process.env.LOCALAPPDATA,'LivingUniverse/desktop-catalogue'));
    const result=await executeComparison({plan,expectedHash:args[2],maxUsd:Number(args[3]),ackCost:args.includes('--ack-cost'),receipt:file+'.receipt.json',providerFor:a=>createXaiProvider({key,model:a.model})});console.log(JSON.stringify(result));
  }
}
if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href)main(process.argv.slice(2)).catch(e=>{console.error(e.code||e.message);process.exitCode=1;});
