import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const js=readFileSync(new URL('../app/public/play.js',import.meta.url),'utf8');
const handlers=js.slice(js.indexOf('  async function talkApi('),js.indexOf('  async function commands('))+
  js.slice(js.indexOf('  async function sendLine('),js.indexOf('  function showPoseReactions('));
function fixture({group=false,stream=false,code='STALE_PLAY_LINE'}={}){
  const person={id:'a'},lines=[{id:'one',speaker:'character',speaker_id:group?'b':'guest:x',text:'Merre?'}];
  const talk={id:'chat',status:'open',lines},fresh={...talk,lines:[...lines,{id:'two',speaker:'character',text:'Megállok.'}],participants:[person]};
  const calls=[],reads=[],input={value:'Maradok.'};
  const ui={synced:true,groupTalk:group,talkCharacter:person,groupStopVersion:0,talkChannel:'in_person',
    talk,replyTiming:null,busy:false,liveShown:false,studio:true,talkDraft:'',failedText:'',sceneNarration:null,groupAddress:null,
    performance,TextDecoder,document:{getElementById:()=>input},translateServerMessage:String,
    clearNotice(){},groupSpeaker:people=>people[0],refreshStage(){},renderTalk(){},
    api:async route=>{reads.push(route);return fresh;},
    fetch:async(route,init)=>{
      calls.push({route,body:JSON.parse(init.body)});
      const error={error:'Már folytatták.',status:409,code};
      return stream?new Response(JSON.stringify(error)+'\n',{headers:{'Content-Type':'application/x-ndjson'}}):
        Response.json(error,{status:409});
    }};
  vm.runInNewContext(handlers,ui);
  return {ui,talk,fresh,calls,reads};
}

for(const group of [false,true])test('a stale sent line restores the new conversation and keeps the unsent draft, group='+group,async()=>{
  const {ui,fresh,calls,reads}=fixture({group,stream:group});
  const route=group?'/api/play/group-talk':'/api/play/talk';
  const text='Maradok.';
  await assert.rejects(ui.sendLine(text,()=>ui.talkApi({conversation_id:'chat',text},route)),{status:409});
  assert.equal(calls.length,1);
  assert.equal(calls[0].body.expected_line_id,'one');
  assert.deepEqual(reads,['/api/play/conversations/chat']);
  assert.equal(ui.talk,fresh);
  assert.equal(ui.failedText,text);
  assert.equal(ui.busy,false);
});

test('a stale lead refresh never overwrites a newer scene or gets replayed',async()=>{
  const {ui,calls}=fixture();
  const other={id:'elsewhere'};
  const pending=ui.talkApi({conversation_id:'chat',initiative:'lead'});
  ui.talk=other;
  await assert.rejects(pending,{status:409});
  assert.equal(ui.talk,other);
  assert.equal(calls.length,1);
  assert.equal(calls[0].body.expected_line_id,'one');
});

test('the stop button, a phone call or an opener cannot be blocked by an unrelated line',async()=>{
  const {ui,calls,reads}=fixture({code:'OTHER'});
  for(const body of [{conversation_id:'chat',pace:'stop'},{conversation_id:'phone',text:'Köszönöm.'},{opener:true,character_id:'a'}]){
    await assert.rejects(ui.talkApi(body),{status:409});
    assert.ok(!('expected_line_id' in calls.at(-1).body));
  }
  assert.equal(reads.length,0);
});
