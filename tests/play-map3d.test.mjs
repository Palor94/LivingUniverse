import test from 'node:test';
import assert from 'node:assert/strict';
import {destinations,webGL,prefers3D,washField} from '../app/public/play-map3d.js';
import {PLACES} from '../app/public/play-map.js';
import {anchors,landmarks} from '../app/public/play-map3d-art.js';

test('every Play town and the countryside have a keyboard destination and a terrain anchor',()=>{
  const towns=Object.keys(PLACES).map((name,i)=>({id:String(i),name:name.toLocaleUpperCase('hu')}));
  const region={id:'outside',name:'Káloz határa'};
  const rows=destinations({towns,region,label:n=>n.name,peopleIn:id=>id===region.id?[{id:'one'}]:[],here:region.id});
  assert.deepEqual(rows.map(r=>r.key),[...Object.keys(PLACES),'region']);
  assert.equal(rows.filter(r=>r.here).length,1);
  assert.equal(rows.at(-1).people.length,1);
  for(const row of rows)assert.ok(anchors[row.key].every(Number.isFinite));
});
test('no storage or WebGL leaves the SVG usable',()=>{
  assert.equal(prefers3D(),false);
  assert.equal(webGL({getContext:()=>null}),null);
  assert.equal(webGL({getContext(){throw Error('blocked');}}),null);
});

test('the light transition mask is deterministic, bounded and has a feathered irregular edge',()=>{
  const field=washField(48,32);
  assert.deepEqual(field,washField(48,32));
  assert.ok(field.every(x=>x>=0&&x<=1));
  assert.ok(field[0]!==field[48]&&field[1]!==field[0]);
  assert.ok(Math.max(...field)-Math.min(...field)>.5);
});

test('every district has close landmarks and the forest includes both lake and shore',()=>{
  assert.deepEqual(new Set(landmarks.map(p=>p.key)),new Set(Object.keys(anchors)));
  assert.ok(landmarks.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.z)));
  const names=landmarks.filter(p=>p.key==='region').map(p=>p.name);
  for(const name of ['Tó','Tópart','Erdő','Erdei parkoló','Hegy'])assert.ok(names.includes(name));
});
