import {test} from 'node:test';
import assert from 'node:assert/strict';
import {privateGpuAccess,gpuGalleryFile} from '../app/private-gpu.mjs';
import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {createHash} from 'node:crypto';

test('desktop gallery serves only its index and verified image copies',async t=>{
  const dir=await mkdtemp(path.join(tmpdir(),'lu-gallery-'));
  t.after(()=>rm(dir,{recursive:true,force:true}));
  const name=createHash('sha256').update('sample').digest('hex')+'.png';
  await writeFile(path.join(dir,name),'sample');
  await writeFile(path.join(dir,'index.html'),'<p>Review</p>');
  assert.equal((await gpuGalleryFile(name,dir)).type,'image/png');
  assert.match((await gpuGalleryFile('index.html',dir)).type,/text\/html/);
  for(const invalid of ['../index.html','private.json','sub/'+name,'missing.jpg'])
    assert.equal(await gpuGalleryFile(invalid,dir),null);
  await writeFile(path.join(dir,name),'changed');
  assert.equal(await gpuGalleryFile(name,dir),null);
});

test('desktop GPU access follows the recorded instance, shares a tunnel and drops stale links',async()=>{
  const instance={id:42,actual_status:'exited',intended_status:'stopped',ssh_host:'example.invalid',ssh_port:1000};
  const info={version:'test',device:'test GPU'};
  let opened=0,closed=0,healthy=true;
  const gpu=privateGpuAccess({
    lookup:async()=>({...instance}),
    forward:async()=>({url:'http://127.0.0.1:'+(10000+opened++),info,alive:()=>true,close:()=>closed++}),
    probe:async()=>{if(!healthy)throw Error('offline');return info;}
  });
  await assert.rejects(gpu.connect(),{status:409});
  assert.equal(opened,0);
  instance.actual_status=instance.intended_status='running';
  const [first,second]=await Promise.all([gpu.connect(),gpu.connect()]);
  assert.equal(first.url,second.url);
  assert.deepEqual((await gpu.status()).connection,first);
  assert.equal(opened,1);
  instance.ssh_port++;
  assert.notEqual((await gpu.connect()).url,first.url);
  assert.equal(closed,1);
  healthy=false;
  assert.equal((await gpu.status()).connection,null);
  assert.equal(closed,2);
  gpu.close();
  await assert.rejects(gpu.connect(),{status:409});
});

test('GPU lookup failures keep provider diagnostics out of the desktop response',async()=>{
  const gpu=privateGpuAccess({lookup:async()=>{throw Error('private upstream details');}});
  await assert.rejects(gpu.status(),error=>error.status===503&&!error.message.includes('private upstream details'));
});
