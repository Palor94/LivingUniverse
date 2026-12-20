// Story threads (NEXT_GEN 3.4; plan docs/TERV_TORTENETSZALAK_2026-11-24.md; owner decisions
// D-T1–D-T6, 2026-11-24). A thread is a few written stages – storylets after SimpleQBN, stepped by a
// game master after Concordia (patterns only, no code taken). Each stage has a condition (the
// hidden-events tree), a brief for the one character it belongs to, and 1–4 written exits. A model
// may later only name which written exit happened; it never writes the story.
//
// Progress is an append-only step log. The current stage is computed from the latest live applied
// step. Historical rows marked rewound_at remain inactive.
// D-T1: threads start only by the owner (an AI draft is 'proposed' until he activates it).
// D-T2: an ordinary step applies at once; a step out of a serious stage or into an ending waits for
//       the owner unless the owner made it.  D-T3: at most 3 running threads.
// D-T4: 14 world days without a step → faded (computed, nothing written).  D-T6: Palor's view never
//       shows a thread he has not witnessed or heard of (see the journal step, T4).
import {readFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import {conditionProblem} from './hidden-events.mjs';

export const MAX_ACTIVE=3,FADE_DAYS=14,MAX_STAGES=12,MAX_EXITS=4;
const dayNo=d=>Math.round(Date.parse(d+'T00:00:00Z')/864e5);
const bad=(message,status=400)=>Object.assign(new Error(message),{status});
const text=(v,max,label,{required=true}={})=>{const s=String(v??'').trim();if(required&&!s||s.length>max)throw bad(`${label}: ${required?'1':'0'}–${max} karakter.`);return s;};

// Scene-local satisfaction is advisory progress, not an authored story step. It is
// saved with the accepted reply's memo_json and follows corrections to that turn.
// The full transcript and existing save-point classifier still decide permanent exits.
export const SCENE_PROGRESS_VERSION=1;
export const SCENE_PROGRESS_PROMPT_MAX=3000;
const SCENE_PROGRESS_LIMIT=MAX_ACTIVE*MAX_STAGES;
const progressState=memo=>{
  let value=memo;try{if(typeof value==='string')value=JSON.parse(value);}catch{return {version:1,completed:[]};}
  const source=value?.story_progress;
  const completed=[];
  for(const x of source?.version===SCENE_PROGRESS_VERSION&&Array.isArray(source.completed)?source.completed.slice(-SCENE_PROGRESS_LIMIT):[]){
    if(!x||!['thread_id','stage_id','character_id','exit_id'].every(k=>typeof x[k]==='string'&&x[k].length>0&&x[k].length<=160)||
      !x.evidence||typeof x.evidence.quote!=='string'||x.evidence.quote.length<4||x.evidence.quote.length>240||
      ![x.character_id,'player'].includes(x.evidence.speaker_id))continue;
    if(completed.some(p=>p.stage_id===x.stage_id))continue;
    completed.push({thread_id:x.thread_id,stage_id:x.stage_id,character_id:x.character_id,exit_id:x.exit_id,
      evidence:{speaker_id:x.evidence.speaker_id,quote:x.evidence.quote,...(typeof x.evidence.line_id==='string'?{line_id:x.evidence.line_id.slice(0,160)}:{})},
      ...(Number.isSafeInteger(x.turn)&&x.turn>=0?{turn:x.turn}:{})});
  }
  return {version:SCENE_PROGRESS_VERSION,completed};
};
export function sceneBriefSatisfied(stage,progress){
  return !!(stage&&progress?.version===SCENE_PROGRESS_VERSION&&Array.isArray(progress.completed)&&progress.completed.some(x=>
    x.stage_id===stage.stage_id&&x.thread_id===stage.thread_id&&x.character_id===stage.character_id&&
    (!Array.isArray(stage.exits)||stage.exits.some(e=>e.id===x.exit_id))));
}
export function sceneProgressPrompt(plan){
  const stages=(plan?.stages||[]).filter(s=>!sceneBriefSatisfied(s,plan.progress)).slice(0,MAX_ACTIVE);
  if(!stages.length)return '';
  const head='TÖRTÉNETFOKOZAT A JELENETBEN (a kijáratok lehetőségek, nem megtörtént tények):\n';
  const rule='\nHa ebben a körben egy kijárat egyértelműen megtörtént: thread_progress:[{"stage_id":"megadott ID","exit_id":"kijárat ID","actor_id":"fokozat szereplője","speaker_id":"actor_id értéke vagy player","quote":"pontos idézet a mostani saját válaszból vagy Palor sorából"}]. Palor-döntést csak player sora igazolhat. Terv, feltétel, tagadás vagy bizonytalan esemény nem teljesülés: []. Fokozatonként legfeljebb egy. Ez csak a vázlat ismétlését állítja le; nem történetlépés vagy jóváhagyott tény.';
  // Labels are display hints; actual authored labels and IDs are never rewritten.
  // Keep every supplied ID, shortening labels only; decline the optional protocol
  // if even a label-free packet cannot fit its independent context budget.
  for(const width of [96,64,40,16,0]){
    const packet=stages.map(s=>({stage_id:s.stage_id,actor_id:s.character_id,exits:s.exits.slice(0,MAX_EXITS).map(e=>({id:e.id,...(width?{label:String(e.label||'').replace(/\s+/g,' ').slice(0,width)}:{}),...(e.palor?{palor:true}:{})}))}));
    const prompt=head+JSON.stringify(packet)+rule;if(prompt.length<=SCENE_PROGRESS_PROMPT_MAX)return prompt;
  }
  return '';
}
// A conservative abstention screen, not a semantic classifier. Inspect the source
// sentence around the quote too, so a model cannot clip away "holnap" or "nem".
function unrealizedProgress(source,quote,exit){
  const at=source.indexOf(quote),before=source.slice(0,at),after=source.slice(at+quote.length);
  const start=Math.max(before.lastIndexOf('.'),before.lastIndexOf('!'),before.lastIndexOf('?'),before.lastIndexOf('\n'))+1;
  const tail=after.search(/[.!?\n]/u),scope=source.slice(start,at+quote.length+(tail<0?after.length:tail+1));
  const word=terms=>new RegExp('(?:^|[^\\p{L}])(?:'+terms+')(?=$|[^\\p{L}])','iu').test(scope);
  if(word('majd|fogok|fogsz|fogja|fogjuk|ígérem|mondta|mondtam|mondtad|mesélte|szerinte'))return true;
  const directQuestion=/[?？]/u.test(scope)&&/kér|érdeklő/iu.test(exit.label||'');
  if(!directQuestion&&word('ha|talán|holnap|később|szeretnék|szeretnél|szeretnénk'))return true;
  if(/[?？]/u.test(scope)&&!directQuestion)return true;
  const refusal=/elutasít|visszautasít|megtagad|lemond|kiszáll|nem (?:akar|kér|szeretne|egyezik)/iu.test(exit.label||'');
  return !directQuestion&&!refusal&&word('nem|ne|soha|nincs');
}
export function commitSceneProgress(plan,raw,{playerText='',spoken=[],turn}={}){
  const completed=(plan?.progress?.completed||[]).map(x=>structuredClone(x));
  for(const x of Array.isArray(raw)?raw.slice(0,MAX_ACTIVE):[]){
    const stage=(plan?.stages||[]).find(s=>s.stage_id===x?.stage_id&&s.character_id===x?.actor_id);
    const exit=stage?.exits.find(e=>e.id===x?.exit_id);
    if(!stage||!exit||completed.some(c=>c.stage_id===stage.stage_id)||typeof x.quote!=='string')continue;
    const quote=x.quote.trim();if(quote.length<4||quote.length>240)continue;
    if(x.speaker_id!=='player'&&x.speaker_id!==stage.character_id||exit.palor&&x.speaker_id!=='player')continue;
    const own=spoken.find(s=>s.id===x.speaker_id&&typeof s.text==='string');
    const source=x.speaker_id==='player'?playerText:own?.text;
    if(typeof source!=='string'||!source.includes(quote)||unrealizedProgress(source,quote,exit))continue;
    completed.push({thread_id:stage.thread_id,stage_id:stage.stage_id,character_id:stage.character_id,exit_id:exit.id,
      evidence:{speaker_id:x.speaker_id,quote,...(typeof own?.line_id==='string'?{line_id:own.line_id}:{})},
      ...(Number.isSafeInteger(turn)&&turn>=0?{turn}:{})});
  }
  return {version:SCENE_PROGRESS_VERSION,completed:completed.slice(-SCENE_PROGRESS_LIMIT)};
}

export function installStoryThreads({db,one,all,run,transaction,now=()=>new Date(),today,slots,palorId,conditionHolds=()=>true,planner=null}){
  db.exec(readFileSync(new URL('./migrations/051-story-threads.up.sql',import.meta.url),'utf8'));
  db.exec(readFileSync(new URL('./migrations/052-story-thread-scenes.up.sql',import.meta.url),'utf8'));
  const iso=()=>now().toISOString(),slotIndex=id=>slots.findIndex(s=>s.id===id);
  const parse=(s,d)=>{try{return JSON.parse(s);}catch{return d;}};
  const stagesOf=tid=>all('SELECT * FROM story_thread_stages WHERE thread_id=? ORDER BY ord',tid).map(s=>({id:s.id,ord:s.ord,title:s.title,brief:s.brief,character_id:s.character_id,condition:s.condition_json?parse(s.condition_json,null):null,serious:!!s.serious,exits:parse(s.exits_json,[])}));
  const liveSteps=tid=>all("SELECT * FROM story_thread_steps WHERE thread_id=? AND rewound_at IS NULL ORDER BY created_at,rowid",tid);

  // ---- validation ------------------------------------------------------------------------------
  // Stages arrive in order with an optional client `key`; an exit's `to` names another stage's key
  // (or its 1-based position). Stored stage ids are fresh UUIDs.
  function check(body){
    const title=text(body?.title,120,'A cím'),premise=text(body?.premise,600,'Az alaphelyzet',{required:false});
    const ids=[...new Set(Array.isArray(body?.character_ids)?body.character_ids.map(String):[])];
    if(!ids.length||ids.length>6)throw bad('Egy szálnak 1–6 szereplője legyen.');
    for(const id of ids){if(id===palorId?.())throw bad('Palort a játékos viszi; ő nem lehet a szál szereplője, a kijáratok döntik el, mit tesz.');
      if(!one('SELECT 1 FROM characters WHERE id=?',id))throw bad('Ismeretlen szereplő.');}
    if(body.private!==undefined&&typeof body.private!=='boolean')throw bad('A privát jelölés logikai érték legyen.');
    const source=Array.isArray(body?.source)?body.source.slice(0,12).map(s=>({kind:text(s?.kind,40,'A forrás fajtája'),ref:text(s?.ref,200,'A forrás'),note:text(s?.note,300,'A forrás megjegyzése',{required:false})})):[];
    const raw=Array.isArray(body?.stages)?body.stages:[];
    if(!raw.length||raw.length>MAX_STAGES)throw bad(`Egy szálnak 1–${MAX_STAGES} fokozata legyen.`);
    const keys=raw.map((s,i)=>String(s?.key??i+1));
    if(new Set(keys).size!==keys.length)throw bad('Két fokozatnak azonos a kulcsa.');
    const stages=raw.map((s,i)=>{
      const character_id=String(s?.character_id||'');
      if(!ids.includes(character_id))throw bad(`A(z) ${i+1}. fokozat szereplője nem a szál szereplője.`);
      const condition=s?.condition==null?null:s.condition;
      if(condition){const p=conditionProblem(condition);if(p)throw bad(`A(z) ${i+1}. fokozat feltétele: ${p}`);}
      const exits=Array.isArray(s?.exits)?s.exits:[];
      if(!exits.length||exits.length>MAX_EXITS)throw bad(`A(z) ${i+1}. fokozatnak 1–${MAX_EXITS} kijárata legyen.`);
      const seen=new Set();
      return {key:keys[i],ord:i+1,title:text(s?.title,120,`A(z) ${i+1}. fokozat címe`),brief:text(s?.brief,1200,`A(z) ${i+1}. fokozat vázlata`),character_id,condition,serious:s?.serious===true,
        exits:exits.map(x=>{
          const id=String(x?.id||'');if(!/^[a-z0-9_-]{1,40}$/.test(id)||seen.has(id))throw bad(`A(z) ${i+1}. fokozat kijárat-azonosítója hibás vagy ismétlődik.`);seen.add(id);
          const label=text(x?.label,200,'A kijárat leírása'),palor=x?.palor===true;
          const hasTo=x?.to!==undefined&&x?.to!==null&&x?.to!=='',hasEnd=typeof x?.end==='string'&&x.end.trim();
          if(!!hasTo===!!hasEnd)throw bad('Egy kijárat vagy egy másik fokozatra visz („to”), vagy lezárja a szálat („end”).');
          if(hasEnd)return {id,label,palor,end:text(x.end,200,'A lezárás')};
          const to=keys.indexOf(String(x.to));if(to<0)throw bad(`A(z) ${i+1}. fokozat egyik kijárata ismeretlen fokozatra mutat.`);
          if(to===i)throw bad('Egy kijárat nem vezethet ugyanarra a fokozatra.');
          return {id,label,palor,to:keys[to]};
        })};
    });
    return {title,premise,ids,private:body.private===true,source,stages};
  }
  function writeStages(tid,stages){
    const idOf=new Map(stages.map(s=>[s.key,randomUUID()]));
    for(const s of stages)run('INSERT INTO story_thread_stages(id,thread_id,ord,title,brief,character_id,condition_json,serious,exits_json) VALUES(?,?,?,?,?,?,?,?,?)',
      idOf.get(s.key),tid,s.ord,s.title,s.brief,s.character_id,s.condition?JSON.stringify(s.condition):null,s.serious?1:0,JSON.stringify(s.exits.map(x=>x.end?x:{...x,to:idOf.get(x.to)})));
  }

  // ---- state (computed, never stored) ----------------------------------------------------------
  function stateOf(t,stages=stagesOf(t.id)){
    const steps=liveSteps(t.id),applied=steps.filter(s=>s.status==='applied'),last=applied.at(-1)||null;
    const ending=last?.ending||null,current=ending?null:(last?stages.find(s=>s.id===last.to_stage_id):stages[0])||null;
    const lastDay=last?.world_day||t.activated_day||null,day=today();
    const faded=t.status==='active'&&!ending&&!!lastDay&&dayNo(day)-dayNo(lastDay)>=FADE_DAYS;
    const pending=steps.find(s=>s.status==='proposed')||null;
    const running=t.status==='active'&&!ending&&!faded;
    return {current_stage_id:current?.id||null,ending,resolved:!!ending,faded,running,last_step_day:lastDay,pending_step:pending&&shapeStep(pending),steps:steps.map(shapeStep)};
  }
  const shapeStep=s=>({id:s.id,from_stage_id:s.from_stage_id,to_stage_id:s.to_stage_id,ending:s.ending,exit_id:s.exit_id,cause:s.cause,source_id:s.source_id,status:s.status,world_day:s.world_day,slot:s.slot,actor:s.actor,created_at:s.created_at,decided_at:s.decided_at});
  function shape(t){if(!t)return null;const stages=stagesOf(t.id);
    return {id:t.id,title:t.title,premise:t.premise,character_ids:parse(t.character_ids_json,[]),status:t.status,private:!!t.private,source:parse(t.source_json,[]),activated_day:t.activated_day,actor:t.actor,created_at:t.created_at,updated_at:t.updated_at,stages,state:stateOf(t,stages)};}
  const row=id=>one('SELECT * FROM story_threads WHERE id=?',id);
  const need=id=>{const t=row(id);if(!t)throw bad('A szál nem található.',404);return t;};
  const list=()=>all('SELECT * FROM story_threads ORDER BY created_at,rowid').map(shape);
  const get=id=>shape(need(id));
  const runningCount=(except=null)=>all("SELECT * FROM story_threads WHERE status='active'").filter(t=>t.id!==except&&stateOf(t).running).length;

  // ---- writes ----------------------------------------------------------------------------------
  function create(body,{actor='owner',status='draft'}={}){
    if(!['draft','proposed'].includes(status))throw bad('Új szál csak vázlat vagy javaslat lehet.');
    const x=check(body),id=randomUUID(),t=iso();
    transaction(()=>{run('INSERT INTO story_threads(id,title,premise,character_ids_json,status,private,source_json,activated_day,actor,created_at,updated_at) VALUES(?,?,?,?,?,?,?,NULL,?,?,?)',
      id,x.title,x.premise,JSON.stringify(x.ids),status,x.private?1:0,JSON.stringify(x.source),actor,t,t);writeStages(id,x.stages);});
    return get(id);
  }
  // The written stages change only before the thread runs; a running thread keeps its definition.
  function update(id,body){
    const t=need(id);if(!['draft','proposed'].includes(t.status))throw bad('Elindított szál fokozatai már nem szerkeszthetők; archiváld és készíts újat.',409);
    if(one('SELECT 1 FROM story_thread_steps WHERE thread_id=? LIMIT 1',id))throw bad('Ennek a szálnak már vannak lépései; a fokozatai nem írhatók át.',409);
    const x=check(body);
    transaction(()=>{run('UPDATE story_threads SET title=?,premise=?,character_ids_json=?,private=?,source_json=?,updated_at=? WHERE id=?',x.title,x.premise,JSON.stringify(x.ids),x.private?1:0,JSON.stringify(x.source),iso(),id);
      run('DELETE FROM story_thread_stages WHERE thread_id=?',id);writeStages(id,x.stages);});
    return get(id);
  }
  function setStatus(id,status){
    const t=need(id);if(!['draft','active','archived'].includes(status))throw bad('Ismeretlen állapot.');
    if(status==='active'&&t.status!=='active'){
      if(runningCount(id)>=MAX_ACTIVE)throw bad(`Egyszerre legfeljebb ${MAX_ACTIVE} szál futhat. Zárj le vagy archiválj egyet.`,409);
      run('UPDATE story_threads SET status=?,activated_day=coalesce(activated_day,?),updated_at=? WHERE id=?',status,today(),iso(),id);
    }else if(status==='draft'&&t.status==='active')throw bad('Elindított szál nem lehet újra vázlat; archiválható.',409);
    else run('UPDATE story_threads SET status=?,updated_at=? WHERE id=?',status,iso(),id);
    return get(id);
  }
  // A step along a written exit of the current stage. cause: 'play' | 'world' | 'owner'.
  // D-T2: leaving a serious stage or ending the thread waits for the owner unless he made it.
  function advance(id,{exitId,cause='owner',sourceId=null,day=today(),slot=null,actor=cause==='owner'?'owner':cause}={}){
    return transaction(()=>{
      const t=need(id);if(t.status!=='active')throw bad('Csak futó szál léphet tovább.',409);
      const stages=stagesOf(id),st=stateOf(t,stages);
      if(st.resolved)throw bad('Ez a szál már lezárult.',409);
      if(st.pending_step)throw bad('Ennek a szálnak egy lépése jóváhagyásra vár.',409);
      if(st.faded&&cause!=='owner')throw bad('Ez a szál elhalványult; csak te indíthatod újra.',409);
      if(st.faded&&runningCount(id)>=MAX_ACTIVE)throw bad(`Egyszerre legfeljebb ${MAX_ACTIVE} szál futhat.`,409);
      const stage=stages.find(s=>s.id===st.current_stage_id),exit=stage?.exits.find(x=>x.id===exitId);
      if(!exit)throw bad('Ennek a fokozatnak nincs ilyen kijárata.');
      if(cause==='world'&&exit.palor)throw bad('Palort érintő kijáratot csak Palor dönthet el.',409);
      const waits=cause!=='owner'&&(stage.serious||!!exit.end);
      const sid=randomUUID(),at=iso();
      run('INSERT INTO story_thread_steps(id,thread_id,from_stage_id,to_stage_id,ending,exit_id,cause,source_id,status,world_day,slot,actor,created_at,decided_at,rewound_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,NULL)',
        sid,id,stage.id,exit.to||null,exit.end||null,exit.id,cause,sourceId,waits?'proposed':'applied',day,slot,actor,at,waits?null:at);
      return get(id);
    });
  }
  // Owner only: move to any stage (a step back, or the same stage to revive a faded thread).
  function moveTo(id,stageId,{day=today(),slot=null}={}){
    return transaction(()=>{
      const t=need(id);if(t.status!=='active')throw bad('Csak futó szál léptethető.',409);
      const stages=stagesOf(id),st=stateOf(t,stages),to=stages.find(s=>s.id===stageId);
      if(!to)throw bad('Ismeretlen fokozat.');if(st.pending_step)throw bad('Előbb döntsd el a jóváhagyásra váró lépést.',409);
      if(!st.running&&runningCount(id)>=MAX_ACTIVE)throw bad(`Egyszerre legfeljebb ${MAX_ACTIVE} szál futhat.`,409);
      const at=iso();
      run("INSERT INTO story_thread_steps(id,thread_id,from_stage_id,to_stage_id,ending,exit_id,cause,source_id,status,world_day,slot,actor,created_at,decided_at,rewound_at) VALUES(?,?,?,?,NULL,NULL,'owner',NULL,'applied',?,?,'owner',?,?,NULL)",
        randomUUID(),id,st.current_stage_id,to.id,day,slot,at,at);
      return get(id);
    });
  }
  // Owner decision on a waiting step. Refused if the thread moved on since it was proposed.
  function decide(stepId,accept){
    return transaction(()=>{
      const s=one("SELECT * FROM story_thread_steps WHERE id=? AND rewound_at IS NULL",stepId);if(!s)throw bad('A lépés nem található.',404);
      if(s.status!=='proposed')throw bad('Erről a lépésről már döntöttél.',409);
      const t=need(s.thread_id),st=stateOf(t);
      if(accept&&(t.status!=='active'||st.resolved||st.current_stage_id!==s.from_stage_id))throw bad('A szál azóta máshol tart; ezt a lépést már nem lehet elfogadni.',409);
      run('UPDATE story_thread_steps SET status=?,decided_at=? WHERE id=?',accept?'applied':'refused',iso(),stepId);
      return get(s.thread_id);
    });
  }

  // ---- conditions ------------------------------------------------------------------------------
  // For the `stage` condition leaf: undefined = unknown stage; null = not reached; else when it
  // was first reached on the live timeline ({day,slotIndex}; the first stage counts from activation).
  function stageReached(stageId){
    const s=one('SELECT thread_id,ord FROM story_thread_stages WHERE id=?',stageId);if(!s)return undefined;
    const t=row(s.thread_id);if(!t||t.status==='draft'||t.status==='proposed')return null;
    const step=one("SELECT world_day,slot FROM story_thread_steps WHERE thread_id=? AND to_stage_id=? AND status='applied' AND rewound_at IS NULL ORDER BY created_at,rowid LIMIT 1",s.thread_id,stageId);
    if(step)return {day:step.world_day,slotIndex:Math.max(0,slotIndex(step.slot))};
    if(s.ord===1&&t.activated_day)return {day:t.activated_day,slotIndex:0};
    return null;
  }

  // ---- Play (T3) -------------------------------------------------------------------------------
  // The running stage that belongs to this character and whose condition holds now (oldest thread
  // first). D-T5: when one is found, Play does not open a hidden event for him in this talk.
  function stageFor(cid,ctx){
    for(const t of all("SELECT * FROM story_threads WHERE status='active' ORDER BY activated_day,created_at,rowid")){
      const stages=stagesOf(t.id),st=stateOf(t,stages);if(!st.running||st.pending_step)continue;
      const s=stages.find(x=>x.id===st.current_stage_id);
      if(s&&s.character_id===cid&&conditionHolds(s.condition,cid,ctx))return {thread_id:t.id,thread_title:t.title,stage_id:s.id,character_id:s.character_id,title:s.title,brief:s.brief,exits:s.exits};
    }
    return null;
  }
  // What a conversation already carries for him (kept for the whole talk, even if the day part turns).
  function shownIn(conversationId,cid=null){
    return all('SELECT s.*,g.title,g.brief,g.exits_json,t.title thread_title FROM story_thread_scenes s JOIN story_thread_stages g ON g.id=s.stage_id JOIN story_threads t ON t.id=s.thread_id WHERE s.conversation_id=?'+(cid?' AND s.character_id=?':'')+' ORDER BY s.created_at',...(cid?[conversationId,cid]:[conversationId]))
      .map(r=>({thread_id:r.thread_id,thread_title:r.thread_title,stage_id:r.stage_id,character_id:r.character_id,title:r.title,brief:r.brief,exits:parse(r.exits_json,[])}));
  }
  const noteShown=(conversationId,cid,stage,{day,slot=null})=>run('INSERT OR IGNORE INTO story_thread_scenes VALUES(?,?,?,?,?,?,?)',conversationId,stage.thread_id,stage.stage_id,cid,day,slot,iso());
  const promptLine=(stage,{progress=null}={})=>stage&&!sceneBriefSatisfied(stage,progress)?'EGY BENNED FOLYÓ TÖRTÉNET (vázlat, nem kész szöveg: a saját szavaiddal, a természeted szerint, fokozatosan hozd elő, ha a beszélgetésbe illik; ne mondd, hogy ez egy szál, fokozat vagy esemény):\n'+stage.brief:'';
  // Resolve model-visible IDs from authored/current stages, never from model data.
  // Keep the shown-stage table unchanged: the save point still needs every carried brief.
  function sceneProgressPlan({conversationId=null,cid=null,memo=null,stage=null,stages=[]}={}){
    const candidates=[...(stage?[stage]:[]),...(Array.isArray(stages)?stages:[]),...(conversationId?shownIn(conversationId,cid):[])];
    const known=[],seen=new Set();
    for(const item of candidates){
      if(!item||seen.has(item.stage_id)||cid&&item.character_id!==cid)continue;
      const t=row(item.thread_id);if(!t||t.status!=='active')continue;
      const definitions=stagesOf(t.id),st=stateOf(t,definitions),actual=definitions.find(s=>s.id===item.stage_id);
      if(!actual||actual.character_id!==item.character_id||st.current_stage_id!==actual.id||st.resolved||st.faded||st.pending_step)continue;
      seen.add(actual.id);known.push({thread_id:t.id,stage_id:actual.id,character_id:actual.character_id,exits:actual.exits,serious:actual.serious});
    }
    return {stages:known.slice(0,MAX_ACTIVE),progress:progressState(memo)};
  }
  // Save point: the summary may name one written exit per carried stage, only if it clearly
  // happened in this talk. Numbered so no id has to be copied.
  function summaryInstruction(conversationId){
    const shown=shownIn(conversationId).filter(x=>{const t=row(x.thread_id);return t&&stateOf(t).current_stage_id===x.stage_id;});
    if(!shown.length)return null;
    return {shown,
      system:' "thread_exits": a lent felsorolt történetek közül csak akkor írj egy elemet, ha a beszélgetésben EGYÉRTELMŰEN megtörtént valamelyik felsorolt kijárat (pl. kimondták, eldöntötték, megtették); bizonytalan esetben hagyd ki. Alak: [{"n":1,"exit":"kijárat-azonosító"}]; ha egyik sem történt meg, [].',
      user:'FOLYÓ TÖRTÉNETEK EBBEN A BESZÉLGETÉSBEN:\n'+shown.map((x,i)=>`${i+1}. ${x.thread_title} – ${x.title}: ${x.brief}\n   Kijáratok: ${x.exits.map(e=>`${e.id} = ${e.label}`).join('; ')}`).join('\n')};
  }
  // Applies the summary's choices; an unknown number/exit or a thread that moved on is skipped.
  function applySummary(instruction,list,{conversationId,day,slot=null}){
    const done=[];if(!instruction||!Array.isArray(list))return done;
    const seen=new Set();
    for(const item of list.slice(0,instruction.shown.length)){
      const x=instruction.shown[Number(item?.n)-1],exitId=String(item?.exit||'');if(!x||seen.has(x.thread_id))continue;seen.add(x.thread_id);
      if(!x.exits.some(e=>e.id===exitId))continue;
      try{const t=row(x.thread_id);if(stateOf(t).current_stage_id!==x.stage_id)continue;
        advance(x.thread_id,{exitId,cause:'play',sourceId:conversationId,day,slot,actor:'play'});done.push({thread_id:x.thread_id,exit_id:exitId});}
      catch(e){console.warn('Story thread step skipped: '+e.message);}
    }
    return done;
  }

  // ---- World rounds (T5) ------------------------------------------------------------------------
  // The game master sees the running stages whose owner acts this round and whose condition holds,
  // with only the exits Palor does not decide. It may tie one written exit to one of its events.
  function gmBlock(ctx,castIds){
    const list=[];
    for(const t of all("SELECT * FROM story_threads WHERE status='active' ORDER BY activated_day,created_at,rowid")){
      const stages=stagesOf(t.id),st=stateOf(t,stages);if(!st.running||st.pending_step)continue;
      const s=stages.find(x=>x.id===st.current_stage_id),exits=(s?.exits||[]).filter(e=>!e.palor);
      if(!s||!exits.length||!castIds.has(s.character_id)||!conditionHolds(s.condition,s.character_id,ctx))continue;
      list.push({thread_id:t.id,thread_title:t.title,stage_id:s.id,character_id:s.character_id,title:s.title,brief:s.brief,exits});
    }
    if(!list.length)return null;
    return {list,text:'AKTÍV TÖRTÉNETSZÁLAK (csak akkor léptesd, ha a szereplők szándékaiból hihetően következik; egy szálat körönként legfeljebb egy esemény léptethet, és a fokozat szereplője legyen az esemény résztvevője; ilyenkor az eseményhez tedd: "thread_step":{"n":szám,"exit":"kijárat-azonosító"}):\n'
      +list.map((x,i)=>`${i+1}. ${x.thread_title} – ${x.title} (${x.character_id}): ${x.brief}`+`\n   Kijáratok: ${x.exits.map(e=>`${e.id} = ${e.label}`).join('; ')}`).join('\n')};
  }
  // One step from one applied world event; `used` keeps one step per thread per round.
  function applyWorld(block,choice,{eventId,day,slot=null,participants=[],used=new Set()}){
    const x=block?.list[Number(choice?.n)-1],exitId=String(choice?.exit||'');
    if(!x||used.has(x.thread_id)||!participants.includes(x.character_id)||!x.exits.some(e=>e.id===exitId))return null;
    try{const t=row(x.thread_id);if(stateOf(t).current_stage_id!==x.stage_id)return null;
      used.add(x.thread_id);return advance(x.thread_id,{exitId,cause:'world',sourceId:eventId,day,slot,actor:'world_engine'});}
    catch(e){console.warn('Story thread world step skipped: '+e.message);return null;}
  }

  // ---- Palor's journal (T4) ---------------------------------------------------------------------
  // D-T6: Palor sees a thread only through steps he was there for – applied steps that came from
  // a live Play conversation. Owner and world steps, waiting or refused steps stay hidden, and so
  // do the stages, briefs and exits he never saw. A secret thread shows no title, only who it was with.
  function palorView(){
    const out=[];
    for(const t of all("SELECT * FROM story_threads WHERE status IN ('active','archived') ORDER BY activated_day,created_at,rowid")){
      const stages=stagesOf(t.id),exitOf=(stageId,exitId)=>stages.find(s=>s.id===stageId)?.exits.find(e=>e.id===exitId)||null;
      const seen=all("SELECT s.*,c.character_id,(SELECT e.id FROM world_events e WHERE e.rewound_at IS NULL AND json_extract(e.payload_json,'$.play_conversation_id')=s.source_id LIMIT 1) event_id FROM story_thread_steps s JOIN play_conversations c ON c.id=s.source_id AND c.rewound_at IS NULL WHERE s.thread_id=? AND s.cause='play' AND s.status='applied' AND s.rewound_at IS NULL ORDER BY s.created_at,s.rowid",t.id);
      if(!seen.length)continue;
      const people=[...new Set(seen.map(x=>x.character_id))];
      out.push({id:t.id,private:!!t.private,title:t.private?null:t.title,character_ids:people,
        steps:seen.map(x=>({world_day:x.world_day,slot:x.slot,label:exitOf(x.from_stage_id,x.exit_id)?.label||'',ending:x.ending||null,event_id:x.event_id||null})),
        ending:seen.find(x=>x.ending)?.ending||null,last_day:seen.at(-1).world_day});
    }
    return out.sort((a,b)=>b.last_day.localeCompare(a.last_day));
  }

  // ---- AI proposal (T6) --------------------------------------------------------------------------
  // On the owner's click only (D-T1): 2–4 existing characters, their profiles and recent events
  // they took part in. The draft is 'proposed' and runs only when the owner activates it. Every
  // claim must cite a source; sources that do not name a participant or a listed event are
  // dropped, and a draft with none left is refused. One world-model call, under the daily cap.
  const PLAN_TOKENS=1800;
  function planRequest(ids){
    if(!planner?.available())throw bad('Nincs beállított AI-szolgáltató a világhoz.',409);
    const list=[...new Set((Array.isArray(ids)?ids:[]).map(String))];
    if(list.length<2||list.length>4)throw bad('Válassz 2–4 szereplőt a javaslathoz.');
    if(list.includes(palorId?.()))throw bad('Palort a játékos viszi; ő nem lehet a szál szereplője.');
    const cast=planner.cast(list);if(cast.length!==list.length)throw bad('Csak Szellemprofillal rendelkező szereplőkre kérhető javaslat.');
    const events=all("SELECT id,world_day,title,summary,payload_json FROM world_events WHERE rewound_at IS NULL AND status IN ('applied','accepted') ORDER BY world_day DESC,created_at DESC LIMIT 400")
      .filter(e=>{const p=parse(e.payload_json,{});return (p.character_ids||[]).some(id=>list.includes(id));}).slice(0,8);
    const system='Történetszálat javasolsz egy élő világhoz. Csak a megadott profilokból és eseményekből dolgozz: új életrajzi tényt, új megnevezett szereplőt, rokont vagy múltbeli eseményt ne találj ki. Mindenki felnőtt férfi. '
      +'Palort a játékos viszi: ő nem szereplője a szálnak, és róla nem állítasz új tényt, de egy kijáratot "palor":true jelöléssel az ő döntésére bízhatsz. '
      +'3–5 fokozat, mindegyik egy szereplőé ("character_id" a megadott azonosítók közül), rövid vázlattal (mi történik vele; nem kész próza). Fokozatonként 1–3 kijárat: vagy egy másik fokozat kulcsára visz ("to"), vagy lezárja a szálat ("end": rövid vég). Súlyos fordulatnál "serious":true. '
      +'Minden fontos állításhoz adj forrást a "source" listában: {"kind":"profil","ref":"Szereplő neve: mező","note":"mit vettél onnan"} vagy {"kind":"esemény","ref":"az esemény pontos címe","note":"..."}. '
      +'Csak JSON: {"title":"","premise":"1–2 mondat","source":[],"stages":[{"key":"a","title":"","brief":"","character_id":"","serious":false,"exits":[{"id":"rovid-azonosito","label":"","to":"b"}]}]}';
    const user=cast.map(c=>`## ${c.name} (${c.id})\n`+planner.profileText(c.profile)).join('\n\n')
      +'\n\nKÖZÖS ÉS SAJÁT ESEMÉNYEIK (legfrissebb elöl):\n'+(events.map(e=>`- ${e.world_day}: ${e.title} – ${String(e.summary||'').slice(0,240)}`).join('\n')||'nincs');
    return {list,cast,events,system,user};
  }
  function planEstimate(ids){const r=planRequest(ids);return {usd:planner.estimate(r.system+r.user,PLAN_TOKENS),max_output_tokens:PLAN_TOKENS};}
  async function propose(ids){
    const r=planRequest(ids),out=await planner.ask(r.system,r.user,PLAN_TOKENS);
    if(!out||typeof out!=='object'||out.__truncated)throw bad('A javaslat nem érkezett meg egészben; próbáld újra.',502);
    const names=r.cast.map(c=>c.name),titles=r.events.map(e=>e.title);
    const source=(Array.isArray(out.source)?out.source:[]).filter(s=>{const ref=String(s?.ref||'');
      return s?.kind==='profil'?names.some(n=>ref.includes(n)):s?.kind==='esemény'?titles.some(t=>ref.includes(t)):false;}).slice(0,12);
    if(!source.length)throw bad('A javaslat nem hivatkozott a megadott profilokra vagy eseményekre, ezért elvetettem.',502);
    try{return create({title:out.title,premise:out.premise,character_ids:r.list,private:false,source,stages:out.stages},{actor:'ai-planner',status:'proposed'});}
    catch(e){throw bad('A javaslat nem volt érvényes: '+e.message,502);}
  }

  // ---- routes (Creator) ------------------------------------------------------------------------
  async function handle({p,m,body,json}){
    if(!p.startsWith('/api/play/story-threads'))return false;
    try{
      if(p==='/api/play/story-threads/propose/estimate'&&m==='POST')return json(planEstimate(body?.character_ids)),true;
      if(p==='/api/play/story-threads/propose'&&m==='POST'){if(body?.confirm!==true)throw bad('Előbb nézd meg a becslést, és erősítsd meg.',409);return json(await propose(body.character_ids)),true;}
      if(p==='/api/play/story-threads'){if(m==='GET')return json({threads:list(),max_active:MAX_ACTIVE,fade_days:FADE_DAYS}),true;
        if(m==='POST')return json(create(body,{status:'draft'})),true;}
      let x=p.match(/^\/api\/play\/story-threads\/([a-f0-9-]{36})$/i);
      if(x){if(m==='GET')return json(get(x[1])),true;if(m==='PUT'||m==='POST')return json(update(x[1],body)),true;}
      x=p.match(/^\/api\/play\/story-threads\/([a-f0-9-]{36})\/(activate|archive|draft)$/i);
      if(x&&m==='POST')return json(setStatus(x[1],{activate:'active',archive:'archived',draft:'draft'}[x[2]])),true;
      x=p.match(/^\/api\/play\/story-threads\/([a-f0-9-]{36})\/advance$/i);
      if(x&&m==='POST')return json(advance(x[1],{exitId:String(body?.exit_id||''),cause:'owner'})),true;
      x=p.match(/^\/api\/play\/story-threads\/([a-f0-9-]{36})\/move$/i);
      if(x&&m==='POST')return json(moveTo(x[1],String(body?.stage_id||''))),true;
      x=p.match(/^\/api\/play\/story-threads\/steps\/([a-f0-9-]{36})\/(accept|refuse)$/i);
      if(x&&m==='POST')return json(decide(x[1],x[2]==='accept')),true;
    }catch(e){if(e.status)throw Object.assign(new Error(e.message),{status:e.status});throw e;}
    return false;
  }
  return {list,get,create,update,setStatus,advance,moveTo,decide,stageReached,stageFor,shownIn,noteShown,promptLine,sceneProgressPlan,sceneProgressPrompt,commitSceneProgress,summaryInstruction,applySummary,planEstimate,propose,gmBlock,applyWorld,palorView,handle};
}
