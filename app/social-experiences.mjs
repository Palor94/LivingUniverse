// Evidence -> personal interpretation -> directed, bounded change. No model call here.
// A summary proposes a classification of a full spoken line; conservative local checks
// abstain on questions, reported/conditional/future deeds, unknown kinds and absent evidence.
import {readFileSync} from 'node:fs';
import {promises as fs} from 'node:fs';
import path from 'node:path';
import {backup,DatabaseSync} from 'node:sqlite';
import {randomUUID} from 'node:crypto';
import {appraiseEvent,appraiseHeardEvent} from './appraisal.mjs';
import {parse} from './world-common.mjs';

export const EXPERIENCE_METHOD='social-experience-v1';
export const WORLD_EXPERIENCE_METHOD='world-social-experience-v1';
const GROUP_ATTRACTION_METHOD='group-attraction-v1';
export const REPAIR_METHOD='social-repair-v1';
export const WORLD_EXPERIENCE_INSTRUCTION='Opcionális "interactions": legfeljebb 6 világos, megtörtént beszédaktus/cselekvés az esemény tényleges résztvevői között: {"actor_id":"beszélő/cselekvő ID","recipient_id":"címzett ID","kind":"praise|criticism|rejection|help|boundary_respected|attraction","quote":"teljes, pontos megszólalás"}. Csak ha a summary külön sorában pontosan szerepel: Beszélő teljes neve: Címzett teljes neve, megszólalás. Például: Teszt Béla: Teszt Aladár, *Segítek elpakolni.* A quote ekkor *Segítek elpakolni.* A dicséret: Ügyes vagy.; kritika: Ez hibás.; elutasítás: Nem szeretnék veled találkozni.; határ: Tiszteletben tartom a döntésedet.; saját vonzalom: Vonzódom hozzád. Csak a jelenetből indokolt eseteket használd, ne erőltesd ezeket a mondatokat; különben üres lista. Kérdés, idézett hír, jövőbeli ígéret nem megtörtént tett. Vonzalom csak a beszélő saját irányában, soha nem beleegyezés. Ne adj dimenziópontokat, azokat a program számolja.';
export const DIMENSIONS={trust:'bizalom',familiarity:'ismerősség',resentment:'sérelem',loyalty:'számíthatok rá',attraction:'vonzalom',boundaries:'határaim tisztelete'};
export const EXPERIENCE_KINDS=['praise','criticism','rejection','help','boundary_respected','attraction','repair'];
const PATTERNS={
  praise:/ügyes vagy|jól csináltad|büszke vagyok rád|remek munkát végeztél/iu,
  criticism:/rosszul csináltad|ez hibás|nem végeztél jó munkát/iu,
  rejection:/nem (?:szeretnék|akarok) veled (?:találkozni|randizni)|nem vonzódom hozzád/iu,
  help:/\*[^*]*(?:segítek (?:neked|elpakolni|cipelni)|átadom (?:neked )?a (?:csomagot|szerszámot))[^*]*\*/iu,
  boundary_respected:/tiszteletben tartom a (?:döntésedet|határaidat)|rendben, nem erőltetem/iu,
  attraction:/(?<!\p{L})(?:vonzódom hozzád|hozzád vonzódom|tetszel nekem|nekem (?:nagyon )?tetszel|nagyon tetszel|bejössz nekem|nekem bejössz|vonzónak talállak|kívánlak|vágyom rád|odavagyok érted)(?!\p{L})/iu,
  // Only an explicit present release by the affected character, never an apology by someone else.
  repair:/^(?:Palor,\s*)?(?:megbocsátok(?: neked)?|ezt a sérelmet (?:elengedem|rendezettnek tekintem))[.!]?$/iu
};
const text=x=>typeof x==='string'?x.trim():'';
const uncertain=/[?？„”"«»]|(?:^|[^\p{L}])(?:ha|talán|majd|holnap|később|fogok|mondta|mondtam|mondtad|mesélte|szerinte|ígérem|próbálok)(?=$|[^\p{L}])/iu;
export const EXPERIENCE_INSTRUCTION='"experiences": legfeljebb 3 tényleges, világos beszédaktus, csak az alábbi típusok: praise (dicséret), criticism (kritika), rejection (elutasítás), help (megtörtént segítség *cselekvésként*), boundary_respected (határ elfogadása), attraction (a szereplő saját kifejezett vonzalma), repair (saját sérelemelengedés, lásd alább). {"kind":"...","quote":"a beszélgetés egy teljes sorának pontos szövege, beszélőnév nélkül"}. Az első öt csak Palor tettéről a szereplő felé; attraction csak a szereplő saját mondatából. Kérdés, idézett hír, feltétel, jövőbeli ígéret vagy beleegyezés kitalálása tilos. repair: legfeljebb egy saját, kifejezett sérelemelengedés (nem Palor bocsánatkérése), pontos saját idézettel és egy "resolves":["korábbi sérelemazonosító"] mezővel a megadott rendezhető listából. Nem kötelező megbocsátani; ne következtesd udvariasságból vagy segítségből. Ha nem világos, üres lista; nem kötelező találni eseményt.';

export async function backupBeforeSocialExperiences(db,dataDir){
  if(!db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='characters'").get()||db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='social_experiences'").get())return null;
  const dir=path.join(dataDir,'backups');await fs.mkdir(dir,{recursive:true});
  const file=path.join(dir,'before-social-experiences-'+randomUUID()+'.sqlite');await backup(db,file);
  const check=new DatabaseSync(file,{readOnly:true});
  try{if(check.prepare('PRAGMA integrity_check').get().integrity_check!=='ok'||check.prepare('PRAGMA foreign_key_check').all().length)throw Error('Social experience migration backup verification failed');}finally{check.close();}
  return file;
}

export function validateExperienceText(x){
  const quote=text(x?.quote),kind=x?.kind;
  if(typeof kind!=='string'||!Object.hasOwn(PATTERNS,kind)||!quote||quote.length>600||uncertain.test(quote)||!PATTERNS[kind].test(quote))return null;
  if(['praise','help','attraction'].includes(kind)&&/(?:^|[^\p{L}])(?:nem|soha|mégsem)(?=$|[^\p{L}])/iu.test(quote))return null;
  if(kind==='attraction'&&/(?:^|[^\p{L}])(?:régen|akkoriban|tegnap|csak vicceltem|állítólag|senki|alig|sem|se|dehogy|idézem)(?!\p{L})/iu.test(quote))return null;
  if(kind==='repair'){const resolves=x?.resolves;if(!Array.isArray(resolves)||resolves.length!==1||typeof resolves[0]!=='string'||!/^[-a-f0-9]{36}$/i.test(resolves[0]))return null;return {kind,quote,resolves:[resolves[0]]};}
  return {kind,quote};
}
export function validateExperience(x,lines,{name,group=false}={}){
  const valid=validateExperienceText(x);if(!valid)return null;
  const {kind,quote}=valid;
  const own=['attraction','repair'].includes(kind);
  const line=lines.find(l=>l.text===quote&&(own?l.speaker==='character'&&!String(l.speaker_id||'').startsWith('guest:')&&(!group||l.speaker_name===name):l.speaker==='palor'));
  if(!line)return null;
  if(group&&!own&&!quote.toLocaleLowerCase('hu').includes(name.toLocaleLowerCase('hu')))return null;
  return {...valid,line_id:line.id};
}

// In a group, "you" alone has no stable referent. Require a direct address
// in the speaker's own line, never a recipient guessed in the summary.
const normalized=s=>s.normalize('NFC').trim().replace(/\s+/gu,' ').toLocaleLowerCase('hu');
function addressedName(quote){
  const parts=normalized(quote).replace(/[.!]+$/u,'').split(',').map(s=>s.trim());
  if(parts.length!==2)return null;
  const explicit=parts.map(part=>PATTERNS.attraction.exec(part)?.[0]===part);
  if(explicit[0]===explicit[1])return null;
  return parts[explicit[0]?1:0];
}

export function experienceDeltas(kind,profile){
  const scale=id=>profile?.values?.[id]?.value;
  const hurt=scale('attachment')>=7||scale('recognition')>=7||scale('grievances')>=7;
  switch(kind){
    case 'praise':return {familiarity:1}; // praise alone cannot create trust or attraction
    case 'criticism':return {resentment:hurt?2:1,...(scale('recognition')>=7?{trust:-1}:{})};
    case 'rejection':return {resentment:scale('attachment')>=7?1:0};
    case 'help':return {trust:2,loyalty:1,familiarity:1};
    case 'boundary_respected':return {trust:1,boundaries:2};
    case 'attraction':return {attraction:1};
    default:return {};
  }
}

export function installSocialExperiences({db,one,all,run,profile,now=()=>new Date()}){
  db.exec(readFileSync(new URL('./migrations/039-social-experiences.up.sql',import.meta.url),'utf8'));
  const iso=()=>now().toISOString();
  function record({cid,targetId,eventId,conversationId=null,memoryId=null,kind,quote,line_id=null,day,via='',method=EXPERIENCE_METHOD,resolves=[]}){
    if(!EXPERIENCE_KINDS.includes(kind)||cid===targetId||!one('SELECT 1 FROM characters WHERE id=?',cid)||!one('SELECT 1 FROM characters WHERE id=?',targetId))return null;
    const e=one("SELECT payload_json,world_day FROM world_events WHERE id=? AND rewound_at IS NULL AND status IN ('applied','accepted')",eventId);
    if(!e||e.world_day>day||!via&&e.world_day!==day)return null;
    const payload=JSON.parse(e.payload_json);
    if(via){
      if(payload.private||payload.intimate||payload.intimate_scene||!one('SELECT 1 FROM world_knowledge WHERE character_id=? AND event_id=? AND via_character_id=? AND world_day=? AND rewound_at IS NULL',cid,eventId,via,day))return null;
    }else if(!(payload.character_ids||[]).includes(cid))return null;
    if(memoryId&&!one("SELECT 1 FROM character_memories WHERE id=? AND character_id=? AND status='approved'",memoryId,cid))return null;
    const p=profile(cid),id=randomUUID();let reading=via?appraiseHeardEvent(p,kind):appraiseEvent(p,kind),deltas=via?{}:experienceDeltas(kind,p);
    if(kind==='repair'){
      if(via||!conversationId||resolves.length!==1)return null;
      const prior=rows(cid,targetId).filter(r=>!r.via_character_id),resolved=new Set(prior.flatMap(r=>{try{return JSON.parse(r.deltas_json)._resolves||[];}catch{return [];}}));
      const source=prior.find(r=>r.id===resolves[0]&&r.kind!=='repair');if(!source||resolved.has(source.id))return null;
      const sourceAmount=Number(JSON.parse(source.deltas_json).resentment)||0,current=state(cid,targetId).scores.resentment||0;
      const amount=Math.min(2,sourceAmount,current);if(amount<=0)return null;
      method=REPAIR_METHOD;deltas={resentment:-amount,_resolves:[source.id]};
      reading='Saját szavaiddal elengedted ezt a megjelölt sérelmet; a történteket ez nem törli, és nem jelent automatikus bizalmat vagy beleegyezést.';
    }
    const result=run('INSERT OR IGNORE INTO social_experiences(id,character_id,target_id,event_id,conversation_id,memory_id,kind,quote,line_id,reading,deltas_json,via_character_id,method,world_day,created_at,rewound_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,NULL)',id,cid,targetId,eventId,conversationId,memoryId,kind,quote,line_id,reading,JSON.stringify(deltas),via,method,day,iso());
    return result.changes?{id,kind,reading,deltas}:null;
  }
  function groupRecipient(cid,pid,eventId,conversationId,{line_id,quote}){
    const address=addressedName(quote);
    if(!address||!line_id)return null;
    // Re-check the active, attributed line against both witness records.
    // Earlier scenes without a known audience cannot establish a new bond.
    const row=one(`SELECT c.participants_json original,json_extract(e.payload_json,'$.character_ids') participants,
        json_extract(c.memo_json,'$.heard.'||l.id) heard,json_extract(f.state_json,'$.members') visible
      FROM active_play_lines l JOIN play_line_speaker s ON s.line_id=l.id
      JOIN play_line_frames f ON f.line_id=l.id JOIN play_conversations c ON c.id=l.conversation_id
      JOIN world_events e ON e.id=? AND json_extract(e.payload_json,'$.play_conversation_id')=c.id
      WHERE c.id=? AND c.mode='group' AND c.channel='in_person' AND c.rewound_at IS NULL
        AND l.id=? AND l.speaker='character' AND l.text=? AND s.character_id=?
        AND json_extract(f.state_json,'$.palor_id')=? AND json_extract(f.state_json,'$.guests')='[]'`,
      eventId,conversationId,line_id,quote,cid,pid);
    if(!row)return null;
    const members=parse(row.participants);
    if(!Array.isArray(members)||!members.includes(cid)||members.includes(pid)||members.length<2)return null;
    for(const source of [row.original,row.heard,row.visible]){
      const ids=parse(source);
      if(!Array.isArray(ids)||ids.length!==members.length||!members.every(id=>ids.includes(id)))return null;
    }
    const people=all('SELECT id,name FROM characters WHERE id=? OR id IN (SELECT value FROM json_each(?))',pid,row.participants);
    if(people.length!==members.length+1)return null;
    const matches=people.filter(p=>{
      const name=normalized(p.name);
      return name===address||name.split(/[\s-]+/u).includes(address);
    });
    return matches.length===1&&matches[0].id!==cid?matches[0].id:null;
  }
  function recordConversation(cid,pid,eventId,conversationId,list,lines,{day,memoryId=null,group=false,name}={}){
    const written=[];let repaired=false;
    for(const x of (Array.isArray(list)?list:[]).slice(0,3)){
      if(x?.kind==='repair'&&repaired)continue;
      const valid=validateExperience(x,lines,{name,group});if(!valid)continue;
      const directed=group&&valid.kind==='attraction';
      const targetId=directed?groupRecipient(cid,pid,eventId,conversationId,valid):pid;
      if(!targetId)continue;
      const r=record({cid,targetId,eventId,conversationId,memoryId,...valid,day,method:directed?GROUP_ATTRACTION_METHOD:EXPERIENCE_METHOD});if(r){written.push(r);if(r.kind==='repair')repaired=true;}
    }
    return written;
  }
  // Only called inside the fact gate's transaction, after the persisted event is applied.
  // Stable IDs plus an exact, separately attributed summary line disambiguate the direction.
  function recordWorldEvent(eventId,memoryIds={},palorId=null){
    const e=one("SELECT * FROM world_events WHERE id=? AND rewound_at IS NULL AND status IN ('applied','accepted')",eventId);if(!e)return [];
    const p=JSON.parse(e.payload_json),ids=p.character_ids||[],written=[],seen=new Set();
    for(const x of (Array.isArray(p.interactions)?p.interactions:[]).slice(0,6)){
      const valid=validateExperienceText(x);if(!valid||valid.kind==='repair'||x.actor_id===x.recipient_id||[x.actor_id,x.recipient_id].some(id=>id===palorId||!ids.includes(id)))continue;
      const actor=one('SELECT name FROM characters WHERE id=?',x.actor_id),recipient=one('SELECT name FROM characters WHERE id=?',x.recipient_id);
      if(!actor||!recipient||[actor,recipient].some(c=>one('SELECT count(*) n FROM characters WHERE name=? COLLATE NOCASE',c.name).n!==1))continue;
      const quote=actor.name+': '+recipient.name+', '+valid.quote;
      if(!e.summary.split(/\r?\n/).some(line=>line.trim()===quote))continue;
      const cid=valid.kind==='attraction'?x.actor_id:x.recipient_id,targetId=valid.kind==='attraction'?x.recipient_id:x.actor_id,key=cid+'|'+targetId+'|'+valid.kind;
      if(seen.has(key))continue;seen.add(key);
      const memoryId=memoryIds[cid]||null;
      if(memoryId&&!one("SELECT 1 FROM character_memories WHERE id=? AND character_id=? AND reason=? AND status='approved'",memoryId,cid,'Világmotor esemény '+eventId))continue;
      const r=record({cid,targetId,eventId,memoryId,kind:valid.kind,quote,day:e.world_day,method:WORLD_EXPERIENCE_METHOD});if(r)written.push(r);
    }return written;
  }
  const rows=(cid,targetId)=>all("SELECT s.* FROM social_experiences s JOIN world_events e ON e.id=s.event_id WHERE s.character_id=? AND s.target_id=? AND s.rewound_at IS NULL AND e.rewound_at IS NULL AND e.status IN ('applied','accepted') ORDER BY s.created_at,s.rowid",cid,targetId);
  function state(cid,targetId){
    const scores={},evidence=rows(cid,targetId).filter(r=>!r.via_character_id);
    for(const r of evidence)for(const [key,delta] of Object.entries(JSON.parse(r.deltas_json))){if(!Object.hasOwn(DIMENSIONS,key)||!delta)continue;scores[key]=Math.max(['resentment','familiarity'].includes(key)?0:-10,Math.min(10,(scores[key]||0)+delta));}
    return {source_id:cid,target_id:targetId,scores,evidence:evidence.slice(-12).reverse().map(({id,event_id,memory_id,line_id,kind,quote,created_at,deltas_json,method})=>{const data=JSON.parse(deltas_json);return {id,event_id,memory_id,line_id,kind,quote,created_at,method,deltas:Object.fromEntries(Object.entries(data).filter(([k])=>Object.hasOwn(DIMENSIONS,k))),...(data._resolves?{resolves:data._resolves}:{})};})};
  }
  function repairContext(cid,targetId){
    const own=rows(cid,targetId).filter(r=>!r.via_character_id),resolved=new Set(own.flatMap(r=>{try{return JSON.parse(r.deltas_json)._resolves||[];}catch{return [];}}));
    const candidates=own.filter(r=>r.kind!=='repair'&&(Number(JSON.parse(r.deltas_json).resentment)||0)>0&&!resolved.has(r.id)).slice(-3);
    return candidates.length?'RENDEZHETŐ SAJÁT SÉRELMEK (csak saját, kifejezett elengedéssel; legfeljebb egy ID, nem automatikus megbocsátás):\n'+candidates.map(r=>r.id+': '+r.quote.slice(0,120)).join('\n'):'';
  }
  function prompt(cid,{targetId=null,person='te'}={}){
    // A later audience can be different. The relationship changes, but a
    // group declaration is not a reusable quote for unrelated conversations.
    const recent=all('SELECT s.*,c.name target_name,v.name via_name FROM social_experiences s JOIN world_events e ON e.id=s.event_id JOIN characters c ON c.id=s.target_id LEFT JOIN characters v ON v.id=s.via_character_id WHERE s.character_id=? AND s.method<>? AND (s.kind<>\'attraction\' OR ? IS NULL OR s.target_id=?) AND s.rewound_at IS NULL AND e.rewound_at IS NULL ORDER BY s.created_at DESC,s.rowid DESC LIMIT 3',cid,GROUP_ATTRACTION_METHOD,targetId,targetId);
    const out=recent.map(r=>`${person==='te'?'AHOGY RÁD HATOTT':'AHOGY RÁ HATOTT'} (${r.world_day}, ${r.target_name}; ${r.via_character_id?'hallottad '+r.via_name+' elbeszéléséből, nem saját élmény':'saját tapasztalat'}): ${r.quote} ${r.reading}`);
    if(targetId){const s=state(cid,targetId);if(Object.keys(s.scores).length)out.push('A KAPCSOLATBAN GYŰLT VÁLTOZÁSOK (csak az ismert események óta, nem teljes személyiségleírás; vonzalom ≠ bizalom vagy beleegyezés): '+Object.entries(s.scores).map(([key,v])=>`${DIMENSIONS[key]} ${v>0?'+':''}${v}`).join('; '));}
    return out.join('\n');
  }
  function pairs({sourceId=null,targetIds=null,excludeId=null,limit=60}={}){
    const ids=targetIds?new Set(targetIds):null;
    return all("SELECT s.character_id,s.target_id,c.name source_name,t.name target_name,max(s.created_at) latest FROM social_experiences s JOIN world_events e ON e.id=s.event_id JOIN characters c ON c.id=s.character_id JOIN characters t ON t.id=s.target_id WHERE s.rewound_at IS NULL AND s.via_character_id='' AND e.rewound_at IS NULL AND e.status IN ('applied','accepted') AND (? IS NULL OR s.character_id=?) AND (? IS NULL OR (s.character_id<>? AND s.target_id<>?)) GROUP BY s.character_id,s.target_id ORDER BY latest DESC,s.character_id,s.target_id",sourceId,sourceId,excludeId,excludeId,excludeId)
      .filter(p=>!ids||ids.has(p.target_id)).slice(0,limit).map(p=>({...p,...state(p.character_id,p.target_id)}));
  }
  function pairPrompt(cid,targetIds){
    const known=pairs({sourceId:cid,targetIds,limit:8});
    return known.length?'SAJÁT IRÁNYÍTOTT KAPCSOLATVÁLTOZÁSAID (csak saját tapasztalat; vonzalom ≠ bizalom vagy beleegyezés; a másik irány ismeretlen):\n'+known.map(p=>p.target_name+': '+Object.entries(p.scores).map(([k,v])=>`${DIMENSIONS[k]} ${v>0?'+':''}${v}`).join('; ')).join('\n'):'';
  }
  function heard({cid,eventId,via,memoryId,day}){
    const e=one('SELECT world_day,summary FROM world_events WHERE id=?',eventId);if(!e)return;
    // Only previously validated direct experiences may propagate; never invent a new event type.
    const originals=all("SELECT * FROM social_experiences WHERE event_id=? AND via_character_id='' AND rewound_at IS NULL ORDER BY rowid LIMIT 3",eventId);
    for(const r of originals){
      // A listener heard only the shareable event summary, never the private transcript.
      if(!e.summary.includes(r.quote)||r.kind==='attraction'||r.kind==='repair')continue;
      record({cid,targetId:r.target_id,eventId,kind:r.kind,quote:r.quote,line_id:r.line_id,day,via,memoryId});
    }
  }
  const priority=eventId=>one("SELECT count(*) n FROM social_experiences WHERE event_id=? AND via_character_id='' AND rewound_at IS NULL",eventId)?.n||0;
  return {recordConversation,recordWorldEvent,state,repairContext,prompt,pairs,pairPrompt,heard,priority};
}
