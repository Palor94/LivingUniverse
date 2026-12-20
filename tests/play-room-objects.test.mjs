import test from 'node:test';
import assert from 'node:assert/strict';
import {ROOM,JIWAN,KORNEL,CANOPY_LINE,roomObjects,roomChoice,roomProp,panelLeft} from '../app/public/play-room-objects.js';

const box={iw:2000,ih:1200,s:.5,dx:0,dy:0,W:1000,H:600};
const jiwan={id:JIWAN,name:'A'},kornel={id:KORNEL,name:'B'};
function scene(people=[kornel,jiwan],stage='base'){
  return {here:ROOM,place:{node:{id:ROOM,location_id:ROOM},people,room_project:{stage}}};
}
const item=(state,id)=>roomObjects(state,box).find(o=>o.id===id);

test('Project all five details through the room camera and omit anything outside the crop',()=>{
  assert.deepEqual(roomObjects(scene(),box).map(({id,x,y})=>[id,x,y]),[
    ['notebook',302,.511*600],['model',910,306],['lamp',896,198],['left-bed',150,480],['right-bed',900,480]
  ]);
  const zoomed=roomObjects(scene(),{...box,s:1,dx:-500,dy:-300});
  assert.deepEqual(zoomed.map(({id,x,y,detailX})=>[id,x,y,detailX]),[['notebook',104,.511*1200-300,.355]]);
  assert.deepEqual(roomObjects(scene(),null),[]);
});

test('Opening the model fits the popover between the two figures on a laptop',()=>{
  assert.equal(panelLeft(1244,300,1132,[]),808);
  const x=panelLeft(1244,300,1132,[{left:400,right:550},{left:860,right:1030}]);
  assert.ok(x>=550&&x+300<=860);
});

test('Each line stays with its recipient, including when both men are present',()=>{
  const s=scene();
  for(const [id,person] of [['notebook',jiwan],['model',kornel],['left-bed',jiwan],['right-bed',kornel],['lamp',kornel]]){
    const obj=item(s,id);
    assert.ok(obj.lines.length>=2);
    for(const text of obj.lines)assert.deepEqual(roomChoice(s,box,obj,text),{person,text,objectId:id});
    assert.equal(roomChoice(s,box,obj,'Valami más'),null);
  }
});

test('Absent or asleep roommates are never addressed or identified by private data',()=>{
  const s=scene([{id:'visitor',name:'A'},{...jiwan,posture:'sleep'},{...kornel,activity:'Az ágyon alszik.'}]);
  s.place.inside=[jiwan,kornel];
  for(const obj of roomObjects(s,box)){
    assert.deepEqual(obj.lines,[]);
    assert.equal(obj.name,undefined);assert.equal(obj.recipient,undefined);
    assert.ok(obj.detail);
  }
  assert.equal(item(scene([jiwan]),'model').lines.length,0);
  assert.equal(item(scene([kornel]),'notebook').lines.length,0);
  assert.equal(item(scene([jiwan]),'lamp').recipient,JIWAN);
});

test('A changed model offers new lines, rejecting a previously offered change',()=>{
  const s=scene(),model=item(s,'model');
  assert.equal(model.lines[0],CANOPY_LINE);
  assert.equal(model.image,null);
  s.place.room_project={stage:'canopy',url:'/fixture/mock.png'};
  const next=item(s,'model');
  assert.equal(next.image,s.place.room_project.url);
  assert.equal(item(s,'notebook').image,null);
  assert.ok(next.lines.some(line=>line.includes('piros előtető')));
  assert.equal(roomChoice(s,box,model,CANOPY_LINE),null);
  assert.equal(roomChoice(s,box,next,next.lines[0]).person,kornel);
  assert.match(item(scene([],'canopy'),'model').detail,/piros előtető/);
});

test('Selection rechecks travel, talk, drafts, clock changes and recipient availability',()=>{
  const s=scene(),book=item(s,'notebook'),line=book.lines[0];
  for(const changed of [{...s,here:'away'},{...s,blocked:true},{...s,draft:'félkész'},
    {...s,busy:true},{...s,place:{...s.place,image_busy:true}},scene([]),scene([{...jiwan,can_talk:false}]),
    {...s,place:{...s.place,node:{id:ROOM,location_id:'other'}}}]){
    assert.equal(roomChoice(changed,box,book,line),null);
  }
  const lamp=item(s,'lamp');
  assert.equal(roomChoice(scene([jiwan]),box,lamp,lamp.lines[0]),null);
});

function visit(){
  const place={node:{id:'here',location_id:'home'},image_id:'photo',image_sha256:'hash',people:[jiwan,kornel],
    room_scene:{key:'desk',owner:JIWAN,stage:'base',location_id:'home',image_id:'photo',image_sha256:'hash',
      prop:{kind:'map',x:.22,y:.65,width:.06,objectId:'shelf'},
      objects:[
        {id:'desk',x:.38,y:.66,title:'Asztal',detail:'Egy bögre.',lines:['Kávézol?']},
        {id:'shelf',x:.25,y:.6,title:'Polc',detail:'Maradt egy kis hely.',lines:['Ide tegyük a könyvet?'],
          done:{detail:'Könyv a polcon.',lines:['Melyik oldalon tartasz?']}}
      ]}};
  return {here:place.node.id,place};
}

test('A measured scene stays with its own owner even in a crowded room, and never inherits dorm targets',()=>{
  const s=visit(),a=item(s,'shelf');
  assert.deepEqual(roomObjects(s,box).map(o=>o.id),['desk','shelf']);
  assert.equal(a.recipient,JIWAN);
  assert.deepEqual(roomChoice(s,box,a,a.lines[0]),{person:jiwan,text:a.lines[0],objectId:'shelf'});
  const scene=s.place.room_scene;
  for(const key of ['key','owner','location_id','image_id','image_sha256']){
    const changed={...s,place:{...s.place,room_scene:{...scene,[key]:'new'}}};
    assert.equal(roomChoice(changed,box,a,a.lines[0]),null);
  }
  s.place.people=[kornel];
  assert.deepEqual(item(s,'shelf').lines,[]);
  s.place.people=[{...jiwan,activity:'Az alvás mély.'}];
  assert.deepEqual(item(s,'shelf').lines,[]);
  delete s.place.room_scene;
  assert.deepEqual(roomObjects(s,box),[]);
});

test('A next-visit object re-centres the detail on the miniature, retires old suggestions, and is visible in an empty room',()=>{
  const s=visit(),base=item(s,'shelf');
  assert.equal(roomProp(s.place),null);assert.equal(base.prop,null);
  s.place.room_scene.stage='done';
  const next=item(s,'shelf');
  assert.deepEqual([next.x,next.y,next.detailX,next.detailY,next.prop.kind],[250,360,.22,.65,'map']);
  assert.deepEqual(next.lines,['Melyik oldalon tartasz?']);
  assert.equal(item(s,'desk').prop,null);
  assert.equal(roomChoice(s,box,base,base.lines[0]),null);
  s.place.people=[];
  assert.deepEqual(item(s,'shelf').prop,next.prop);
  assert.match(item(s,'shelf').detail,/Könyv/);
  assert.deepEqual(item(s,'shelf').lines,[]);
  s.place.image_sha256='replaced';
  assert.equal(roomProp(s.place),null);
  assert.deepEqual(roomObjects(s,box),[]);
});

test('Only known miniature designs anchored to a measured item and photograph are drawn',()=>{
  const {place}=visit(),scene=place.room_scene;
  scene.stage='done';
  const original=scene.prop;
  for(const property of [{kind:'constructor'},{kind:'other'},{width:0},{width:Infinity},{x:-1},{y:NaN},{objectId:'other'}]){
    scene.prop={...original,...property};
    assert.equal(roomProp(place),null);
  }
  scene.prop={...original,color:'url(example)',angle:Infinity,tilt:'100'};
  const safe=roomProp(place);
  assert.match(safe.color,/^#[0-9a-f]{6}$/u);
  assert.equal(safe.angle,0);assert.equal(safe.tilt,0);
});
