import test from 'node:test';
import assert from 'node:assert/strict';
import {arrivalWorld} from './helpers/arrival-initiative.mjs';

test('wait creates a single visible action before Palor or the provider speaks',async t=>{
  const w=await arrivalWorld(t),db=w.app.db,n=w.requests.length;
  assert.ok(!(await w.place()).initiative);
  await w.wait();
  const first=(await w.place()).initiative;
  assert.equal(first?.kind,'offer_seat');
  assert.equal(first.actor_id,w.a.id);
  assert.equal(first.evidence_json,undefined);
  assert.equal(new Set([first.id,...(await Promise.all([w.place(),w.place()])).map(p=>p.initiative.id)]).size,1);
  assert.equal(db.prepare("SELECT count(*) n FROM play_initiatives WHERE state='offered'").get().n,1);
  assert.equal(db.prepare("SELECT count(*) n FROM play_lines").get().n,0);
  assert.equal(w.requests.length,n);
});
test('rest keeps the same shore quiet',async t=>{
  const w=await arrivalWorld(t,{wish:'rest'});
  await w.wait();assert.ok(!(await w.place()).initiative);
});
test('the creator report links the decision to its response without leaking it to the player',async t=>{
  const w=await arrivalWorld(t);
  await w.wait();
  const scene=await w.place(),event=scene.initiative;
  assert.ok(!JSON.stringify(scene).includes('initiative_check'));
  const check=async()=>(await w.call('/api/play/whereabouts')).initiative_check;
  const before=await check();
  assert.equal(before.eventId,event.id);
  assert.equal(before.actor,w.a.id);
  assert.equal(before.checks.find(x=>x.id===w.a.id).wish,'közelség');
  await w.call('/api/play/initiatives/'+event.id+'/respond',{action:'decline',expectedRevision:event.revision});
  assert.equal((await check()).answer,'elutasítva');
});
