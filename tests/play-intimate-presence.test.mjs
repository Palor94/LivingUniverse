import {test} from 'node:test';
import assert from 'node:assert/strict';
import {livingWorld,entry} from './helpers/living-world.mjs';
import {depthFields,depthCue} from '../app/character-depth.mjs';
import {personalStep} from '../app/play/intimate-style.mjs';
import {momentValues,planPresence} from '../app/play/intimate-presence.mjs';
import {installProfileGrowth} from '../app/profile-growth.mjs';
import {gestureReply} from '../app/play/approach-turn.mjs';
import {controlView} from '../app/play/scene-control.mjs';
import {personalInterest} from '../app/play/featured-invitations.mjs';

const person=(id,spark)=>({id,name:'Teszt '+id,profile:{template:{fields:[{id:'personality',type:'text'},...depthFields]},
  values:{...Object.fromEntries(depthFields.map(f=>[f.id,entry(id+'-'+f.id)])),desire_spark:entry(spark)}}});
const a=person('a','Csendes, türelmes figyelem.'),b=person('b','Játékos, csipkelődő nevetés.');
const read=()=>({env:{pressure:0,lines:[]},memory:{lines:[]},life:{desire:62,fatigue:15,stress:17},scores:{}});
const plan=options=>planPresence({people:[a],playerId:'p',locationId:'r',turn:0,active:true,read,...options});
const sample=(p,state={},speakers=['a'])=>p.commit({state,speakers});

test('a complete portrait cannot grow through play or pass prospective value changes to a speaker',()=>{
  const growth=installProfileGrowth({ghostProfiles:{get:()=>a.profile}});
  assert.deepEqual(growth.openFields(a.id),[]);
  assert.equal(growth.instruction(a.id,a.name),null);
  for(let turn=0;turn<16;turn++)assert.doesNotMatch(depthCue(a.profile,{turn,familiar:true,text:'Azóta változtál?'}).join(' '),/values_shift/);
  assert.equal(personalStep(a.profile,'ask'),'slow');
  assert.equal(personalStep(b.profile,'ask'),'play');
  assert.equal(personalStep(a.profile,'privacy'),'privacy');
  assert.equal(personalStep(person('c','Nem szereti a humort.').profile,'ask'),'ask');
});

test('a personal spark can initiate a compatible wish in private without the old intimacy field, never bypasses timing or privacy',()=>{
  const actor={...b,privateLeisure:true},context={occupants:1,rate:'normal'};
  const settings={actor,context,baseWish:'game'};
  const trial=extra=>Array.from({length:80},(_,i)=>personalInterest({...settings,seed:'trial'+i,...extra}));
  const free=trial();
  assert.ok(free.some(Boolean)&&free.some(v=>!v));
  assert.deepEqual(trial(),free);
  for(const limits of [{actor:{...b,privateLeisure:false}},{deferred:{kind:'intimacy'}},{own:{wish:'close'}},
    {context:{occupants:2,rate:'normal'}},{context:{occupants:1,rate:'off'}},{baseWish:'rest'},{baseWish:'finish'}]){
    assert.ok(!trial(limits).some(Boolean));
  }
});

test('eight bounded estimates react independently to current evidence, never to another speaker or an old signal',()=>{
  const ctx={actor:a,...read()},before=structuredClone(ctx),initial=momentValues(ctx,{});
  const em={excitement:{intensity:3,age:0},tenderness:{intensity:3,age:0},trust:{intensity:2,age:0}};
  const changed=momentValues(ctx,{emotions:{a:em}});
  assert.ok(changed.arousal>initial.arousal&&changed.tenderness>initial.tenderness&&changed.trust>initial.trust);
  assert.deepEqual(momentValues(ctx,{emotions:{b:em,a:{trust:{age:1,intensity:2}}}}),initial);
  const worried=momentValues({...ctx,env:{pressure:1}},{});
  assert.ok(worried.worry>initial.worry&&worried.restraint>initial.restraint);
  const resting=momentValues(ctx,{individual:{a:{phase:'resting'}}});
  assert.ok(resting.arousal<initial.arousal);
  assert.equal(Object.keys(initial).length,8);
  assert.ok(Object.values(changed).every(v=>Number.isInteger(v)&&v>=0&&v<=100));
  assert.deepEqual(ctx,before);
});

test('preview never accumulates a reaction, personal state follows only accepted speakers and resets on audience change',()=>{
  const options={people:[a,b],group:true,scene:{emotions:{a:{excitement:{age:0,intensity:3}}}}};
  const p=plan(options),initial=sample(p);
  assert.deepEqual(initial.actors.a.values,momentValues({actor:a,...read()},{}));
  assert.equal(initial.actors.b,undefined);
  assert.doesNotMatch(JSON.stringify(initial),/türelmes|desire_spark|BELSŐ/);
  const memo={intimate_presence:initial},second=sample(plan({...options,memo}),{},['b']);
  assert.deepEqual(second.actors.a,initial.actors.a);
  assert.equal(second.actors.b.count,1);
  assert.equal(sample(plan({memo})).actors.a.count,1);
  assert.equal(sample(plan({...options,memo,locationId:'elsewhere'})).actors.a.count,1);
  assert.equal(p.commit({ended:true}),null);
});

test('pace, observation, open requests and a stop outrank the preferred direction',()=>{
  const control={control_mode:'partner'};
  for(const options of [{pace:'slower'},{initiative:'observe'},{react:true},{blocked:true},
    {scene:{pace:'slower'}},{scene:{requests:[{status:'open',by:'a',to:'p'}]}},
    {scene:{motives:{p:{kind:'space',age:0}}}},{scene:{motives:{a:{kind:'rest',age:0}}}}]){
    const p=plan({...options,control});
    assert.deepEqual(p.prompt,[]);
  }
  assert.equal(sample(plan({control,scene:{requests:[{status:'open',by:'a',to:'p'}]}})).actors.a.focus,'wait');
  assert.equal(sample(plan({control,scene:{requests:[{status:'open',by:'p',to:'a'}]}})).actors.a.focus,'respond');
  const requests=[{status:'open',by:'a',to:'p'}];
  for(const [newSignal,focus] of [[{pace:'slower'},'slow'],
    [{reactions:[{status:'pending',to:'a',by:'p',turn_id:'preview'}]},'respond']]){
    const updated=plan({control,scene:{requests,...newSignal}});
    assert.equal(sample(updated).actors.a.focus,focus);
    assert.deepEqual(updated.prompt,[]);
    assert.equal(requests[0].status,'open');
  }
  const stopped=plan({blocked:true,read:()=>assert.fail('stopped scenes must not query private evidence')});
  assert.deepEqual(stopped.hints(a,true),[]);
  assert.equal(sample(stopped),null);
});

test('a listener who stepped out no longer leads or receives samples and a personal phase wins over a general pause',()=>{
  const scene={individual:{a:{phase:'left'},b:{phase:'building'}}};
  const saved={scene_state:scene,scene_control:{mode:'partner',leader_id:a.id}};
  const c={mode:'group',channel:'in_person',status:'open',memo_json:JSON.stringify(saved)};
  assert.equal(controlView(c,['a','b']).control_mode,'mutual');
  const p=plan({scene,people:[a,b],after:true,group:true,focusId:'a',control:{control_mode:'partner'}});
  assert.deepEqual(p.prompt,[]);
  assert.deepEqual(p.hints(a,true),[]);
  assert.doesNotMatch(p.hints(b,true).join(' '),/LECSENGÉS/);
  const sample=p.commit({state:scene,speakers:['a','b'],paused:true});
  assert.equal(sample.actors.a,undefined);
  assert.equal(sample.actors.b.after,false);
  const disabled=plan({active:false,eligible:false,read:()=>assert.fail('unavailable')});
  assert.equal(disabled.commit({state:{},speakers:['a'],started:true}),null);
});

test('after removing speech only an actual pause survives, never removed claims, preferences or ungrounded progress',()=>{
  const spoken={reply:'*Kifújom a levegőt.* Pihenjünk.',beat:'after',intimacy_arc:{phase:'peak',climaxes:['a']},memo:'discard'};
  const relaxed=gestureReply(spoken,{intimate:true});
  assert.deepEqual(relaxed,{reply:'*Kifújom a levegőt.*',beat:'after',spark:0,
    intimacy_arc:{phase:'settling',quote:'Kifújom a levegőt'}});
  const nod={...spoken,reply:'*Bólintok.* Elmondom.'};
  assert.equal(gestureReply(nod,{intimate:true}).beat,'talk');
  assert.equal(gestureReply(nod,{intimate:true,settling:true}).beat,'after');
  assert.equal(gestureReply(spoken,{intimate:false}).beat,'talk');
});

test('each man gets his own after-beat and earlier shared feedback appears only once',()=>{
  const data=()=>({...read(),memory:{shared:true,lines:['CSAK-EGYSZER']}});
  const first=plan({read:data});
  assert.ok(first.hints(a,true).includes('CSAK-EGYSZER'));
  const memo={intimate_presence:sample(first)};
  assert.ok(!plan({read:data,memo}).hints(a,true).includes('CSAK-EGYSZER'));
  const p=plan({group:true,people:[a,b],after:true,read:actor=>({...read(),env:{pressure:.85,lines:[],minutes:actor===a?3:null}})});
  const both=sample(p,{},['a','b']);
  assert.equal(both.actors.a.focus,'return');
  assert.notEqual(both.actors.b.focus,'return');
  assert.match(p.hints(b,true).join(' '),/LECSENGÉS/);
});

async function fixture(t){
  const w=await livingWorld(t,{playRandom:()=>.99}),db=w.app.db,key='ghost:character:'+w.a.id;
  db.prepare('DELETE FROM world_places WHERE character_id IN (?,?)').run(w.b.id,w.c.id);
  const raw=JSON.stringify({version:1,history:[],proposals:[],values:{...a.profile.values,birth_date:entry('1989-01-01')}});
  db.prepare('UPDATE application_settings SET value=? WHERE key=?').run(raw,key);
  await w.call('/api/play/settings',{adult:true});
  w.control.reply={reply:'*Rád mosolygok.*',beat:'kiss'};
  const c=await w.call('/api/play/talk',{character_id:w.a.id,channel:'in_person',intimate:true,text:'Szia!'});
  const memo=()=>JSON.parse(db.prepare('SELECT memo_json FROM play_conversations WHERE id=?').get(c.id).memo_json);
  const checkProfile=()=>assert.equal(db.prepare('SELECT value FROM application_settings WHERE key=?').get(key).value,raw);
  return {w,c,memo,checkProfile,path:'/api/play/conversations/'+c.id};
}

test('real Play turns use the fixed portrait, one-step override and local stop without exposing the sample',async t=>{
  const {w,c,memo,checkProfile,path}=await fixture(t);
  const prompt=()=>w.requests.at(-1).user;
  assert.match(prompt(),/Csendes, türelmes figyelem/);
  assert.doesNotMatch(prompt(),/a-values_shift/);
  assert.doesNotMatch(JSON.stringify(c),/intimate_presence|scene_control/);
  const initial=memo().intimate_presence.actors[w.a.id];
  assert.equal(initial.count,1);
  await w.call(path+'/control',{mode:'player',expected_mode:'mutual',expected_line_id:c.lines.at(-1).id});
  await w.turn(c,'Maradj még.');
  assert.match(prompt(),/PALOR VEZET/);
  const next=await w.call('/api/play/talk',{conversation_id:c.id,initiative:'lead'});
  assert.match(prompt(),/kezdeményezz önállóan/);
  assert.equal(next.control_mode,'player');
  assert.equal(memo().intimate_presence.actors[w.a.id].count,3);
  const n=w.requests.length;
  const end=await w.call('/api/play/talk',{conversation_id:c.id,pace:'stop'});
  assert.equal(w.requests.length,n);
  assert.equal(end.control_mode,'mutual');
  assert.ok(!memo().intimate_presence&&!memo().scene_control);
  checkProfile();
});

test('undo restores the prior sample and a closed conversation keeps no transient estimates',async t=>{
  const {w,c,memo,checkProfile,path}=await fixture(t);
  await w.call(path+'/control',{mode:'partner',expected_mode:'mutual',expected_line_id:c.lines.at(-1).id});
  const before=memo().intimate_presence;
  const next=await w.turn(c,'Maradj még egy kicsit.');
  assert.notDeepEqual(memo().intimate_presence,before);
  await w.call(path+'/turn',{request_key:'undo_intimate_presence',expected_reply_id:next.last_turn.reply_id,action:'undo'});
  assert.deepEqual(memo().intimate_presence,before);
  await w.end(c);
  assert.ok(!memo().intimate_presence&&!memo().scene_control);
  checkProfile();
});

test('a nonhuman resident can lead inside the wardrobe with his own portrait and gestures',async t=>{
  const w=await livingWorld(t,{placeName:'Szekrény – Teszt',playRandom:()=>.99}),db=w.app.db;
  db.prepare('DELETE FROM world_places WHERE character_id IN (?,?)').run(w.b.id,w.c.id);
  db.prepare("UPDATE characters SET race='orc' WHERE id=?").run(w.a.id);
  const values={...a.profile.values,birth_date:entry('1989-01-01'),play_voice:entry('Nem beszél. Csak gesztusokkal kommunikál.')};
  db.prepare('UPDATE application_settings SET value=? WHERE key=?').run(JSON.stringify({version:1,values,history:[],proposals:[]}),'ghost:character:'+w.a.id);
  await w.call('/api/play/settings',{adult:true});
  w.control.reply={reply:'*Bólintok.*',beat:'kiss'};
  const first=await w.call('/api/play/talk',{character_id:w.a.id,channel:'in_person',intimate:true,text:'Szia!'});
  assert.match(w.requests.at(-1).user,/Csendes, türelmes figyelem/);
  w.control.reply={reply:'*Közelebb húzódom.* Így jó.',beat:'sex'};
  await w.call('/api/play/talk',{conversation_id:first.id,initiative:'lead'});
  assert.match(w.requests.at(-1).user,/kezdeményezz önállóan/);
  w.control.reply={reply:'*Kifújom a levegőt.* Pihenjünk.',beat:'after'};
  const relaxed=await w.turn(first,'Pihenjünk egy kicsit.');
  assert.equal(relaxed.lines.at(-1).text,'*Kifújom a levegőt.*');
  assert.equal(relaxed.lines.at(-1).beat,'after');
  w.control.reply={reply:'*Elmosolyodom.* Jó itt.',beat:'after'};
  await w.turn(first,'Maradj még.');
  assert.match(w.requests.at(-1).user,/LECSENGÉS/);
  await w.call('/api/play/talk',{conversation_id:first.id,pace:'stop'});
});
