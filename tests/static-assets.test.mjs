import {test} from 'node:test';
import assert from 'node:assert/strict';
import {promises as fs} from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {createStaticAssets} from '../app/static-assets.mjs';

test('one build versions the complete module graph; changed dependencies invalidate it, private URLs stay untouched',async t=>{
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'lu-public-'));t.after(()=>fs.rm(dir,{recursive:true,force:true}));
  await fs.writeFile(path.join(dir,'index.html'),'<script src="/client.js?v=old"></script><img src="/media/private">');
  await fs.writeFile(path.join(dir,'client.js'),"import {x} from './child.js';const load=()=>import('./child.js');const secret='/api/state';");
  await fs.writeFile(path.join(dir,'child.js'),'export const x=1;');
  const before=await createStaticAssets(dir),html=before.get('index.html').raw.toString();assert.match(html,new RegExp('client.js\\?v='+before.version));assert.match(html,/\/media\/private/);
  assert.equal(before.get('client.js').raw.toString().includes('?v='),false,'legacy unversioned endpoint stays unmodified');
  const js=before.get('client.js',{versioned:true}).raw.toString();assert.equal(js.split('?v='+before.version).length,3,'static and deferred imports versioned');assert.match(js,/'\/api\/state'/);
  await fs.writeFile(path.join(dir,'child.js'),'export const x=2;');const after=await createStaticAssets(dir);assert.notEqual(after.version,before.version);assert.equal(before.get('child.js',{versioned:true}).raw.toString(),'export const x=1;','old snapshot cannot change under an immutable URL');
});

test('nested imports use their own directory and only shipped vendor modules affect the version',async t=>{
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'lu-modules-'));t.after(()=>fs.rm(dir,{recursive:true,force:true}));
  const vendor=path.join(dir,'vendor','three');
  await fs.mkdir(vendor,{recursive:true});
  await fs.writeFile(path.join(dir,'map.js'),"import('./vendor/three/three.module.min.js')");
  await fs.writeFile(path.join(vendor,'three.module.min.js'),"export * from './three.core.min.js'");
  await fs.writeFile(path.join(vendor,'three.core.min.js'),'export const version=1');
  const before=await createStaticAssets(dir),versioned=name=>before.get(name,{versioned:true}).raw.toString();
  assert.ok(versioned('map.js').includes('vendor/three/three.module.min.js?v='+before.version));
  assert.ok(versioned('vendor/three/three.module.min.js').includes('./three.core.min.js?v='+before.version));
  await fs.writeFile(path.join(vendor,'extra.js'),'private');
  const unchanged=await createStaticAssets(dir);
  assert.equal(unchanged.get('vendor/three/extra.js'),null);
  assert.equal(unchanged.version,before.version);
  await fs.writeFile(path.join(vendor,'three.core.min.js'),'export const version=2');
  assert.notEqual((await createStaticAssets(dir)).version,before.version);
});

test('the desktop serves the intended 3D map assets and uses the pinned offline renderer',async()=>{
  const dir=fileURLToPath(new URL('../app/public/',import.meta.url));
  const server=await fs.readFile(new URL('../app/server.mjs',import.meta.url),'utf8');
  const files=['play-map3d.js','play-map3d-art.js','play-map3d.css','vendor/three/three.module.min.js','vendor/three/three.core.min.js'];
  for(const name of files){
    assert.ok(server.includes("'/"+name+"'"),name);
  }
  const hashes={
    'three.module.min.js':'e2b5ee6bccd38fd6d8a2428546b83c5f2426d84b152ef82be8055556e3b40eb6',
    'three.core.min.js':'61ba0df005b05991361d040d8ff670e1aadfd0ce7aeebd1fdb0725957a8957de',
    LICENSE:'bfe119ea4fd413f5f7ca3fcd63adb0c4a073ed39daa2fe7d3e6b769e21272601'
  };
  for(const [name,hash] of Object.entries(hashes)){
    const bytes=await fs.readFile(path.join(dir,'vendor','three',name));
    assert.equal(createHash('sha256').update(bytes).digest('hex'),hash,name);
  }
  const renderer=await import('../app/public/vendor/three/three.module.min.js');
  assert.equal(renderer.REVISION,'180');
  assert.equal((await import('../app/public/three.module.min.js')).WebGLRenderer,renderer.WebGLRenderer);
});
