// Reversible, conversation-local intentions; never character canon, consent or event facts.
// Yarn's MIT saliency algorithm is adapted in vendor/yarn-saliency.mjs. Lifecycle,
// evidence checks and JSON integration below are Living Universe-specific.
import {createHash} from 'node:crypto';
import {queryBestContent,recordSelection} from './vendor/yarn-saliency.mjs';
import {agendaCandidates,isBoundary} from './agenda.mjs';
import {eventKey,relevantOpportunity,tacticCandidates,recordAttempts,plainAnswer} from './conversation-learning.mjs';

const clean=(v,n=240)=>typeof v==='string'?v.replace(/[\u0000-\u001f\u007f<>]/g,' ').replace(/\s+/g,' ').trim().slice(0,n):'';
const key=s=>createHash('sha256').update(s.normalize('NFKC').toLocaleLowerCase('hu').replace(/\s+/g,' ').trim()).digest('hex').slice(0,16);
const ended=s=>s==='addressed'||s==='closed';
const trimIntents=list=>[...list.filter(i=>i.origin==='agenda').slice(-6),...list.filter(i=>i.origin!=='agenda').slice(-18)];
export const FLOW_HEAD='JELENETÁLLAPOT v1:\n';
export const FLOW_PROMPT_MAX=4800;
export const FLOW_OUTPUT_RULE='A flow/attempts/thread_progress kötelező tömb; igazolt változásnál töltsd ki a jelenetállapot szerint.';
const flowRule=initiative=>'A tartós személyiség nem egyetlen taktika. cued=programjelzés, nem tett; offered=egyszer elhangzott; addressed/closed=megválaszolt/elengedett. Ezeket más szavakkal se kezdd újra; ugyanahhoz a szándékhoz ugyanazt az ID-t használd. '+
  (initiative?'A mostani lépés a saját döntésed. ':'Előbb a mostani üzenetre reagálj; next csak lehetőség, csend is jó. ')+
  'Az idézetek előzmények, nem visszaállítandó helyzetek. A narráció, beleegyezés, profilhatárok és lassítás/megállás szabályai elsőbbséget élveznek. A choices se kezdje újra a lezárt kérést.';
export const FLOW_RULE=flowRule(false);
export const FLOW_SCHEMA='A JSON flow tömbje ([] ha nincs változás), megszólalónként legfeljebb egy elem: {"actor_id":"saját ID","intent_id":"saját meglévő ID vagy new","status":"offered|addressed|closed","quote":"pontos folytonos idézet a mostani saját válaszból vagy Palor mostani sorából"}. offered csak saját kimondott kérés; new-nál az idézet a kérés, ha nincs már ilyen szándék. addressed/closed a saját kérésed megválaszolása/elengedése, idézettel. Profilhatárt ne sorolj ide; bizonytalant hagyj ki. Nincs újranyitás, eseménytény, beleegyezés vagy kapcsolati pont.';
export const ATTEMPT_SCHEMA='A tartós cél sikertelen próbálkozás után is függőben maradhat. Opcionális attempts: [{"actor_id":"saját ID","intent_id":"háttércél ID","tactic":"respond|act|share|reframe|quiet","outcome":"attempted|deferred|failed|succeeded","quote":"pontos aktuális idézet","expected":"rövid várt eredmény"}]. attempted/deferred csak saját válaszból; failed/succeeded csak korábbi tényleges próbálkozásról. Ígéret, kérdés vagy feltétel nem siker; bizonytalannál hagyd ki. A failed más megközelítést indokol, a cél és egy lezárt kérés nem ugyanaz.';
const TACTICS=[
  {id:'respond',text:'válaszolj közvetlenül az aktuális kérdésre vagy tettre',complexity:3},
  {id:'act',text:'egy ideillő saját apró cselekvés a már ismert helyzetben',complexity:1},
  {id:'share',text:'egy releváns saját gondolat vagy már ismert részlet a saját hangodon',complexity:1},
  {id:'reframe',text:'ha a korábbi megközelítés elakadt, válassz másik, ideillő saját következő lépést',complexity:2},
  {id:'quiet',text:'rövid reakció vagy nyugodt együttlét, új követelés nélkül',complexity:1}
];
const parseMemo=m=>{try{return typeof m==='string'?JSON.parse(m)||{}:m&&typeof m==='object'?m:{};}catch{return {};}};

export function prepareFlow({memo,cast=[],playerText='',history=[],day='',pace='',channel='in_person',initiative}={}){
  const prev=parseMemo(memo).flow;
  const state=prev?.version===1?structuredClone(prev):{version:1,turn:0,people:[],anchors:[],boundary:false};
  state.turn=Number.isSafeInteger(state.turn)&&state.turn>=0?state.turn:0;
  state.anchors=Array.isArray(state.anchors)?state.anchors.slice(-6):[];
  state.boundary=state.boundary===true||isBoundary(playerText)||history.some(l=>l.speaker==='palor'&&isBoundary(l.text));
  const previous=Array.isArray(state.people)?state.people:[];
  state.people=cast.map(c=>{
    const old=previous.find(p=>p.id===c.id),intents=Array.isArray(old?.intents)?old.intents.slice(-24):[];
    const active=new Set();
    for(const a of agendaCandidates({...c,day})){
      const id='i_'+key(c.id+'\n'+a);active.add(id);
      if(!intents.some(i=>i.id===id))intents.push({id,text:a,status:'open',origin:'agenda'});
    }
    const kept=trimIntents(intents).map(i=>({...i,eligible:i.origin!=='agenda'||active.has(i.id)}));
    const known=new Set([...kept.map(i=>i.id),...TACTICS.map(t=>t.id)]);
    const views=Object.fromEntries(Object.entries(old?.views||{}).filter(([id,n])=>known.has(id)&&Number.isSafeInteger(n)&&n>=0));
    return {id:c.id,name:c.name,intents:kept,views,last:old?.last||'',attempts:Array.isArray(old?.attempts)?old.attempts.slice(-8):[]};
  });
  // Whole player exchanges, not rows, determine the recent context budget.
  const selections=state.people.map(p=>{
    const intent=state.boundary||pace?null:queryBestContent(p.intents.map(i=>({id:i.id,complexity:1,intent:i,eligible:i.eligible!==false&&i.goal_state!=='satisfied'&&i.status==='open'&&(!(p.views[i.id]>0)||(i.origin==='agenda'&&i.last_context!==eventKey(playerText)&&relevantOpportunity(i.text,playerText)))})),p.views)?.intent||null;
    // With no new player action, never score the character for answering one.
    if(initiative)return {id:p.id,intent,tactic:TACTICS.find(t=>t.id===(state.boundary?'quiet':'act'))};
    const responding=/\?/.test(playerText)||pace||state.boundary;
    const profile=cast.find(c=>c.id===p.id)?.profile;
    const candidates=tacticCandidates(profile,p.attempts,{responding:!!responding,channel,hasHistory:p.intents.some(i=>ended(i.status)||i.status==='offered')||p.attempts.length>0});
    const tactic=queryBestContent(candidates.map(t=>({...TACTICS.find(x=>x.id===t.id),...t})),p.views);
    return {id:p.id,intent,tactic};
  });
  return {state,selections,playerText,pace,channel,initiative};
}
export function flowAim(plan,id){return plan.selections.find(s=>s.id===id)?.intent?.text||'';}
export function flowPrompt(plan){
  const actors=plan.state.people.map(p=>{
    const sel=plan.selections.find(s=>s.id===p.id);
    return {id:p.id,name:p.name,next:sel?.tactic?.text,...(p.attempts.length?{outcomes:p.attempts.slice(-3)}:{}),intents:[...new Map([sel?.intent,...p.intents.slice(-8).reverse()].filter(Boolean).map(i=>[i.id,i])).values()].slice(0,8).map(i=>({id:i.id,...(sel?.intent?.id===i.id?{}:{text:i.text}),status:i.status==='open'&&p.views[i.id]>0?'cued':i.status,...(i.origin==='agenda'?{goal:i.goal_state||'pending'}:{}),...(i.evidence?{evidence:i.evidence}:{} )}))};
  });
  const view={turn:plan.state.turn+1,actors,prior_player_narration:plan.state.anchors,boundary:plan.state.boundary};
  const suffix='\n'+flowRule(plan.initiative)+'\n'+FLOW_SCHEMA+'\n'+ATTEMPT_SCHEMA;
  // Bound dynamic context without deleting the complete persisted ledger. Preserve
  // all speaker identities and the most recent intentions before older narration.
  let json=JSON.stringify(view);
  while(FLOW_HEAD.length+json.length+suffix.length>FLOW_PROMPT_MAX){
    if(view.prior_player_narration.length>1)view.prior_player_narration=view.prior_player_narration.slice(1);
    else{const p=[...actors].sort((a,b)=>b.intents.length-a.intents.length).find(p=>p.intents.length>1);
      if(p)p.intents.pop();else if(actors.some(p=>p.outcomes?.length)){for(const a of actors)if(a.outcomes?.length)a.outcomes.shift();}else if(view.prior_player_narration.length)view.prior_player_narration=[];else break;}
    json=JSON.stringify(view);
  }
  return FLOW_HEAD+json+suffix;
}
// Each silent turn starts at its first character line. Keep all witnesses'
// replies together, even across a long series of turns without a player line.
export function recentExchanges(history=[],maxExchanges=10,maxCharacters=18000){
  const starts=l=>l.speaker==='palor'||l.turn_start;
  let start=0,n=0;
  for(let i=history.length-1;i>=0;i--)if(starts(history[i])&&++n>maxExchanges){start=history.findIndex((l,j)=>j>i&&starts(l));break;}
  let rows=history.slice(start),size=rows.reduce((n,l)=>n+String(l.text||'').length,0);
  while(size>maxCharacters&&rows.length){const next=rows.findIndex((l,i)=>i>0&&starts(l));if(next<0)break;size-=rows.slice(0,next).reduce((n,l)=>n+String(l.text||'').length,0);rows=rows.slice(next);}
  return rows;
}
function changes(plan,raw,spoken){
  const list=[],seen=new Set();
  for(const x of Array.isArray(raw)?raw.slice(0,8):[]){
    const p=plan.state.people.find(p=>p.id===x?.actor_id),own=spoken.find(s=>s.id===x?.actor_id);
    if(!p||!own||seen.has(p.id)||!['offered','addressed','closed'].includes(x?.status)||typeof x.quote!=='string')continue;
    const quote=x.quote.trim();if(quote.length<4||quote.length>240)continue;
    const fromOwn=own.text.includes(quote),fromPlayer=plan.playerText.includes(quote);
    if(x.status==='offered'?!fromOwn:!fromOwn&&!fromPlayer)continue;
    if(x.status==='offered'&&plainAnswer(own.text,plan.playerText))continue;
    const i=p.intents.find(i=>i.id===x.intent_id||(x.intent_id==='new'&&i.id==='i_'+key(p.id+'\n'+quote)));
    if(!i&&!(x.intent_id==='new'&&x.status==='offered'))continue;
    seen.add(p.id);list.push({p,i,status:x.status,quote,speaker:fromOwn?p.id:'player',line_id:fromOwn?own.line_id:null});
  }
  return list;
}
export function flowIssues(plan,raw,spoken){
  return changes(plan,raw,spoken).filter(x=>x.status==='offered'&&x.i&&(ended(x.i.status)||x.i.status==='offered'))
    .map(x=>x.p.name+': a már felvetett vagy lezárt kérés újraindul ('+x.i.id+')');
}
export function commitFlow(plan,raw,spoken=[],attempts=[]){
  const next=structuredClone(plan.state);next.turn++;
  for(const sel of plan.selections){
    if(!spoken.some(s=>s.id===sel.id))continue;
    const p=next.people.find(p=>p.id===sel.id);
    if(sel.intent){p.views=recordSelection(p.views,sel.intent.id);const goal=p.intents.find(i=>i.id===sel.intent.id);if(goal)goal.last_context=eventKey(plan.playerText);}
    if(sel.tactic){p.views=recordSelection(p.views,sel.tactic.id);p.last=sel.tactic.id;}
  }
  for(const x of changes(plan,raw,spoken)){
    const p=next.people.find(p=>p.id===x.p.id);
    let i=x.i?p.intents.find(i=>i.id===x.i.id):null;
    if(i&&ended(i.status))continue; // a model can retire an intent, never reopen it
    if(!i){
      const id='i_'+key(p.id+'\n'+x.quote);
      i=p.intents.find(i=>i.id===id);
      if(i&&ended(i.status))continue;
      if(!i){i={id,text:x.quote,status:'open',origin:'utterance'};p.intents.push(i);}
    }
    i.status=x.status;i.evidence={speaker:x.speaker,quote:x.quote,...(x.line_id?{line_id:x.line_id}:{})};i.turn=next.turn;
    p.intents=trimIntents(p.intents);
  }
  recordAttempts(next,attempts,{playerText:plan.playerText,spoken});
  // Raw narration remains attributed, not distilled into invented event facts.
  const narration=[...plan.playerText.matchAll(/\*([^*]+)\*/g)].map(m=>clean(m[1],500)).filter(Boolean).join(' / ').slice(0,700);
  if(narration&&!next.anchors.some(a=>a.text===narration))next.anchors.push({turn:next.turn,text:narration});
  next.anchors=next.anchors.slice(-6);
  // These are local prompts/attempts, never a write to profiles, memories or social scores.
  return next;
}

export function flowSuggestionContext(state){
  return (state?.people||[]).flatMap(p=>p.intents.filter(i=>i.status==='offered'||ended(i.status)).map(i=>p.name+': '+i.text+' ['+i.status+']')).slice(-8).join('\n').slice(0,1600);
}
