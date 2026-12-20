import test from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {createStaticAssets} from '../app/static-assets.mjs';
import {gardenRoute,clear,nearest,slide,route,distance,villageGround as ground,villageBends as bends} from '../app/public/play-walk-path.js';
import {houseDoor,houseSight,houseWidth,buildHouse} from '../app/public/play-walk-house.js';
import {junctionSight,pubDoor,garageDoor} from '../app/public/play-walk-junction.js';
import * as T from '../app/public/vendor/three/three.module.min.js';

const corner=[junctionSight[0],junctionSight[2]],gate=[5-houseSight[2],-18+houseSight[0]];
const door=[10.78,-19.48],pub=[pubDoor[0],pubDoor[1]+1.5],garage=[garageDoor[0],garageDoor[1]+1.65];

test('every photographed entrance can be approached on foot from every other entrance',()=>{
  const stops=[corner,gate,door,pub,garage];
  for(const a of stops)for(const b of stops){
    const path=route(ground,bends,a,b);
    assert.deepEqual(path.at(-1),b);
    let prev=a;
    for(const p of path){assert.ok(clear(ground,prev,p));prev=p;}
  }
  assert.ok(!clear(ground,corner,door));
  assert.ok(distance(door,[5-houseDoor[1],-18+houseDoor[0]])<2);
  assert.equal(houseWidth,18);
});
test('a long step cannot tunnel through a fence, including a diagonal shortcut into the garden',()=>{
  assert.ok(clear(ground,[0,-18],[7,-18]));
  assert.ok(!clear(ground,[0,-19.6],[7,-19.6]));
  assert.ok(!clear(ground,[2,-12],[8,-18]));
  const p=slide(ground,[4,-19.6],[3,0]);
  assert.ok(p[0]<5);
  assert.deepEqual(nearest(ground,[0,-90]),[0,-28]);
  assert.deepEqual(route([[0,1,0,1],[2,3,0,1]],[],[0,0],[3,0]),[]);
});
test('family house has non-flat walls, roof, yard and valid photographic UV coordinates',()=>{
  const group=buildHouse(T,{}),bounds=new T.Box3().setFromObject(group),size=bounds.getSize(new T.Vector3());
  assert.ok(size.x>=17&&size.y>4&&size.z>8);
  group.traverse(obj=>{
    if(!obj.isMesh)return;
    const {position,uv}=obj.geometry.attributes;
    assert.ok(position.count>100&&position.count===uv.count);
    for(let i=0;i<uv.count;i++){
      assert.ok(Number.isFinite(position.getX(i)+position.getY(i)+position.getZ(i)));
      assert.ok(Number.isFinite(uv.getX(i)+uv.getY(i)));
    }
    obj.geometry.dispose();obj.material.map.dispose();obj.material.dispose();
  });
});
test('the offline snapshot includes the walking modules and rewrites their imports',async()=>{
  const files=await createStaticAssets(fileURLToPath(new URL('../app/public/',import.meta.url)));
  for(const part of ['','-house','-junction','-lane','-path','-sky']){
    assert.ok(files.get('play-walk'+part+'.js')?.raw.length);
  }
  assert.match(files.get('play-walk.js',{versioned:true}).raw.toString(),/play-walk-house\.js\?v=/);
  await import('../app/public/play-walk.js');
});

test('the last steps follow the curved paving and pass the gate in both directions',()=>{
  const threshold=[11.96,-19.36];
  for(const [a,b,enter] of [[gate,threshold,true],[threshold,gate,false]]){
    const path=gardenRoute(a,b,enter);
    assert.deepEqual(path.at(-1),b);
    assert.ok(path.length>5);
    let p=a;
    for(const q of path){assert.ok(clear(ground,p,q));p=q;}
  }
});
