import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import * as panel from '../app/public/clothing-continuity.js';
import {closenessHTML,closenessSummary} from '../app/public/play-closeness.js';
import {draftReplies,previewDrafts} from '../app/public/play-replies.js';
import {t} from '../app/public/i18n.js';

const esc=text=>text.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const player={id:'player-id',name:'Palor'},partner={id:'a"b',name:'Teszt <Ábel>'};
const roles={active_id:player.id,active_name:player.name,passive_id:partner.id,passive_name:partner.name};
const scene={cast:[player,partner],player_id:player.id,can_correct:true,
  leader_id:partner.id,tempo_id:player.id,pace:'slower',
  individual:{[partner.id]:{phase:'near_peak'},[player.id]:{phase:'resting'}},
  requests:[{by:partner.id,to:player.id,text:'Lassíts <kérlek>',act:'slower',status:'accepted'}],
  actions:[{by:player.id,to:partner.id,act:'simogat',with:'kézzel',target:'hát',quote:'<teszt>'}]};
const pair={id:'chat',character:partner,channel:'in_person',status:'open',mode:'intimate',lines:[{id:'reply'}],
  scene_roles:roles,scene_state:scene,choices:['Régi'],more_choices:['Másik']};
const html=fields=>panel.clothingPanelHTML({...pair,...fields},t,esc);

test('scene details distinguish active role, initiative, pace and individual states even without a pose',()=>{
  const body=html({});
  assert.match(body,/<details class="vn-clothing vn-scene-state"><summary>Jelenetállapot/);
  assert.match(body,/Palor<\/b> · aktív · pihen/);
  assert.match(body,/Teszt &lt;Ábel&gt;<\/b> · passzív · közel a csúcshoz/);
  assert.match(body,/data-scene-field="leader_id" data-person-id="a&quot;b" aria-pressed="true" disabled/);
  assert.match(body,/data-scene-field="tempo_id" data-person-id="player-id" aria-pressed="true" disabled/);
  assert.match(body,/data-scene-field="tempo_id" data-person-id="" aria-pressed="false"/);
  assert.match(body,/lassabban/);
  assert.match(body,/Palor → Teszt &lt;Ábel&gt;.*simogat.*kézzel.*hát.*&lt;teszt&gt;/);
  assert.match(body,/Teszt &lt;Ábel&gt; → Palor.*Lassíts &lt;kérlek&gt;.*elfogadva/);
  assert.doesNotMatch(body,/<Ábel>|<teszt>|<kérlek>|slower|near_peak|a"b/);
});

test('unknowns stay unknown, group and guest scenes are read only, phone and closed scenes are omitted',()=>{
  const empty={cast:[player,partner],player_id:player.id,pace:'<unexpected>',leader_id:'missing',actions:[],requests:[]};
  const body=html({mode:'normal',scene_state:empty,scene_roles:null});
  assert.match(body,/Jelenetállapot/);
  assert.match(body,/ismeretlen/);
  assert.match(body,/Nincs rögzített cselekvés/);
  assert.match(body,/Nincs rögzített kérés/);
  assert.doesNotMatch(body,/missing|undefined|unexpected|aktív|passzív|data-scene-field|play\.sceneState/);
  for(const fields of [{mode:'group'},{guests:[{}]},{scene_state:{...scene,cast:[player,partner,{id:'x',name:'Botond'}]}},{scene_state:{...scene,can_correct:false}}]){
    const body=html(fields);
    assert.match(body,/Jelenetállapot/);
    assert.doesNotMatch(body,/data-scene-field/);
  }
  for(const fields of [{status:'closed'},{channel:'phone'},{scene_state:null}])assert.doesNotMatch(html(fields),/Jelenetállapot/);
});

test('the closeness summary honors a persisted leader or an explicit clear over its older suggestion',()=>{
  const talk={...pair,closeness:{actions:[{kind:'again'}],moments:[],leader:'palor'}};
  const render=scene_state=>closenessHTML({...talk,scene_state},esc);
  assert.match(render(scene),/Teszt &lt;Ábel&gt; vezet/);
  assert.match(render({...scene,leader_id:player.id}),/Palor vezet/);
  assert.doesNotMatch(render({...scene,leader_id:null}),/vezet/);
  assert.match(render(undefined),/Palor vezet/);
});

function controls({field='leader_id',personId=player.id,pose=true}={}){
  const input={value:'Testhelyzet piszkozata'},pick={dataset:{sceneField:field,personId}},role={dataset:{palorRole:'active'}};
  const root={querySelector:()=>pose?input:null,querySelectorAll:()=>[pick,role]};
  const talk={...pair,lines:[...pair.lines]},calls=[],updates=[],request=Promise.withResolvers();
  panel.bindBodyCorrections(root,{talk,current:()=>talk,wrap:fn=>fn,
    api:async(...args)=>{calls.push(args);return request.promise;},saved:(...args)=>updates.push(args)});
  return {talk,pick,role,input,calls,updates,request};
}

test('initiative and tempo corrections send just one ID or null, lock the other controls and retain edits',async()=>{
  for(const [field,personId,pose] of [['leader_id',player.id,true],['tempo_id','',true],['tempo_id',partner.id,false]]){
    const f=controls({field,personId,pose}),click=f.pick.onclick();
    await f.pick.onclick();await f.role.onclick();
    assert.deepEqual(f.calls,[['/api/play/conversations/chat/body',{[field]:personId||null,reply_id:'reply'}]]);
    f.input.value+=' tovább';
    const state={...scene,[field]:personId||null};
    f.request.resolve({scene_state:state,choices:['Új'],more_choices:[]});
    await click;
    assert.deepEqual(f.talk.scene_state,state);
    assert.deepEqual(f.talk.choices,['Új']);
    assert.deepEqual(f.talk.more_choices,[]);
    assert.deepEqual(f.updates,[[field,pose?f.input.value:'']]);
  }
});

const tail={conversation_id:'chat',reply_id:'reply',scene_state:{...scene,blocked:['x']},scene_roles:null,choices:[]};
test('supplements update both pages and scene together, but cannot undo corrections or cross replies',async()=>{
  const talk={...pair};
  for(const changes of [{conversation_id:'other'},{reply_id:'earlier'}]){
    assert.equal(panel.applySceneSupplement(talk,{...tail,...changes}),false);
    assert.deepEqual(talk,pair);
  }
  assert.equal(panel.applySceneSupplement(talk,tail),true);
  assert.deepEqual(talk.scene_state,tail.scene_state);
  assert.equal(talk.scene_roles,null);
  assert.deepEqual(talk.choices,[]);
  assert.deepEqual(talk.more_choices,[]);
  for(const control of ['pick','role']){
    const f=controls(),click=f[control].onclick();
    assert.equal(panel.applySceneSupplement(f.talk,tail),false);
    f.request.resolve({choices:['Javítva']});await click;
    assert.equal(panel.applySceneSupplement(f.talk,tail),false);
    assert.deepEqual(f.talk.choices,['Javítva']);
  }
});

test('late saves cannot change another reply and failed corrections unlock the controls',async()=>{
  const f=controls(),click=f.pick.onclick();
  f.talk.lines.push({id:'later'});
  f.request.resolve({scene_state:null,choices:[]});await click;
  assert.deepEqual(f.talk.scene_state,scene);
  assert.deepEqual(f.updates,[]);
  const retry=controls(),failed=retry.pick.onclick();
  retry.request.reject(Error('offline'));
  await assert.rejects(failed,/offline/);
  assert.equal(retry.pick.disabled,false);
  assert.equal(panel.applySceneSupplement(retry.talk,tail),true);
});

test('provisional local replies honor scene exclusions and drop only unedited blocked selections',()=>{
  const talk={...pair,mode:'normal',lines:[{speaker:'palor',text:'Fáradt vagyok.',pending:true}]};
  const msg={reply:'Kérsz még egy kávét?',reply_complete:true};
  const [first]=draftReplies(talk,msg);
  assert.ok(first);
  const scene_state={...scene,blocked:[first]};
  assert.ok(!draftReplies({...talk,scene_state},msg).includes(first));
  const result={...talk,scene_state,lines:[{speaker:'character',speaker_id:partner.id,text:msg.reply}]};
  for(const edited of [true,false]){
    const button={},host={dataset:{},isConnected:true,remove(){},querySelectorAll:()=>[button]};
    const input={value:'',dataset:{},form:{before(){}},ownerDocument:{createElement:()=>host},focus(){},setSelectionRange(){},dispatchEvent(){}};
    const preview=previewDrafts({actor:partner.id,conversation:talk.id,esc,t,readInput:()=>input,isCurrent:()=>true,
      frame:fn=>fn(),resize(){},ready(){}});
    preview.offer(talk,msg);button.onclick();
    assert.equal(input.value,first);
    if(edited)input.value+=' Saját válasz.';
    preview.finish(result);
    assert.equal(input.value,edited?first+' Saját válasz.':'');
    assert.equal(input.dataset.offered,undefined);
  }
});

test('a late stream refresh preserves the open trackers, focused pose draft and hovered reply list',async()=>{
  const source=readFileSync(new URL('../app/public/play.js',import.meta.url),'utf8');
  const stream=source.slice(source.indexOf('  async function finishSuggestions('),source.indexOf('  async function talkApi('));
  const tools=source.slice(source.indexOf('  function rememberSceneTools('),source.indexOf('  function bindTalkControls('));
  const talk={...pair,closeness:{leader:'palor',moments:[]}},timing={},summary={};
  const body={value:'Testhelyzet',selectionStart:2,selectionEnd:6};
  const els={'#play-input':{value:''},'#vn-body-text':body,'.vn-body':{open:true,scrollTop:24},'.vn-scene-state':{open:true,scrollTop:60},
    '[data-reply-panel="talk"]':{matches:()=>true},'[data-closeness] > summary':summary};
  let selected,focused=false;
  els['.vn-scene-tools']={querySelectorAll:()=>[],querySelector:()=>els['#vn-body-text'],
    set innerHTML(html){
      assert.match(html,/Jelenetállapot/);
      els['.vn-body']={};els['.vn-scene-state']={};
      els['#vn-body-text']={focus(){focused=true;},setSelectionRange(...args){selected=args;}};
    }};
  const ui={...panel,t,esc,talk,closenessSummary,replyTiming:timing,synced:true,busy:false,talkMinimized:false,
    showTools:true,$:selector=>els[selector],document:{activeElement:body},setTimeout:fn=>fn(),api(){},wrap:fn=>fn,
    showTalkReplies(){assert.fail('the hovered choices must not change under the pointer');}};
  vm.runInNewContext(stream+tools,ui);
  const payload=JSON.stringify({suggestions:tail})+'\n';
  await ui.finishSuggestions(null,null,payload,timing,()=>1,{...talk});
  assert.equal(talk.scene_state,scene);
  await ui.finishSuggestions(null,null,payload,timing,()=>1,talk);
  assert.match(summary.textContent,/Teszt <Ábel> vezet/);
  assert.equal(els['.vn-body'].open,true);
  assert.equal(els['.vn-scene-state'].scrollTop,60);
  assert.equal(els['#vn-body-text'].value,body.value);
  assert.ok(focused);assert.deepEqual(selected,[2,6]);
});
