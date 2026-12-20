import {test} from 'node:test';
import assert from 'node:assert/strict';
import {updateMotion,motionView} from '../app/play/scene-motion.mjs';
import {closeupFrame} from '../app/public/play-scene.js';

const cast=[{id:'p',name:'Palor'},{id:'a',name:'Teszt Ábel'},{id:'b',name:'Teszt Bálint'}];
function scene(id,text,people=cast.slice(0,2)){
  const motion=updateMotion(null,{cast:people,playerId:'p',turnId:'PRIVATE',lines:[{id,text}]});
  return {player_id:'p',cast:people,...motionView(motion,people)};
}
const pair={width:1024,height:460,imageWidth:400,imageHeight:1200,figureIds:['a']};
test('only visible directions and active targets reach the closeup',()=>{
  const state=scene('a','*Közelebb lépek. Feléd fordulok. A szemedbe nézek.*');
  const [p]=state.spatial;
  assert.equal(p.distance,'közel');
  assert.equal(p.orientation,'szemben');
  assert.equal(p.to,'p');
  assert.equal(p.gaze_id,'p');
  assert.equal(p.gaze,'szemébe néz');
  assert.doesNotMatch(JSON.stringify(state),/PRIVATE|tracked|quote|Közelebb lépek/);
  const hidden=motionView({spatial:{a:{to:'absent',orientation:'szemben',gaze_id:'absent',gaze:'felé néz'}}},cast);
  assert.deepEqual(hidden.spatial,[]);
});
test('an approach and withdrawal by either man affect framing, without treating a question as motion',()=>{
  const idle=closeupFrame(pair);
  for(const id of ['a','p']){
    const show=text=>closeupFrame({...pair,scene:scene(id,text)});
    assert.ok(show('*Közelebb lépek.*').width>idle.width);
    assert.ok(show('*Hátralépek.*').width<idle.width);
    assert.deepEqual(show('Közelebb lépjek?'),idle);
  }
  assert.deepEqual(closeupFrame({...pair,scene:{spatial:[{id:'a',text:'közel'}]}}),idle);
});
test('in a group only the actor with a visible addressee shifts, within his column after resizing',()=>{
  const gaze=scene('a','*Bálintra nézek.*',cast);
  for(const width of [320,750,1280])for(const height of [143,480,780])for(const figureIds of [['a','b'],['b','a']]){
    const opt={...pair,width,height,figureIds,count:2,index:figureIds.indexOf('a')};
    const idle=closeupFrame(opt),after=closeupFrame({...opt,scene:gaze});
    assert.ok(opt.index?after.x<idle.x:after.x>idle.x);
    assert.ok(after.x-after.width/2>=opt.index*width/2);
    assert.ok(after.x+after.width/2<=(opt.index+1)*width/2);
    assert.ok(after.y>=0&&after.y<height);
    assert.ok(Math.abs(after.width/after.height-1/3)<1e-8);
    const other={...opt,index:1-opt.index};
    assert.deepEqual(closeupFrame({...other,scene:gaze}),closeupFrame(other));
  }
  assert.deepEqual(closeupFrame({...pair,scene:gaze}),closeupFrame(pair));
});
test('a change in direction does not flip an asset, and lying poses and undecoded images retain their frame',()=>{
  const far=scene('a','*Hátralépek.*');
  const away=scene('a','*Elfordulok.*');
  assert.ok(closeupFrame({...pair,scene:away}).width<closeupFrame(pair).width);
  for(const options of [{imageWidth:1200,imageHeight:650,portrait:true},{imageWidth:0,imageHeight:0}]){
    const normal={...pair,...options};
    assert.deepEqual(closeupFrame({...normal,scene:far}),closeupFrame(normal));
  }
});
