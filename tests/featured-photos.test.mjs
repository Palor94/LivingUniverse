import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createServer} from 'node:http';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {crc32,deflateSync} from 'node:zlib';
import {installFeaturedPhotos,importFeaturedPhoto} from '../app/featured-photos.mjs';
import {featuredIds,featuredKey} from '../app/public/play-featured-cast.js';

const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
function pixel(red){
  const u32=n=>{const b=Buffer.alloc(4);b.writeUInt32BE(n);return b;};
  const chunk=(type,bytes)=>{
    const data=Buffer.concat([Buffer.from(type),bytes]);
    return Buffer.concat([u32(bytes.length),data,u32(crc32(data))]);
  };
  return Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),
    chunk('IHDR',Buffer.from('00000001000000010802000000','hex')),
    chunk('IDAT',deflateSync(Buffer.from([0,red,124,80]))),chunk('IEND',Buffer.alloc(0))]);
}
async function fixture(t){
  const dataDir=await fs.mkdtemp(path.join(os.tmpdir(),'lu-featured-photos-'));
  const dir=path.join(dataDir,'featured-photos');
  const photos=installFeaturedPhotos({dataDir});
  const server=createServer(async(req,res)=>{
    const json=data=>{res.writeHead(200,{'Content-Type':'application/json'});res.end(JSON.stringify(data));};
    if(!await photos.handle({req,res,p:req.url,json})){res.writeHead(404);res.end();}
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  t.after(async()=>{
    await new Promise(resolve=>server.close(resolve));
    await fs.rm(dataDir,{recursive:true,force:true});
  });
  const get=(route='',method='GET')=>fetch('http://127.0.0.1:'+server.address().port+'/api/play/featured-photos'+route,{method});
  const input=async(index=0,color=index+1)=>{
    const character_id=featuredIds[index],file=path.join(dataDir,'sample-'+color+'.png'),bytes=pixel(color);
    await fs.writeFile(file,bytes);
    return {dataDir,key:featuredKey(character_id),character_id,file,sha256:hash(bytes),
      provenance:{provider:'synthetic',prompt:'private test input',references:[{character_id,sha256:hash('source '+index)}]},
      decodeImage:async()=>({})};
  };
  return {dataDir,dir,input,get,list:async()=>await (await get()).json()};
}

test('all sixteen actor photos are isolated, restart-safe, read-only and omit private provenance',async t=>{
  const f=await fixture(t);
  assert.deepEqual(await f.list(),{keys:[]});
  assert.deepEqual(await fs.readdir(f.dataDir),[]);
  for(let i=0;i<featuredIds.length;i++){
    const source=await f.input(i);
    const record=await importFeaturedPhoto(source);
    assert.deepEqual(JSON.parse(await fs.readFile(path.join(f.dir,source.character_id+'.json'))),record);
    assert.equal(record.sha256,source.sha256);
    assert.deepEqual(record.provenance,source.provenance);
    assert.equal(record.width,1);
    const response=await f.get('/'+source.key);
    assert.equal(response.status,200);
    assert.equal(response.headers.get('content-type'),'image/png');
    assert.match(response.headers.get('cache-control'),/no-store/);
    assert.equal(response.headers.get('x-content-type-options'),'nosniff');
    assert.deepEqual(Buffer.from(await response.arrayBuffer()),pixel(i+1));
  }
  const restarted=installFeaturedPhotos({dataDir:f.dataDir});
  let list;
  await restarted.handle({p:'/api/play/featured-photos',req:{method:'GET'},json:v=>list=v});
  assert.deepEqual(list,{keys:featuredIds.map(featuredKey)});
  assert.deepEqual(await f.list(),list);
  const head=await f.get('/jiwan','HEAD');
  assert.equal(head.status,200);
  assert.equal(await head.text(),'');
  for(const name of ['/unknown','/constructor','/'+featuredIds[0]+'.json','/pakozdi.json','/jiwan/file','/%2Fprivate']){
    const response=await f.get(name);
    assert.equal(response.status,404);
    assert.equal(await response.text(),'');
  }
  for(const method of ['POST','PUT','DELETE'])assert.equal((await f.get('/jiwan',method)).status,405);
  assert.equal(await restarted.handle({p:'/api/play/scenes'}),false);
});

test('rejects actor, source and digest mismatches, bad decodes and unsafe storage before publishing',async t=>{
  const f=await fixture(t),a=await f.input(),b=await f.input(1);
  for(const fields of [{key:'../other'},{key:b.key},{provenance:b.provenance},{provenance:null},
    {sha256:b.sha256},{sha256:''},{file:f.dataDir},{decodeImage:async()=>{throw Error('decode');}},
    {provenance:{...a.provenance,references:[{character_id:a.character_id,sha256:a.sha256}]}}]){
    await assert.rejects(importFeaturedPhoto({...a,...fields}));
  }
  const cloud=path.join(f.dataDir,'OneDrive');
  await fs.mkdir(cloud);
  await assert.rejects(importFeaturedPhoto({...a,dataDir:cloud}),/OneDrive/);
  assert.deepEqual(await fs.readdir(cloud),[]);
  await fs.symlink(cloud,f.dir,'junction');
  await assert.rejects(importFeaturedPhoto(a),/Unsafe/);
  assert.deepEqual(await fs.readdir(cloud),[]);
  assert.deepEqual(await f.list(),{keys:[]});
});

test('same actor and same output cannot be overwritten or assigned twice under concurrent imports',async t=>{
  const f=await fixture(t),a=await f.input(),b=await f.input(0,20);
  const result=await Promise.allSettled([importFeaturedPhoto(a),importFeaturedPhoto(b)]);
  assert.equal(result.filter(r=>r.status==='fulfilled').length,1);
  const accepted=result[0].status==='fulfilled'?a:b;
  const duplicate=await f.input(1,accepted===a?1:20);
  await assert.rejects(importFeaturedPhoto(duplicate),{code:'EEXIST'});
  assert.deepEqual(await f.list(),{keys:[a.key]});
  assert.equal(hash(Buffer.from(await (await f.get('/'+a.key)).arrayBuffer())),accepted.sha256);
  assert.equal((await fs.readdir(f.dir)).length,2);
});

test('tampering with a photo or changing its actor invalidates both presence and delivery',async t=>{
  const f=await fixture(t),a=await f.input();
  await importFeaturedPhoto(a);
  assert.deepEqual(await f.list(),{keys:[a.key]});
  const stored=path.join(f.dir,a.sha256+'.png');
  await fs.writeFile(stored,pixel(40));
  assert.deepEqual(await f.list(),{keys:[]});
  assert.equal((await f.get('/'+a.key)).status,404);
  await fs.writeFile(stored,pixel(1));
  const record=path.join(f.dir,a.character_id+'.json');
  const edit=JSON.parse(await fs.readFile(record));
  await fs.writeFile(record,JSON.stringify({...edit,character_id:featuredIds[1]}));
  assert.deepEqual(await f.list(),{keys:[]});
  assert.equal((await f.get('/'+a.key)).status,404);
});

test('desktop decoder accepts a real synthetic PNG without modifying its bytes',{skip:process.platform!=='win32'},async t=>{
  const f=await fixture(t),source=await f.input();
  delete source.decodeImage;
  await importFeaturedPhoto(source);
  const response=await f.get('/'+source.key);
  assert.deepEqual(Buffer.from(await response.arrayBuffer()),pixel(1));
});
