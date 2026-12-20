import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {currentExchange} from '../app/public/play.js';
import {t} from '../app/public/i18n.js';

test('only the current exchange is shown across silent turns and ordinary replies',()=>{
  const npc=text=>({speaker:'character',text}),palor={speaker:'palor',text:'Szervusztok!'};
  const opener=npc('Szia!'),answer=npc('Jó, hogy itt vagy!');
  const lines=[opener];
  assert.deepEqual(currentExchange(lines),{said:null,turn:[opener]});
  lines.push(palor,answer);
  assert.deepEqual(currentExchange(lines),{said:palor,turn:[answer]});
  const first={...npc('Kezdjük!'),turn_start:true},second=npc('Jövök.');
  lines.push(first,second);
  assert.deepEqual(currentExchange(lines),{said:null,turn:[first,second]});
  const next={...npc('Kész vagyok.'),turn_start:true};
  lines.push(next);
  assert.deepEqual(currentExchange(lines),{said:null,turn:[next]});
  lines.push(palor);
  assert.deepEqual(currentExchange(lines),{said:palor,turn:[]});
});

// Exercise the actual composer handlers with the smaller street form as well
// as a room where no side game or closeness menu is available.
const source=readFileSync(new URL('../app/public/play.js',import.meta.url),'utf8');
const handlers=source.slice(source.indexOf('  function chosenLeader('),source.indexOf('  function renderTalk(){'));
function fixture({groupTalk=false,street=false}={}){
  const calls=[],buttons={},input={value:'A piszkozat'},people=[{id:'a',name:'Ábel'},{id:'b',name:'Béla'}];
  const form={isConnected:true,before(){}};
  const talk={id:'one',status:'open',participants:people,lines:[]};
  const ui={talk,groupTalk,talkCharacter:people[0],talkChannel:'in_person',groupAddress:null,groupStopVersion:0,
    busy:false,showHistory:false,studio:false,talkMinimized:false,silentTurn:null,sceneNarration:null,
    t,esc:String,wrap:fn=>fn,renderTalk(){},refreshStage(){},clearNotice(){},groupSpeaker:list=>list[0],
    sideGameHTML:()=>'',closenessHTML:()=>'',bindCloseness(){},expandStreetTalk(){},
    $:s=>s===(street?'#play-talk #play-form':'#vn-dialog #play-form')?form:
      s==='#play-input'?input:s==='[data-initiative="lead"]'?buttons.lead:null,
    document:{createElement:()=>({
      set innerHTML(html){
        for(const [,initiative] of html.matchAll(/data-initiative="([^"]+)"/g))buttons[initiative]={dataset:{initiative}};
      },
      querySelectorAll:()=>Object.values(buttons)
    })},
    talkApi:async(body,route)=>{calls.push({route,body:{...body}});return {...talk};}
  };
  vm.runInNewContext(handlers,ui);
  return {ui,buttons,calls,input,form};
}

test('room and street controls send one silent request and leave the draft alone',async()=>{
  for(const street of [false,true]){
    const {ui,buttons,calls,input}=fixture({street});
    ui.sceneActions();
    const pending=buttons.observe.onclick();
    assert.equal(ui.silentTurn,ui.talk);
    assert.deepEqual(ui.talk.lines,[]);
    assert.equal(input.value,'A piszkozat');
    input.value+=' folytatása';
    await buttons.lead.onclick();
    await pending;
    assert.deepEqual(calls,[{route:'/api/play/talk',body:{conversation_id:'one',initiative:'observe'}}]);
    assert.equal(input.value,'A piszkozat folytatása');
    assert.equal(ui.busy,false);
    ui.sceneActions();
    await buttons.lead.onclick();
    assert.deepEqual(calls[1].body,{conversation_id:'one',initiative:'lead'});
  }
});

test('only group initiative uses the chosen, still present speaker',async()=>{
  const {ui,buttons,calls}=fixture({groupTalk:true});
  ui.sceneActions();
  assert.equal(buttons.lead.textContent,t('play.initiativeGroup'));
  ui.groupAddress={id:'b',talk:'one'};ui.updateLeadButton();
  assert.match(buttons.lead.textContent,/Béla/);
  await buttons.lead.onclick();
  assert.deepEqual(calls[0],{route:'/api/play/group-talk',body:{conversation_id:'one',initiative:'lead',leader_id:'b'}});
  ui.sceneActions();
  await buttons.observe.onclick();
  assert.deepEqual(calls[1].body,{conversation_id:'one',initiative:'observe'});
  ui.talk.participants=ui.talk.participants.slice(0,1);
  ui.sceneActions();
  assert.equal(buttons.lead.textContent,t('play.initiativeGroup'));
  await buttons.lead.onclick();
  assert.deepEqual(calls[2].body,{conversation_id:'one',initiative:'lead'});
});

test('failed turns unlock the composer, a late answer cannot override a group stop',async()=>{
  const {ui,buttons,input}=fixture({groupTalk:true});
  const previous=ui.talk;
  ui.talkApi=async()=>{throw Error('offline');};
  ui.sceneActions();
  await assert.rejects(buttons.observe.onclick(),/offline/);
  assert.equal(ui.busy,false);assert.equal(ui.silentTurn,null);assert.equal(ui.talk,previous);
  assert.equal(input.value,'A piszkozat');
  ui.talkApi=async()=>({...previous,late:true});
  ui.sceneActions();
  const pending=buttons.lead.onclick();
  ui.groupStopVersion++;
  await pending;
  assert.equal(ui.talk,previous);assert.equal(ui.busy,true);
});

test('silent actions stay out of phone, minimized, closed and busy conversations',()=>{
  for(const override of [{talkChannel:'phone'},{talkMinimized:true},{talk:{id:'end',status:'closed'}},{busy:true}]){
    const {ui,buttons}=fixture();
    Object.assign(ui,override);ui.sceneActions();
    assert.deepEqual(buttons,{});
  }
});
