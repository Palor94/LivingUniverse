import {test} from 'node:test';
import assert from 'node:assert/strict';
import {meetingArrival,physicalRoute} from '../app/public/play-arrival.js';
import {walkerLayout} from '../app/public/play-walk.js';
import {nearest,villageGround} from '../app/public/play-walk-path.js';

test('all Play layouts request a physical route once Palor has an origin',()=>{
  assert.equal(physicalRoute({node_id:'cafe'}),true);
  assert.equal(physicalRoute({node_id:'cafe'},true),false);
  assert.equal(physicalRoute({}),false);
});

test('accepted slot estimates include the last minute, midnight and the 06:00 day boundary',()=>{
  const day='2026-12-10',clock={time:'11:21',day},morning={world_day:day,start_hour:6,end_hour:12,status:'accepted'};
  assert.equal(meetingArrival(clock,morning,38).late,false);
  assert.equal(meetingArrival(clock,morning,39).late,true);
  assert.match(meetingArrival(clock,morning,40).draft,/12:01/);
  for(const a of [{status:'invited'},{met_at:'done'},{status:'declined'}])assert.equal(meetingArrival(clock,{...morning,...a},39),null);
  assert.equal(meetingArrival(clock,morning,null),null);
  const night={...morning,start_hour:22,end_hour:30};
  assert.equal(meetingArrival({...clock,time:'23:55'},night,25).time,'00:20');
  assert.equal(meetingArrival({...clock,time:'05:20'},night,40).late,true);
  assert.equal(meetingArrival({...clock,time:'05:20'},night,39).late,false);
  assert.equal(meetingArrival({...clock,time:'05:20'},morning,20),null);
});

test('walkers keep their known heights and movement direction, pause in pairs and separate on departure',()=>{
  const a={id:'a',height_cm:172,street_walk:{direction:1,progress:.1}};
  const b={id:'b',height_cm:194,street_walk:{direction:-1,progress:.1}};
  const start=walkerLayout([a,b]);
  assert.deepEqual(start.map(p=>p.height),[1.72,1.94]);
  a.street_walk.progress=b.street_walk.progress=.45;
  const end=walkerLayout([a,b]);
  assert.ok(end[0].at[0]>start[0].at[0]&&end[1].at[0]<start[1].at[0]);
  a.street_walk.partner_id='b';b.street_walk.partner_id='a';
  const pair=walkerLayout([a,b]);assert.equal(pair[0].partner,'b');
  assert.ok(Math.abs(pair[0].at[0]-pair[1].at[0])<1.5);
  for(const p of [...start,...end,...pair])assert.deepEqual(nearest(villageGround,p.at),p.at);
  assert.equal(walkerLayout([a])[0].partner,undefined);
  const crowd=[a,b,...Array.from({length:14},(_,i)=>({id:String(i),street_walk:i>4?{progress:.5}:null}))];
  const layout=walkerLayout(crowd);
  assert.deepEqual(layout,walkerLayout([...crowd].reverse()).reverse());
  for(const [i,p] of layout.entries()){
    assert.deepEqual(nearest(villageGround,p.at),p.at);
    for(const q of layout.slice(0,i))assert.ok(Math.hypot(p.at[0]-q.at[0],p.at[1]-q.at[1])>=1);
  }
});
