import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createDailyPolicy,weatherAt} from '../app/play/daily-life.mjs';
import {dailyRhythm} from '../app/play/daily-rhythm.mjs';
import {streetWalks} from '../app/play/street-walks.mjs';
import {routineStops} from '../app/play/routine-stops.mjs';
import {routineTravel} from '../app/play/routine-travel.mjs';

const day='2026-12-21',minute=60_000,when=(h,m=0)=>new Date(2026,11,21,h,m);
const policy=(options={})=>createDailyPolicy({id:'worker',homeAt:()=> 'home',...options});
const town={id:'town',name:'Székesfehérvár'};
const node=id=>({id,name:id,location_id:id,parent_id:'town'});
const sites=[town,node('home'),node('office'),node('shop')];
const byId=new Map(sites.map(n=>[n.id,n]));
const network={byId,byLocation:byId,townStreet:()=>null,
  plan:(a,b,mode)=>({minutes:({foot:22,car:10,bike:15})[mode],reachable:true})};
const home={location_id:'home'},work={location_id:'office'},shop={location_id:'shop',activity:'Bevásárol.',flexible:true};
function itinerary(choose,policy){
  return routineStops(day,{resolve:at=>choose(at.getHours()),windows:[],allowed:()=>true},
    {network,isWork:e=>e===work,policy});
}

test('overtime can replace shopping with a direct journey from work and never overrides a fixed shopping stop',()=>{
  const choose=(h,stop)=>h<8?home:h<16?work:h<18?stop:home;
  const p=policy({preferences:{overtime:'often',transport:'foot'}});
  const longer={...p,timing:(a,b)=>a.work&&!b.work?35:0};
  const {changes,trips}=itinerary(h=>choose(h,shop),longer);
  const extra=changes.find(x=>x.reason==='overtime'),rest=changes.find(x=>x.reason==='afterWork');
  assert.equal(extra.start,+when(16));assert.equal(extra.end,+when(16,35));
  const trip=trips.find(x=>x.start===extra.end);
  assert.equal(trip.to,'home');assert.equal(trip.end,rest.start);
  assert.equal(rest.end,+when(18));
  assert.equal(routineTravel(extra.end,trip).street_node_id,'town');
  assert.ok(!trips.some(t=>t.to==='shop'||t.from==='shop'));
  for(const fixed of [{...shop,flexible:false},{...shop,privacy:'secret'},{...shop,activity:'Találkozó.'}]){
    const original=itinerary(h=>choose(h,fixed),longer);
    assert.ok(original.trips.some(x=>x.to==='shop'));
  }
});

test('a replaced free period ends on departure, including arrival before the next shift',()=>{
  const plan=itinerary(h=>h<16?home:h<18?shop:work,policy({state:{budget:10},preferences:{pace:'early',transport:'foot'}}));
  const commute=plan.trips.find(t=>t.to==='office'&&t.boundary===+when(18));
  const early=plan.changes.find(c=>c.reason==='early');
  assert.ok(commute.end<+when(18));
  assert.equal(plan.changes.find(c=>c.reason==='budget').end,commute.start);
  assert.equal(early.start,commute.end);assert.equal(early.end,+when(18));
  assert.ok(!plan.changes.some(c=>c.location_id==='home'&&c.end>commute.start));
});

test('commuting choices respect actual routes, budget, rain and areas restricted to pedestrians',()=>{
  const city={town,outside:{street_node_id:'town'}};
  const village={town:{id:'2',name:'Káloz'},outside:{street_node_id:'2'}};
  const dates=Array.from({length:15},(_,i)=>when(8,i*1440));
  const dry=dates.find(d=>!weatherAt(d).rain),wet=dates.find(d=>weatherAt(d).rain);
  const mode=(transport,at=dry,x=city,o={})=>policy({preferences:{transport},...o}).mode(x,x,+at);
  for(const transport of ['foot','car','bus','bike'])assert.equal(mode(transport),transport);
  assert.equal(mode('car',dry,village),'foot');
  assert.notEqual(mode('bike',wet),'bike');
  assert.notEqual(mode('auto',wet),'car');
  assert.equal(mode('auto',wet,city,{hasCar:true}),'car');
  assert.notEqual(mode('auto',wet,city,{hasCar:true,state:{budget:8}}),'car');
  const trip=transport=>itinerary(h=>h<8?home:h<16?work:home,policy({preferences:{transport}})).trips.find(x=>x.to==='office');
  const car=trip('car'),walk=trip('foot'),bus=trip('bus');
  assert.ok(car.start>bus.start&&bus.start>walk.start);
  for(const t of [car,bus]){
    assert.ok(routineTravel(t.start,t).street_walk);
    assert.equal(routineTravel((t.start+t.end)/2,t).street_walk,null);
    assert.ok(routineTravel(t.end-minute,t).street_walk);
  }
  const walks=weather=>Array.from({length:120},(_,i)=>streetWalks(when(10,i),day,[{id:'one',type:'walk'}],{weather}).length).reduce((a,b)=>a+b);
  assert.equal(walks(weatherAt(wet)),10);assert.equal(walks({rain:false}),30);
});

test('a long night alters the next morning, while protected appointments and preparations remain fixed',()=>{
  const state={lateMinutes:230},homeAt=(h,m,state)=>dailyRhythm({id:'worker',role:'home',at:when(h,m),state});
  assert.equal(homeAt(7,10,state).kind,'sleep');assert.notEqual(homeAt(7,10,{}).kind,'sleep');
  assert.equal(homeAt(16,15,state).kind,'sleep');
  assert.equal(dailyRhythm({id:'worker',role:'home',at:when(16,15),state,activity:'Találkozó.'}),null);
  const delayed=policy({state}),target={work:true,time:+when(8)};
  assert.ok(delayed.timing({work:false},target)>0);
  assert.equal(delayed.timing({work:false,short_visit:true},target),0);
  assert.equal(delayed.timing({work:false,locked:true},target),0);
  const workAt=stress=>dailyRhythm({id:'worker',role:'work',at:when(10,5),state:{stress}}).text;
  assert.notEqual(workAt(15),workAt(90));
  assert.equal(homeAt(10,5,{hunger:90}).kind,'meal');
  assert.equal(homeAt(10,5,{socialNeed:90}).kind,'phone');
});
