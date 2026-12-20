// Local, reversible observations; these scores never change canonical traits or consent.
// A quoted outcome is a bounded interpretation of this scene, not a verified world event.
import {createHash} from 'node:crypto';
export const TACTIC_IDS=['respond','act','share','reframe','quiet'];
const fold=s=>String(s||'').normalize('NFKD').replace(/\p{M}/gu,'').toLocaleLowerCase('hu');
const STOP=new Set(['palor','keres','szeret','akar','besze','celo','celj','most','hogy','veled','neked','magam','egyik','masik','ennek','ebben','lehet','kozelebb','jutni','eredmeny','proba'].map(w=>w.slice(0,4)));
const words=s=>new Set((fold(s).replace(/^(?:kozelebb jutni a cel(?:od|ja)hoz|beszelni arrol, ami foglalkoztat(?:ja)?|szova tenni, hogy palor nem tartotta meg):\s*/,'').match(/\p{L}{4,}/gu)||[]).map(w=>w.slice(0,4)).filter(w=>!STOP.has(w)));
const share=(a,b)=>{const A=words(a),B=words(b);return [...A].filter(w=>B.has(w)).length;};
export const eventKey=s=>createHash('sha256').update(String(s||'')).digest('hex').slice(0,16);
export function relevantOpportunity(goal,playerText){
  // Topic overlap is not changed circumstances. Only a current, affirmative
  // invitation/action can re-cue a still-open background goal.
  return !!playerText&&share(goal,playerText)>=2&&!/[?？"„”«»]/.test(playerText)&&
    !unrealized.test(playerText)&&/(?:segítek|segítünk|kezdjük|kezdhetjük|csináljuk|megcsinálhatjuk|gyere|mutasd|hozd|odaadom|átadom|visszahozom)/iu.test(playerText);
}
export function tacticCandidates(profile,attempts=[],{responding=false,channel='in_person',hasHistory=false}={}){
  const v=id=>{const n=profile?.values?.[id]?.value;return Number.isFinite(n)?n:null;};
  const score={respond:3,act:2,share:2,reframe:2,quiet:2};
  if(v('directness')>=7)score.respond++;
  if(v('directness')!==null&&v('directness')<=3)score.reframe++;
  if(v('expressiveness')>=7)score.share+=2;
  if(v('expressiveness')!==null&&v('expressiveness')<=3)score.quiet+=2;
  if(v('autonomy')>=7)score.act++;
  for(const a of attempts.slice(-4))if(TACTIC_IDS.includes(a.tactic)){
    if(a.outcome==='failed')score[a.tactic]-=3;
    if(a.outcome==='succeeded')score[a.tactic]++;
  }
  const eligible=id=>responding?id==='respond':(id!=='act'||channel==='in_person')&&(id!=='reframe'||hasHistory);
  const best=Math.max(...TACTIC_IDS.filter(eligible).map(id=>score[id]));
  return TACTIC_IDS.map(id=>({id,complexity:score[id],eligible:eligible(id)&&score[id]>=best-1}));
}
const unrealized=/(?:^|[^\p{L}])(?:ha|talán|majd|holnap|később|fogok|fogunk|mondta|mondtam|mondtad|szerinte|ígérem|nem|ne|nincs|soha)(?=$|[^\p{L}])/iu;
function sourceSentence(source,quote){
  const at=source.indexOf(quote),before=source.slice(0,at),after=source.slice(at+quote.length);
  const start=Math.max(before.lastIndexOf('.'),before.lastIndexOf('!'),before.lastIndexOf('?'),before.lastIndexOf('\n'))+1;
  const tail=after.search(/[.!?\n]/u);
  return source.slice(start,at+quote.length+(tail<0?after.length:tail+1));
}
export function recordAttempts(state,raw,{playerText='',spoken=[]}={}){
  const seen=new Set();
  for(const a of Array.isArray(raw)?raw.slice(0,8):[]){
    const p=state.people.find(p=>p.id===a?.actor_id),own=spoken.find(s=>s.id===a?.actor_id);
    const goal=p?.intents.find(i=>i.id===a?.intent_id&&i.origin==='agenda');
    if(!p||!own||!goal||seen.has(p.id)||!TACTIC_IDS.includes(a?.tactic)||!['attempted','deferred','failed','succeeded'].includes(a?.outcome)||typeof a.quote!=='string')continue;
    const quote=a.quote.trim();if(quote.length<4||quote.length>240)continue;
    const fromOwn=own.text.includes(quote),fromPlayer=playerText.includes(quote);
    if(a.outcome==='attempted'||a.outcome==='deferred'){if(!fromOwn)continue;}
    else if(!fromOwn&&!fromPlayer)continue;
    const prior=(p.attempts||[]).filter(x=>x.intent_id===goal.id&&x.outcome==='attempted').at(-1);
    if(['failed','succeeded'].includes(a.outcome)&&!prior)continue;
    const priorId=prior&&(prior.attempt_id||eventKey(goal.id+'\n'+prior.turn+'\n'+prior.tactic+'\n'+prior.evidence?.quote));
    if(['failed','succeeded'].includes(a.outcome)&&(p.attempts||[]).some(x=>x.attempt_id===priorId&&['failed','succeeded'].includes(x.outcome)))continue;
    const scope=sourceSentence(fromOwn?own.text:playerText,quote);
    if(a.outcome==='attempted'&&unrealized.test(scope))continue;
    // A request, promise or negation never becomes a completed goal.
    if(['failed','succeeded'].includes(a.outcome)&&share(goal.text+' '+(prior.expected||''),scope)<1)continue;
    if(a.outcome==='succeeded'&&(unrealized.test(scope)||/[?？]/.test(scope)||!/(?:kész (?:van|lett)|elkészült|sikerült|befejeztem|befejeztük|elvégeztem|megcsináltam|megtettem|átadtam|visszahoztam)/iu.test(scope)))continue;
    if(a.outcome==='failed'&&!/(?:nem (?:sikerült|ment|működött|tudok|fogok|kérek|szeretnék)|elbuktam|elutasít|visszautasít)/iu.test(scope))continue;
    const item={intent_id:goal.id,...(a.outcome==='attempted'?{attempt_id:eventKey(goal.id+'\n'+state.turn+'\n'+a.tactic+'\n'+quote)}:['failed','succeeded'].includes(a.outcome)?{attempt_id:priorId}:{}),tactic:['failed','succeeded'].includes(a.outcome)?prior.tactic:a.tactic,outcome:a.outcome,turn:state.turn,expected:typeof a.expected==='string'?a.expected.trim().slice(0,120):'',evidence:{speaker:fromOwn?p.id:'player',quote,...(fromOwn&&own.line_id?{line_id:own.line_id}:{})}};
    p.attempts=[...(p.attempts||[]),item].slice(-8);
    if(a.outcome==='succeeded')goal.goal_state='satisfied';
    seen.add(p.id);
  }
}
// Only a spoken request can be re-offered. In particular "hozz" is an
// imperative, "hozzád" is not, and an actor moving closer is not a request.
const requestWords=/(?:^|[^\p{L}])(?:segíts(?:etek)?|segítenél|segítenétek|kérek|kérlek|szeretném|szeretnék|akarom|jól jönne|rám férne|közreműködés\p{L}*|gyere|maradj|mutasd|folytasd|nézd|hozz(?:ál|atok)?|adnál|megtennéd|tudnál|kellene)(?!\p{L})/iu;
// A model may mark its own answer as another offer. Require the whole spoken
// turn to fit, since even a simple yes can be followed by a genuine request.
export function plainAnswer(line,playerText){
  const spoken=line.replace(/\*[^*]*\*/gu,' ').replace(/\s+/gu,' ').trim();
  if(/^(?:hát |na )?(?:persze|igen|rendben|jó|oké)(?:, (?:fiam|tesó|doki|Palor))?(?:, ha (?:azt )?(?:szeretnéd|akarod|kéred))?[.!…]*$/iu.test(spoken))return true;
  return /(?:^|[^\p{L}])miért(?!\p{L})/iu.test(playerText)&&/^mert [^?.!？…]+(?:\. ennyi)?[.…]*$/iu.test(spoken)&&
    /\p{L}(?:tam|tem|tunk|tünk|ott|ött|ett)(?!\p{L})/iu.test(spoken)&&
    !requestWords.test(spoken)&&!/(?:\p{L}j(?:ál|él|unk|ünk|atok|etek)?|kérhetn\p{L}*|add|tedd|mondd|fogd|légy)(?!\p{L})/iu.test(spoken);
}
function requestSpans(line,proposed,prior,playerText){
  // Splitting at stage directions keeps every quote contiguous in the draft.
  const spans=[];
  for(const part of line.split(/\*[^*]*\*/u))for(const m of part.matchAll(/[^.!?？…\n]+[.!?？…]*/gu)){
    const text=m[0].trim();
    const request=requestWords.test(text);
    if(text.length<4||(!request&&!/[?？]/u.test(text)&&!(proposed&&(text.includes(proposed)||proposed.includes(text)))))continue;
    // Let him ask the same personal question back. This exception is narrow:
    // a request for action or a question he himself already asked still goes
    // to the reviewer, including when flow metadata is missing.
    const reciprocal=/^(?:(?:és|hát) )?(?:te|neked|nálad|hogy érted|tényleg)\?$/iu.test(text)||
      (!request&&/^(?:és )?(?:mi |mit |mire |hogyan ).+\?$/iu.test(text)&&/\?/u.test(playerText)&&share(text,playerText)>=2);
    if(reciprocal&&!prior.some(i=>share(text,i.text)>=2||fold(i.text).includes(fold(text))))continue;
    spans.push({id:'s'+spans.length,text});
    if(spans.length===4)return spans;
  }
  return spans;
}
export function ambiguousRequests(plan,raw,spoken){
  const checks=[];
  for(const s of spoken){
    const p=plan.state.people.find(p=>p.id===s.id);if(!p)continue;
    const old=p.intents.filter(i=>['offered','addressed','closed'].includes(i.status));if(!old.length)continue;
    const proposed=Array.isArray(raw)?raw.find(x=>x?.actor_id===p.id&&x.status==='offered'&&typeof x.quote==='string'&&x.quote.trim().length>=4&&x.quote.length<=240&&s.text.includes(x.quote.trim())&&(x.intent_id==='new'||p.intents.some(i=>i.id===x.intent_id))):null;
    if((proposed&&proposed.intent_id!=='new')||plainAnswer(s.text,plan.playerText))continue;
    const spans=requestSpans(s.text,proposed?.quote.trim(),old,plan.playerText);
    if(spans.length)checks.push({actor_id:p.id,prior_ids:old.map(i=>i.id).slice(-8),spans});
  }
  return checks;
}
export function validReview(checks,review,original=[],candidate=[]){
  const normalized=s=>' '+fold(s.replace(/\*[^*]*\*/gu,' ')).replace(/[^\p{L}\p{N}]+/gu,' ').trim()+' ';
  return checks.every(c=>Array.isArray(review)&&review.some(r=>{
    const before=original.find(s=>s.id===c.actor_id)?.text,after=candidate.find(s=>s.id===c.actor_id)?.text;
    if(r?.actor_id!==c.actor_id||!['distinct','repeated'].includes(r.verdict)||typeof r.reason!=='string'||r.reason.trim().length<4||typeof r.quote!=='string'||r.quote.trim().length<4||!before?.includes(r.quote)||!after?.trim())return false;
    return r.verdict==='distinct'||c.prior_ids.includes(r.intent_id)&&c.spans?.some(s=>s.id===r.span_id&&s.text===r.quote)&&!normalized(after).includes(normalized(r.quote))&&!normalized(after).includes(normalized(before));
  }));
}
export function semanticReviewNote(checks){
  return 'SZÁNDÉKELLENŐRZÉS: hasonlítsd össze az előző változat kérésének JELENTÉSÉT a szereplő régi kéréseivel, ne csak a szavait. Ha ugyanazt kéri újra, írj más, ideillő folytatást, új követelés nélkül; lezárt szándékot nem nyithatsz újra. Ha valóban új kérés vagy Palor aktuális kérdésére adott válasz, tartsd meg. A teljes válasz-JSON mellé add: "intent_review":[{"actor_id":"...","verdict":"distinct|repeated","intent_id":"ismétlésnél a régi ID","span_id":"ismétlésnél a megadott kérésrész ID-je","reason":"rövid indok","quote":"ismétlésnél a megadott spans elem teljes text-je; különben pontos saját idézet az előző változatból"}]. Minden ellenőrzött szereplőt értékelj; a flow elhagyása vagy egy gesztus hozzáadása nem javítás: az ismételt kérést cseréld le. Ellenőrzendők: '+JSON.stringify(checks);
}
