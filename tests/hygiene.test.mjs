import {test} from 'node:test';
import assert from 'node:assert/strict';
import {hygieneAt,outdoorShowerWeather} from '../app/play/hygiene.mjs';

test('bathroom visits are short, private, respect work, and may use the garden in fair weather',()=>{
  const days=Object.fromEntries(Array.from({length:7},(_,d)=>[d,[1210,1090]]));
  const p={bath:{days,duration:20,location_id:'bath',warm_location_id:'garden',activity:'Mosakszik.'},toilet:{days:Object.fromEntries(Array.from({length:7},(_,d)=>[d,455]))},work_sites:['work']};
  const at=new Date('2026-07-08T20:10:00');
  assert.equal(hygieneAt(p,at,()=>({location_id:'home'})).location_id,outdoorShowerWeather(at)?'garden':'bath');
  assert.equal(hygieneAt(p,at,()=>({location_id:'work'})),null);
  const evening=d=>({location_id:d.getHours()===20?'bar':'home'});
  const out=loc=>loc==='bar';
  assert.equal(hygieneAt(p,at,evening,out),null);
  assert.equal(hygieneAt(p,new Date('2026-07-08T18:10:00'),evening,out).hygiene,true);
  assert.equal(hygieneAt(p,new Date('2026-07-08T07:35:00'),()=>({location_id:'home'})).location_id,null);
});

test('shift shower uses one tray in sequential windows and respects emergency switch',()=>{
  const base=at=>({location_id:at.getHours()<18?'work':'home'});
  const shift={sites:['work'],locker_id:'locker',shower_id:'shower',offset:0,duration:15};
  assert.equal(hygieneAt({shift},new Date('2026-11-25T18:00:00'),base).location_id,'locker');
  assert.equal(hygieneAt({shift},new Date('2026-11-25T18:05:00'),base).location_id,'shower');
  assert.equal(hygieneAt({shift},new Date('2026-11-25T18:20:00'),base),null);
  assert.equal(hygieneAt({emergency:{...shift,enabled:false}},new Date('2026-11-25T18:05:00'),base),null);
  assert.equal(hygieneAt({emergency:{...shift,enabled:true}},new Date('2026-11-25T18:05:00'),base).location_id,'shower');
});
