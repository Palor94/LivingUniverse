import {test} from 'node:test';
import assert from 'node:assert/strict';
import {livingWorld} from './helpers/living-world.mjs';

async function group(w,quote,name=w.a.name){
  w.control.reply={...w.control.reply,reply:quote};
  const conv=await w.start('group','Szia, Aladár! Kivel beszélgetnél?');
  w.control.summary={...w.control.summary,experiences:{[name]:[{kind:'attraction',quote}]}};
  const line=w.app.db.prepare(`SELECT l.id FROM active_play_lines l JOIN play_line_speaker s ON s.line_id=l.id
    WHERE l.conversation_id=? AND s.character_id=? AND l.text=?`).get(conv.id,w.a.id,quote);
  assert.ok(line,'the exact first-person line reached the group');
  return {conv,line};
}

test('a witnessed named attraction changes only the speaker’s relationship with the man he addressed',async t=>{
  const w=await livingWorld(t),x=w.app.worldEngine.internals.experiences;
  const quote='Béla, tetszel nekem.',{conv,line}=await group(w,quote);
  await w.end(conv);
  const result=x.state(w.a.id,w.b.id);
  assert.deepEqual(result.scores,{attraction:1});
  assert.deepEqual(x.state(w.a.id,w.palor.id).scores,{});
  assert.deepEqual(x.state(w.b.id,w.a.id).scores,{});
  assert.deepEqual(x.state(w.a.id,w.c.id).scores,{});
  assert.equal(result.evidence[0].line_id,line.id);
  assert.equal(result.evidence[0].quote,quote);
  assert.equal(result.evidence[0].event_id,w.event(conv).id);
  assert.ok(result.evidence[0].memory_id);
  assert.ok(!x.prompt(w.a.id,{targetId:w.palor.id,person:'ő'}).includes(quote));
  assert.ok(!x.prompt(w.c.id,{targetId:w.palor.id}).includes(quote));
  await w.end(conv);
  assert.deepEqual(x.state(w.a.id,w.b.id).scores,{attraction:1});
  w.app.db.prepare('UPDATE world_events SET rewound_at=? WHERE id=?').run('2026-11-13',w.event(conv).id);
  assert.deepEqual(x.state(w.a.id,w.b.id).scores,{});
});

test('a full-name address and a clear address to Palor also work, in either word order',async t=>{
  const w=await livingWorld(t),x=w.app.worldEngine.internals.experiences;
  for(const [quote,to] of [['Tetszel nekem, Teszt Béla!',w.b],['Palor, vonzódom hozzád.',w.palor]]){
    const {conv}=await group(w,quote);
    await w.end(conv);
    assert.deepEqual(x.state(w.a.id,to.id).scores,{attraction:1});
  }
});

test('missing, ambiguous, absent and multiple addressees never default to Palor',async t=>{
  const w=await livingWorld(t);
  for(const quote of ['Tetszel nekem.','Dénes, tetszel nekem.','Teszt, tetszel nekem.',
    'Béla és Csaba, tetszel nekem.','Béla, tetszel nekem, Palor.','Aladár, tetszel nekem.',
    'Béla, azt hallottam, hogy tetszel nekem.','Béla, tetszel nekem?','Béla, nem tetszel nekem.']){
    const {conv}=await group(w,quote);
    await w.end(conv);
    assert.equal(w.app.db.prepare('SELECT count(*) n FROM social_experiences WHERE conversation_id=?').get(conv.id).n,0,quote);
  }
});

test('the actual speaker and the visible audience of that exact line must agree with the group',async t=>{
  const w=await livingWorld(t),db=w.app.db;
  for(const invalid of ['frame','heard','missing','malformed','speaker']){
    const {conv,line}=await group(w,'Béla, tetszel nekem.');
    const absent=JSON.stringify([w.a.id,w.c.id]);
    if(invalid==='frame')db.prepare("UPDATE play_line_frames SET state_json=json_set(state_json,'$.members',json(?)) WHERE line_id=?").run(absent,line.id);
    if(invalid==='heard')db.prepare("UPDATE play_conversations SET memo_json=json_set(memo_json,?,json(?)) WHERE id=?").run('$.heard.'+line.id,absent,conv.id);
    if(invalid==='missing')db.prepare("DELETE FROM play_line_frames WHERE line_id=?").run(line.id);
    if(invalid==='malformed')db.prepare("UPDATE play_conversations SET memo_json=json_set(memo_json,?,'unknown') WHERE id=?").run('$.heard.'+line.id,conv.id);
    if(invalid==='speaker')db.prepare('UPDATE play_line_speaker SET character_id=? WHERE line_id=?').run(w.b.id,line.id);
    await w.end(conv);
    assert.equal(db.prepare('SELECT count(*) n FROM social_experiences WHERE conversation_id=?').get(conv.id).n,0,invalid);
  }
});
