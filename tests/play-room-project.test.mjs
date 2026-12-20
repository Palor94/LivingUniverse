import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {promises as fs} from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {CANOPY_ART,canopyArt,roomProject,roomProjectContext} from '../app/play-room-project.mjs';
import {ROOM,KORNEL,JIWAN,CANOPY_LINE} from '../app/public/play-room-objects.js';
import {installLineFrames} from '../app/play/line-frames.mjs';
import {installPlayTurnRevisions} from '../app/play-turn-revisions.mjs';

function fixture(t){
  const db=new DatabaseSync(':memory:');
  t.after(()=>db.close());
  db.exec(`CREATE TABLE play_conversations(id TEXT PRIMARY KEY,character_id,channel,mode,location_id,rewound_at);
    CREATE TABLE play_lines(id TEXT PRIMARY KEY,conversation_id,speaker,text,created_at);`);
  installLineFrames(db);
  const one=(q,...a)=>db.prepare(q).get(...a),run=(q,...a)=>db.prepare(q).run(...a);
  installPlayTurnRevisions({db,run});
  run("INSERT INTO play_conversations VALUES('talk',?,'in_person','normal',?,NULL)",KORNEL,ROOM);
  run("INSERT INTO play_lines VALUES('line','talk','palor',?,?)",CANOPY_LINE,new Date('2026-12-18T23:59:00').toISOString());
  run("INSERT INTO play_line_frames VALUES('line',?)",JSON.stringify({location_id:ROOM}));
  const tomorrow=new Date('2026-12-19T00:00:00');
  return {one,run,tomorrow,stage:()=>roomProject(one,ROOM,tomorrow).stage};
}

test('model switches at local midnight and remains after moving, without mutating state or disclosing the conversation',t=>{
  const {one,run,tomorrow,stage}=fixture(t);
  run("UPDATE play_conversations SET location_id='outside'");
  run('PRAGMA query_only=ON');
  const sameDay=new Date('2026-12-18T23:59:59');
  assert.deepEqual(roomProject(one,ROOM,sameDay),{stage:'base',url:null});
  assert.doesNotMatch(roomProjectContext(one,ROOM,sameDay).join(''),/előtető/);
  assert.equal(stage(),'canopy');
  assert.deepEqual(roomProject(one,ROOM,new Date('2027-01-03T19:00:00')),{stage:'canopy',url:CANOPY_ART});
  assert.equal(roomProject(one,'outside',tomorrow),undefined);
  assert.deepEqual(roomProjectContext(one,null,tomorrow),[]);
  const description=roomProjectContext(one,ROOM,tomorrow).join('');
  assert.match(description,/piros előtető/);
  assert.doesNotMatch(description,/Palor|Kornél|Mit szólnál/i);
});

test('only an active Palor line in the original in-person room with Kornél counts',t=>{
  const {run,stage}=fixture(t);
  run("INSERT INTO play_turn_revisions VALUES('r','key','talk','reply','undo','done','{}','now')");
  for(const [sql,...args] of [
    ["UPDATE play_conversations SET channel='phone'"],
    ["UPDATE play_conversations SET mode='group'"],
    ["UPDATE play_conversations SET character_id=?",JIWAN],
    ["UPDATE play_conversations SET rewound_at='now'"],
    ["UPDATE play_lines SET speaker='character'"],
    ["UPDATE play_lines SET text=text||' talán'"],
    ["UPDATE play_line_frames SET state_json=json_set(state_json,'$.location_id','outside')"],
    ["DELETE FROM play_line_frames"],
    ["INSERT INTO play_line_retractions VALUES('line','r')"]
  ]){
    run('SAVEPOINT before_change');
    run(sql,...args);
    assert.equal(stage(),'base',sql);
    run('ROLLBACK TO before_change');
    run('RELEASE before_change');
    assert.equal(stage(),'canopy');
  }
});

test('room art accepts the fixed PNG only, rejecting a missing file, wrong signature or redirected folder',async t=>{
  const root=await fs.mkdtemp(path.join(os.tmpdir(),'lu-room-project-'));
  t.after(()=>fs.rm(root,{recursive:true,force:true}));
  const dir=path.join(root,'20_SHARED_MEDIA','Szereplő-alakok','Test Resident','pózok','díszlet');
  const lookup=(_query,id)=>id===KORNEL?{relative_path:path.relative(root,path.join(dir,'..','makett-munka.png'))}:null;
  const file=path.join(dir,'makett-teto.png');
  const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Y9Z3rMAAAAASUVORK5CYII=','base64');
  await fs.mkdir(dir,{recursive:true});
  assert.equal(await canopyArt(root,lookup),null);
  await fs.writeFile(file,'invalid');
  assert.equal(await canopyArt(root,lookup),null);
  await fs.writeFile(file,png);
  assert.deepEqual(await canopyArt(root,lookup),png);
  assert.equal(await canopyArt(root,()=>null),null);
  assert.equal(await canopyArt(root,()=>({relative_path:'20_SHARED_MEDIA/Szereplő-alakok/../pózok/makett-munka.png'})),null);
  const elsewhere=path.join(root,'private');
  await fs.rename(dir,elsewhere);
  await fs.symlink(elsewhere,dir,process.platform==='win32'?'junction':'dir');
  assert.equal(await canopyArt(root,lookup),null);
});
