import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdir,mkdtemp,rm,writeFile} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {crc32,deflateSync} from 'node:zlib';
import {createApp} from '../app/server.mjs';

// Different single-pixel PNGs let us check the bytes behind each selected ID.
function pixel(gray){
  const u32=n=>{const b=Buffer.alloc(4);b.writeUInt32BE(n);return b;};
  const chunk=(tag,data)=>{
    const body=Buffer.concat([Buffer.from(tag),data]);
    return Buffer.concat([u32(data.length),body,u32(crc32(body))]);
  };
  return Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),
    chunk('IHDR',Buffer.from([0,0,0,1,0,0,0,1,8,0,0,0,0])),
    chunk('IDAT',deflateSync(Buffer.from([0,gray]))),chunk('IEND',Buffer.alloc(0))]);
}

test('Play room and card follow a complete daylight, evening and night set across midnight',async t=>{
  const temp=await mkdtemp(path.join(os.tmpdir(),'lu-three-backdrops-'));
  const root=path.join(temp,'media'),dataDir=path.join(temp,'data');
  let app;
  t.after(async()=>{
    await app?.close();
    assert.equal(path.dirname(path.resolve(temp)),path.resolve(os.tmpdir()));
    assert(path.basename(temp).startsWith('lu-three-backdrops-'));
    await rm(temp,{recursive:true,force:true});
  });
  await mkdir(root);await mkdir(dataDir);
  let now=new Date('2026-11-10T06:00:00');
  app=await createApp({root,dataDir,worldClock:()=>now,clockBreakCap:false,
    worldProvider:null,grokConfig:null,imageGeneration:{},mcpWrites:null,privateAccess:null});
  await new Promise(resolve=>app.server.listen(0,'127.0.0.1',resolve));
  const call=async(route,body)=>{
    const r=await fetch('http://127.0.0.1:'+app.server.address().port+route,
      body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{});
    const data=await r.json();assert.ok(r.ok,route+' '+JSON.stringify(data));return data;
  };
  await call('/api/characters',{name:'Palor',gender:'férfi'});
  const files={three:['nappal','este','ejjel'],pair:['nappal','ejjel'],
    ordinary:['IMG','nappal'],original:['IMG','nappal','este','ejjel']};
  const nodes=[],photos={};
  let n=0;
  for(const [id,parts] of Object.entries(files)){
    const name='Teszt kollégium - Szoba '+(nodes.length+1);
    const location=await call('/api/locations',{kind:'tag',name});
    nodes.push({id,name,source_id:location.id,kind:'place',parent_id:null,placed:true,archived:false,order:nodes.length});
    const dir=path.join('Helyszín hátterek',name);
    await mkdir(path.join(root,dir),{recursive:true});
    photos[id]={};
    for(const part of parts){
      const bytes=pixel(++n*16),hash=createHash('sha256').update(bytes).digest('hex');
      const file=path.join(dir,part==='IMG'?'IMG_0042.png':part+'-'+hash.slice(0,10)+'.png');
      await writeFile(path.join(root,file),bytes);
      photos[id][part]={file,hash};
    }
  }
  await writeFile(path.join(dataDir,'location-canvas.json'),JSON.stringify({
    schema:1,head:'r1',approved_head:'r1',revisions:[{id:'r1',parent_id:null,kind:'approved',state:{schema:1,types:[],nodes}}]
  }));
  const scan=await call('/api/backgrounds/scan',{});
  assert.deepEqual(scan.errors,[]);assert.equal(scan.added,n);
  const registered=app.db.prepare("SELECT m.id FROM active_media m JOIN media_roles r ON r.media_id=m.id AND r.role='location' WHERE m.relative_path=?");
  for(const room of Object.values(photos))for(const p of Object.values(room)){
    p.id=registered.get(p.file)?.id;assert.ok(p.id,p.file);
  }
  for(const [date,time,part] of [
    [10,'06:00','nappal'],[10,'17:59','nappal'],[10,'18:00','este'],[10,'21:59','este'],
    [10,'22:00','ejjel'],[11,'05:59','ejjel'],[11,'06:00','nappal']
  ])await t.test(date+' '+time+' → '+part,async()=>{
    now=new Date('2026-11-'+date+'T'+time+':00');
    const overview=await call('/api/play');
    assert.equal(overview.clock.time,time);
    const expectations={ordinary:photos.ordinary.IMG,original:photos.original.IMG,
      pair:part==='nappal'?photos.pair.nappal:photos.pair.ejjel,three:photos.three[part]};
    for(const [id,expected] of Object.entries(expectations)){
      const place=await call('/api/play/place/'+id+'?preview=1');
      assert.equal(place.image_id,expected.id,id+' room → '+expected.file);
      assert.equal(place.image_sha256,expected.hash,id+' bytes');
      assert.equal(place.night_image,null,'No separate night JPEG in this fixture');
      // Partial time pairs retain the older room fallback. Their static
      // card is not required to participate in the three-photo switch.
      if(id!=='pair')assert.equal(overview.nodes.find(node=>node.id===id)?.image_id,expected.id,id+' card → '+expected.file);
    }
  });
});
