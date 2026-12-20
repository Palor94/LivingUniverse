import {test} from 'node:test';
import assert from 'node:assert/strict';
import {backup} from 'node:sqlite';
import {copyFile,mkdir,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {createApp} from '../app/server.mjs';
import {livingWorld} from './helpers/living-world.mjs';
import {lastExchange,reunionGreeting,reunionPlan} from '../app/play/reunion.mjs';

const route='/api/play/talk',marker=/VISZONTLÁTÁS/u;
const tease='A kávé csak ürügy, ugye?',warm='Jó veled lenni.',smile='*Rád mosolygok.*';
const opening=(w,id=w.a.id)=>w.call(route,{channel:'in_person',character_id:id,opener:true});
const turn=(w,v,body)=>w.call(route,{conversation_id:v.id,...body});
const close=(w,v)=>w.call('/api/play/conversations/'+v.id+'/end',{});
const read=(w,v)=>w.call('/api/play/conversations/'+v.id);
const respond=(w,reply='Szia!',spark=0)=>{w.control.reply={reply,beat:'talk',spark,choices:[tease,warm,smile]};};

async function setup(t,{suggest=true}={}){
  const w=await livingWorld(t,{playRandom:()=>.99});
  await w.call('/api/play/settings',{auto_scene:false,palor_suggestions:'inline',reply_guard:'off'});
  respond(w);
  if(!suggest)w.control.reply.choices=[];
  const initial=await opening(w);
  assert.equal(initial.lines[0].text,'Szia!');
  assert.deepEqual(new Set(initial.choices),new Set(suggest?[tease,warm,smile]:[]));
  return {w,initial};
}

// Fork the same open conversation. The cast, game clock, suggestions, prior
// dialogue, summary and next model answer are identical in all five runs.
async function branch(w,label,run){
  const dataDir=join(w.dataDir,'reunion-'+label);
  await mkdir(dataDir);
  await backup(w.app.db,join(dataDir,'universe.sqlite'));
  await copyFile(join(w.dataDir,'location-canvas.json'),join(dataDir,'location-canvas.json'));
  const app=await createApp({...w.opts,dataDir});
  try{
    await new Promise(resolve=>app.server.listen(0,'127.0.0.1',resolve));
    const call=async(path,body)=>{
      const r=await fetch('http://127.0.0.1:'+app.server.address().port+path,body?{
        method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)
      }:{});
      const result=await r.json();assert.equal(r.status,200,JSON.stringify(result));return result;
    };
    return await run({...w,app,call});
  }finally{await app.close();}
}

async function choice(w,initial,action,spark=action.initiative?0:1){
  respond(w,'Örülök, hogy itt vagy.',spark);
  const v=await turn(w,initial,action);
  assert.equal(v.lines.at(-1).spark,spark);
  assert.deepEqual(v.lines.filter(l=>l.speaker==='palor').map(l=>l.text),action.initiative?[]:[action.text]);
  return v;
}

async function reunion(w){
  respond(w);
  const before=w.requests.length;
  const v=await opening(w);
  assert.equal(w.requests.length,before+1);
  assert.ok(marker.test(w.requests.at(-1).user),'the opener should include the verified VISZONTLÁTÁS context');
  assert.deepEqual(v.lines.map(l=>l.speaker),['character']);
  const {text,id}=v.lines[0];
  assert.match(text,/^\*[^*]+\*\s+Szia!$/u);
  assert.equal(w.app.db.prepare('SELECT text FROM active_play_lines WHERE id=?').get(id).text,text);
  assert.deepEqual((await read(w,v)).lines,v.lines);
  assert.deepEqual((await opening(w)).lines,v.lines);
  assert.equal(w.requests.length,before+1,'reopening must not replay the gesture or contact the provider');
  return v;
}

test('one executed choice changes the next stored greeting even with identical people and neutral model output',async t=>{
  const {w,initial}=await setup(t);
  const gestures=new Set();
  for(const [label,body,expected] of [
    ['tease',{text:tease,selected_offer:true},/kacsintok/iu],
    ['warm',{text:warm},/szemedbe nézek/iu],
    ['smile',{text:smile},/mosolygok/iu],
    ['observe',{initiative:'observe'},/bólintok/iu],
    ['lead',{initiative:'lead'},/intek/iu]
  ]){
    await branch(w,label,async copy=>{
      const v=await choice(copy,initial,body);
      assert.equal((await close(copy,v)).status,'closed');
      const result=await reunion(copy);
      const gesture=result.lines[0].text;
      assert.match(gesture,expected);
      assert.ok(!gestures.has(gesture),'indistinguishable greeting after '+label);
      gestures.add(gesture);
    });
  }
});

test('the first return uses the decision once and a later neutral meeting prevents an older callback',async t=>{
  const {w,initial}=await setup(t,{suggest:false});
  await close(w,await choice(w,initial,{text:warm}));
  const v=await reunion(w);
  assert.match(v.lines[0].text,/szemedbe nézek/iu,'a typed decision counts even without an offered button');
  respond(w,'Fél tizenegy.');
  const neutral=await turn(w,v,{text:'Hány óra van?'});
  assert.doesNotMatch(w.requests.at(-1).user,marker);
  await close(w,neutral);
  respond(w);
  const later=await opening(w);
  assert.doesNotMatch(w.requests.at(-1).user,marker);
  assert.equal(later.lines[0].text,'Szia!');
});

test('changing only the response score changes how the partner greets the same typed decision',async t=>{
  const {w,initial}=await setup(t);
  for(const spark of [1,-1]){
    await branch(w,'score'+spark,async copy=>{
      await close(copy,await choice(copy,initial,{text:warm},spark));
      const next=await reunion(copy);
      assert.match(next.lines[0].text,spark>0?/szemedbe nézek/iu:/visszafogottan biccentek/iu);
      if(spark<0)assert.doesNotMatch(next.lines[0].text,/szemedbe nézek/iu);
    });
  }
});

test('withdrawing his approved memory cancels the gesture while the original conversation stays intact',async t=>{
  const {w,initial}=await setup(t);
  const v=await choice(w,initial,{text:warm});
  await close(w,v);
  const event=w.event(v);
  const commit=w.app.db.prepare('SELECT plan_json FROM world_fact_commits WHERE event_id=?').get(event.id);
  const memory=JSON.parse(commit.plan_json).result.memory_ids[w.a.id];
  assert.ok(memory);
  const withdrawn=w.app.db.prepare("UPDATE character_memories SET status='withdrawn' WHERE id=? AND character_id=? AND status='approved'").run(memory,w.a.id);
  assert.equal(withdrawn.changes,1);
  assert.deepEqual((await read(w,v)).lines,v.lines);
  respond(w);
  const next=await opening(w);
  assert.doesNotMatch(w.requests.at(-1).user,marker);
  assert.equal(next.lines[0].text,'Szia!');
});

test('no private callback for another man, a phone conversation or a group with that man present',async t=>{
  const {w,initial}=await setup(t);
  await close(w,await choice(w,initial,{text:tease}));
  respond(w);
  for(const start of [
    ()=>opening(w,w.b.id),
    ()=>w.call(route,{character_id:w.a.id,channel:'phone',text:'Szia!'}),
    ()=>w.call('/api/play/group-talk',{opener:true,character_ids:[w.a.id,w.b.id]})
  ]){
    const v=await start();
    assert.doesNotMatch(w.requests.at(-1).user,marker);
    assert.ok(v.lines.filter(l=>l.speaker==='character').every(l=>l.text==='Szia!'));
    await close(w,v);
  }
  await reunion(w);
});

for(const undo of [false,true])test(undo?'a retracted choice cannot cause a reunion':'unselected suggestions cannot cause a reunion',async t=>{
  const {w,initial}=await setup(t);
  if(undo){
    const v=await choice(w,initial,{text:smile,selected_offer:true});
    const after=await w.call('/api/play/conversations/'+v.id+'/turn',{
      action:'undo',expected_reply_id:v.last_turn.reply_id,request_key:'reunion_undo_once'
    });
    assert.deepEqual(after.lines,initial.lines);
  }
  respond(w,'Fél tizenegy.',1);
  const neutral=await turn(w,initial,{text:'Hány óra van?',selected_offer:true});
  await close(w,neutral);
  respond(w);
  const later=await opening(w);
  assert.doesNotMatch(w.requests.at(-1).user,marker);
  assert.equal(later.lines[0].text,'Szia!');
});

for(const text of ['Most inkább nem.','Állj meg!'])test('a later boundary takes priority over an earlier warm decision · '+text,async t=>{
  const {w,initial}=await setup(t);
  const v=await choice(w,initial,{text:warm});
  respond(w,'Rendben, megértem.');
  const stopped=await turn(w,v,{text});
  assert.equal(stopped.lines.filter(l=>l.speaker==='palor').at(-1).text,text);
  await close(w,stopped);
  const next=await reunion(w);
  assert.match(next.lines[0].text,/teret hagyok/iu);
  assert.doesNotMatch(next.lines[0].text,/szemedbe nézek/iu);
});

test('a streaming opener never displays a conflicting prefix before the saved greeting',async t=>{
  const {w,initial}=await setup(t);
  await close(w,await choice(w,initial,{text:tease}));
  respond(w);
  const before=w.requests.length;
  const r=await fetch('http://127.0.0.1:'+w.app.server.address().port+route,{
    method:'POST',headers:{'content-type':'application/json'},
    body:JSON.stringify({character_id:w.a.id,channel:'in_person',opener:true,stream:true})
  });
  assert.equal(r.status,200);
  const packets=(await r.text()).trim().split('\n').map(line=>JSON.parse(line));
  const {done}=packets.find(x=>x.done);
  assert.match(done.lines[0].text,/^\*[^*]+\*\s+Szia!$/u);
  const visible=packets.filter(x=>x.reply);
  assert.equal(visible.at(-1)?.reply,done.lines[0].text);
  for(const chunk of visible)assert.ok(done.lines[0].text.startsWith(chunk.reply));
  assert.deepEqual((await read(w,done)).lines,done.lines);
  assert.equal(w.requests.length,before+1);
});

test('a reunion uses an available expression belonging to this actor and persists it in the opening frame',async t=>{
  const {w,initial}=await setup(t);
  const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aF9sAAAAASUVORK5CYII=','base64');
  const dir=join(w.root,'Szereplő-alakok',w.a.name);
  await mkdir(dir,{recursive:true});
  for(const name of ['alap','mosoly','figyel'])await writeFile(join(dir,name+'.png'),png);
  await w.call('/api/sprites/scan',{});
  await close(w,await choice(w,initial,{text:tease}));
  const next=await reunion(w);
  assert.equal(next.mood,'mosoly');
  assert.deepEqual((await read(w,next)).expressions,{[w.a.id]:'mosoly'});
  const frame=w.app.db.prepare('SELECT state_json FROM play_line_frames WHERE line_id=?').get(next.lines[0].id);
  assert.deepEqual(JSON.parse(frame.state_json).expressions,{[w.a.id]:'mosoly'});
  await close(w,await choice(w,next,{text:warm}));
  const other=await reunion(w);
  assert.equal(other.mood,'figyel');
  assert.deepEqual((await read(w,other)).expressions,{[w.a.id]:'figyel'});
});

test('free-form evidence uses actual feedback, not automatically assigned chemistry or administrative context',()=>{
  const pair=[{speaker:'palor',text:'Szokatlan mondat saját szavakkal.'},{speaker:'character',text:'Most ez jól jött.',beat:'talk',spark:1}];
  assert.equal(lastExchange(pair).kind,'warm');
  pair[1].spark=0;
  assert.equal(lastExchange(pair),null);
  pair[1].spark=-1;
  assert.equal(lastExchange(pair).kind,'guarded');
  pair[1].spark=1;pair[1].sex_active=true;
  assert.equal(lastExchange(pair),null);
  assert.equal(lastExchange([{speaker:'character',turn_start:true,text:'Valami más.'}]),null);
  const plan=reunionPlan({kind:'humor',spark:1});
  const again=reunionPlan({kind:'humor',spark:1,lastAction:plan.action});
  assert.notEqual(again.action,plan.action);
  const wink='*Rád kacsintok.* Na, megint itt?';
  assert.equal(reunionGreeting(plan,wink,null,['mosoly']).reply,wink);
  assert.equal(reunionGreeting(plan,'*Elfordulok.* Rossz napom volt.',null,['mosoly']).mood,null);
  assert.equal(reunionGreeting(plan,'Szia!','ideges',['mosoly','ideges']).reply,'Szia!');
  assert.equal(reunionGreeting(plan,'Most inkább nem.',null,['mosoly']).mood,null);
  assert.equal(reunionGreeting(plan,'Szia!',null,['alap']).mood,null);
});
