import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {controlChange,controlOptions} from '../app/public/play-control.js';
import {canContinue} from '../app/public/play-sequence.js';
import {t} from '../app/public/i18n.js';

const men=[{id:'a',name:'Ábel'},{id:'b',name:'Balázs <B>'}];
const scene=(extra={})=>({id:'c',mode:'group',channel:'in_person',status:'open',participants:men,
  lines:[{id:'one',speaker:'character',text:'Szervusz!'}],control_mode:'mutual',control_leader_id:null,...extra});
const esc=text=>text.replaceAll('<','&lt;').replaceAll('>','&gt;');

test('one-to-one choice carries only the mode and stale-window checks',()=>{
  const solo=scene({mode:'intimate',participants:[]});
  const options=controlOptions(solo,men[1],esc);
  assert.match(options,/Én irányítok.*selected>Kölcsönös.*Rábízom magam/);
  assert.deepEqual(controlChange(solo,'partner',men[1]),{mode:'partner',expected_mode:'mutual',expected_line_id:'one',expected_leader_id:null});
  for(const s of [{channel:'phone'},{status:'closed'},{control_mode:undefined}]){
    assert.equal(controlChange({...solo,...s},'player'),null);
  }
  for(const bad of ['mutual','all','picked','unknown'])assert.equal(controlChange(solo,bad),null);
});

test('group handoff can use a present addressee, reassign him or return control to the company',()=>{
  const open=scene();
  assert.equal(controlChange(open,'partner').leader_id,undefined);
  assert.equal(controlChange(open,'partner',men[1]).leader_id,'b');
  assert.equal(controlChange(open,'partner',{id:'left'}).leader_id,undefined);
  const saved=scene({control_mode:'partner',control_leader_id:'a'});
  const options=controlOptions(saved,men[1],esc);
  assert.match(options,/selected>Rábízom · Ábel/);
  assert.match(options,/Balázs &lt;B&gt;/);
  assert.equal(controlChange(saved,'picked',men[1]).leader_id,'b');
  assert.equal(controlChange(saved,'picked',{id:'left'}),null);
  assert.deepEqual(controlChange(saved,'all'),{mode:'partner',expected_mode:'partner',expected_leader_id:'a',expected_line_id:'one'});
  assert.equal(controlChange(saved,'player').leader_id,undefined);
});

test('a change of mode or leader interrupts an explicitly requested sequence',()=>{
  const a=scene({control_mode:'partner',control_leader_id:'b'});
  const b={...a,lines:[...a.lines,{id:'two',speaker:'character',text:'Akkor én jövök.'}]};
  assert.equal(canContinue(a,b),true);
  assert.equal(canContinue(a,{...b,control_mode:'player'}),false);
  assert.equal(canContinue(a,{...b,control_leader_id:'a'}),false);
});

const source=readFileSync(new URL('../app/public/play.js',import.meta.url),'utf8');
const handlers=source.slice(source.indexOf('  const savingControl='),source.indexOf('  function sceneActions(){'));
function fixture(){
  const calls=[],button={},select={value:'partner',selectedOptions:[{text:'Kölcsönös'}]};
  const ui={talk:scene(),groupTalk:true,groupAddress:{id:'b',talk:'c'},groupStopVersion:0,busy:false,
    t,esc,controlChange,controlOptions,groupSpeaker:list=>list[0],renderTalk(){},refreshStage(){},clearNotice(){},
    $:query=>query==='[data-scene-control]'?select:button,
    api:async(path,body)=>{calls.push({path,body});return {control_mode:body.mode,control_leader_id:body.leader_id};},
    talkApi:()=>assert.fail('mode switch must not start a turn')};
  vm.runInNewContext(handlers,ui);
  return {ui,button,select,calls};
}

test('the actual selector saves once without a paid turn or a fabricated line, and persists the preferred leader',async()=>{
  const {ui,select,button,calls}=fixture();
  await Promise.all([ui.changeControl(ui.talk,select),ui.changeControl(ui.talk,select)]);
  assert.deepEqual(calls,[{path:'/api/play/conversations/c/control',body:{mode:'partner',leader_id:'b',expected_mode:'mutual',expected_line_id:'one',expected_leader_id:null}}]);
  assert.equal(ui.talk.lines.length,1);
  assert.equal(select.disabled,false);
  ui.groupAddress=null;
  assert.equal(ui.chosenLeader().id,'b');
  assert.match(button.textContent,/Balázs/);
  ui.talk.participants=[men[0]];
  assert.equal(ui.chosenLeader(),null);
});

test('the selector handles a stale tab and cannot undo a later stop',async()=>{
  const {ui,select}=fixture();
  const paths=[];
  ui.api=async(path,body)=>{
    paths.push(path);
    if(body)throw Object.assign(Error('stale'),{status:409});
    return scene({control_mode:'player'});
  };
  await assert.rejects(ui.changeControl(ui.talk,select),/stale/);
  assert.deepEqual(paths,['/api/play/conversations/c/control','/api/play/conversations/c']);
  assert.equal(ui.talk.control_mode,'player');
  ui.api=async()=>({control_mode:'partner'});
  const change=ui.changeControl(ui.talk,select);
  ui.groupStopVersion++;
  await change;
  assert.equal(ui.talk.control_mode,'player');
});

test('one temporary group leader hands the next turn back to the saved partner or company',async()=>{
  for(const saved of ['a',null]){
    const {ui}=fixture(),leaders=[];
    ui.talk=scene({control_mode:'partner',control_leader_id:saved});
    ui.talkApi=async body=>{
      leaders.push(body.leader_id);
      return {...ui.talk,lines:[...ui.talk.lines,{id:'reply'+leaders.length,speaker:'character',text:'Felelek.'}]};
    };
    await ui.advanceScene('lead');
    assert.equal(ui.groupAddress,null);
    assert.equal(ui.talk.control_leader_id,saved);
    await ui.advanceScene('lead');
    assert.deepEqual(leaders,['b',saved??undefined]);
  }
});

test('observing, failed replies and stale delegated turns do not consume a temporary address',async()=>{
  const {ui}=fixture(),address=ui.groupAddress;
  ui.talkApi=async body=>{assert.equal(body.leader_id,undefined);return {...ui.talk};};
  await ui.advanceScene('observe');
  assert.equal(ui.groupAddress,address);
  ui.talkApi=async()=>{throw Error('offline');};
  await assert.rejects(ui.advanceScene('lead'),/offline/);
  assert.equal(ui.groupAddress,address);
  ui.talkApi=async()=>({...ui.talk});
  const superseded=ui.advanceScene('lead');
  ui.talk=scene();
  await superseded;
  assert.equal(ui.groupAddress,address);
  const accepted=ui.advanceScene('lead');
  const newer={id:'a',talk:'c'};
  ui.groupAddress=newer;
  await accepted;
  assert.equal(ui.groupAddress,newer);
});
