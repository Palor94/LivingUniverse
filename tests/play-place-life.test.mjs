import test from 'node:test';
import assert from 'node:assert/strict';
import {district} from '../app/district-paths.mjs';
import {detourConflict,dropInAllowed,placeLife} from '../app/play/place-life.mjs';
import {kindOf} from '../app/place-network.mjs';
import {soloActivitiesAt} from '../app/play/solo-activities.mjs';
import {cleanRoomCalibration} from '../app/room-calibration.mjs';
import {placeCast} from '../app/public/sprite-plan.js';

test('photo-specific floor limits keep a group between office chairs',()=>{
  const floor=[[.5,.92,.82]],walkable=[[.315,.67,.81,.97]];
  const clean=cleanRoomCalibration({floor,walkable});
  assert.throws(()=>cleanRoomCalibration({floor,walkable:[[.7,.3,.2,.9]]}));
  for(let n=2;n<=5;n++){
    const actors=Array.from({length:n},(_,i)=>({id:String(i),aspect:.38+i*.02,
      placement:{kind:'stand',x:.5,top:.1,foot:.92}}));
    const cast=placeCast(actors,floor,1672,941,'fixture',clean.walkable);
    assert.equal(cast.length,n);
    assert.ok(cast.every(a=>a.x>=.315&&a.x<=.67&&a.foot>=.81&&a.foot<=.97));
  }
});

const profile={description:'A környék kisboltja.',category:'Élelmiszerbolt',access:'public',
  hours:[null,...Array(5).fill([360,1200]),[420,900]]};
test('opening times use local calendar days and cover the entire spontaneous visit',()=>{
  const at=(d,h,m=0)=>new Date(2026,11,d,h,m);
  assert.equal(dropInAllowed(profile,at(19,6,59)),false);
  assert.equal(dropInAllowed(profile,at(19,7)),true);
  assert.equal(dropInAllowed(profile,at(19,14),at(19,15)),true);
  assert.equal(dropInAllowed(profile,at(19,14),at(19,15,1)),false);
  assert.equal(dropInAllowed(profile,at(20,12)),false);
  assert.equal(dropInAllowed({...profile,access:'staff'},at(21,8)),false);
  assert.equal(dropInAllowed(null,at(21,8)),true);
  assert.deepEqual(placeLife({...profile,internal:'excluded'},at(21,8)),
    {description:profile.description,category:profile.category,open:true,hours:'06:00–20:00'});
});

test('a commuter and a hiker cannot drift into a secluded residential neighbourhood',()=>{
  const byId=new Map(),byLocation=new Map(),tree={byId,byLocation};
  const add=(id,parent_id=null)=>{
    const node={id,parent_id,location_id:id+'-loc',kind:'place'};
    byId.set(id,node);byLocation.set(node.location_id,node);return node;
  };
  add('village');add('city');add(district.junction,'village');
  const yard=add(district.yard,district.junction),home=add('home',district.junction),
    forest=add('forest','village'),train=add('train'),office=add('office','city'),shop=add('shop','village');
  const check=(from,node,linked=[],options={})=>detourConflict({
    tree,node,usual:from?.location_id,links:()=>linked,...options});
  for(const from of [train,office,forest,undefined])
    assert.equal(check(from,yard,[forest]),'district_without_local_link');
  assert.equal(check(home,yard),null);
  assert.equal(check(forest,yard,[home]),null);
  assert.equal(check(office,yard,[],{planned:true,reason:'Meghívást kapott.'}),null);
  assert.equal(check(office,shop),'other_town_without_local_link');
  assert.equal(check(forest,yard,[],{nearbyMeeting:true}),'district_without_local_link');
  assert.equal(check(forest,shop),null);
  assert.equal(check(office,shop,[home],{planned:true}),null);
});

test('a shop near a clinic is not a workplace in the hospital',()=>{
  const shop={name:'Klinika melletti élelmiszerbolt',id:'s',location_id:'shop',kind:'place'};
  const ids=soloActivitiesAt([shop],'reggel',[]).map(a=>a.id);
  assert.ok(ids.includes('bevasarlas'));
  assert.ok(!ids.includes('munka'));
});

test('venue names identify the right local activities and separate staff rooms',()=>{
  for(const [name,kind,action] of [['Központi közért','shop','bevasarlas'],['Városi konditerem','leisure','edzes'],
      ['Műszaki campus','public','olvasas'],['Gesztenyés sétány','leisure','seta'],['Lánc & Kávé','work','kave'],
      ['Klinikai pihenő','room'],['Logisztikai udvar','work']]){
    const node={id:'n',location_id:'l',name,kind:'place',placed:true};
    assert.equal(kindOf(node),kind);
    if(action)assert.ok(soloActivitiesAt([node],'delutan',[]).some(a=>a.id===action),name);
  }
});
