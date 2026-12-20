// A plan is local to one response. Only the chosen text is persisted. Never
// advance the clock, write a memo or learn from a hypothetical action.
import {choiceGuard,advanceScene} from './scene-state.mjs';
import {turnBody} from './body-tracker.mjs';
import {sceneRole,roleIds,conflictsWithRole} from './suggestion-roles.mjs';

export const choiceWeights=Object.freeze({situation:25,response:20,physical:15,voice:15,intent:10,variety:10,creativity:5});
const kinds=['folytatas','reakcio','szo','valtoztatas','kezdemenyezes','otlet'];
const fold=t=>String(t||'').toLocaleLowerCase('hu').normalize('NFD').replace(/\p{M}/gu,'').trim();
const tokens=t=>fold(t).match(/[a-z0-9]{4,}/g)||[];
const change=/\b(?:lassabban|lassit\w*|finomabban|gyengedebben|gyors\w*|erosebb\w*|fordulok|atfordulok|valtoztatok|igazitok)\b/;
const rest=/\b(?:szusszan\w*|pihen\w*|lassit\w*|kivar\w*|varok|lassabban|szunet\w*|maradj\w*|kifuj\w*|csend\w*)\b/;
const accelerate=/\b(?:gyorsit\w*|gyorsabban|erosebben|hevesebben|fokozom|szaporabban)\b/;
const stays=/\b(?:igy marad\w*|ugyanigy|tovabb|folytat\w*|ugyanaz\w*|maradok|meg mindig)\b/;
const answers=/^(?:igen|nem|rendben|persze|szivesen|jolesik|nekem is|en is|ertem|koszon\w*|erzem|pont igy|igazad van|oke)\b/;
const surprise=/\b(?:fogadjunk|otlet\w*|kiprobal\w*|jatsz\w*|verseny\w*|meglep\w*|talald ki)\b/;
const stageSensitive=new Set(['resting','settled','left']);
const matches={kiss:'csókol',hug:'ölel',touch:'simogat'};
const same=(a,b)=>a.by===b.by&&a.to===b.to&&a.act===b.act;
const pending=r=>r.status==='open'||r.status==='accepted';
const baseStyle=t=>t.includes('*')?t.replace(/\*[^*]*\*/gu,'').trim()?'mixed':'action':'speech';

export function directionOf(text){
  const s=fold(text);
  if(change.test(s))return 'valtoztatas';
  if(stays.test(s))return 'folytatas';
  if(answers.test(s))return 'reakcio';
  if(surprise.test(s))return 'otlet';
  return baseStyle(text)==='speech'?'szo':'kezdemenyezes';
}

function voiceFit(text,learned,direction){
  const style=learned?.style;
  const format=style?.format||learned?.pickedFormat;
  const scores=[];
  if(learned?.pickedDirection)scores.push(learned.pickedDirection===direction);
  if(format)scores.push(format===baseStyle(text));
  if(style?.length){
    const count=text.trim().split(/\s+/).length;
    scores.push(style.length==='short'?count<=8:count>=12);
  }
  if(typeof style?.question==='boolean')scores.push(text.includes('?')===style.question);
  return scores.length?scores.filter(Boolean).length/scores.length:.5;
}

export function choicePlan(state,{cast,body,role=null,last='',learned}={}){
  if(!state||!cast?.length)return null;
  const pid=cast[0].id,partner=cast.length===2?cast[1]:null;
  const ids=cast.map(p=>p.id),baseGuard=choiceGuard(state,cast,body);
  const recent=new Set(tokens(last)),cache=new Map();
  const waiting=state.reactions?.filter(r=>r.to===pid&&r.status==='pending')||[];
  const asks=state.requests.filter(r=>r.to===pid&&pending(r));
  const active=!!(state.actions.length||state.history.length||asks.length||waiting.length||state.pace||
    state.leader_id||state.tempo_id||Object.keys(state.motives||{}).length||Object.keys(state.emotions||{}).length||
    Object.values(state.individual).some(p=>p?.phase)||learned?.playerPrompt||learned?.partnerPrompt||learned?.pickedFormat);
  function project(text){
    const s=fold(text),told=baseStyle(text)!=='speech';
    if(conflictsWithRole(text,role)||role&&partner&&sceneRole(role,{partner:partner.name,player:text})!==role)return {drop:'role'};
    const conflict=baseGuard(text);
    if(conflict)return {drop:conflict};
    // Each candidate begins at the committed scene. No candidate can become
    // evidence in another, including a hand freed or a request fulfilled.
    const copy=structuredClone(state),pose=structuredClone(body);
    const changed=turnBody(pose,null,{cast,lines:[{speaker:pid,text}],at:null});
    const result=advanceScene(copy,{cast,turnId:'preview',previousBody:pose,body:changed,
      lines:[{id:pid,text}],roles:partner?roleIds(ids,role):null});
    const future=result.state;
    const actions=future.history.filter(a=>a.turnId==='preview'&&a.by===pid);
    const targets=partner?[partner.id]:[...new Set(actions.map(a=>a.to))];
    const goals=targets.map(id=>state.motives?.[id]?.kind).filter(Boolean);
    const resting=targets.some(id=>stageSensitive.has(state.individual[id]?.phase))||goals.includes('rest');
    const gentle=rest.test(s);
    if((resting||goals.includes('slower'))&&accelerate.test(s)&&!/\b(?:ne|nem)\b/.test(s))return {drop:'rest'};
    if(actions.some(a=>state.individual[a.to]?.phase==='left'))return {drop:'absent'};
    if(goals.includes('space')&&actions.some(a=>!state.actions.some(b=>same(a,b))))return {drop:'space'};
    const fulfilled=asks.some(r=>future.requests.some(b=>b.by===r.by&&b.to===pid&&b.act===r.act&&b.text===r.text&&b.status==='fulfilled'));
    const responds=fulfilled||answers.test(s)||waiting.some(r=>actions.some(a=>a.to===r.by))||
      tokens(text).some(w=>recent.has(w))||asks.some(r=>future.requests.some(b=>b.by===r.by&&b.text===r.text&&b.status!==r.status));
    const ongoing=stays.test(s)||actions.some(a=>state.actions.some(b=>same(a,b)));
    const intent=fulfilled||goals.some(k=>matches[k]&&actions.some(a=>matches[k]===a.act)||
      ['slower','rest'].includes(k)&&gentle||k==='continue'&&ongoing||k==='faster'&&accelerate.test(s)||
      k==='space'&&/\b(?:hatralepek|teret|elhuzodom)\b/.test(s)||k==='closeness'&&/\b(?:kozelebb|odabujok)\b/.test(s));
    const fit=actions.some(a=>a.to===partner?.id&&learned?.partnerLikes?.includes(a.act))||
      future.pace!==state.pace&&learned?.partnerLikes?.includes(future.pace);
    const creative=surprise.test(s);
    const kind=change.test(s)?'valtoztatas':ongoing?'folytatas':responds?'reakcio':directionOf(text);
    const components={
      situation:fulfilled||gentle&&resting||intent ? 1 : responds||ongoing||fit ? .8 : resting&&told ? .2 : .5,
      response:fulfilled ? 1 : responds ? .9 : waiting.length||asks.length ? .1 : .5,
      physical:ongoing||actions.length&&result.body?.acts?.length||changed!==pose&&changed?.people?.length?1:.6,
      voice:voiceFit(text,learned,kind),intent:intent ? 1 : fit ? .8 : goals.length ? .3 : .5,
      variety:ongoing ? .4 : 1,creativity:creative?1:.5
    };
    return {drop:null,kind,fulfilled,components,score:Object.entries(choiceWeights).reduce((n,[k,w])=>n+w*components[k],0)};
  }
  function evaluate(text){
    if(!cache.has(text))cache.set(text,project(text));
    return cache.get(text);
  }
  return {active,evaluate,guard:text=>evaluate(text).drop};
}

// Rank within a direction first. Reserve another slot for a different viable
// outcome before filling remaining spaces with second variants.
export function rankDirections(ranked,plan,take){
  if(!plan)return false;
  const explicit=ranked.some(x=>kinds.includes(x.direction)&&x.direction!=='szo');
  if(!plan.active&&!explicit)return false;
  const scored=[];
  for(const entry of ranked){
    const result=plan.evaluate(entry.text);
    if(result.drop)continue;
    const kind=kinds.includes(entry.direction)?entry.direction:entry.direction==='csavar'?'otlet':result.kind;
    const score=result.score-entry.penalty-(entry.repeated?choiceWeights.variety:0);
    scored.push({...entry,kind,score});
  }
  scored.sort((a,b)=>b.score-a.score);
  const used=new Set();
  for(const entry of scored)if(!used.has(entry.kind)&&take(entry))used.add(entry.kind);
  for(const entry of scored)take(entry);
  return true;
}
