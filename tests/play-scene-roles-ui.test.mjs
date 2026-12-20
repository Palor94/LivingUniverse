import test from 'node:test';
import assert from 'node:assert/strict';
import * as panel from '../app/public/clothing-continuity.js';
import {t} from '../app/public/i18n.js';

const esc=text=>text.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const pair={id:'chat',character:{id:'partner',name:'Teszt <Ábel>'},channel:'in_person',status:'open',mode:'intimate',lines:[{id:'reply'}]};
const roles={active_id:'partner',passive_id:'p',active_name:pair.character.name,passive_name:'Palor'};
const html=overrides=>panel.clothingPanelHTML({...pair,...overrides},t,esc);

test('a scene with no pose yet can be corrected, without assuming who is active',()=>{
  const unknown=html({scene_roles:null});
  assert.match(unknown,/Ki az aktív fél\?/);
  assert.match(unknown,/data-palor-role="active"[^>]*>Palor</);
  assert.match(unknown,/data-palor-role="passive"[^>]*>Teszt &lt;Ábel&gt;</);
  assert.doesNotMatch(unknown,/aria-pressed="true"|<Ábel>/);
  for(const fields of [{mode:'normal'},{mode:'group'},{guests:[{}]},{channel:'phone'},{status:'closed'}]){
    assert.doesNotMatch(html({...fields,body:{position:'ül'}}),/data-palor-role/);
  }
});

test('the summary and the selected name use stored roles independently of pose',()=>{
  const known=html({scene_roles:roles,body:{position:'oldalt'}});
  assert.match(known,/Testhelyzet[^<]*oldalt[^<]*Teszt &lt;Ábel&gt; aktív[^<]*Palor passzív/);
  assert.match(known,/data-palor-role="passive" aria-pressed="true" disabled/);
  assert.match(known,/data-palor-role="active" aria-pressed="false"/);
  assert.doesNotMatch(known,/<Ábel>/);
  for(const change of [{mode:'group'},{guests:[{}]},{channel:'phone'},{status:'closed'}]){
    assert.doesNotMatch(html({...change,scene_roles:roles}),/data-palor-role/);
  }
});

function controls(){
  const field={value:'Testhelyzet piszkozata'},role={dataset:{palorRole:'passive'}},save={dataset:{}};
  const el={querySelector:()=>field,querySelectorAll:()=>[role,save]};
  const talk={...pair,lines:[...pair.lines],choices:['Régi javaslat']},calls=[],updates=[];
  const state={talk},request=Promise.withResolvers();
  panel.bindBodyCorrections(el,{talk,wrap:fn=>fn,current:()=>state.talk,
    api:async(...args)=>{calls.push(args);return request.promise;},
    saved:(...args)=>updates.push(args)});
  return {talk,state,role,save,calls,updates,request};
}

test('a role click updates both pages once without sending the separate body draft',async()=>{
  const f=controls(),click=f.role.onclick();
  await f.role.onclick();
  assert.deepEqual(f.calls,[['/api/play/conversations/chat/body',{palor_role:'passive',reply_id:'reply'}]]);
  f.request.resolve({scene_roles:roles,choices:['Új'],more_choices:['Másik']});
  await click;
  assert.deepEqual(f.talk.scene_roles,roles);
  assert.deepEqual(f.talk.choices,['Új']);
  assert.deepEqual(f.talk.more_choices,['Másik']);
  assert.deepEqual(f.updates,[[true,'Testhelyzet piszkozata']]);
});

test('a late correction cannot overwrite a later turn or another conversation',async()=>{
  for(const advance of [f=>{f.talk.lines.push({id:'later'});},f=>{f.state.talk=null;}]){
    const f=controls(),click=f.role.onclick();
    advance(f);
    f.request.resolve({scene_roles:roles,choices:[]});
    await click;
    assert.equal(f.talk.scene_roles,undefined);
    assert.deepEqual(f.talk.choices,['Régi javaslat']);
    assert.deepEqual(f.updates,[]);
  }
});

test('free text keeps its original request format and receives corrected roles',async()=>{
  const f=controls(),click=f.save.onclick();
  assert.deepEqual(f.calls,[['/api/play/conversations/chat/body',{text:'Testhelyzet piszkozata'}]]);
  f.request.resolve({scene_roles:roles,body:{owner:'Testhelyzet piszkozata'}});
  await click;
  assert.deepEqual(f.talk.scene_roles,roles);
  assert.deepEqual(f.updates,[[false,'']]);
});
