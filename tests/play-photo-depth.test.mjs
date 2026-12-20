import test from 'node:test';
import assert from 'node:assert/strict';
import {hasDepth,photoDepth} from '../app/public/play-photo-depth.js';
import {PerspectiveCamera,Vector3} from '../app/public/vendor/three/three.module.min.js';
import {photoSurface,positionPhotoCamera} from '../app/public/play-photo-camera.js';

const gate='f4a3612e-c77b-4fd1-9948-d941e9f9f661';
const lane='/corner-lane.jpg',street='/corner-street.jpg';

test('the resting perspective projects every depth sample onto its original photo pixel',()=>{
  const cols=13,rows=7;
  for(const aspect of [16/9,3/4]){
    const sample=(u,v)=>photoDepth(gate,u,v);
    const {xyz,uv}=photoSurface(sample,aspect,cols,rows);
    const count=(cols+1)*(rows+1);
    assert.equal(xyz.length,3*count);
    assert.equal(uv.length,2*count);
    for(let i=0;i<count;i++){
      const u=(i%(cols+1))/cols,v=Math.floor(i/(cols+1))/rows;
      const [x,y,z]=xyz.slice(i*3,i*3+3);
      assert.equal(-z,sample(u,v));
      assert.ok(Math.abs(.5+x/(-z*aspect)-u)<1e-12);
      assert.ok(Math.abs(.5-y/-z-v)<1e-12);
      assert.deepEqual(uv.slice(i*2,i*2+2),[u,1-v]);
    }
  }
});

test('photo triangles stay in bounds, face the camera and cover the complete texture once',()=>{
  for(const [cols,rows] of [[1,1],[7,3],[2,11]]){
    const {indices,uv}=photoSurface((u,v)=>photoDepth(street,u,v),1.5,cols,rows);
    assert.equal(indices.length,cols*rows*6);
    assert.ok(indices.every(i=>Number.isInteger(i)&&i>=0&&i<uv.length/2));
    assert.equal(new Set(indices).size,uv.length/2);
    const cells=new Map();
    for(let i=0;i<indices.length;i+=3){
      const [a,b,c]=indices.slice(i,i+3).map(k=>[uv[2*k],uv[2*k+1]]);
      const twiceArea=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
      assert.ok(Math.abs(twiceArea-1/(cols*rows))<1e-12);
      const cell=[0,1].map(k=>Math.min(a[k],b[k],c[k])).join(',');
      if(!cells.has(cell))cells.set(cell,new Set());
      for(const point of [a,b,c])cells.get(cell).add(point.join(','));
    }
    assert.equal(cells.size,cols*rows);
    for(const corners of cells.values())assert.equal(corners.size,4);
  }
});

test('the house wall lies behind both gateposts and the open doorway lies deeper',()=>{
  const wall=photoDepth(gate,.33,.4);
  assert.equal(wall,1);
  for(const x of [.245,.83])assert.ok(photoDepth(gate,x,.62)<wall);
  assert.ok(photoDepth(gate,.41,.45)>wall);
  assert.ok(photoDepth(gate,.5,.78)<photoDepth(gate,.5,.65));
  assert.ok(photoDepth(lane,.435,.65)<photoDepth(lane,.55,.41));
  assert.ok(photoDepth(lane,.626,.44)>photoDepth(lane,.55,.41));
});

test('the junction looks past the pub and garage and the approach follows a perspective plane',()=>{
  const road=photoDepth(street,.46,.43);
  assert.ok(road>photoDepth(street,.14,.43));
  assert.ok(road>photoDepth(street,.76,.43));
  const [a,b,c]=[.55,.59,.63].map(y=>1/photoDepth(street,.46,y));
  assert.ok(a<b&&b<c);
  assert.ok(Math.abs((b-a)-(c-b))<1e-8);
});

test('calibration stays finite and continuous across foreground silhouettes',()=>{
  for(const key of [gate,lane,street,'/corner-pub.jpg','/corner-garage.jpg','2f6a4e77-7d53-4162-98f6-0061d85f47b9']){
    assert.ok(hasDepth(key));
    for(let i=0;i<=64;i++)for(let j=0;j<=40;j++){
      const u=i/64,v=j/40,z=photoDepth(key,u,v);
      assert.ok(z>=.4&&z<=2.61);
      assert.ok(Math.abs(z-photoDepth(key,u+1e-6,v-1e-6))<.002);
    }
  }
  assert.equal(hasDepth('replacement-image'),false);
  assert.equal(photoDepth('replacement-image',.4,.5),1);
  assert.equal(photoDepth(gate,NaN,.5),1);
});

test('the rendered camera preserves the photo aspect and keeps the wall fixed during a sideways glance',()=>{
  for(const aspect of [1.5,.75]){
    const camera=new PerspectiveCamera(2*Math.atan(.5)*180/Math.PI,aspect,.04,10);
    for(const x of [0,.011]){
      positionPhotoCamera(camera,aspect,x,-x,0);
      const wall=new Vector3(-.19*aspect,.13,-1).project(camera);
      assert.ok(Math.abs(wall.x+.38)<1e-7);
      assert.ok(Math.abs(wall.y-.26)<1e-7);
    }
    positionPhotoCamera(camera,aspect,0,0,.06);
    assert.ok(new Vector3(-.19*aspect,.13,-1).project(camera).x<-.38);
  }
});
