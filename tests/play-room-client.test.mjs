import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {clothingPanelHTML,sceneStateHTML} from '../app/public/clothing-continuity.js';
import {t} from '../app/public/i18n.js';
import {roomAccepted} from '../app/play/room-invitation.mjs';

const js=readFileSync(new URL('../app/public/play.js',import.meta.url),'utf8');
const block=(a,b)=>js.slice(js.indexOf(a),js.indexOf(b,js.indexOf(a)));
const actions=block('  function roomOfferHTML(','  async function goTogetherTo(')+
  block('  async function talkApi(','  async function commands(')+
  block('  function openTalkPanels(','  function renderTalk(')+
  block('    const revise=action=>','    if($(\'#vn-undo-turn\'))')+'this.revise=revise;';
const esc=value=>String(value).replaceAll('<','&lt;').replaceAll('>','&gt;');
const chat={id:'chat',character:{id:'a'},channel:'in_person',status:'open',location_id:'loc-lounge',
  lines:[{id:'one',speaker:'palor',text:'Igen, menjünk!'},{id:'two',speaker:'character',text:'Gyere!'}],
  last_turn:{reply_id:'two'},room_offer:{node_id:'bath',label:'Zuhanyzó',shower:true}};

function fixture({undo=false,stream=false,fail=false}={}){
  const to=undo?'lounge':'bath',from=undo?'bath':'lounge',location_id='loc-'+to;
  const result={...chat,location_id,room_offer:undo?chat.room_offer:null,room_move:{node_id:to,from_id:from,undo}};
  const person={id:'a',location_id},place={node:{id:to,location_id},people:[person],image_id:to+'-photo'};
  const log=[],input={value:'',dataset:{}},panels=new Map();
  const ui={synced:true,studio:false,talk:chat,talkChannel:'in_person',talkCharacter:{id:'a'},
    data:{node_id:from,people:[{id:'a',name:'Ábel'}]},current:{node:{id:from}},root:{},busy:false,
    performance,TextDecoder,crypto,esc,t,toast(){},wrap:fn=>fn,turnIntents:new Map(),savingControl:new WeakSet(),
    groupStopVersion:0,groupTalk:false,replyTiming:null,requestAnimationFrame:()=>{},previewDrafts:()=>({finish(){}}),
    renderTalk(){},clearNotice(){},showNotice:(key,notice,retry)=>{ui.retry=retry;},confirmBox:async()=>true,
    $:key=>key==='#play-input'?input:panels.get(key),forgetPhoto(){},hidePhoto(){ui.hidden=true;},
    render:async(root,opts)=>{assert.equal(opts.reuse,true);ui.renders=(ui.renders||0)+1;},
    api:async(route,body)=>{
      log.push([route,body]);
      if(route.endsWith('/turn'))return result;
      if(fail){fail=false;throw Error('offline');}
      if(route==='/api/play/map-presence')return {node_id:to,people:[person]};
      if(route==='/api/play/place/'+to+'?preview=1')return place;
      throw Error(route);
    },
    fetch:async(route,init)=>{
      log.push([route,JSON.parse(init.body)]);
      return stream?new Response(JSON.stringify({done:result})+'\n',{headers:{'Content-Type':'application/x-ndjson'}}):Response.json(result);
    }};
  vm.runInNewContext(actions,ui);
  return {ui,result,log,input,place};
}

for(const stream of [false,true])test('room reply projects the committed place without a second trip or conversation, stream='+stream,async()=>{
  const {ui,log,input,place}=fixture({stream});
  const html=ui.roomOfferHTML({...chat.room_offer,label:'<bath>'});
  assert.match(html,/&lt;bath&gt;/);
  const buttons=[...html.matchAll(/data-room-answer="\w+">([^<]+)</g)].map(m=>({textContent:m[1]}));
  const box={querySelectorAll:()=>buttons,querySelector:()=>input};
  let submit;
  input.form={requestSubmit:()=>{submit=ui.talkApi({conversation_id:chat.id,text:input.value});}};
  ui.bindRoomOffer(box,chat);
  buttons[0].onclick();
  const response=await submit;
  assert.equal(response.location_id,'loc-bath');
  assert.equal(log[0][1].text,'Igen, menjünk!');
  assert.equal(roomAccepted(log[0][1].text,chat.room_offer),true);
  assert.equal(log[0][1].expected_line_id,'two');
  assert.deepEqual(log.map(([route])=>route),['/api/play/talk','/api/play/place/bath?preview=1','/api/play/map-presence']);
  assert.ok(log.slice(1).every(([,body])=>!body));
  assert.equal(ui.data.people[0].location_id,'loc-bath');
  assert.equal(ui.data.people[0].name,'Ábel');
  assert.equal(ui.current,place);
  assert.equal(ui.talkCharacter,place.people[0]);
  assert.equal(ui.hidden,true);
  assert.equal(ui.renders,1);
  buttons[1].onclick();
  assert.equal(log.length,3,'a stale button cannot start another turn');
});

test('declining uses the ordinary composer, clears an old suggestion and does not trigger travel',()=>{
  const {ui,input,log}=fixture();
  const html=ui.roomOfferHTML(chat.room_offer);
  const no={textContent:html.match(/data-room-answer="no">([^<]+)</)[1]};
  const submitted=[];
  input.dataset.offered='Valami más';
  input.form={requestSubmit:()=>submitted.push(input.value)};
  ui.bindRoomOffer({querySelectorAll:()=>[no],querySelector:()=>input},chat);
  ui.busy=true;no.onclick();
  assert.deepEqual(submitted,[]);
  ui.busy=false;no.onclick();
  assert.deepEqual(submitted,['Nem, maradjunk itt.']);
  assert.equal(roomAccepted(submitted[0],chat.room_offer),false);
  assert.equal(input.dataset.offered,undefined);
  assert.deepEqual(log,[]);
});

for(const action of ['undo','regenerate'])test(action+' follows the response and preserves the correct draft',async()=>{
  const {ui,log,input,place}=fixture({undo:action==='undo'});
  await ui.revise(action)();
  assert.equal(ui.current,place);
  assert.equal(ui.data.node_id,place.node.id);
  assert.equal(ui.renders,1);
  assert.equal(log.filter(([,body])=>body).length,1);
  assert.equal(log[0][1].action,action);
  assert.equal(input.value,action==='undo'?'Igen, menjünk!':'');
});

test('only place reads are retried and an obsolete projection cannot replace another talk',async()=>{
  const {ui,log}=fixture({fail:true});
  const response=await ui.talkApi({conversation_id:chat.id,text:'Igen!'});
  assert.equal(response.location_id,'loc-bath');
  const read=ui.retry();
  ui.talk={id:'new'};
  await read;
  assert.equal(ui.current.node.id,'lounge');
  assert.equal(log.filter(([,body])=>body).length,1);
});

test('room and undressing are visible only for the observed participant without asserting nudity',()=>{
  const people=[{id:'a',name:'Ábel'},{id:'p',name:'Dénes'}];
  const talk={...chat,scene_state:{cast:people},body:{people:[{...people[0],posture:'áll',where:'Zuhanyzó'}]},
    clothing:{people:[{...people[0],undressing:true,items:[]}]}};
  assert.match(sceneStateHTML(talk,t,esc),/Ábel<\/b>[^<]+Zuhanyzó · vetkőzik/);
  const panels=clothingPanelHTML(talk,t,esc);
  assert.equal(panels.match(/vetkőzik/g)?.length,2);
  assert.doesNotMatch(panels,/Dénes<\/b>[^<]*vetkőzik|meztelen/);
});
