import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {createSchedules} from '../app/play/schedules.mjs';
import {budgetGuard} from '../ops/robot-player.mjs';
import {pixelCrop} from '../app/public/crop-selection.js';
import {similarPairs} from '../app/duplicates.mjs';
import {diffDatabases} from '../ops/db-diff.mjs';
import {relatedTests} from '../ops/test.mjs';
import {aiLevelOf,aiLevelSql} from '../app/content-levels.mjs';
import {perStillUsd} from '../app/run-video-analysis.mjs';

test('budget reserves concurrent requests and accounts missing usage',async()=>{
  let finish;
  const prices={input:1,cached_input:1,output:1};
  const guard=budgetGuard({complete:()=>new Promise(resolve=>finish=resolve)},{maxUsd:.0005,prices});
  const first=guard.provider.complete({system:'',user:'',maxTokens:1});
  await assert.rejects(guard.provider.complete({system:'',user:'',maxTokens:1}));
  finish({text:'ok'});
  await first;
  assert.ok(guard.state.spent>0);
  assert.equal(guard.state.calls,1);
});
test('schedule first-save undo, date validation and stale proposal rejection',t=>{
  const db=new DatabaseSync(':memory:');t.after(()=>db.close());
  db.exec("CREATE TABLE application_settings(key TEXT PRIMARY KEY,value TEXT); CREATE TABLE locations(id TEXT,name TEXT); INSERT INTO locations VALUES('l','Park'); CREATE TABLE characters(id TEXT,name TEXT); INSERT INTO characters VALUES('c','Test')");
  const one=(sql,...a)=>db.prepare(sql).get(...a),run=(sql,...a)=>db.prepare(sql).run(...a);
  const s=createSchedules({one,run,fail:(message,status)=>Object.assign(Error(message),{status}),w:{palor:()=>null,placesOf:()=>[{location_id:'l'}]}});
  assert.ok(s.save('c',{grid:{'1|reggel':'l'}}).has_previous);
  assert.deepEqual(s.undo('c').grid,{});
  assert.throws(()=>s.toEntries({'|reggel|extra':'l'}));
  assert.throws(()=>s.setCycle('c',{cycle:{start:'2026-99-99',states:[{},{}]}}));
  const old=s.storeProposal('c',{grid:{'1|reggel':'l'}}).proposal.version;
  s.storeProposal('c',{grid:{'3|este':'l'}});
  assert.throws(()=>s.decide('c',true,old));
  assert.deepEqual(s.get('c').grid,{});
});
test('typed database diff, crop edge, capped ranking and changed tests',t=>{
  const a=new DatabaseSync(':memory:'),b=new DatabaseSync(':memory:');t.after(()=>{a.close();b.close();});
  for(const db of [a,b])db.exec('CREATE TABLE x(id INTEGER PRIMARY KEY,v)');
  a.exec("INSERT INTO x VALUES(1,X'41')");b.exec("INSERT INTO x VALUES(1,'x41')");
  assert.equal(diffDatabases(a,b)[0].changed,1);
  assert.deepEqual(pixelCrop(20,20,{x:.99,y:0,w:.01,h:1}),{x:19,y:0,w:1,h:20});
  const result=similarPairs(['0','7','1'].map((visual_hash,i)=>({visual_hash,sha256:String(i)})),3,2);
  assert.deepEqual(result.pairs.map(p=>p.distance),[1,2]);assert.equal(result.truncated,true);
  assert.deepEqual(relatedTests(['app/migrations/example.sql'],['one.test.mjs']),['one.test.mjs']);
  assert.deepEqual(relatedTests(['tests/deleted.test.mjs'],[]),[]);
});
test('zero cache pricing and negated content agree in SQL and JavaScript',t=>{
  const db=new DatabaseSync(':memory:');t.after(()=>db.close());
  db.exec('CREATE TABLE world_review_sources(raw_json TEXT)');
  db.prepare('INSERT INTO world_review_sources VALUES(?)').run(JSON.stringify({usage:{input_tokens:100,cached_input_tokens:0,output_tokens:50}}));
  assert.equal(perStillUsd(db),.0007);
  for(const [evidence,want] of [['There is no bare chest visible.','non_intimate'],['A bare chest is visible.','shirtless']]){
    const content={level:'non_intimate',evidence};
    assert.equal(aiLevelOf(content),want);
    db.prepare('UPDATE world_review_sources SET raw_json=?').run(JSON.stringify({world_details:{content}}));
    assert.equal(db.prepare('SELECT '+aiLevelSql('raw_json')+' result FROM world_review_sources').get().result,want);
  }
});
