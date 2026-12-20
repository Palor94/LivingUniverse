import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {installStoryThreads,commitSceneProgress,sceneProgressPrompt,sceneBriefSatisfied,SCENE_PROGRESS_PROMPT_MAX} from '../app/story-threads.mjs';

function fixture(t){
  const db=new DatabaseSync(':memory:');t.after(()=>db.close());
  db.exec('CREATE TABLE characters(id TEXT PRIMARY KEY,name TEXT);');
  db.prepare('INSERT INTO characters VALUES(?,?)').run('a','Teszt Ádám');
  db.prepare('INSERT INTO characters VALUES(?,?)').run('b','Teszt Béla');
  const one=(s,...a)=>db.prepare(s).get(...a),all=(s,...a)=>db.prepare(s).all(...a),run=(s,...a)=>db.prepare(s).run(...a);
  const transaction=fn=>{db.exec('BEGIN');try{const out=fn();db.exec('COMMIT');return out;}catch(e){db.exec('ROLLBACK');throw e;}};
  const st=installStoryThreads({db,one,all,run,transaction,today:()=>'2026-11-24',slots:[{id:'reggel'}],palorId:()=>'p'});
  let thread=st.create({title:'Szintetikus történet',character_ids:['a','b'],stages:[
    {key:'first',title:'Kérdés',brief:'Ádám rákérdez a hiányzó könyvre.',character_id:'a',exits:[{id:'asked',label:'Ádám rákérdez a könyvre',to:'second'}]},
    {key:'second',title:'Bevallás',brief:'Béla elmondja, mit tett a könyvvel.',character_id:'b',serious:true,exits:[{id:'admitted',label:'Béla elmondja',to:'third'}]},
    {key:'third',title:'Döntés',brief:'Ádám megvárja Palor válaszát.',character_id:'a',exits:[{id:'player-choice',label:'Palor elkéri a könyvet',palor:true,end:'Könyv visszaadva'}]}
  ]});
  thread=st.setStatus(thread.id,'active');
  return {st,db,thread};
}
const progress=(stage_id,exit_id,actor_id,quote,speaker_id=actor_id)=>[{stage_id,exit_id,actor_id,speaker_id,quote}];

test('a satisfied in-scene brief stops prompting immediately without advancing its authored stage',t=>{
  const {st,db,thread}=fixture(t),stage=st.stageFor('a',{day:'2026-11-24',slot:'reggel'});
  st.noteShown('talk','a',stage,{day:'2026-11-24'});
  const plan=st.sceneProgressPlan({conversationId:'talk',cid:'a',stage});
  assert.match(st.promptLine(stage,{progress:plan.progress}),/Ádám rákérdez/);
  assert.match(sceneProgressPrompt(plan),/thread_progress/);
  const before=structuredClone(plan),quote='Hol van a könyvem?';
  const completed=commitSceneProgress(plan,progress(stage.stage_id,'asked','a',quote),{spoken:[{id:'a',text:quote,line_id:'a-line-1'}],turn:3});
  assert.deepEqual(plan,before,'planning and accepted-draft reduction are immutable');
  assert.equal(completed.completed[0].evidence.line_id,'a-line-1');
  assert.equal(completed.completed[0].turn,3);
  const next=st.sceneProgressPlan({conversationId:'talk',cid:'a',memo:JSON.stringify({story_progress:completed})});
  assert.equal(st.promptLine(stage,{progress:next.progress}),'');
  assert.equal(sceneProgressPrompt(next),'','does not ask the model to satisfy it again');
  assert.equal(st.get(thread.id).state.current_stage_id,stage.stage_id);
  assert.equal(db.prepare('SELECT COUNT(*) n FROM story_thread_steps').get().n,0,'not a permanent authored step');
  const summary=st.summaryInstruction('talk');
  assert.match(summary.user,/Ádám rákérdez/,'finish still sees the full carried brief and authored exits');
  st.applySummary(summary,[{n:1,exit:'asked'}],{conversationId:'talk',day:'2026-11-24'});
  assert.equal(st.get(thread.id).state.current_stage_id,thread.stages[1].id,'existing save-point advancement is preserved');
});

test('per-turn progress rejects unknown stages/exits, foreign actors/speakers and unattested quotations',t=>{
  const {st}=fixture(t),stage=st.stageFor('a',{day:'2026-11-24',slot:'reggel'}),plan=st.sceneProgressPlan({cid:'a',stage});
  const spoken=[{id:'a',text:'Hol van a könyvem?'},{id:'b',text:'Béla idegen mondata.'}];
  for(const raw of [
    progress('unknown','asked','a','Hol van a könyvem?'),
    progress(stage.stage_id,'unknown','a','Hol van a könyvem?'),
    progress(stage.stage_id,'asked','b','Béla idegen mondata.'),
    progress(stage.stage_id,'asked','a','Béla idegen mondata.','b'),
    progress(stage.stage_id,'asked','a','Ki nem mondott döntés.'),
    [{stage_id:stage.stage_id,exit_id:'asked',actor_id:'a',quote:'Hol van a könyvem?'}]
  ])assert.deepEqual(commitSceneProgress(plan,raw,{spoken}).completed,[],JSON.stringify(raw));
  const hostile=[{stage_id:stage.stage_id,exit_id:'asked',actor_id:'a',speaker_id:'a',quote:'Hol van a könyvem?',consent:true,canon:'rewrite'}];
  const ok=commitSceneProgress(plan,hostile,{spoken});
  assert.equal(ok.completed.length,1);assert.doesNotMatch(JSON.stringify(ok),/consent|canon/);
});

test('serious authored exits still require owner approval after local satisfaction',t=>{
  const {st,thread}=fixture(t);st.advance(thread.id,{exitId:'asked',cause:'owner'});
  const stage=st.stageFor('b',{day:'2026-11-24',slot:'reggel'});st.noteShown('serious-talk','b',stage,{day:'2026-11-24'});
  const plan=st.sceneProgressPlan({conversationId:'serious-talk',cid:'b',stage});
  const quote='Én vittem el a könyvet.';
  const local=commitSceneProgress(plan,progress(stage.stage_id,'admitted','b',quote),{spoken:[{id:'b',text:quote}]});
  assert.equal(st.promptLine(stage,{progress:local}),'');
  assert.equal(st.get(thread.id).state.pending_step,null,'local satisfaction does not even propose a permanent step');
  st.applySummary(st.summaryInstruction('serious-talk'),[{n:1,exit:'admitted'}],{conversationId:'serious-talk',day:'2026-11-24'});
  const waiting=st.get(thread.id).state;
  assert.equal(waiting.current_stage_id,stage.stage_id);
  assert.equal(waiting.pending_step.status,'proposed');
  st.decide(waiting.pending_step.id,true);
  assert.equal(st.get(thread.id).state.current_stage_id,thread.stages[2].id);
});

test('a Palor exit needs the actual current player line; a character cannot decide it',t=>{
  const {st,thread}=fixture(t);st.moveTo(thread.id,thread.stages[2].id);
  const stage=st.stageFor('a',{day:'2026-11-24',slot:'reggel'}),plan=st.sceneProgressPlan({cid:'a',stage});
  const quote='Elkérem a könyvet.';
  assert.equal(commitSceneProgress(plan,progress(stage.stage_id,'player-choice','a',quote),{spoken:[{id:'a',text:quote}]}).completed.length,0);
  const ok=commitSceneProgress(plan,progress(stage.stage_id,'player-choice','a',quote,'player'),{playerText:quote,spoken:[{id:'player',text:quote,line_id:'p-line'}]});
  assert.equal(ok.completed[0].evidence.speaker_id,'player');assert.equal(ok.completed[0].evidence.line_id,'p-line');
  assert.equal(st.get(thread.id).state.ending,null,'completion is not a permanent ending');
});

test('stale authored stages and a different scene do not inherit local satisfaction',t=>{
  const {st,thread}=fixture(t),stage=st.stageFor('a',{day:'2026-11-24',slot:'reggel'});
  const plan=st.sceneProgressPlan({cid:'a',stage});
  const done=commitSceneProgress(plan,progress(stage.stage_id,'asked','a','Hol a könyvem?'),{spoken:[{id:'a',text:'Hol a könyvem?'}]});
  assert.equal(sceneBriefSatisfied(stage,done),true);
  assert.equal(st.sceneProgressPlan({cid:'a',stage}).progress.completed.length,0,'no process-global progress leaks into another conversation');
  st.advance(thread.id,{exitId:'asked',cause:'owner'});
  assert.equal(st.sceneProgressPlan({cid:'a',stage,memo:{story_progress:done}}).stages.length,0,'old carried stage is not a model-update target after permanent progress');
  const next=st.stageFor('b',{day:'2026-11-24',slot:'reggel'});
  assert.equal(sceneBriefSatisfied(next,done),false);
  assert.match(st.promptLine(next,{progress:done}),/Béla elmondja/);
  assert.deepEqual(st.sceneProgressPlan({memo:'broken json'}).progress,{version:1,completed:[]});
});

test('future, conditional and negated evidence cannot satisfy a positive exit by clipping the quotation',t=>{
  const {st,thread}=fixture(t);st.advance(thread.id,{exitId:'asked',cause:'owner'});
  const stage=st.stageFor('b',{day:'2026-11-24',slot:'reggel'}),plan=st.sceneProgressPlan({cid:'b',stage});
  for(const [source,quote] of [
    ['Holnap elmondom, mit tettem.','elmondom, mit tettem'],
    ['Ha akarod, elmondom, mit tettem.','elmondom, mit tettem'],
    ['Nem mondom el, mit tettem.','mondom el, mit tettem'],
    ['Béla mondta: én vittem el a könyvet.','én vittem el a könyvet'],
    ['Elmondjam, mit tettem?','Elmondjam, mit tettem?']
  ])assert.equal(commitSceneProgress(plan,progress(stage.stage_id,'admitted','b',quote),{spoken:[{id:'b',text:source}]}).completed.length,0,source);
  assert.equal(commitSceneProgress(plan,progress(stage.stage_id,'admitted','b','Én vittem el a könyvet.'),{spoken:[{id:'b',text:'Én vittem el a könyvet.'}]}).completed.length,1);
});

test('a direct question can satisfy an authored question exit, and explicit refusal can satisfy a refusal exit',()=>{
  const question={thread_id:'thread',stage_id:'stage',character_id:'a',exits:[{id:'asked',label:'Ádám rákérdez a könyvre'}]};
  const plan={stages:[question],progress:{version:1,completed:[]}};
  const quote='Nem láttad a könyvemet?';
  assert.equal(commitSceneProgress(plan,progress('stage','asked','a',quote),{spoken:[{id:'a',text:quote}]}).completed.length,1);
  const refusal={...question,exits:[{id:'declined',label:'Ádám elutasítja az ajánlatot'}]};
  const no='Nem fogadom el az ajánlatot.';
  assert.equal(commitSceneProgress({...plan,stages:[refusal]},progress('stage','declined','a',no),{spoken:[{id:'a',text:no}]}).completed.length,1);
});

test('optional scene protocol is bounded independently without modifying actual stage or exit IDs',()=>{
  const stages=Array.from({length:3},(_,n)=>({stage_id:'stage-'+n,thread_id:'thread-'+n,character_id:'actor-'+n,
    exits:Array.from({length:4},(_,k)=>({id:'exit-'+k,label:'\"'+('hosszú feltételes címke '.repeat(30))+'\"',palor:k===3}))}));
  const before=structuredClone(stages),prompt=sceneProgressPrompt({stages,progress:{version:1,completed:[]}});
  assert.ok(prompt.length>0&&prompt.length<=SCENE_PROGRESS_PROMPT_MAX);
  for(const stage of stages){assert.ok(prompt.includes(stage.stage_id));for(const exit of stage.exits)assert.ok(prompt.includes(exit.id));}
  assert.deepEqual(stages,before);
});
