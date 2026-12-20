import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {meetingPlan,meetingOptions,meetingLine,meetingHTML,meetingTime,arrivalCaption} from '../app/public/play-meeting.js';
import {t} from '../app/public/i18n.js';
import {dialogueDestination,meetingTime as parseTime} from '../app/play/dialogue-meetings.mjs';

const esc=value=>String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
const clock={slot_index:1,day:'2026-12-19',time:'17:52'};
const cafe={node_id:'cafe',location_id:'loc',place:'Város · Kávézó',line_id:'line-7'};
const offered={...cafe,world_day:clock.day,slot:'delutan',slot_label:'délután',time_label:'12:00–18:00',
  state:'offered',actions:['accept','decline']};
const booked={...offered,state:'booked',actions:['cancel'],appointment_id:'reservation'};
const talk={id:'chat',channel:'in_person',status:'open',mode:'normal'};

test('only an open, private dialogue can act on its latest invitation, with no raw prose or evidence',()=>{
  const view={...talk,meeting:{...offered,place:'Kávézó <img>',reason:'Jelzés <b>',evidence:'privát'}};
  const plan=meetingPlan(view,'home'),html=meetingHTML(plan,esc);
  assert.deepEqual(plan.actions,['together','accept','decline']);
  assert.match(html,/Menjünk együtt/);
  assert.match(html,/Ott találkozunk/);
  assert.match(html,/2026-12-19 · délután · 12:00–18:00/);
  assert.match(html,/Kávézó &lt;img>/);
  assert.doesNotMatch(html,/<img>|<b>|privát|line-7|play\.meeting\./);
  assert.deepEqual(meetingPlan(view,'cafe').actions,['accept','decline']);
  assert.equal(meetingPlan({...view,status:'closed'},'home'),null);
  assert.equal(meetingPlan({...view,mode:'group'},'home'),null);
  assert.equal(meetingPlan({...view,guests:[{id:'three'}]},'home'),null);
  assert.equal(meetingPlan({...view,together:{status:'accepted'}},'home'),null);
  assert.equal(meetingPlan(talk,'home'),null);
  assert.deepEqual(meetingPlan({...talk,suggested_destination:cafe},'home').actions,['together','plan']);
  assert.deepEqual(meetingPlan({...talk,meeting:{...offered,state:'pending',actions:[]}},'home').actions,[]);
  assert.deepEqual(meetingPlan({...talk,meeting:{...offered,state:'blocked',actions:[]}},'home').actions,['change']);
  assert.deepEqual(meetingPlan({...talk,meeting:booked},'home').actions,['travel','later','cancel']);
  assert.match(arrivalCaption(clock,booked,12),/Lekésheted.*18:04/);
  assert.equal(arrivalCaption(clock,offered,12),'');
});

// Use the UI's real handlers and the same confirmation/chooser interfaces
// as Play. Only the DOM and HTTP boundary are replaced.
const source=readFileSync(new URL('../app/public/play.js',import.meta.url),'utf8');
const handlers=source.slice(source.indexOf('  async function chooseTogetherDestination('),source.indexOf('  async function proposeWagerDate('));
function fixture(meeting=offered,phone=false){
  const calls=[],toasts=[],input={value:''},buttons={},origin={...talk,meeting,character:{id:'partner'},channel:phone?'phone':'in_person'};
  const plan=meetingPlan(origin,'home');
  for(const action of plan.actions)buttons[action]={dataset:{meetingAction:action}};
  const card={isConnected:true,querySelector:()=>null,querySelectorAll:()=>Object.values(buttons)};
  const ui={talk:phone?null:origin,talkCharacter:{id:'partner',name:'Teszt Elek'},busy:false,openingPlace:false,travelling:false,
    phoneTalk:phone?origin:null,phoneWith:'partner',phoneBusy:false,mode:phone?'messages':'place',phoneDraft:'',
    renderMessages:async()=>{},submitWith:(field,form,text)=>calls.push([field,form,text]),
    data:{node_id:'home',clock},groupTalk:false,wrap:fn=>fn,node:id=>({id}),$:()=>input,t,
    meetingPlan,meetingTime,meetingLine,meetingOptions,arrivalCaption,
    renderTalk(){},refreshStage(){},leaveTalk(){ui.talkCharacter=ui.talk=null;calls.push('close');},
    toast:(msg)=>toasts.push(msg),confirmBox:async()=>true,
    openPlace:async id=>calls.push('move '+id),goTogetherTo:async(id,text)=>calls.push(['together',id,text]),
    api:async(path,payload)=>{
      calls.push([path,{...payload}]);
      const state=payload.action==='cancel'?'cancelled':payload.action==='decline'?'declined':'booked';
      return path.endsWith('/end')?{...origin,status:'closed'}:{...origin,meeting:{...booked,state}};
    },
    mentionPlaces:()=>[{id:'park',town:'Falu',label:'Park'},{id:'cafe',town:'Város',label:'Kávézó'}],
    ask:async options=>{ui.fields=options.fields;return ui.choice;},
    sendLine:(text,send)=>send(),talkApi:async body=>calls.push({...body})
  };
  vm.runInNewContext(handlers,ui);
  ui.bindMeeting({querySelector:()=>card},plan,origin);
  return {ui,buttons,calls,toasts,input,card};
}

test('together delegates to confirmed travel and never closes the dialogue',async()=>{
  const {ui,buttons,calls,input,card}=fixture();
  input.value='Piszkozat';
  await buttons.together.onclick();
  assert.equal(input.value,'Piszkozat');
  assert.deepEqual(calls,[]);
  input.value='';
  await buttons.together.onclick();
  assert.deepEqual(calls,[['together','cafe','Jó, menjünk együtt!']]);
  assert.equal(ui.talk.id,'chat');
  card.isConnected=false;
  await buttons.accept.onclick();
  assert.equal(calls.length,1);
});

test('accepting books once without moving, declining and cancelling only send the server action',async()=>{
  for(const action of ['accept','decline','cancel']){
    const {ui,calls,buttons,toasts}=fixture(action==='cancel'?booked:offered);
    if(action==='cancel'){
      ui.confirmBox=async()=>false;
      await buttons.cancel.onclick();
      assert.deepEqual(calls,[]);
      ui.confirmBox=async()=>true;
    }
    await Promise.all([buttons[action].onclick(),buttons[action].onclick()]);
    assert.deepEqual(calls,[['/api/play/talk/meeting',{conversation_id:'chat',line_id:'line-7',action}]]);
    if(action==='accept')assert.match(toasts[0],/Kávézó.*12:00–18:00/);
    else assert.deepEqual(toasts,[]);
  }
});

test('separate travel saves first, then goes alone or stays for a later departure, with no trip on save failure',async()=>{
  for(const action of ['travel','later']){
    const {ui,calls,buttons}=fixture(booked);
    await buttons[action].onclick();
    assert.deepEqual(calls,[['/api/play/conversations/chat/end',{}],'close','move '+(action==='travel'?'cafe':'home')]);
    assert.equal(ui.talk,null);
  }
  const {ui,buttons,calls}=fixture(booked);
  ui.api=async()=>{throw new Error('failed');};
  await assert.rejects(buttons.travel.onclick(),/failed/);
  assert.deepEqual(calls,[]);
  assert.equal(ui.talk.meeting.state,'booked');
  assert.equal(ui.busy,false);
});

test('the manual chooser filters elapsed slots, sends only a spoken proposal and preserves its selected branch',async()=>{
  const {ui,calls}=fixture();
  await ui.chooseTogetherDestination();
  assert.deepEqual(calls,[]);
  assert.equal(ui.fields[0].value,'cafe');
  const modes=ui.fields.find(f=>f.name==='when').options.map(o=>o[0]);
  assert.deepEqual(modes,['together','ma délután','ma este','ma éjszaka','holnap reggel','holnap délután','holnap este','holnap éjszaka']);
  ui.choice={node_id:'cafe',when:'holnap este',text:'Szabad vagy?'};
  await ui.chooseTogetherDestination();
  assert.deepEqual(calls,[{conversation_id:'chat',text:'Találkozzunk holnap este itt (Város · Kávézó)? Szabad vagy?'}]);
  // The actual dialogue resolver must select the named town even if the
  // nearer town has another café with exactly the same short name.
  const nodes=[{id:'one',name:'Falu'},{id:'two',name:'Város'},
    {parent_id:'one',id:'local',name:'Kávézó',location_id:'a'},
    {parent_id:'two',id:'cafe',name:'Kávézó',location_id:'b'}];
  const tree={nodes,byId:new Map(nodes.map(n=>[n.id,n]))};
  assert.equal(dialogueDestination(calls[0].text,tree,nodes[2])?.id,'cafe');
  const time=parseTime(calls[0].text,new Date('2026-12-19T13:40:00'));
  assert.equal(time.world_day,'2026-12-20');
  assert.equal(time.slot,'este');
});

test('the in-game message thread books without summoning, does not move both and leaves the draft in this contact',async()=>{
  const {ui,buttons,calls,input}=fixture(offered,true);
  assert.equal(buttons.together,undefined);
  input.value='Piszkozat';
  await buttons.accept.onclick();
  assert.equal(ui.phoneDraft,'Piszkozat');
  assert.equal(ui.phoneTalk.meeting.state,'booked');
  assert.deepEqual(calls,[['/api/play/talk/meeting',{conversation_id:'chat',line_id:'line-7',action:'accept'}]]);
  const bookedChat=fixture(booked,true);
  await bookedChat.buttons.travel.onclick();
  assert.deepEqual(bookedChat.calls,[['/api/play/conversations/chat/end',{}],'move cafe']);
  const stale=fixture(offered,true);
  stale.ui.phoneWith='someone-else';
  await stale.buttons.accept.onclick();
  assert.deepEqual(stale.calls,[]);
  const change=fixture({...offered,state:'blocked',actions:[]},true);
  change.ui.choice={node_id:'cafe',when:'holnap délután',text:''};
  await change.buttons.change.onclick();
  assert.equal(change.ui.fields.find(f=>f.name==='when').options.some(o=>o[0]==='together'),false);
  assert.deepEqual(change.calls,[['#phone-input','#phone-form','Találkozzunk holnap délután itt (Város · Kávézó)?']]);
});
