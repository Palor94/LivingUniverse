import {test} from 'node:test';
import assert from 'node:assert/strict';
import {livingWorld} from './helpers/living-world.mjs';

const route=c=>'/api/play/conversations/'+c.id;
const intent=(c,mode,extra={})=>({mode,expected_line_id:c.lines.at(-1)?.id??null,
  expected_mode:c.control_mode,expected_leader_id:c.control_leader_id,...extra});
const view=(mode,leader=null)=>({control_mode:mode,control_leader_id:leader});
const memo=(w,c)=>JSON.parse(w.app.db.prepare('SELECT memo_json FROM play_conversations WHERE id=?').get(c.id).memo_json||'{}');

async function post(w,c,body,status=200){
  const res=await fetch('http://127.0.0.1:'+w.app.server.address().port+route(c)+'/control',{
    method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)
  });
  const data=await res.json();
  assert.equal(res.status,status,JSON.stringify(data));
  return data;
}

test('pair control changes only the scene memo and survives reloading without a new line or model call',async t=>{
  const w=await livingWorld(t),first=await w.start('in_person');
  const initial=memo(w,first),requests=w.requests.length;
  assert.equal(first.control_mode,'mutual');
  assert.equal(first.control_leader_id,null);
  let c=first;
  for(const mode of ['player','partner','mutual']){
    assert.deepEqual(await post(w,c,intent(c,mode)),view(mode));
    c=await w.call(route(first));
    assert.equal(c.control_mode,mode);
    assert.equal(c.control_leader_id,null);
    assert.equal(c.mode,first.mode);
    assert.deepEqual(c.lines,first.lines);
    assert.deepEqual(memo(w,c),mode==='mutual'?initial:{...initial,scene_control:{mode,leader_id:null}});
  }
  assert.equal(w.requests.length,requests);
});

test('invalid input, outdated mode, stale line, missing expected fields and closed or remote scenes cannot change control',async t=>{
  const w=await livingWorld(t),first=await w.start('in_person'),body=intent(first,'partner');
  const initial=memo(w,first),requests=w.requests.length;
  await post(w,first,{...body,mode:'unknown'},400);
  await post(w,first,{...body,text:'extra'},400);
  await post(w,first,{...body,leader_id:w.a.id},409);
  await post(w,first,{...body,expected_line_id:undefined},409);
  await post(w,first,{...body,expected_mode:undefined},409);
  await post(w,first,{...body,expected_leader_id:w.a.id},409);
  await post(w,{id:'00000000-0000-0000-0000-000000000000'},body,404);
  assert.deepEqual(memo(w,first),initial);
  assert.deepEqual(await post(w,first,body),view('partner'));
  await post(w,first,intent(first,'player'),409);
  assert.equal(w.requests.length,requests);
  const old=await w.call(route(first));
  const next=await w.turn(old,'Még egy kávét?');
  assert.notEqual(next.lines.at(-1).id,old.lines.at(-1).id);
  const saved=memo(w,next);
  await post(w,next,intent(next,'mutual',{expected_line_id:old.lines.at(-1).id}),409);
  assert.deepEqual(memo(w,next),saved);
  await w.end(next);
  await post(w,next,intent(next,'player'),409);
  const phone=await w.start('phone','Szia!',w.b.id);
  await post(w,phone,intent(phone,'partner'),409);
  assert.equal(memo(w,phone).scene_control,undefined);
});

test('a group leader must be a current listener and cannot be replaced through a stale control form',async t=>{
  const w=await livingWorld(t),group=await w.start('group'),requests=w.requests.length;
  const choose=(c,id)=>intent(c,'partner',{leader_id:id});
  await post(w,group,choose(group,w.outsider.id),409);
  await post(w,group,intent(group,'player',{leader_id:w.a.id}),409);
  assert.deepEqual(await post(w,group,choose(group,w.b.id)),view('partner',w.b.id));
  const old=await w.call(route(group));
  assert.equal(old.control_leader_id,w.b.id);
  assert.deepEqual(await post(w,old,choose(old,w.a.id)),view('partner',w.a.id));
  await post(w,old,choose(old,w.c.id),409);
  const state=memo(w,group);
  assert.equal(state.scene_control.leader_id,w.a.id);
  // The participant ledger retains departed speakers, while listeners is
  // the current audience. No other listener silently inherits the role.
  w.app.db.prepare('UPDATE play_conversations SET memo_json=? WHERE id=?')
    .run(JSON.stringify({...state,listeners:[w.b.id,w.c.id]}),group.id);
  const remaining=await w.call(route(group));
  assert.equal(remaining.control_mode,'mutual');
  assert.equal(remaining.control_leader_id,null);
  await post(w,remaining,choose(remaining,w.a.id),409);
  assert.deepEqual(await post(w,remaining,choose(remaining,w.c.id)),view('partner',w.c.id));
  assert.deepEqual(memo(w,group).listeners,[w.b.id,w.c.id]);
  assert.equal(w.requests.length,requests);
});

test('a different room or a rewound conversation rejects a previously valid request',async t=>{
  const w=await livingWorld(t),c=await w.start('in_person'),body=intent(c,'partner');
  const initial=memo(w,c),elsewhere=await w.call('/api/locations',{name:'Másik helyiség',kind:'tag'});
  const move=w.app.db.prepare('UPDATE play_conversations SET location_id=? WHERE id=?');
  move.run(elsewhere.id,c.id);
  await post(w,c,body,409);
  move.run(c.location_id,c.id);
  w.app.db.prepare('UPDATE play_conversations SET rewound_at=? WHERE id=?').run('2026-11-12T10:15:00Z',c.id);
  await post(w,c,body,404);
  assert.deepEqual(memo(w,c),initial);
});

for(const channel of ['in_person','group'])test('a pending '+channel+' reply holds the control lock until completion',async t=>{
  const w=await livingWorld(t),c=await w.start(channel),complete=w.opts.worldProvider.complete;
  const entered=Promise.withResolvers(),release=Promise.withResolvers();
  w.opts.worldProvider.complete=async req=>{
    entered.resolve();
    await release.promise;
    return complete(req);
  };
  const pending=w.turn(c,'Mi a tervetek délutánra?');
  try{
    await Promise.race([entered.promise,pending.then(()=>assert.fail('expected a delayed reply'))]);
    const error=await post(w,c,intent(c,'player'),409);
    assert.match(JSON.stringify(error),/folyamatban lévő választ/iu);
    assert.equal(memo(w,c).scene_control,undefined);
  }finally{release.resolve();}
  const next=await pending;
  assert.deepEqual(await post(w,next,intent(next,'player')),view('player'));
});
