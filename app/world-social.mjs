// Livelier characters (2026-11-12, NEXT_GEN_PLAN steps 2.4 and 2.5), used by the world engine.
//
// Who knows what (2.5, local, no AI call): the people in an event know it. Anyone else hears of
// it only when two people who know each other meet in a world round: each may pass on one recent
// thing the other has not heard (at most MAX_TOLD per round). The listener gets an ordinary
// memory for later recall. Intimate scenes are never passed on.
//
// Leaks (2026-12-02): what Palor said in confidence one-to-one is normally never passed on, but now
// and then the man he told does pass it on (a deterministic draw per meeting, story and listener;
// a talkative, disagreeable or resentful man more often, a loyal one less). Only one step: the
// listener never passes it further. Both men remember it; Palor learns of it only in a talk, when
// one of them lets it out (revealed_leaks in that talk's summary). Intimate scenes and a man's own
// secret routines never leak.
//
// Reflection (2.4, one capped AI call): when a character has gathered enough new memories, they
// are condensed into a few subjective beliefs about people ("Palor megtartja a szavát"), each with
// the memories it rests on. Beliefs may be wrong, are kept apart from events, and enter only that
// character's own prompts. The owner sees them on the Élő világ page.
import {readFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';

export const MAX_TOLD=4,REFLECT_AFTER=8,REFLECT_PER_ROUND=2,BELIEFS_PER_REFLECTION=3,EVIDENCE_CAP=12,OLDER_PER_REFLECTION=5,STRONG_BELIEF=4;
// E8 (2026-11-21): reflection is due when the new memories weigh enough (importance 1–5, 3 when
// unknown), not by count: the same as 8 ordinary memories, sooner after turning points, later
// after small talk. After Generative Agents importance_trigger (Apache-2.0) and AI Town (MIT).
export const REFLECT_IMPORTANCE=REFLECT_AFTER*3;
// Leaks (2026-12-02). Tunable; there is deliberately no on/off switch.
export const LEAK_BASE=0.04,LEAK_MAX=0.20,MAX_LEAKS_PER_ROUND=1,LEAK_MIN_AGE_DAYS=1,LEAKABLE_REASONS=['agreement','conversation'];
// Chance that the man Palor confided in passes it on at one meeting. profile: his ghost profile
// (values 0–10); scores: his directed scores toward Palor (social-experiences state()); reason:
// why the talk was private. Unknown values change nothing.
export function leakChance({profile=null,scores={},reason=''}={}){
  const v=id=>{const n=profile?.values?.[id]?.value;return Number.isFinite(n)?n:null;};
  let p=LEAK_BASE;
  if(v('expressiveness')!==null&&v('expressiveness')>=7)p+=0.04;
  if(v('agreeableness')!==null&&v('agreeableness')<=3)p+=0.03;
  if((Number(scores?.resentment)||0)>=3)p+=0.08;
  if((Number(scores?.loyalty)||0)>=4)p-=0.04;
  if(reason==='agreement')p-=0.03;
  return Math.max(0,Math.min(LEAK_MAX,Math.round(p*1000)/1000));
}
const FRESH_DAYS=14;
const clip=(s,n)=>{s=String(s??'').replace(/\s+/g,' ').trim();return s.length>n?s.slice(0,n-1)+'…':s;};
const addDays=(day,n)=>{const d=new Date(day+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);};
const parse=s=>{try{return JSON.parse(s||'{}')||{};}catch{return {};}};
// E8b/E12b (2026-11-23): matching names and topics the way recall folds Hungarian (á/é folded,
// first five letters of a word, so "Bélával" matches "Béla"), and the evidence list of a belief.
const FOLDW=s=>String(s||'').toLocaleLowerCase('hu').replace(/á/g,'a').replace(/é/g,'e');
const tokens=s=>FOLDW(s).match(/\p{L}{3,}/gu)||[];
const stems=s=>tokens(s).filter(w=>w.length>=4).map(w=>w.slice(0,5));
const evidenceOf=json=>{try{const a=JSON.parse(json||'[]');return Array.isArray(a)?a:[];}catch{return [];}};
const union=(a,b)=>[...new Set([...a,...b])].slice(-EVIDENCE_CAP);
const sameStatement=(a,b)=>String(a||'').normalize('NFKC').toLocaleLowerCase('hu').replace(/\s+/g,' ').trim()===String(b||'').normalize('NFKC').toLocaleLowerCase('hu').replace(/\s+/g,' ').trim();
// New wording may reverse the proposition. Its current confidence therefore rests
// on explicitly cited sources, not the evidence of the superseded historical row.
export function beliefEvidence(previous,refs,{change='',text='',previousText=''}={}){
  const cited=[...new Set(refs)].slice(-EVIDENCE_CAP);
  return change==='confirm'&&sameStatement(text,previousText)?union(previous,cited):cited;
}

export function installWorldSocial({db,one,all,run,remember,onHeard=null,now=()=>new Date()}){
  db.exec(readFileSync(new URL('./migrations/031-world-beliefs-knowledge.up.sql',import.meta.url),'utf8'));
  db.exec(readFileSync(new URL('./migrations/055-world-leaks.up.sql',import.meta.url),'utf8'));
  const iso=()=>now().toISOString();
  const name=id=>one('SELECT name FROM characters WHERE id=?',id)?.name||'?';
  const LIVE="rewound_at IS NULL AND status IN ('applied','accepted')";

  // ---- who knows what ----------------------------------------------------------------------
  // Recent events a character knows: his own, and what he was told.
  function knownEvents(cid,day){
    const from=addDays(day,-FRESH_DAYS);
    const own=all(`SELECT id,world_day,title,summary,payload_json,created_at FROM world_events WHERE ${LIVE} AND world_day BETWEEN ? AND ? AND EXISTS(SELECT 1 FROM json_each(payload_json,'$.character_ids') WHERE value=?)`,from,day,cid);
    const told=all(`SELECT e.id,e.world_day,e.title,e.summary,e.payload_json,e.created_at FROM world_knowledge k JOIN world_events e ON e.id=k.event_id WHERE k.character_id=? AND k.rewound_at IS NULL AND e.rewound_at IS NULL AND e.status IN ('applied','accepted') AND e.world_day BETWEEN ? AND ? AND k.world_day<=?`,cid,from,day,day);
    return [...own,...told];
  }
  const knows=(cid,eventId,payload)=>(payload.character_ids||[]).includes(cid)||!!one('SELECT 1 FROM world_knowledge WHERE event_id=? AND character_id=? AND rewound_at IS NULL',eventId,cid);
  const shareable=e=>{const p=parse(e.payload_json);return !p.private&&!p.intimate&&p.intimate_scene!==true;};
  // A confidence Palor shared with him alone, private because Palor asked or the talk was, at least
  // a day old, and not yet passed on by him. Old events without private_reason never leak.
  const leakable=(e,a,day)=>{const p=parse(e.payload_json),ids=p.character_ids||[];
    return p.with_palor===true&&p.private===true&&LEAKABLE_REASONS.includes(p.private_reason)&&!p.intimate&&p.intimate_scene!==true&&
      ids.length===1&&ids[0]===a&&e.world_day<=addDays(day,-LEAK_MIN_AGE_DAYS)&&
      !one('SELECT 1 FROM world_leaks WHERE event_id=? AND teller_id=? AND rewound_at IS NULL',e.id,a);};

  // meetings: [{id, character_ids}] events of this round, already written. palorId is left out:
  // Palor's own knowledge is the player's.
  // Limited attention (2026-11-22, after Generative Agents att_bandwidth, Apache-2.0): attention(cid)
  // → {miss:0..1, extra:bool}. An upset or inattentive listener may not take a story in (a
  // deterministic draw per meeting, story and listener); an attentive one may hear a second one.
  const draw=key=>{let h=2166136261;for(const ch of key){h^=ch.codePointAt(0);h=Math.imul(h,16777619)>>>0;}return h/4294967296;};
  // leak(tellerId,event) → chance 0..1 (see leakChance); without it nothing leaks.
  function spread(meetings,day,{palorId=null,attention=null,priority=null,leak=null}={}){
    const told=[];let leaks=0;
    const priorities=new Map(),rank=e=>{if(!priorities.has(e.id))priorities.set(e.id,priority?.(e)||0);return priorities.get(e.id);};
    for(const m of meetings){
      const ids=[...new Set(m.character_ids||[])].filter(id=>id&&id!==palorId);
      for(const a of ids)for(const b of ids){
        if(a===b||told.length>=MAX_TOLD)continue;
        // Newest first; one thing per direction per meeting.
        const att=attention?.(b)||{miss:0,extra:false};
        const picks=knownEvents(a,day).filter(e=>e.id!==m.id&&shareable(e)&&!knows(b,e.id,parse(e.payload_json))).sort((x,y)=>rank(y)-rank(x)||y.created_at.localeCompare(x.created_at)).slice(0,att.extra?2:1);
        for(const pick of picks){
        if(told.length>=MAX_TOLD)break;
        if(att.miss>0&&draw(m.id+'|'+pick.id+'|'+b)<att.miss)continue;
        run('INSERT INTO world_knowledge(event_id,character_id,via_character_id,meeting_event_id,world_day,created_at,rewound_at) VALUES(?,?,?,?,?,?,NULL) ON CONFLICT(event_id,character_id) DO UPDATE SET via_character_id=excluded.via_character_id,meeting_event_id=excluded.meeting_event_id,world_day=excluded.world_day,created_at=excluded.created_at,rewound_at=NULL',pick.id,b,a,m.id,day,iso());
        const memoryId=remember(b,`${name(a)} mesélte (${pick.world_day}): ${clip(pick.title,120)} – ${clip(pick.summary,240)}`,m.id);
        onHeard?.({cid:b,eventId:pick.id,via:a,memoryId,day});
        told.push({event_id:pick.id,from:a,to:b});
        }
        // A confidence of Palor's, now and then (at most MAX_LEAKS_PER_ROUND per round).
        if(leak&&palorId&&leaks<MAX_LEAKS_PER_ROUND&&told.length<MAX_TOLD){
          const cand=knownEvents(a,day).filter(e=>e.id!==m.id&&leakable(e,a,day)&&!knows(b,e.id,parse(e.payload_json))).sort((x,y)=>y.created_at.localeCompare(x.created_at))[0];
          const p=cand?Math.max(0,Math.min(1,Number(leak(a,cand))||0)):0;
          if(cand&&p>0&&draw('leak|'+m.id+'|'+cand.id+'|'+b)<p&&!(att.miss>0&&draw(m.id+'|'+cand.id+'|'+b)<att.miss)){
            run('INSERT INTO world_knowledge(event_id,character_id,via_character_id,meeting_event_id,world_day,created_at,rewound_at) VALUES(?,?,?,?,?,?,NULL) ON CONFLICT(event_id,character_id) DO UPDATE SET via_character_id=excluded.via_character_id,meeting_event_id=excluded.meeting_event_id,world_day=excluded.world_day,created_at=excluded.created_at,rewound_at=NULL',cand.id,b,a,m.id,day,iso());
            const id=randomUUID();
            run('INSERT INTO world_leaks(id,event_id,teller_id,listener_id,meeting_event_id,world_day,revealed_at,revealed_conversation_id,created_at,rewound_at) VALUES(?,?,?,?,?,?,NULL,NULL,?,NULL)',id,cand.id,a,b,m.id,day,iso());
            // No onHeard: a confidence never becomes a derived social experience of the listener.
            remember(b,`${name(a)} elmondta nekem (${day}), pedig Palor bizalmasan mondta neki (${cand.world_day}): ${clip(cand.title,120)} – ${clip(cand.summary,240)}`,m.id,{importance:4});
            remember(a,`Továbbadtam, amit Palor bizalmasan mondott nekem (${cand.world_day}): ${clip(cand.title,120)}. Akinek elmondtam: ${name(b)} (${day}). Palor erről nem tud.`,m.id,{importance:3});
            told.push({event_id:cand.id,from:a,to:b,leak:id});leaks++;
          }
        }
      }
    }
    return told;
  }

  // ---- reflection ----------------------------------------------------------------------------
  // Opinions from conversations (E12) do not count as a reflection.
  const lastBeliefAt=cid=>one("SELECT max(created_at) t FROM world_beliefs WHERE character_id=? AND rewound_at IS NULL AND model<>'play-opinion'",cid)?.t||'';
  const newMemories=cid=>all("SELECT id,text FROM character_memories WHERE character_id=? AND status='approved' AND created_at>? ORDER BY rowid DESC LIMIT 20",cid,lastBeliefAt(cid)).reverse();
  const hasSalience=()=>!!one("SELECT 1 FROM sqlite_master WHERE type='table' AND name='memory_salience'");
  const weight=cid=>{const ms=newMemories(cid);if(!ms.length)return 0;if(!hasSalience())return ms.length*3;
    const imp=new Map(all(`SELECT memory_id,importance FROM memory_salience WHERE memory_id IN (${ms.map(()=>'?').join(',')})`,...ms.map(m=>m.id)).map(r=>[r.memory_id,r.importance]));
    return ms.reduce((n,m)=>n+(imp.get(m.id)??3),0);};
  const due=cast=>cast.filter(c=>weight(c.id)>=REFLECT_IMPORTANCE).slice(0,REFLECT_PER_ROUND);

  // E8b (2026-11-23): what he already believes (newest per person or topic) and how many memories
  // each belief rests on. Reflection continues from it instead of starting over, and his prompt
  // shows it. After Generative Agents reflect.py (earlier thoughts are retrieved and carry their
  // evidence, Apache-2.0) and AI Town memory.ts (reflections keep relatedMemoryIds, MIT).
  function latestBeliefs(cid,{limit=40}={}){
    const rows=all("SELECT about_id,about_name,text,memory_ids_json,world_day,created_at FROM world_beliefs WHERE character_id=? AND rewound_at IS NULL AND text<>'' ORDER BY created_at DESC LIMIT ?",cid,limit);
    const seen=new Set(),out=[];
    // A topic opinion (E12) has no person id: it is kept apart by its name.
    for(const r of rows){if(r.about_id===cid)continue;const key=r.about_id||'topic:'+r.about_name.toLocaleLowerCase('hu');if(seen.has(key))continue;seen.add(key);out.push({...r,key,evidence:evidenceOf(r.memory_ids_json)});}
    return out;
  }
  const selfRow=cid=>one("SELECT text,world_day,memory_ids_json FROM world_beliefs WHERE character_id=? AND about_id=? AND rewound_at IS NULL AND text<>'' ORDER BY created_at DESC LIMIT 1",cid,cid)||null;
  // Older memories about the people who appear in the fresh ones (most important first), so a
  // pattern over weeks is visible, not only the last twenty memories. After Generative Agents
  // retrieve (focal points → relevant older nodes), here by name, with no embedding.
  function olderMemories(cid,fresh,known){
    const freshIds=new Set(fresh.map(m=>m.id)),blob=tokens(fresh.map(m=>m.text).join(' '));
    const words=known.filter(p=>p.id!==cid).flatMap(p=>stems(p.name).filter(w=>blob.some(t=>t.startsWith(w))));
    if(!words.length)return [];
    const rows=all("SELECT id,text FROM character_memories WHERE character_id=? AND status='approved' ORDER BY rowid DESC LIMIT 250",cid).filter(r=>!freshIds.has(r.id));
    if(!rows.length)return [];
    const imp=hasSalience()?new Map(all(`SELECT memory_id,importance FROM memory_salience WHERE memory_id IN (${rows.map(()=>'?').join(',')})`,...rows.map(r=>r.id)).map(r=>[r.memory_id,r.importance])):new Map();
    return rows.map((r,i)=>({id:r.id,text:r.text,i,imp:imp.get(r.id)??3,hit:tokens(r.text).some(t=>words.some(w=>t.startsWith(w)))}))
      .filter(r=>r.hit).sort((a,b)=>b.imp-a.imp||a.i-b.i).slice(0,OLDER_PER_REFLECTION).map(({id,text})=>({id,text}));
  }

  function reflectionPrompt(c,memories,people,{freshCount=memories.length,prior=[],self=null}={}){
    const system=`${c.name} belső hangja vagy egy élő világban. A friss emlékei alapján fogalmazz meg legfeljebb ${BELIEFS_PER_REFLECTION} rövid, szubjektív véleményt emberekről, ahogy ő látja őket (tévedhet, lehet elfogult). Csak az emlékekben szereplő emberekről, csak abból, ami az emlékekben van; ne találj ki új tényt. Minden véleményhez add meg, mely emlékekre épül (sorszám). Csak JSON, magyarul: {"beliefs":[{"about":"név","text":"egy mondat","memories":[1,2]}]} Mielőtt válaszolsz, gondold végig (nem kell leírnod), mi most a legfontosabb kérdés az életében, és ebből indulj ki. Ha az emlékei alapján változott, ahogyan önmagát látja, add meg ezt is egy mondatban: "self":{"text":"...","memories":[sorszámok]} (különben hagyd el). Ha korábbi véleményeid is vannak, folytasd őket, ne kezdd elölről: ha az új emlékek megerősítik, a véleményhez írd: "change":"confirm"; ha módosult, "change":"revise" (a mondat mutassa, mi változott); ha új, "change":"new". Egy sok emlékre épülő véleményt néhány új emlék ne forgasson meg. Módosult állításnál csak a mostani állítást valóban alátámasztó emlékek sorszámát add meg; a régi, ellentmondó bizonyítékot ne számold az új vélemény támogatásának. A régi vélemény történetként megmarad.`;
    let user='FRISS EMLÉKEID:\n'+memories.slice(0,freshCount).map((m,i)=>`${i+1}. ${clip(m.text,300)}`).join('\n');
    if(memories.length>freshCount)user+='\n\nRÉGEBBI, FONTOS EMLÉKEID (rájuk is hivatkozhatsz):\n'+memories.slice(freshCount).map((m,i)=>`${freshCount+i+1}. ${clip(m.text,300)}`).join('\n');
    if(prior.length||self)user+='\n\nKORÁBBI VÉLEMÉNYEID:\n'+[...prior.map(b=>`- ${b.about_name}: ${clip(b.text,200)} (${b.evidence.length} emlékre épül)`),...(self?[`- önmagad: ${clip(self.text,200)}`]:[])].join('\n');
    user+='\n\nISMERT EMBEREK: '+people.join(', ');
    return {system,user,maxTokens:600};
  }
  // ask: the world engine's priced, capped call. Returns the beliefs written.
  async function reflect(cast,day,{ask,model='unknown',people}){
    const written=[];
    for(const c of due(cast)){
      const fresh=newMemories(c.id),known=people();
      const memories=[...fresh,...olderMemories(c.id,fresh,known)];
      const byName=new Map(known.map(p=>[p.name.toLocaleLowerCase('hu'),p]));
      const priorList=latestBeliefs(c.id),priorBy=new Map(priorList.map(b=>[b.key,b])),selfPrev=selfRow(c.id);
      const prompt=reflectionPrompt(c,memories,known.map(p=>p.name),{freshCount:fresh.length,prior:priorList.slice(0,8),self:selfPrev});
      // A failed or timed-out call (possibly billed) is not retried on the next round: it falls
      // through to the empty marker below. Only a reached cap stops before anything was spent.
      let out=null;try{out=await ask(prompt.system,prompt.user,prompt.maxTokens);}catch(e){if(e.code==='CAP_REACHED')throw e;console.error('Reflection call failed: '+e.message);}
      const list=Array.isArray(out?.beliefs)?out.beliefs:[];
      // Slow change (E8b): a belief resting on many memories is changed only by at least two
      // fresh ones, unless the answer confirms it; a few new memories do not turn it over.
      const stuck=(prevEvidence,idx,change)=>prevEvidence.length>=STRONG_BELIEF&&idx.filter(i=>i<=fresh.length).length<2&&String(change||'').toLowerCase()!=='confirm';
      for(const b of list.slice(0,BELIEFS_PER_REFLECTION)){
        const about=byName.get(String(b?.about||'').trim().toLocaleLowerCase('hu'));
        const idx=[...new Set((Array.isArray(b?.memories)?b.memories:[]).map(Number).filter(i=>Number.isInteger(i)&&memories[i-1]))],refs=idx.map(i=>memories[i-1].id);
        // A belief must be about a known person, other than himself, and rest on his memories.
        if(!about||about.id===c.id||typeof b.text!=='string'||!b.text.trim()||!refs.length)continue;
        const prev=priorBy.get(about.id);
        if(prev&&stuck(prev.evidence,idx,b.change))continue;
        const evidence=beliefEvidence(prev?.evidence||[],refs,{change:b.change,text:b.text,previousText:prev?.text});
        const id=randomUUID();
        run('INSERT INTO world_beliefs(id,character_id,about_id,about_name,text,memory_ids_json,world_day,model,created_at,rewound_at) VALUES(?,?,?,?,?,?,?,?,?,NULL)',id,c.id,about.id,about.name,clip(b.text,300),JSON.stringify(evidence),day,model,iso());
        written.push({id,character_id:c.id,about:about.name});
      }
      // E8: how he sees himself now, resting on his memories like any belief.
      const self=out?.self,selfIdx=[...new Set((Array.isArray(self?.memories)?self.memories:[]).map(Number).filter(i=>Number.isInteger(i)&&memories[i-1]))],selfRefs=selfIdx.map(i=>memories[i-1].id);
      const selfEvidence=selfPrev?evidenceOf(selfPrev.memory_ids_json):[];
      if(typeof self?.text==='string'&&self.text.trim()&&selfRefs.length&&!(selfPrev&&stuck(selfEvidence,selfIdx,self.change))){const id=randomUUID();
        run('INSERT INTO world_beliefs(id,character_id,about_id,about_name,text,memory_ids_json,world_day,model,created_at,rewound_at) VALUES(?,?,?,?,?,?,?,?,?,NULL)',id,c.id,c.id,'önmaga',clip(self.text,300),JSON.stringify(beliefEvidence(selfEvidence,selfRefs,{change:self.change,text:self.text,previousText:selfPrev?.text})),day,model,iso());
        written.push({id,character_id:c.id,about:'önmaga'});}
      // Nothing usable still counts as a reflection (an empty marker row), so a broken answer is
      // not paid for again on every round; it waits for the next batch of new memories.
      if(!written.some(w=>w.character_id===c.id))run("INSERT INTO world_beliefs(id,character_id,about_id,about_name,text,memory_ids_json,world_day,model,created_at,rewound_at) VALUES(?,?,NULL,'','','[]',?,?,?,NULL)",randomUUID(),c.id,day,model,iso());
    }
    return written;
  }
  // The newest belief about each of the given people (Palor included), for his own prompt. With
  // focus (what is being said now, E12b) the opinions about the people and topics that come up
  // go first; without it, the newest first as before. evidence = how many memories it rests on.
  function beliefsFor(cid,aboutIds=[],focus=''){
    const ft=focus?tokens(focus):[],rel=b=>stems(b.about_name).some(w=>ft.some(t=>t.startsWith(w)))?1:0;
    return latestBeliefs(cid).filter(b=>!(aboutIds.length&&!aboutIds.includes(b.about_id))).map((b,i)=>({b,i,r:ft.length?rel(b):0}))
      .sort((x,y)=>y.r-x.r||x.i-y.i).slice(0,4).map(({b})=>({about_id:b.about_id,about_name:b.about_name,text:b.text,evidence:b.evidence.length}));
  }
  // How he sees himself now (E8): the newest self-belief, or null.
  const selfView=cid=>{const r=selfRow(cid);return r?{text:r.text,world_day:r.world_day,evidence:evidenceOf(r.memory_ids_json).length}:null;};
  // Opinions from a conversation (E12, 2026-11-21): what he thought of someone he talked about, or
  // of a recurring topic, from his side. After Generative Agents convo_to_thoughts /
  // keyword_to_thoughts (Apache-2.0). Stored beside reflection beliefs (model 'play-opinion'),
  // shown in his prompt as his opinion; never about himself; at most two per conversation.
  // E12b: identical statements can accumulate corroboration. A changed statement
  // starts with its cited sources; the previous row keeps its historical evidence.
  function addOpinions(cid,list,{day,people=[],eventId=null}={}){
    const byName=new Map(people.map(p=>[p.name.toLocaleLowerCase('hu'),p])),first=new Map();
    for(const p of people){const f=p.name.split(/[\s-]+/).pop().toLocaleLowerCase('hu');first.set(f,first.has(f)?null:p);}
    const written=[];
    for(const o of (Array.isArray(list)?list:[]).slice(0,2)){
      const name=String(o?.about||'').trim(),text=String(o?.text||'').trim();if(!name||!text)continue;
      const key=name.toLocaleLowerCase('hu'),person=byName.get(key)||first.get(key)||null;
      if(person?.id===cid)continue;
      const topic=clip(name,80).toLocaleLowerCase('hu');
      const prev=latestBeliefs(cid).find(b=>person?b.about_id===person.id:(!b.about_id&&b.about_name.toLocaleLowerCase('hu')===topic));
      const id=randomUUID();
      run('INSERT INTO world_beliefs(id,character_id,about_id,about_name,text,memory_ids_json,world_day,model,created_at,rewound_at) VALUES(?,?,?,?,?,?,?,?,?,NULL)',id,cid,person?.id||null,person?.name||clip(name,80),clip(text,300),JSON.stringify(beliefEvidence(prev?.evidence||[],eventId?[eventId]:[],{change:'confirm',text,previousText:prev?.text})),day,'play-opinion',iso());
      written.push(id);
    }
    return written;
  }
  // ---- leaks in talks with Palor ------------------------------------------------------------
  // Live, not yet revealed leaks he is part of (as the one who told or the one who heard).
  function leaksFor(cid){
    return all(`SELECT l.id,l.teller_id,l.listener_id,l.world_day,e.title,e.world_day event_day,t.name teller_name,h.name listener_name FROM world_leaks l
      JOIN world_events e ON e.id=l.event_id JOIN characters t ON t.id=l.teller_id JOIN characters h ON h.id=l.listener_id
      WHERE l.rewound_at IS NULL AND l.revealed_at IS NULL AND e.rewound_at IS NULL AND e.status IN ('applied','accepted') AND (l.teller_id=? OR l.listener_id=?)
      ORDER BY l.created_at DESC LIMIT 4`,cid,cid);
  }
  // His talk prompt: he knows, and he decides by his nature whether to let it out.
  function leakPromptLine(cid){
    const rows=leaksFor(cid);if(!rows.length)return '';
    return rows.map(r=>r.listener_id===cid
      ?`TUDSZ VALAMIRŐL, AMIT PALOR BIZALMASAN, CSAK EGY EMBERNEK MONDOTT EL (${r.event_day}): „${clip(r.title,120)}”. Kitől tudod: ${r.teller_name} (${r.world_day}). Palor nem tudja, hogy tudsz róla. A természeted, a kapcsolatotok és a helyzet szerint döntöd el, szóba hozod-e, és elárulod-e, kitől hallottad; nem kötelező.`
      :`TE ADTAD TOVÁBB, AMIT PALOR BIZALMASAN MONDOTT NEKED (${r.event_day}): „${clip(r.title,120)}”. Akinek elmondtad: ${r.listener_name} (${r.world_day}). Palor erről nem tud. Ha rákérdez vagy szembesít, a természeted szerint tagadhatsz, kimagyarázhatod vagy bevallhatod.`).join('\n');
  }
  // For the talk's summary call: the leaks this talk may have revealed, under short keys.
  function revealInstruction(cid){
    const rows=leaksFor(cid);if(!rows.length)return null;
    const keys=new Map(rows.map((r,i)=>['L'+(i+1),r]));
    const text=' "revealed_leaks": lista, csak ezekből a kulcsokból: '+[...keys].map(([k,r])=>`${k} = ${r.teller_name} továbbadta ${r.listener_name} felé, amit Palor bizalmasan mondott: „${clip(r.title,80)}”`).join('; ')+
      '. Csak akkor add meg egy kulcsot, ha a beszélgetés soraiban ténylegesen elhangzott, hogy a másik tud róla, vagy hogy továbbadta; puszta célzás, gyanú vagy Palor kérdése nem elég. Különben üres lista.';
    return {text,keys};
  }
  // Validated reveals: what to tell the player (before the talk is saved) and the rows to mark.
  function revealedFrom(ask,list){
    if(!ask||!Array.isArray(list))return [];
    return [...new Set(list.map(x=>String(x||'').trim().toUpperCase()))].map(k=>ask.keys.get(k)).filter(Boolean);
  }
  const revealText=r=>`Kiderült, hogy ${r.teller_name} továbbadta, amit bizalmasan mondtál neki („${clip(r.title,80)}”). Akinek elmondta: ${r.listener_name}.`;
  function markRevealed(rows,conversationId){
    for(const r of rows)run('UPDATE world_leaks SET revealed_at=?,revealed_conversation_id=? WHERE id=? AND revealed_at IS NULL AND rewound_at IS NULL',iso(),conversationId||null,r.id);
  }
  // For the owner: recent beliefs and who heard what.
  function overview(limit=40){
    return {beliefs:all("SELECT b.id,b.character_id,c.name character_name,b.about_name,b.text,b.world_day,b.memory_ids_json FROM world_beliefs b JOIN characters c ON c.id=b.character_id WHERE b.rewound_at IS NULL AND b.text<>'' ORDER BY b.created_at DESC LIMIT ?",limit).map(({memory_ids_json,...r})=>({...r,memory_count:JSON.parse(memory_ids_json).length})),
      told:all('SELECT k.world_day,e.title,a.name via_name,c.name character_name FROM world_knowledge k JOIN world_events e ON e.id=k.event_id JOIN characters a ON a.id=k.via_character_id JOIN characters c ON c.id=k.character_id WHERE k.rewound_at IS NULL ORDER BY k.created_at DESC LIMIT ?',limit),
      leaks:all('SELECT l.world_day,l.revealed_at,e.title,e.world_day event_day,t.name teller_name,h.name listener_name FROM world_leaks l JOIN world_events e ON e.id=l.event_id JOIN characters t ON t.id=l.teller_id JOIN characters h ON h.id=l.listener_id WHERE l.rewound_at IS NULL AND e.rewound_at IS NULL ORDER BY l.created_at DESC LIMIT ?',limit)};
  }
  return {leaksFor,leakPromptLine,revealInstruction,revealedFrom,revealText,markRevealed,spread,reflect,due,beliefsFor,selfView,addOpinions,overview,knownEvents};
}
