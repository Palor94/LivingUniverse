import test from 'node:test';
import assert from 'node:assert/strict';
import {dormCamera,dormGesture,syncAtmosphere} from '../app/public/play-atmosphere.js';
import {projectRoomPose,roomFigures} from '../app/public/play-scene.js';

const jiwan='fc62d28f-1506-4d37-9796-b0c90ea5f227',kornel='170264f0-7da7-4d9a-acbd-d3dfc13bdbdf';
const place={node:{location_id:'9f11844a-8bf2-4458-aed9-c19b66cbda2b'}};
const frame={W:1440,H:810,iw:1600,ih:900,dx:0,dy:0,s:.9};
const room={dorm:true,photoScale:true,floor:[[.46,.864,.716],[.62,.832,.68],[.365,.926,.735],[.69,.955,.738]]};
const people=[{id:jiwan},{id:kornel}];
const desk={width:420,height:680,placement:{x:.69,y:.21,width:.191}};
const camera={room,place,people,poseFor:p=>p.id===kornel?desk:null};

test('a visual approach preserves the shared projection of the desk, floor and figures',()=>{
  const approach=dormCamera(frame,{...camera,approach:kornel});
  const talk=dormCamera(frame,{...camera,talking:true,speaker:kornel});
  assert.ok(approach.zoom>1&&talk.zoom>approach.zoom);
  const fit=f=>projectRoomPose(f,desk.placement,desk);
  const feet=f=>roomFigures(f,room,[jiwan,kornel]).get(jiwan);
  for(const shot of [approach,talk]){
    for(const project of [fit,feet]){
      const {x,y}=project(frame);
      assert.ok(Math.abs(project(shot).x-(x*shot.zoom+shot.offsetX))<1e-6);
      assert.ok(Math.abs(project(shot).y-(y*shot.zoom+shot.offsetY))<1e-6);
    }
    assert.ok(shot.dx<=0&&shot.dx+shot.iw*shot.s>=shot.W);
    assert.ok(shot.dy<=0&&shot.dy+shot.ih*shot.s>=shot.H);
  }
});

test('both desks stay visible during a group conversation',()=>{
  const leftDesk={width:460,height:580,placement:{x:.17,y:.39,width:.179}};
  const shot=dormCamera(frame,{...camera,poseFor:p=>p.id===jiwan?leftDesk:desk,talking:true,speaker:jiwan});
  assert.ok(shot.zoom>1.10);
  for(const item of [leftDesk,desk]){
    const b=projectRoomPose(shot,item.placement,item);
    assert.ok(b.x-b.width/2>0&&b.x+b.width/2<shot.W);
    assert.ok(b.y>0&&b.y+b.height*.75<shot.H*.81);
  }
});

test('camera yields to authored scenes, other rooms, uncalibrated replacements, absent speakers and the wide shot',()=>{
  for(const overrides of [{approach:undefined},{place:{node:{location_id:'elsewhere'}}},{approach:'guest'},
    {room:{...room,dorm:false}},{people:[people[0]]},{poseFor:()=>({...desk,placement:{...desk.placement,scene:true}})}]){
    assert.equal(dormCamera(frame,{...camera,approach:kornel,...overrides}),null);
  }
});

test('idle gestures stay attached to the visible actor and his exact dressed base',()=>{
  const base={id:'base',expression:'alap',outfit:'dressed'};
  const smile={id:'smile',expression:'mosoly',outfit:'dressed'};
  const glasses={id:'glasses',expression:'szemuveg-igazitas',outfit:'room_pose'};
  const person={id:jiwan,sprites:[base,smile],room_poses:[glasses]};
  assert.equal(dormGesture(person,'base'),smile);
  assert.equal(dormGesture({...person,id:kornel},'base'),glasses);
  for(const id of ['sleeping','shirtless','desk','smile',undefined])assert.equal(dormGesture(person,id),null);
  for(const invalid of [{character_id:kornel},{stale:true},{face_only:true},{outfit:'nude'},{missing:true},{rejected:true}]){
    assert.equal(dormGesture({...person,sprites:[base,{...smile,...invalid}]},'base'),null);
  }
  assert.equal(dormGesture({...person,activity:'Az ágyán alszik.'},'base'),null);
  assert.equal(dormGesture({...person,id:'guest'},'base'),null);
});

test('phase follows the room clock with motion off, clearing in the editor and on exit',()=>{
  let slot;
  const vn={dataset:{},classList:{contains:s=>s==='vn-sky-'+slot}};
  const stage={closest:()=>vn,ownerDocument:{defaultView:{matchMedia:()=>({matches:true})}}};
  for(const [index,phase] of ['day','day','evening','night'].entries()){
    slot=index;
    syncAtmosphere(stage,{place,room,people});
    assert.equal(vn.dataset.dormLight,phase);
  }
  syncAtmosphere(stage,{place,room,people,skip:true});
  assert.equal(vn.dataset.dormLight,undefined);
  syncAtmosphere(stage,{place,room,people});
  syncAtmosphere(stage,{place,people,room:{...room,dorm:false}});
  assert.equal(vn.dataset.dormLight,undefined);
  syncAtmosphere(stage,{place,room,people});
  syncAtmosphere(stage,{place:null});
  assert.equal(vn.dataset.dormLight,undefined);
});

const featured={location_id:'home',image_id:'background',image_sha256:'fingerprint',floor:[.65,.91,.72],owner:'owner',gesture:'nevet'};
const home={node:{location_id:'home'},image_id:'background',image_sha256:'fingerprint',room_scene:featured};
const homeRoom={floor:[featured.floor],photoScale:true,featured};

test('a featured room follows its owner on the matching photo only',()=>{
  const people=[{id:'owner'},{id:'guest'}];
  const input={room:homeRoom,place:home,people,poseFor:()=>null,approach:'owner'};
  const approach=dormCamera(frame,input);
  assert.ok(approach.zoom>1.02);
  const at=f=>roomFigures(f,homeRoom,['owner','guest']).get('owner');
  assert.equal(at(approach).x,at(frame).x*approach.zoom+approach.offsetX);
  assert.equal(at(approach).y,at(frame).y*approach.zoom+approach.offsetY);
  assert.ok(dormCamera(frame,{...input,talking:true,speaker:'owner'}).zoom>approach.zoom);
  for(const overrides of [{approach:'guest'},{talking:true,speaker:'guest'},{people:[people[1]]},{room:{...homeRoom,featured:null}},
    ...[{node:{location_id:'elsewhere'}},{image_id:'other'},{image_sha256:'new'},{image_busy:true},{room_scene:null}].map(p=>({place:{...home,...p}}))]){
    assert.equal(dormCamera(frame,{...input,...overrides}),null);
  }
});

test('featured gestures use the visible base and an available full-body take from the very same outfit',()=>{
  const base={id:'base',expression:'alap',outfit:'dressed'};
  const smile={...base,id:'smile',expression:'mosoly'};
  const bare={...base,id:'bare',outfit:'shirtless'};
  const grin={...bare,id:'grin',expression:'nevet'};
  const halfSmile={...bare,id:'smiling',expression:'mosoly'};
  const person={id:'owner',sprites:[base,smile],sprites_shirtless:[bare,halfSmile,grin]};
  assert.equal(dormGesture(person,'bare',featured),grin);
  assert.equal(dormGesture(person,'base',featured),smile);
  assert.equal(dormGesture({...person,id:'guest'},'bare',featured),null);
  for(const state of [{activity:'Az ágyon fekszik.'},{activity:'A széken ül.'},{posture:'sleep'},{posture:'seated'},
    {posture:'lying'},{routine_pose:{state:'standing',expression:'work'}}]){
    assert.equal(dormGesture({...person,...state},'bare',featured),null);
  }
  for(const id of ['grin','smile','work','seat',undefined])assert.equal(dormGesture(person,id,featured),null);
  for(const change of [{character_id:'guest'},{outfit:'dressed'},{scope:'face'},{stale:true},{use_allowed:false},{torso_only:true},{width:0}]){
    assert.equal(dormGesture({...person,sprites_shirtless:[bare,{...grin,...change}]},'bare',featured),null);
  }
});

test('a guest, an active conversation and reduced motion never start idle gestures or an approach',()=>{
  const vn={dataset:{},classList:{contains:()=>false}};
  let reduced=false,listener;
  const stage={
    closest:()=>vn,
    ownerDocument:{defaultView:{matchMedia:()=>({matches:reduced})}},
    addEventListener(type,fn,{signal}){if(type==='pointerover')listener=signal;}
  };
  const input={place:home,room:homeRoom,people:[{id:'owner'}]};
  try{
    for(const override of [{people:[{id:'guest'}]},{talking:true},{close:true},{skip:true}]){
      syncAtmosphere(stage,{...input,...override});
      assert.equal(listener,undefined);
    }
    reduced=true;
    syncAtmosphere(stage,input);
    assert.equal(listener,undefined);
    assert.equal(vn.dataset.dormLight,'day');
    reduced=false;
    syncAtmosphere(stage,input);
    assert.equal(listener.aborted,false);
    syncAtmosphere(stage,{...input,talking:true});
    assert.equal(listener.aborted,true);
    syncAtmosphere(stage,input);
    assert.equal(listener.aborted,false);
    syncAtmosphere(stage,{...input,place:{...home,image_id:'changed'}});
    assert.equal(listener.aborted,true);
    assert.equal(vn.dataset.dormLight,undefined);
  }finally{syncAtmosphere(stage,{place:null});}
});
