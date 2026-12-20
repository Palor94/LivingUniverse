// Owner report 2026-11-24: a place's own backdrop stays in the scene (the card and the arrival showed
// it, then the scene swapped to a generated "nappal" picture). A time-of-day picture replaces the
// place's own one only when that one shows the wrong time. Synthetic places, tiny PNG files.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {promises as fs} from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import zlib from 'node:zlib';
import {createApp} from '../app/server.mjs';

const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aF9sAAAAASUVORK5CYII=','base64');
// A valid 1×1 grey PNG of shade n, so each file is a different picture.
const chunk=(type,data)=>{const len=Buffer.alloc(4);len.writeUInt32BE(data.length);const td=Buffer.concat([Buffer.from(type),data]);const crc=Buffer.alloc(4);crc.writeUInt32BE(zlib.crc32(td));return Buffer.concat([len,td,crc]);};
const variant=n=>Buffer.concat([png.subarray(0,8),chunk('IHDR',Buffer.from([0,0,0,1,0,0,0,1,8,0,0,0,0])),chunk('IDAT',zlib.deflateSync(Buffer.from([0,n*40]))),chunk('IEND',Buffer.alloc(0))]);

test('place backdrop: own picture stays; time-of-day pictures only replace a wrong-time one',async t=>{
  const temp=await fs.mkdtemp(path.join(os.tmpdir(),'lu-backdrop-time-')),root=path.join(temp,'media'),dataDir=path.join(temp,'data');
  await fs.mkdir(root);await fs.mkdir(dataDir);
  let now=new Date('2026-11-10T13:00:00');
  const app=await createApp({root,dataDir,mcpWrites:null,privateAccess:null,imageGeneration:{},grokConfig:null,worldProvider:null,worldClock:()=>now,clockBreakCap:false});
  t.after(async()=>{await app.close();await fs.rm(temp,{recursive:true,force:true});});
  await new Promise(r=>app.server.listen(0,'127.0.0.1',r));
  const call=async(route,body)=>{const r=await fetch('http://127.0.0.1:'+app.server.address().port+route,{method:body?'POST':'GET',headers:body?{'Content-Type':'application/json'}:{},body:body?JSON.stringify(body):undefined});return {status:r.status,data:await r.json()};};
  await call('/api/characters',{name:'Palor',gender:'férfi'});
  const wc=(await call('/api/locations',{name:'Teszt pihenő - mosdó',kind:'tag'})).data,yard=(await call('/api/locations',{name:'Teszt udvar',kind:'tag'})).data;
  await call('/api/backgrounds/scan',{});
  const put=async(loc,name,n)=>fs.writeFile(path.join(root,'Helyszín hátterek',loc,name),variant(n));
  await put('Teszt pihenő - mosdó','IMG_2417.png',1);await put('Teszt pihenő - mosdó','nappal-abc.png',2);
  await put('Teszt udvar','ejjel-a.png',3);await put('Teszt udvar','nappal-b.png',4);
  assert.equal((await call('/api/backgrounds/scan',{})).data.added,4);
  const idOf=(loc,name)=>app.db.prepare('SELECT id FROM media WHERE relative_path=?').get(path.join('Helyszín hátterek',loc,name)).id;
  await fs.writeFile(path.join(dataDir,'location-canvas.json'),JSON.stringify({schema:1,head:'r1',approved_head:'r1',revisions:[{id:'r1',parent_id:null,kind:'approved',state:{schema:1,types:[],nodes:[
    {id:'n-w',name:'Teszt pihenő - mosdó',parent_id:null,kind:'place',source_id:wc.id,placed:true,archived:false,order:0},
    {id:'n-y',name:'Teszt udvar',parent_id:null,kind:'place',source_id:yard.id,placed:true,archived:false,order:1}]}}]}));
  const imageAt=async node=>(await call('/api/play/place/'+node)).data.image_id;
  const card=async node=>(await call('/api/play')).data.nodes.find(n=>n.id===node)?.image_id;

  // By day: the real photo (no time marks) stays, and the card shows the same picture.
  assert.equal(await imageAt('n-w'),idOf('Teszt pihenő - mosdó','IMG_2417.png'));
  assert.equal(await card('n-w'),await imageAt('n-w'),'card and scene agree');
  // Only time-of-day variants: the one for now (the alphabetically first is the night one).
  assert.equal(await imageAt('n-y'),idOf('Teszt udvar','nappal-b.png'));
  now=new Date('2026-11-10T22:00:00');
  assert.equal(await imageAt('n-y'),idOf('Teszt udvar','ejjel-a.png'));
  assert.equal(await imageAt('n-w'),idOf('Teszt pihenő - mosdó','IMG_2417.png'),'an untimed photo fits the night too');
  // A stored night photograph uses the original geometry and disappears again at dawn.
  const original=await call('/api/play/place/n-w');
  const hash=original.data.image_sha256;
  const folder=path.join(root,'20_SHARED_MEDIA','Éjszakai nézetek');
  await fs.mkdir(folder,{recursive:true});
  const photo=await fs.readFile(new URL('../app/public/world-aerial.jpg',import.meta.url));
  await fs.writeFile(path.join(folder,hash+'.jpg'),photo);
  const nightView=(await call('/api/play/place/n-w')).data;
  assert.equal(nightView.image_id,original.data.image_id);
  assert.equal(nightView.image_sha256,hash);
  const nightUrl=new URL(nightView.night_image,'http://127.0.0.1:'+app.server.address().port);
  assert.equal(nightUrl.pathname,'/api/play/night-art/'+hash);
  const served=await fetch(nightUrl);
  assert.equal(served.headers.get('content-type'),'image/jpeg');
  assert.deepEqual(Buffer.from(await served.arrayBuffer()),photo);
  now=new Date('2026-11-11T08:00:00');
  assert.equal((await call('/api/play/place/n-w')).data.night_image,null);
});
