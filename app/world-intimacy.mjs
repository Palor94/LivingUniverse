// Play can read an individual's preferences, but only the background world
// compares pairs. A preference neither fixes a scene role nor implies consent.
import {pairKey} from './world-common.mjs';
import {hasDirectIntimacy,interviewTraits,playIntimacyText} from './play/intimacy-profile.mjs';
import {personalPreferences} from './play/intimate-style.mjs';

import {normalizeIntimateTag,tastes,scale,commonTastes,complementary} from './intimate-portrait.mjs';
export {normalizeIntimateTag};
const fixed=['aktív','passzív'];

export function npcPreferences(profile,interview=interviewTraits(profile)){
  const v=profile?.values||{};
  const explicitRole=Object.hasOwn(v,'sexual_role');
  const value=normalizeIntimateTag(explicitRole?v.sexual_role?.value:interview.sexual_role);
  const role=fixed.includes(value)||value==='váltós'?value:'';
  const {preferred,limits,listed:likes}=tastes(profile,interview);
  // A role on his list rules it out for him. A versatile partner can still
  // choose the other role. A missing preference earns no ranking bonus.
  const flexible=Object.hasOwn(v,'role_flexibility')?scale(profile,'role_flexibility')>=.6:!explicitRole&&interview.flexible;
  const roles=(fixed.includes(role)&&!flexible?[role]:fixed).filter(r=>!limits.has(r));
  const style=hasDirectIntimacy(profile)?personalPreferences(playIntimacyText(profile)).preferences:{};
  return {role,roles,likes,limits,style,preferred};
}

// A conflict excludes sex, not the visit. An unfilled field neither helps nor
// hurts. If both supplied lists, they need a shared, mutually allowed option.
export function npcFit(a,b){
  if(a.limits.has('szex')||b.limits.has('szex')||!a.roles.some(x=>b.roles.some(y=>x!==y)))return {rank:-1,shared:[]};
  const mutual=a.likes.size&&b.likes.size;
  const options=mutual?[...a.likes].filter(tag=>b.likes.has(tag)):[...a.likes,...b.likes];
  const item=(p,tag)=>p.preferred?.find(t=>t.tag===tag);
  const allowed=options.filter(tag=>!a.limits.has(tag)&&!b.limits.has(tag)&&
    complementary(item(a,tag)?.direction,item(b,tag)?.direction));
  if((a.likes.size||b.likes.size)&&!allowed.length)return {rank:-1,shared:[]};
  const shared=mutual?allowed.sort():[];
  const rolesFit=a.role&&b.role&&(a.role!==b.role||a.role==='váltós');
  // An interview can describe a shared pace or manner without naming any
  // fetish. This only breaks ties between otherwise equally good matches.
  const alike=['pace','manner'].some(k=>a.style?.[k]&&a.style[k]===b.style?.[k]);
  const tastes=commonTastes(a,b);
  const affinity=tastes.slice(0,3).reduce((sum,t)=>sum+(t.weight-1)*.08,0);
  return {rank:Number(!!rolesFit)+Number(shared.length>0)+(alike ? .25 : 0)+affinity,shared};
}

// Give the GM a bounded shortlist from existing relationships. No biographies,
// unilateral tastes, blocked lists or profiles of absent men are copied here.
export function npcPairGuide(cast,known,intentions){
  const wanted=new Map(intentions.map(i=>[i.id,i.wants_to_meet]));
  const candidates=[],prefs=cast.map(c=>npcPreferences(c.profile)),mutual=new Map();
  const role=p=>p.roles.length===1?p.roles[0]:p.role;
  for(let i=0;i<cast.length;i++)for(let j=i+1;j<cast.length;j++){
    const a=cast[i].id,b=cast[j].id;
    if(!known.has(pairKey(a,b)))continue;
    const {rank,shared}=npcFit(prefs[i],prefs[j]);
    const interest=Number(!!wanted.get(a)?.includes(b))+Number(!!wanted.get(b)?.includes(a));
    if(rank>=0&&interest===2){
      if(!mutual.has(a))mutual.set(a,new Set());
      mutual.get(a).add(b);
    }
    if(!rank)continue;
    const roles=prefs[i].role&&prefs[j].role?' ('+role(prefs[i])+' / '+role(prefs[j])+')':'';
    const options=commonTastes(prefs[i],prefs[j]).filter(t=>t.weight>=3).map(t=>t.tag);
    const likes=[...new Set([...shared,...options])].filter(tag=>tag.length<=80).slice(0,2);
    const cue=rank<0?'szex nélkül':'összeillő'+roles+(likes.length?', közös érdeklődés: '+likes.join(', '):'');
    candidates.push({interest,rank,line:a+' + '+b+' — '+cue});
  }
  const groups=[];
  outer:for(const [a,others] of mutual)for(const b of others)for(const c of mutual.get(b)||[]){
    if(!others.has(c))continue;
    groups.push([a,b,c].join(' + '));
    if(groups.length===2)break outer;
  }
  if(!candidates.length&&!groups.length)return '';
  return ['PÁROK A JÁTÉKMESTERNEK (bizalmas, nem a szereplők tudása):',
    ...(groups.length?['Mindhárman külön találkoznának egymással. Szervezhetnek közös programot, a továbbiakról külön döntsenek. '+groups.join(' / ')]:[]),
    ...candidates.sort((a,b)=>b.interest-a.interest||b.rank-a.rank).slice(0,12).map(p=>p.line)].join('\n');
}

// Only direct participation in committed events counts. A private meeting
// between two men cannot be inferred from each man's separate encounters.
export function relationshipCue(all,actor,known,day,palorId){
  if(!known.size)return '';
  const rows=all(`SELECT e.world_day, json_extract(e.payload_json,'$.character_ids') ids,
    json_extract(e.payload_json,'$.private_life') pair
    FROM world_events e WHERE e.rewound_at IS NULL AND e.status IN ('accepted','applied')
      AND e.world_day<=? AND json_valid(e.payload_json)
      AND (json_extract(e.payload_json,'$.intimate')=1 OR json_extract(e.payload_json,'$.private_life.phase')='interest')
      AND EXISTS(SELECT 1 FROM json_each(e.payload_json,'$.character_ids') WHERE value=?)
    ORDER BY e.world_day DESC,e.rowid DESC LIMIT 40`,day,actor.id);
  const encounters=new Map(),interests=new Set();
  let rivalry=false;
  for(const row of rows){
    const ids=JSON.parse(row.ids||'[]');
    if(!Array.isArray(ids)||!ids.includes(actor.id))continue;
    if(ids.length>2){
      if(ids.includes(palorId)&&ids.some(id=>id!==actor.id&&id!==palorId&&known.has(id)))rivalry=true;
      continue;
    }
    const other=ids.find(id=>id!==actor.id);
    if(!other||other===palorId||!known.has(other))continue;
    const pair=typeof row.pair==='string'&&row.pair.startsWith('{')?JSON.parse(row.pair):null;
    if(pair?.phase==='interest'){
      if(pair.from===actor.id)interests.add(other);
      continue;
    }
    encounters.set(other,(encounters.get(other)||0)+1);
  }
  const cues=[];
  for(const [id,count] of encounters)if(count>=2)cues.push(known.get(id)+' és te többször voltatok együtt. Bizalmas múlt. Saját korábbi élményed alapján döntsd el, újra keresed-e.');
  for(const id of interests)if(!encounters.has(id))cues.push(known.get(id)+' felé már te közeledtél. A viszonzásáról ebből semmit sem tudsz.');
  if(rivalry&&scale(actor.profile,'possessiveness')>.4)cues.unshift('Már voltál Palorral társas intim helyzetben. Mérlegeld a saját féltékenységedet. Más viszonyáról ne találgass.');
  return cues.slice(0,3).join('\n');
}

// Check the partner IDs again even if a model skipped the shortlist. A group
// event doesn't identify individual partners, so every pair must be compatible.
// The literal check also catches common suffixed forms in Hungarian prose.
const suffix=/^(?:ban|ben|ba|be|on|en|ön|n|ot|at|et|öt|t|val|vel|sal|sel|szal|szel|al|el|ra|re|os|es|ös|ozás|ezés)?$/u;
function mentions(text,tag){
  const words=text.match(/[\p{L}\p{N}]+/gu)||[];
  const phrase=tag.match(/[\p{L}\p{N}]+/gu)?.join(' ');
  if(!phrase)return false;
  const joined=' '+words.join(' ')+' ',needle=' '+phrase;
  for(let at=joined.indexOf(needle);at>=0;at=joined.indexOf(needle,at+1)){
    const end=at+needle.length;
    if(suffix.test(joined.slice(end,joined.indexOf(' ',end))))return true;
  }
  return false;
}

// A model may omit the mandatory flag. Look only for a few explicit forms
// in the summary, guarding against common denials and reported speech.
const act=/(?:^|[^\p{L}])(?:szexelt(?:ek|ünk)|szeretkezt(?:ek|ünk)|lefeküdt(?:ek egymással|ünk egymással))(?!\p{L})/iu;
const indirect=/[?„”"]|(?:^|[^\p{L}])(?:nem|sem|soha|mégsem|se|ha|volna|talán|régen|korábban|tegnap|emlé\p{L}*|beszél\p{L}*|mesél\p{L}*|hogy|vajon|szerinte)(?!\p{L})/iu;
const reported=summary=>typeof summary==='string'&&summary.split(/[.!;\n]+/u).some(s=>act.test(s)&&!indirect.test(s));

// true = private intimate event, false = do not mark it, null = reject it.
export function worldIntimacy(raw,ids,profile){
  if(ids.length<2)return raw.intimate===true;
  const intimate=raw.intimate===true||reported(raw.summary);
  // A memory by itself cannot establish what happened, but an incompatible
  // encounter should not enter the record through a participant's memory.
  if(!intimate&&!(Array.isArray(raw.memories)&&raw.memories.some(m=>reported(m?.text))))return false;
  const texts=[raw.title,raw.summary];
  for(const [list,field] of [['memories','text'],['interactions','quote'],['level_changes','reason']]){
    if(Array.isArray(raw[list]))for(const item of raw[list])texts.push(item?.[field]);
  }
  const text=normalizeIntimateTag(texts.filter(s=>typeof s==='string').join(' '));
  const prefs=ids.map(id=>npcPreferences(profile(id)));
  for(const [i,p] of prefs.entries()){
    if([...p.limits].some(tag=>!fixed.includes(tag)&&mentions(text,tag)))return null;
    for(let j=0;j<i;j++)if(npcFit(p,prefs[j]).rank<0)return null;
  }
  return intimate;
}
