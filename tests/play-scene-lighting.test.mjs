import {test} from 'node:test';
import assert from 'node:assert/strict';
import {furnitureConflict,keepsRoomPose,needsSeatedPortrait,projectRoomPose,roomConversationCamera,roomFigures,roomPoseSprite} from '../app/public/play-scene.js';
import {lightMap,lightAt,lightStage} from '../app/public/play-lighting.js';

const actor={id:'a',height_cm:175},other={id:'b',height_cm:183};
const lines=text=>({status:'open',channel:'in_person',mode:'group',participants:[actor,other],
  lines:text.map(([id,text],index)=>({speaker:'character',speaker_id:id,created_at:index+1,text}))});
const seated={width:400,height:670,expression:'ulo-kanape',placement:{x:.16,y:.32,width:.17,kind:'sofa'}};
const resting={width:700,height:260,expression:'fekvo-pihenes',placement:{x:.55,y:.54,width:.33,kind:'bedrest'}};
const room={floor:[[.28,.88,.69],[.68,.9,.71]],photoScale:true};
const poseFor=p=>p.id==='a'?seated:resting;

test('a saved standing pose cannot put a man on a sofa or a bed',()=>{
  const person={...actor,activity:'Leül a kanapéra.',room_poses:[{expression:'allo-kert',width:200,height:500}]};
  const mark={...seated.placement,expression:'allo-kert'};
  assert.equal(furnitureConflict(mark),true);
  assert.equal(furnitureConflict({...mark,kind:'bedrest'}),true);
  assert.equal(furnitureConflict({...mark,expression:seated.expression}),false);
  assert.equal(furnitureConflict({...mark,expression:'custom-pair'}),false);
  const place={...room,actorPoses:{a:mark}};
  assert.equal(roomPoseSprite(person,null,place,null),null);
  assert.equal(needsSeatedPortrait(person,null,place),true);
});

test('a missing seat uses a portrait only for the actor in question, until he moves',()=>{
  assert.equal(keepsRoomPose(seated),true);
  assert.equal(keepsRoomPose(resting),true);
  assert.equal(keepsRoomPose({expression:'allo-kert',placement:{kind:'garden'}}),false);
  assert.equal(keepsRoomPose({...resting,placement:{scene:true}}),false);
  const first=['a','*Leülök a padra.*'];
  assert.equal(needsSeatedPortrait(actor,lines([first]),room),true);
  assert.equal(needsSeatedPortrait({...actor,posture:'sleep'},null,room),true);
  assert.equal(needsSeatedPortrait(actor,lines([first,['b','*Felállok.*']]),room),true);
  assert.equal(needsSeatedPortrait(actor,lines([first,['a','*Felállok.*']]),room),false);
  assert.equal(needsSeatedPortrait(other,lines([first]),room),false);
  assert.equal(needsSeatedPortrait(actor,{...lines([first]),moved_at:2},room),false);
  for(const sentence of ['*Nem ülök le.*','Leülök.','*Talán lefekszem.*','*Leülök?*','*Palor leül.*'])
    assert.equal(needsSeatedPortrait(actor,lines([['a',sentence]]),room),false,sentence);
});

function frame(W,H){
  const iw=1500,ih=900,s=Math.max(W/iw,H/ih);
  return {W,H,s,iw,ih,dx:(W-iw*s)/2,dy:(H-ih*s)/2};
}

test('the conversation camera holds the same seat and bed when the speaker or window size changes',()=>{
  for(const [w,h] of [[1366,690],[960,580],[630,780]]){
    const f=frame(w,h);
    const camera=roomConversationCamera(f,room,[actor,other],poseFor,135);
    const swapped=roomConversationCamera(f,room,[other,actor],poseFor,135);
    assert.deepEqual(camera,swapped);
    for(const sprite of [seated,resting]){
      const box=projectRoomPose(camera,sprite.placement,sprite);
      assert.ok(box.x-box.width/2>=0&&box.x+box.width/2<=w);
      assert.ok(box.y>=0&&box.y+box.height<=h-135);
      const source=projectRoomPose(f,sprite.placement,sprite);
      assert.ok(Math.abs(box.x-(source.x*camera.zoom+camera.offsetX))<1e-6);
      assert.ok(Math.abs(box.y-(source.y*camera.zoom+camera.offsetY))<1e-6);
    }
    assert.equal(roomConversationCamera(f,room,[actor],()=>null,55),null);
    assert.equal(roomConversationCamera(f,{...room,gardony:true},[actor],poseFor,55),null);
    assert.equal(roomConversationCamera(f,room,[actor],()=>({...seated,placement:{scene:true}}),55),null);
  }
});

test('a standing listener follows the same camera as the seated man',()=>{
  const f=frame(1366,690),ids=['a','b'];
  const initial=roomFigures(f,room,ids,new Map([[actor.id,175],[other.id,183]])).get('b');
  const camera=roomConversationCamera(f,room,[actor,other],p=>p.id==='a'?seated:null,120);
  const next=roomFigures(camera,room,ids).get('b');
  assert.ok(Math.abs(initial.x*camera.zoom+camera.offsetX-next.x)<1e-6);
  assert.ok(Math.abs(initial.y*camera.zoom+camera.offsetY-next.y)<1e-6);
  assert.ok(Math.abs(initial.height*camera.zoom-next.height)<1e-6);
});

test('the light falls locally, keeps contrast bounded and casts shadows away from the bright side',()=>{
  const pixels=new Uint8ClampedArray(16*8*4);
  for(let i=0;i<16*8;i++)pixels.set(i%16<8?[240,162,100,255]:[23,55,126,255],i*4);
  const before=pixels.slice(),map=lightMap(pixels,16,8),left=lightAt(map,.2,.5),right=lightAt(map,.8,.5);
  assert.deepEqual(before,pixels);
  assert.ok(left.brightness>right.brightness);
  assert.ok(left.direction>0&&right.direction>0);
  assert.ok(left.tint>right.tint&&left.cool===false&&right.cool===true);
  for(const v of [left,right])assert.ok(v.brightness>=.84&&v.brightness<=1.08&&v.saturation>=.92&&v.saturation<=1.03);
  assert.equal(lightMap(new Uint8ClampedArray(16),2,2),null);
  assert.equal(lightAt(null,.1,.9),null);
});

test('an unreadable backdrop can never block a figure, stale grading is cleared, repeated fits share a frame',()=>{
  let draws=0,frames=[];
  const removed=[];
  const figure={dataset:{light:'warm',contact:'floor'},style:{removeProperty:k=>removed.push(k)},removeAttribute(k){assert.equal(k,'data-light');delete this.dataset.light;}};
  const image={src:'synthetic',naturalWidth:15,complete:true,classList:{contains:()=>false},
    ownerDocument:{createElement:()=>({getContext:()=>({drawImage(){draws++;throw Error('offline');}})})}};
  const stage={ownerDocument:{defaultView:{requestAnimationFrame:fn=>frames.push(fn)}},isConnected:true,
    closest:()=>({querySelector:()=>image}),querySelectorAll:()=>[figure]};
  lightStage(stage);lightStage(stage);assert.equal(frames.length,1);frames.shift()();
  assert.equal(figure.dataset.light,undefined);
  assert.equal(figure.dataset.contact,undefined);
  assert.ok(removed.includes('--lu-grade'));
  lightStage(stage);frames.shift()();assert.equal(draws,1);
  image.src='another';lightStage(stage,{skip:true});frames.shift()();assert.equal(draws,1);
  lightStage(stage);frames.shift()();assert.equal(draws,2);
});
