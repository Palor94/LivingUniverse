import {test} from 'node:test';
import assert from 'node:assert/strict';
import {livingWorld} from './helpers/living-world.mjs';
import {isIntimacyStop} from '../app/play/intimacy-direction.mjs';
import {landmarkContext,landmarkIndex} from '../app/play/dialogue-landmarks.mjs';

const pair='/api/play/talk',group='/api/play/group-talk';
const memory=(w,who)=>w.app.db.prepare("SELECT text FROM character_memories WHERE character_id=? AND status='approved' ORDER BY rowid").all(who.id).map(x=>x.text).join('\n');

test('a later reversal replaces only the same speaker’s decision on the same subject',()=>{
  const rows=['Mégse menjünk át hozzád.', 'Mégse hívj fel.', 'Jó, mégis menjünk.','Más kérdésem van.']
    .map((text,i)=>({text,speaker:'palor',id:String(i)}));
  const index=landmarkIndex(rows,rows.slice(0,3).map(l=>({quote:l.text,kind:'changed',speaker:l.speaker})));
  const context=(r,notes)=>landmarkContext(r,notes,1,'').join('\n');
  assert.match(context(rows,index),/mégis menjünk/);
  assert.match(context(rows,index),/Mégse hívj/);
  assert.doesNotMatch(context(rows,index),/Mégse menjünk/);
  assert.equal(context(rows,[]),'','an explicitly retired quote stays out');
  assert.doesNotMatch(context(rows.slice(0,3),index),/Mégse menjünk/,'a recent correction also supersedes an older decision');
  assert.match(context([rows[0],{...rows[2],speaker:'character'},rows[3]],index),/Mégse menjünk/);
  assert.doesNotMatch(context([{...rows[0],text:'„Mégse menjünk.”'},rows[3]],undefined),/Mégse/);
});

test('the first line of eleven one-line silent turns is covered as soon as it leaves recent exchanges',async t=>{
  const w=await livingWorld(t);
  let conv;
  for(let i=0;i<12;i++){
    w.control.reply.reply='Sor '+i+'.';
    conv=await w.call(pair,{...(conv?{conversation_id:conv.id}:{opener:true,character_id:w.a.id}),initiative:'observe'});
  }
  const prompt=w.requests.at(-1).user;
  assert.match(prompt,/A BESZÉLGETÉS KORÁBBI RÉSZE .*napi teendőkről/);
  assert.doesNotMatch(prompt.split('A BESZÉLGETÉS EDDIG:').at(-1),/Sor 0\./);
});

test('Hungarian stop instructions work as commands but not inside a negation or an unrelated sentence',()=>{
  for(const s of ['Elég!','*Kérlek, hagyd abba most!*','Most álljunk meg itt.','Hagyjátok abba!','Állj meg kérlek!','Most már elég.','Ne folytasd!'])assert.ok(isIntimacyStop(s),s);
  for(const s of ['Ne állj meg!','Elég jól érzem magam.','Elég volt a kávé?','„Állj!”','Állj mellém!','Ne hagyd abba!'])assert.equal(isIntimacyStop(s),false,s);
});

for(const when of ['reply','suggestions'])test('a local stop invalidates a delayed pair '+when+' and its UI stream',async t=>{
  const w=await livingWorld(t);
  const initial=await w.call(pair,{character_id:w.a.id,channel:'in_person',intimate:true,text:'Közelebb?'});
  assert.equal(initial.mode,'intimate');
  const previous=w.opts.worldProvider.complete;
  if(when==='suggestions')await w.call('/api/play/settings',{palor_suggestions:'separate'});
  let n=0;
  const begun=Promise.withResolvers(),hold=Promise.withResolvers();
  w.opts.worldProvider.complete=async req=>{
    ++n;
    if(when==='suggestions'&&n===1)return previous(req);
    begun.resolve();
    await hold.promise;
    return previous(req);
  };
  const body={conversation_id:initial.id};
  const pending=fetch('http://127.0.0.1:'+w.app.server.address().port+pair,{
    method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...body,pace:'continue',stream:true})
  });
  let stopped;
  try{
    await begun.promise;
    const calls=n;
    stopped=await w.call(pair,{...body,...(when==='reply'?{pace:'stop'}:{text:'Elég!'})});
    assert.equal(n,calls);
  }finally{hold.resolve();}
  const result=await pending;
  if(when==='reply')assert.equal(result.status,409);
  else assert.match(await result.text(),/"status":409/);
  assert.equal(stopped.mode,'normal');
  assert.equal(stopped.lines.at(-1).text,'*Megállok.*');
  assert.deepEqual((await w.call('/api/play/conversations/'+initial.id)).lines,stopped.lines);
  assert.equal(n,when==='reply'?1:2);
  assert.ok((await w.turn(stopped,'Beszélgessünk.')).lines.length>stopped.lines.length);
});

test('just walking up stays uneventful, deliberately observing records attributed private memories locally',async t=>{
  const w=await livingWorld(t),open={character_id:w.a.id,opener:true};
  const ordinary=await w.call(pair,open);
  await w.end(ordinary);
  assert.equal(w.event(ordinary),undefined);
  w.control.reply.reply='Az első jel a piros bögre.';
  const conv=await w.call(pair,{...open,initiative:'observe'});
  const n=w.requests.length;
  const ended=await w.end(conv);
  assert.equal(w.requests.length,n);
  assert.ok(ended.summary.private);
  assert.equal(ended.summary.level_delta,0);
  assert.match(memory(w,w.a),/Teszt Aladár.*piros bögre/);
  assert.match(memory(w,w.palor),/Teszt Aladár.*piros bögre/);
  assert.equal(memory(w,w.b),'');
  assert.equal(w.app.db.prepare('SELECT count(*) n FROM world_threads').get().n,0);
  const before=memory(w,w.a);
  await w.end(conv);
  assert.equal(memory(w,w.a),before);
});

test('silent groups also preserve only witnessed lines on departure',async t=>{
  const w=await livingWorld(t);
  w.control.reply.reply='Közös nyitány.';
  const conv=await w.call(group,{opener:true,character_ids:[w.a.id,w.b.id,w.c.id],initiative:'observe'});
  const elsewhere=await w.call('/api/locations',{kind:'tag',name:'Másik hely'});
  w.app.db.prepare("UPDATE world_places SET location_id=? WHERE character_id=?").run(elsewhere.id,w.c.id);
  w.control.reply.reply='Az új jel a barack.';
  await w.call(group,{conversation_id:conv.id,initiative:'lead',leader_id:w.a.id});
  const n=w.requests.length;
  const closed=await w.end(conv);
  assert.equal(w.requests.length,n);
  assert.doesNotMatch(closed.summary.summary,/barack/);
  assert.match(memory(w,w.c),/Közös nyitány/);
  assert.doesNotMatch(memory(w,w.c),/barack/);
  for(const p of [w.a,w.b,w.palor])assert.match(memory(w,p),/barack/);
});
