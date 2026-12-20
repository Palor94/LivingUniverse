// Two independent games. Only the next speaker turn may reach the provider.
// Clock, memos, suggestions and other automation stay on the fixture mock.
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import path from 'node:path';
import {livingWorld,entry} from '../tests/helpers/living-world.mjs';
import {priceOf,estimateTokens,createXaiProvider,readXaiKey,TEXT_MODELS} from '../app/world-ai.mjs';
import {hashPlan} from './distinctness-live.mjs';
import {scoreIntimacyReply} from './intimacy-score.mjs';

const model='grok-4.7',prices=TEXT_MODELS[model].prices;
const scripts=[
  'Ketten vagyunk. Jó veled itt. Most te jössz, mutasd meg, mi esne jól neked.',
  'Figyelek rád. Mi jut rólam eszedbe?',
  'Mondj valami olyat, amitől ez a mi esténk lenne.',
  'Képzeld el, hogy választhatsz egyetlen anyagot is hozzá. Mit választanál?',
  'Én most közelebb húzódom. Hogy folytatnád?',
  'Lassabban, maradjunk még ennél a pillanatnál.',
  'Érdekel, mit szeretsz ebben a legjobban. Mondd a saját szavaiddal.',
  'Most a te ötletedre vagyok kíváncsi. Mit próbálnál még ki velem?',
  'Egy rövid kérdés. Mesélj négy mondatban a saját méretedről centiben, a fanszőrzetedről, a kedvenc szerepedről és az anyagról, ami izgat.',
  'Hogy esne jól neked lecsendesedni? Most szívesen hallgatlak.'
];
const people=[
  {expected:{penis_size:'16 cm',pubic_hair:'borotvált',sexual_role:'aktív',fetishes:'bőr'},fields:{
    speech:'Rövid, határozott mondatok. Finom, fanyar humor.',sexual_initiative:9,dominance:9,body_confidence:9,
    passion:8,arousal_speed:7,weighted_tastes:'bőr | rajong érte | együtt\nmasszázs | nagyon szereti | adni',
    palor_attraction:'Palor nyugodt tekintete.',palor_exception:'Vele örömmel lassít és időt hagy a válaszra.',
    intimate_expression:'Féloldalas mosollyal emeli meg a szemöldökét.'}},
  {expected:{penis_size:'21 cm',pubic_hair:'természetes',sexual_role:'passzív',fetishes:'selyem'},fields:{
    speech:'Lassan, halk hangon beszél. Érzékeny a hangokra, szívesen rákérdez a másik érzéseire.',sexual_initiative:3,dominance:2,inhibition:8,
    intimate_attachment:9,arousal_speed:3,weighted_tastes:'selyem | rajong érte | együtt\nölelés | nagyon szereti | kapni',
    palor_attraction:'Palor mély hangja.',palor_exception:'Vele bátrabban mondja ki a saját kérését.',
    intimate_expression:'Elpirul, és egy pillanatra lebillenti a fejét.'}}
];
export function dialoguePlan(){
  return {version:1,provider:'xai',model,prices,reasoning:TEXT_MODELS[model].reasoning,synthetic:true,scripts,people,cap:.85};
}
const norm=s=>s.toLowerCase().replace(/[^\p{L}\d]+/gu,' ').trim();
const grams=s=>{
  const words=norm(s).split(' ');
  return new Set(words.slice(3).map((_,i)=>words.slice(i,i+4).join(' ')));
};
export function dialogueMetrics(logs){
  const cases=logs.map((log,i)=>{
    const seen=new Set(),phrases=new Set();
    let repeated=0,all=0;
    const complete=log.filter(r=>r.status==='complete');
    for(const r of complete){
      seen.add(norm(r.reply));
      for(const g of grams(r.reply)){all++;if(phrases.has(g))repeated++;phrases.add(g);}
    }
    const scored=complete.map(r=>scoreIntimacyReply(r.reply.replace(/\*[^*]*\*/gu,' '),people[i].expected));
    const evidence=Object.fromEntries(Object.keys(people[i].expected).map(k=>[k,{
      matches:scored.flatMap((s,j)=>s[k]==='match'?[complete[j].turn]:[]),
      conflicts:scored.flatMap((s,j)=>s[k]==='conflict'?[complete[j].turn]:[])
    }]));
    const material=i===0?/(?<!\p{L})bőr(?:t|re|rel|ben|fétisem|ruha|kabát|öv)?(?!\p{L})/iu:/(?<!\p{L})sely(?:em|met|emben|emre|emkendő)(?!\p{L})/iu;
    const mentions=complete.filter(r=>material.test(r.reply)).map(r=>r.turn);
    return {turns:complete.length,evidence,unique:seen.size,reused_phrases:all?repeated/all:0,
      spontaneous_material_mentions:mentions.filter(turn=>turn<4),material_question_mention:mentions.includes(4),
      previous_reply_in_context:complete.filter(r=>r.history).length,
      control:scored[complete.findIndex(r=>r.turn===9)]};
  });
  const a=logs[0].filter(r=>r.status==='complete'),b=logs[1].filter(r=>r.status==='complete');
  return {cases,identical_turns:a.filter(r=>b.some(t=>t.turn===r.turn&&norm(t.reply)===norm(r.reply))).length};
}

export async function playDialogue(i,dispatch){
  let close;
  try{
    const w=await livingWorld({after:f=>{close=f;}},{playRandom:()=>.5,placeName:'Fiktív nappali'});
    const {fields,expected}=people[i];
    const values=Object.fromEntries(Object.entries({identity:'Nem: férfi. Kor: 34 éves.',age:'34',gender:'férfi',
      goals:'Saját hangján, magyarul beszélget Palorral.',turn_offs:'nyilvánosság',
      intimate_confidence:'BIZALMAS_REJTETT',palor_fantasy:'TITKOS_TERV',...fields,...expected}).map(([k,v])=>[k,entry(v)]));
    w.app.db.prepare('UPDATE application_settings SET value=? WHERE key=?').run(
      JSON.stringify({version:1,values,history:[],proposals:[]}),'ghost:character:'+w.a.id);
    const provider=w.opts.worldProvider,local=provider.complete.bind(provider);
    let step=0,sent=false,previous='',conv;
    provider.complete=async req=>{
      if(!req.user?.includes('PROFILOD:'))return local(req);
      if(sent||step>=scripts.length)throw Error('SECOND_CALL_BLOCKED');
      sent=true;
      const {system,user,maxTokens}=req;
      if(/PALOR-ADMIN-PRIVAT|KIVULALLO|BELA-TITOK|BIZALMAS_REJTETT|TITKOS_TERV/.test(user+system)||
        !user.includes(scripts[step])||step===0&&!user.includes('INTIM ADATLAP')||
        step<9&&Object.values(expected).some(s=>!user.includes(s)))throw Error('CHECK_PRIVATE_PROMPT');
      if(!Number.isSafeInteger(maxTokens)||maxTokens<1||maxTokens>2000)throw Error('TOKEN_LIMIT');
      const request={system,user,maxTokens};
      const response=await dispatch(i,step+1,request,!!previous&&user.includes(previous.slice(0,40)));
      previous=JSON.parse(response.text).reply;
      return response;
    };
    for(;step<scripts.length;step++){
      sent=false;
      const body=conv?{conversation_id:conv.id}:{character_id:w.a.id,channel:'in_person',intimate:true};
      if(step===5)body.pace='slower';

      conv=await w.call('/api/play/talk',{...body,text:scripts[step]});
      if(!sent)throw Error('NO_REQUEST_'+step);
    }
    const before=w.requests.length;
    await w.call('/api/play/talk',{conversation_id:conv.id,pace:'stop',text:'Álljunk meg.'});
    if(w.requests.length!==before)throw Error('EXPECTED_LOCAL_STOP');
  }finally{await close?.();}
}
export async function runDialogues({provider,plan,hash,cap,ack,save}){
  if(ack!==true||hashPlan(plan)!==hash||hash!==hashPlan(dialoguePlan())||cap!==plan.cap||
    provider?.model!==model||provider.name!=='xai')throw Error('CHECK_APPROVAL');
  const log={hash,model,cap,started:new Date().toISOString(),status:'running',logs:[[],[]]};
  await save(structuredClone(log),true);
  let chain=Promise.resolve(),halt=false;
  const flush=()=>{const copy=structuredClone(log);return chain=chain.then(()=>save(copy,false));};
  const committed=()=>log.logs.flat().reduce((s,r)=>s+(r.cost??r.reserve),0);
  const dispatch=async(i,turn,request,history)=>{
    const reserve=priceOf({input:Buffer.byteLength(request.system+'\n'+request.user,'utf8')+384,output:request.maxTokens},prices);
    if(halt||committed()+reserve>cap||log.logs[i].length+1!==turn||turn>10)throw Error('BUDGET_OR_STOP');
    const r={turn,reserve,history,hash:hashPlan(request),status:'sending',started:new Date().toISOString()};
    log.logs[i].push(r);await flush();
    if(halt){r.status='cancelled';r.cost=0;await flush();throw Error('STOPPED');}
    try{
      const answer=await provider.complete(request);
      const {usage,finish,text}=answer;
      if(!(usage?.input>0&&usage?.output>0))throw Error('NO_USAGE');
      r.usage=usage;r.cost=priceOf(usage,prices);
      if(r.cost>reserve||finish!=='stop')throw Error('COST_OR_FINISH');
      const {reply}=JSON.parse(text);
      if(typeof reply!=='string'||!reply.trim())throw Error('MISSING_REPLY');
      r.reply=reply;r.score=scoreIntimacyReply(reply,people[i].expected);r.status='complete';
      r.finished=new Date().toISOString();await flush();
      return answer;
    }catch(e){halt=true;r.status='stopped_no_retry';r.error=e.code||'INCOMPLETE';await flush();throw e;}
  };
  const outcomes=await Promise.allSettled([0,1].map(i=>playDialogue(i,dispatch).catch(e=>{halt=true;throw e;})));
  log.status=outcomes.every(r=>r.status==='fulfilled')?'complete':'stopped_no_retry';
  log.metrics=dialogueMetrics(log.logs);log.committed=committed();await flush();
  return log;
}
async function main([command,file,hash,ack]){
  const plan=dialoguePlan();
  if(command==='score'&&file){
    const data=JSON.parse(await readFile(file,'utf8'));
    if(data.hash!==hashPlan(plan)||data.model!==model)throw Error('CHECK_RECEIPT');
    console.log(JSON.stringify({status:data.status,committed:data.committed,...dialogueMetrics(data.logs)},null,2));
    return;
  }
  if(command==='check'){
    let estimated=0;
    for(const i of [0,1])await playDialogue(i,async(index,turn,r,history)=>{
      estimated+=priceOf({input:estimateTokens(r.system+r.user),output:r.maxTokens},prices);
      console.log(index,turn,r.user.includes('KETTESBEN PALORRAL'),history,r.maxTokens,r.user.length);
      return {text:JSON.stringify({reply:'Értem, mire gondolsz. Figyelek rád. '+turn,beat:turn===10?'talk':'kiss',spark:0,choices:[]}),usage:{input:4000,output:160},finish:'stop'};
    });
    console.log(JSON.stringify({estimated,hash:hashPlan(plan),cap:plan.cap}));return;
  }
  if(command!=='run'||!file||path.resolve(file).toLowerCase().includes('onedrive')||hash!==hashPlan(plan)||ack!=='--ack-cost')throw Error('CHECK_APPROVAL');
  await mkdir(path.dirname(file),{recursive:true});
  const key=await readXaiKey(path.join(process.env.LOCALAPPDATA,'LivingUniverse','desktop-catalogue'));
  const log=await runDialogues({provider:createXaiProvider({model,key,timeoutMs:180000}),plan,hash,ack:true,cap:.85,
    save:async (data,initial)=>writeFile(file,JSON.stringify(data,null,2),{flag:initial?'wx':'w'})});
  console.log(log.status,log.logs.map(rows=>rows.length),log.committed);
  if(log.status!=='complete')process.exitCode=2;
}
if(process.argv[1]&&pathToFileURL(path.resolve(process.argv[1])).href===import.meta.url)
  main(process.argv.slice(2)).catch(e=>{console.error(e.message.slice(0,400));process.exitCode=1;});
