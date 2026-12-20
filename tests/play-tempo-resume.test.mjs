import {test} from 'node:test';
import assert from 'node:assert/strict';
import {livingWorld} from './helpers/living-world.mjs';
import {advanceScene,readScene,sceneView} from '../app/play/scene-state.mjs';
import {planPresence} from '../app/play/intimate-presence.mjs';
import {PACE_TEXT} from '../app/play/rules.mjs';

const cast=[{id:'p',name:'Palor'},{id:'a',name:'Teszt Ábel',profile:{values:{}}}];
const initial=()=>readScene(null,cast);
const p=text=>({id:'p',text}),a=text=>({id:'a',text});
const next=(state,turnId,lines=[],options={})=>advanceScene(state,{turnId,cast,lines,body:null,...options}).state;
const resume=(state,turnId='preview',reply=[])=>next(state,turnId,[p(PACE_TEXT.continue),...reply],{pace:'continue'});
const lead=scene=>planPresence({people:[cast[1]],playerId:'p',locationId:'r',turn:3,active:true,scene,
  initiative:'lead',control:{control_mode:'partner'},
  read:()=>({env:{pressure:0,lines:[]},memory:{lines:[]},life:{desire:62,fatigue:15,stress:17},scores:{}})}).prompt;

test('Continue retires the player’s earlier speed requests in preview and on commit, without inventing performance',()=>{
  for(const [text,reply,status] of [['Lassíts!','*Bólintok.*','open'],['Lassabban, kérlek.','Rendben.','accepted'],
      ['Gyorsíts!','*Bólintok.*','open']]){
    const saved=next(initial(),'one',[p(text),a(reply)]);
    const before=structuredClone(saved);
    assert.equal(saved.requests[0].status,status);
    assert.deepEqual(lead(saved),[]);
    for(const state of [resume(saved),resume(saved,'two',[a('*Rád nézek.*')])]){
      assert.equal(state.pace,'continue');
      assert.equal(state.requests[0].status,'withdrawn');
      assert.equal(state.motives.p,undefined);
      assert.ok(lead(state).length);
    }
    assert.deepEqual(saved,before);
  }
});

test('another speaker, other requests, earlier fulfilments and a fresh request in the reply survive',()=>{
  const first=next(initial(),'one',[p('Lassíts!'),a('*Lassítok.*')]);
  const prior=next(first,'two',[p('Ölelj át! Lassíts!'),a('Lassabban, kérlek.')]);
  const state=resume(prior,'three',[a('Ölelj át!')]);
  assert.deepEqual(state.requests.map(r=>[r.by,r.act,r.status]),[
    ['p','slower','fulfilled'],['p','ölel','open'],['p','slower','withdrawn'],
    ['a','slower','open'],['a','ölel','open']
  ]);
  assert.deepEqual(lead(state),[]);
  assert.equal(next(prior,'four',[],{ended:true}),null);
});

test('a short rest or a request to hold still takes priority until the explicit resume',()=>{
  for(const [line,kind] of [['Pihenjünk egy kicsit.','rest'],['Szeretnék pihenni.','rest'],
      ['Szusszanjunk egy picit.','rest'],['Most inkább csak maradj így egy picit.','slower']]){
    const request=next(initial(),'preview',[p(line)]);
    assert.equal(request.motives.p.kind,kind,line);
    assert.deepEqual(lead(request),[]);
    const saved=next(initial(),'one',[p(line),a('*Bólintok.*')]);
    if(kind==='slower')assert.match(sceneView(saved,cast).motives[0],/így maradna/);
    assert.deepEqual(lead(next(saved,'preview')),[]);
    const back=resume(saved,'two');
    assert.equal(back.motives.p,undefined);
    assert.ok(lead(back).length);
    const again=next(back,'three',[p(line)]);
    assert.equal(next(again,'preview').motives.p.kind,kind);
  }
});

test('resuming a personal rest preserves the partner’s rest, a fresh signal and explicit space',()=>{
  const resting=next(initial(),'one',[p('*Megpihenek.*'),a('*Megpihenek.*')]);
  const resumed=resume(resting);
  assert.equal(resumed.individual.p.phase,null);
  assert.equal(resumed.individual.a.phase,'resting');
  assert.equal(resting.individual.p.phase,'resting');
  const separate=next(initial(),'two',[p('Több teret kérek.'),a('Szeretnék pihenni.')]);
  assert.equal(resume(separate).motives.p.kind,'space');
  assert.equal(resume(separate).motives.a.kind,'rest');
  assert.equal(resume(resting,'three',[a('Pihenjünk még egy kicsit.')]).individual.a.phase,'resting');
});

test('questions, reported, hypothetical, negated and unrelated remarks do not create a rest or hold',()=>{
  for(const text of ['Pihenjünk egy kicsit?', '„Pihenjünk egy kicsit.”', 'Azt mondta, hogy pihenjünk.',
      'Ne pihenjünk még.', 'Holnap pihenjünk egy kicsit.', 'Pihenjünk a tóparton.',
      'Ha pihenjünk lenne a jelszó, kitalálnád?', 'Maradj így a képen!', 'Azt kérte, maradj így.',
      '„Maradj így egy picit.”', 'Most ne maradj így.', 'Mégsem, inkább pihenjünk majd később.']){
    const state=next(initial(),'preview',[p(text)]);
    assert.equal(state.motives.p,undefined,text);
  }
});

test('a partner-mode resume survives reload and undo restores the exact earlier request',async t=>{
  const w=await livingWorld(t,{playRandom:()=>.99});
  await w.call('/api/play/settings',{adult:true,reply_guard:'off'});
  w.control.reply={reply:'*Bólintok.*',beat:'kiss'};
  const chat=await w.call('/api/play/talk',{character_id:w.a.id,channel:'in_person',intimate:true,text:'De jó így.'});
  const url='/api/play/conversations/'+chat.id;
  await w.call(url+'/control',{mode:'partner',expected_line_id:chat.lines.at(-1).id,expected_mode:'mutual'});
  const old=await w.call('/api/play/talk',{conversation_id:chat.id,text:'Lassíts!'});
  assert.equal(old.scene_state.requests[0].status,'open');
  const resumed=await w.call('/api/play/talk',{conversation_id:chat.id,pace:'continue'});
  assert.equal(resumed.control_mode,'partner');
  assert.equal(resumed.scene_state.requests[0].status,'withdrawn');
  assert.equal((await w.call(url)).scene_state.requests[0].status,'withdrawn');
  const undone=await w.call(url+'/turn',{action:'undo',expected_reply_id:resumed.last_turn.reply_id,request_key:'resume-rewind'});
  assert.deepEqual(undone.scene_state.requests,old.scene_state.requests);
  assert.equal(undone.control_mode,'partner');
});
