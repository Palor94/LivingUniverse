// Shift cycle (2026-11-23): a 4-day rotation (nappal, éjszaka, alvó, szabad) from a start day wins
// over the weekly grid where it has a cell; saving the weekly grid keeps it; undo restores.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {createSchedules} from '../app/play/schedules.mjs';

test('a shift cycle repeats from its start day and wins over the weekly grid',()=>{
  const db=new DatabaseSync(':memory:');
  db.exec("CREATE TABLE characters(id TEXT PRIMARY KEY,name TEXT);CREATE TABLE locations(id TEXT PRIMARY KEY,name TEXT);CREATE TABLE application_settings(key TEXT PRIMARY KEY,value TEXT NOT NULL);INSERT INTO characters VALUES('m','Márk'),('p','Palor');INSERT INTO locations VALUES('ward','Kórház folyosó'),('duty','Ügyeletes szoba'),('bed','Márk lakása - Hálószoba'),('friends','Ákos lakása - Nappali');");
  const one=(q,...a)=>db.prepare(q).get(...a),run=(q,...a)=>db.prepare(q).run(...a);
  const fail=(m,status=400)=>Object.assign(new Error(m),{status});
  const s=createSchedules({one,run,fail,w:{palor:()=>({id:'p'}),placesOf:()=>[],knownPlaces:null},transaction:fn=>fn()});
  s.save('m',{grid:{'3|ejszaka':{location_id:'duty',activity:'Heti cella'},'0|delutan':{location_id:'ward',activity:'Vasárnapi cella'}}});
  const cell=(loc,activity,privacy='public')=>({location_id:loc,activity,privacy});
  s.setCycle('m',{cycle:{start:'2026-11-24',states:[
    {name:'nappal',cells:{reggel:cell('ward','Nappalos műszak'),ejszaka:cell('bed','Alszik')}},
    {name:'éjszaka',cells:{ejszaka:cell('duty','Éjszakás ügyelet')}},
    {name:'alvó',cells:{reggel:cell('bed','Kialussza magát')}},
    {name:'szabad',cells:{delutan:cell('friends','A haverokkal'),ejszaka:cell('bed','Titkos este','secret')}}]}});
  const at=(day,slot)=>s.entryAt('m',day,slot,new Date(day+'T12:00:00Z').getUTCDay(),Number(day.slice(5,7)));
  assert.equal(at('2026-11-24','reggel').cycle_state,'nappal');
  assert.equal(at('2026-11-25','ejszaka').location_id,'duty');
  assert.equal(at('2026-11-27','ejszaka').privacy,'secret');
  assert.equal(at('2026-11-28','reggel').cycle_state,'nappal','repeats every 4 days');
  assert.equal(at('2026-11-23','delutan').location_id,'friends','works before the start day too');
  // An empty day part of the cycle falls back to the weekly grid (Sunday 2026-11-29 afternoon, state éjszaka).
  assert.equal(at('2026-11-29','delutan').activity,'Vasárnapi cella');
  // Saving the weekly grid keeps the cycle; undo of the cycle brings back the plain week.
  s.save('m',{grid:{'1|este':{location_id:'ward',activity:'Hétfő este'}}});
  assert.equal(s.get('m').cycle.states.length,4);
  assert.throws(()=>s.setCycle('m',{cycle:{start:'2026-11-24',states:[{name:'x',cells:{reggel:cell('nincs','?')}},{name:'y',cells:{}}]}}),/nem létező/);
  assert.throws(()=>s.setCycle('m',{cycle:{start:'holnap',states:[]}}),/kezdőnap/);
  s.setCycle('m',{cycle:null});assert.equal(s.get('m').cycle,undefined);
  s.undo('m');assert.equal(s.get('m').cycle.states[3].name,'szabad');
});
