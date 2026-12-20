import {tracks} from '../app/public/map-paths.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {photoExits,streetCast,photoFrame,streetMark,standingSprite,streetPhoto,cornerAvailable,streetLanding,routeIntent} from '../app/public/play-street.js';
import {createStaticAssets} from '../app/static-assets.mjs';
import {fileURLToPath} from 'node:url';

test('photo camera covers wide and tall windows and clamps zoom and edges',()=>{
  assert.deepEqual(photoFrame(400,600,1200,600,1,-999,25),{width:1200,height:600,x:-800,y:0});
  assert.deepEqual(photoFrame(600,300,300,600,9,50,-8000),{width:2400,height:4800,x:0,y:-4500});
});
test('street actors come from the stop and street only, with one actionable copy per meeting',()=>{
  const a={id:'a'},b={id:'b'};
  assert.deepEqual(streetCast({people:[a],inside:[{id:'indoor'}]},{people:[b,a]}),[
    {person:a,near:true},{person:b,near:false}
  ]);
  assert.deepEqual(streetCast(null,null),[]);
});
test('offline rendering modules and scenery are shipped in the versioned Play snapshot',async()=>{
  const assets=await createStaticAssets(fileURLToPath(new URL('../app/public/',import.meta.url)));
  for(const file of [...['pecs','budapest','gardony','balaton','m7','sarbogard','fehervar','countryside'].map(key=>'vista-'+key+'.jpg'),'corner-aerial.jpg','corner-pub.jpg','corner-garage.jpg','corner-street.jpg','play-street.js','map-terrain.js','map-paths.js','three.module.min.js','three.core.min.js'])
    assert.ok(assets.get(file)?.raw.length,file);
  assert.match(assets.get('map-terrain.js',{versioned:true}).raw.toString(),/three\.module\.min\.js\?v=/);
});

test('moving traffic only follows measured roads on matching art',()=>{
  assert.deepEqual(tracks('replacement').paths,[]);
  const {width,paths}=tracks('f2f866d7a26d1aa7'+'0'.repeat(48));
  assert.equal(width,750);
  assert.ok(paths.some(p=>p.kind==='car'));
  assert.deepEqual(tracks('dd95667c4997973c').paths,[]);
  const all=['f2f866d7a26d1aa7','e1f38fc80a76f5a9','f8823d6b5246cb03','4596936f775e1b5d',
    '5d7c991cdad8badf','953523e8e4d01fe9','6020490c8ed06839','eeafd995ba00d108'].flatMap(key=>tracks(key).paths);
  assert.ok(all.some(p=>p.kind==='boat'));
  assert.ok(all.every(p=>['car','boat'].includes(p.kind)),'terrain never invents people');
  assert.ok(all.every(p=>p.points.length>1&&p.points.flat().every(Number.isFinite)));
});

test('the daylight corner requires both public destinations to remain in the village',()=>{
  const town={id:'proposal:9938aa0d03dea83f'},lookup=id=>id===town.id?town:{id,parent_id:town.id};
  assert.ok(cornerAvailable({town,lookup}));
  assert.ok(!cornerAvailable({town,lookup,night:true}));
  assert.ok(!cornerAvailable({town,lookup:id=>({id,parent_id:id})}));
  assert.ok(!cornerAvailable({town,lookup:id=>({...lookup(id),placed:false})}));
  assert.equal(streetPhoto(town.id,false),'/corner-street.jpg');
  assert.equal(streetPhoto(town.id,true),null);
  assert.equal(streetPhoto('elsewhere',false),null);
});
test('walkers follow their own direction and only use their own available standing image',()=>{
  const mark=(progress,direction)=>streetMark({street_walk:{progress,direction}},0,true);
  assert.deepEqual(mark(.25,1),mark(.75,-1));
  assert.ok(mark(1,1).x>mark(0,1).x);
  assert.deepEqual(mark(100,1),mark(1,1));
  assert.equal(standingSprite({}),undefined);
  assert.equal(standingSprite({sprites:[{torso_only:true},{outfit:'room_pose'}]}),undefined);
  assert.equal(standingSprite({sprites:[{id:'other'},{id:'real',expression:'alap',outfit:'dressed'}]}).id,'real');
});


test('a remote street shows the same real walkers without enabling a distant conversation',()=>{
  const walker={id:'walker',street_node_id:'town',location_id:null};
  assert.deepEqual(streetCast({people:[walker],inside:[{id:'indoor'}]},null,false),[{person:walker,near:false}]);
  assert.deepEqual(streetCast({people:[walker]},null,true),[{person:walker,near:true}]);
});
test('only surveyed physical exits become photo hotspots, with direction-only exits still browsable',()=>{
  const nodes={a:{id:'a'},b:{id:'b'},c:{id:'c'},gone:{id:'gone',placed:false}};
  const info={physical_exits:['a','b','c','gone','missing'].map(id=>({id,name:id})),
    room_exits:{a:{x:.4,y:.6},b:{dir:'back'},c:{x:2,y:.5},fake:{x:.2,y:.3}}};
  assert.deepEqual(photoExits(info,id=>nodes[id]),[
    {node:nodes.a,name:'a',mark:{x:.4,y:.6},direction:''},{node:nodes.b,name:'b',mark:null,direction:'↓'},{node:nodes.c,name:'c',mark:null,direction:''}
  ]);
});
test('town views are specific to their map, with no default borrowed street',()=>{
  assert.equal(streetPhoto('draft:53e51bbe-20bc-4864-ba06-1ec506f442c6',false),'/vista-pecs.jpg');
  assert.equal(streetPhoto('a6f77b9a-9f8d-4728-80c2-a04347c29afb',false),'/vista-countryside.jpg');
  assert.equal(streetPhoto('unknown',true),null);
});

test('only a named local route travels, revisiting the current room resumes, remote photos stay previews',()=>{
  const away={exact:false,here:false,direct:false,go:()=>{}};
  assert.equal(routeIntent(true,true,false,away),'travel');
  assert.equal(routeIntent(false,true,false,away),'preview');
  assert.equal(routeIntent(true,false,false,away),'preview');
  assert.equal(routeIntent(true,false,false,{...away,direct:true}),'travel');
  assert.equal(routeIntent(false,false,false,{...away,direct:true}),'preview');
  assert.equal(routeIntent(true,true,false,{...away,here:true,exact:true}),'resume');
  assert.equal(routeIntent(true,true,false,{...away,here:true}),'preview');
  assert.equal(routeIntent(true,true,false,{...away,go:null}),'preview');
});

test('laptop exits return to the street, including a region and an area with only one building',()=>{
  const town={id:'town'},home={id:'house',parent_id:town.id},room={id:'room',parent_id:home.id};
  const area={town,places:[home],lookup:id=>[town,home,room].find(n=>n.id===id)};
  for(const from of [home.id,room.id,null]){
    assert.equal(streetLanding({...area,neighborhood:true},from),'street');
    assert.equal(streetLanding({...area,town:{...town,region:true},neighborhood:true},from),'street');
  }
  assert.equal(streetLanding(area,room.id),'@house');
  assert.equal(streetLanding(area,null),'house');
});

test('laptop photographic approaches are previews even on a reachable route',()=>{
  const arrival={direct:true,go:()=>{}};
  assert.equal(routeIntent(true,true,false,arrival,true),'preview');
  assert.equal(routeIntent(true,true,false,arrival),'travel');
  assert.equal(routeIntent(true,false,false,{...arrival,exact:true},true),'preview');
  assert.equal(routeIntent(true,false,false,{...arrival,exact:true}),'resume');
});

test('the residential approach requires the matching public gate and a visible house',async()=>{
  const {villageLane}=await import('../app/public/play-street.js');
  const town={id:'proposal:9938aa0d03dea83f'};
  const house={id:'4332e020-e62f-4ff7-8c1a-3707c52cfe75',image_id:'f4a3612e-c77b-4fd1-9948-d941e9f9f661'};
  const area={town,lookup:id=>id===town.id?town:{id,parent_id:town.id},places:[house]};
  assert.ok(villageLane(area));
  for(const change of [{placed:false},{archived:true},{image_id:'different'}])
    assert.equal(villageLane({...area,places:[{...house,...change}]}),false);
  assert.equal(villageLane({...area,night:true}),false);
  assert.equal(villageLane({...area,places:[]}),false);
});

test('street directions match their own photograph and disappear on replacement',async()=>{
  const {streetApproaches}=await import('../app/public/play-street.js');
  const town='proposal:9938aa0d03dea83f',image='bebbab0c-f3ee-45cd-b716-5eef3bc1155b';
  assert.equal(streetApproaches(town,false,image).length,2);
  assert.deepEqual(streetApproaches(town,false,'new'),[]);
  assert.deepEqual(streetApproaches('other',false,image),[]);
  assert.equal(streetApproaches('draft:53e51bbe-20bc-4864-ba06-1ec506f442c6',true).length,1);
});

test('leaving the home returns to its own daylight lane only',async()=>{
  const {leavingLaneHome}=await import('../app/public/play-street.js');
  const town='proposal:9938aa0d03dea83f';
  const house={id:'4332e020-e62f-4ff7-8c1a-3707c52cfe75',parent_id:town,image_id:'f4a3612e-c77b-4fd1-9948-d941e9f9f661'};
  const lookup=id=>id===house.id?house:id==='room'?{parent_id:house.id}:null;
  assert.ok(leavingLaneHome('room',town,lookup,false));
  assert.equal(leavingLaneHome('other',town,lookup,false),false);
  assert.equal(leavingLaneHome('room',town,lookup,true),false);
  assert.equal(leavingLaneHome('room','other',lookup,false),false);
});
