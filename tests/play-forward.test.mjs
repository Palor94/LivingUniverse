import {test} from 'node:test';
import assert from 'node:assert/strict';
import {livingWorld} from './helpers/living-world.mjs';

test('Play keeps journal and backups but rejects retired timeline commands without changing the clock',async t=>{
  const w=await livingWorld(t);
  const c=await w.start('in_person');
  await w.end(c);
  const event=w.event(c);
  const origin='http://127.0.0.1:'+w.app.server.address().port;
  const before=await w.call('/api/play');
  for(const path of ['save-points','rewind','rewind/undo']){
    const r=await fetch(origin+'/api/play/'+path,path==='save-points'?{}:{
      method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({time:'2026-11-11T00:00:00Z'})});
    assert.equal(r.status,404);
  }
  assert.equal((await w.call('/api/play')).clock.time,before.clock.time);
  assert.ok((await w.call('/api/play/journal')).events.some(e=>e.id===event.id));
  const db=w.app.db;
  db.prepare("UPDATE world_events SET rewound_at=? WHERE id=?").run('2026-11-12',event.id);
  db.prepare("INSERT INTO world_rewinds VALUES(?,?,?,?,?,NULL)").run('legacy','2026-11-11','old','{}','2026-11-12');
  assert.ok(!(await w.call('/api/play/journal')).events.some(e=>e.id===event.id));
  const backup=await w.call('/api/export');
  assert.equal(backup.world_rewinds[0].id,'legacy');
  assert.ok(backup.play_conversations.some(row=>row.id===c.id));
});
