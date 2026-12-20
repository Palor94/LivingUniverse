import {test} from 'node:test';
import assert from 'node:assert/strict';
import {promises as fs} from 'node:fs';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import os from 'node:os';
import path from 'node:path';
import {referenceAvailabilityMany,generationInputs} from '../app/generation-reference-inputs.mjs';
import {createHash} from 'node:crypto';
import {referenceImage} from '../mcp/images.mjs';
import {imageDecoderPool} from '../app/windows-image-decoder.mjs';

test('fresh reference attributes reject all Windows cloud recall flags and fail closed',async()=>{
  const files=['local','offline','recall-open','recall-data','missing','invalid'];
  const read=async({paths})=>{
    assert.deepEqual(paths,files);
    return {flags:[0x20,0x1000,0x40000,0x400000,-1,'32']};
  };
  assert.deepEqual([...(await referenceAvailabilityMany(files,read)).values()],
    ['local','online','online','online','unknown','unknown']);
  for(const unavailable of [async()=>({flags:[0]}),async()=>({flags:null}),async()=>{throw Error('timeout');}]){
    const result=await referenceAvailabilityMany(files,unavailable);
    assert.deepEqual([...result.values()],files.map(()=>'unknown'));
  }
});

test('one-pass reference validation returns the exact crop and still rejects changed or damaged originals',{skip:process.platform!=='win32'},async t=>{
  const root=await fs.mkdtemp(path.join(os.tmpdir(),'lu-validate-'));
  t.after(()=>fs.rm(root,{recursive:true,force:true}));
  const file=path.join(root,'tiny.png');
  const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aF9sAAAAASUVORK5CYII=','base64');
  const sha=b=>createHash('sha256').update(b).digest('hex');
  const crop={x:0,y:0,w:1,h:1},ref={media_id:'a',role:'face',crop,sha256:sha(png)};
  const items=[{ref,character_id:'c',revision_id:'r'}];
  const options={root,lookup:()=>({relative_path:'tiny.png'}),availability:async()=>'local'};
  const inputs=generationInputs(options);
  await fs.writeFile(file,png);
  const [input]=await inputs.read(items,'once');
  assert.equal(input.bytes.toString('base64'),(await referenceImage(png,crop)).data);
  const separate=generationInputs({...options,decodeImage:async()=>{throw Error('rejected');}});
  await assert.rejects(separate.read(items,'once'),{code:'INVALID_MEDIA'});
  const broken=Buffer.from(png);broken.fill(0,24,broken.length-12);
  await fs.writeFile(file,broken);
  await assert.rejects(inputs.read(items,'once'),{code:'REFERENCE_CHANGED'});
  ref.sha256=sha(broken);
  await assert.rejects(inputs.read(items,'twice'),{code:'INVALID_MEDIA'});
});

test('one Windows process refreshes one or many Unicode paths without opening file contents',{skip:process.platform!=='win32'},async t=>{
  const root=await fs.mkdtemp(path.join(os.tmpdir(),'lu-check-'));
  const first=path.join(root,"árvíz élő [1] '$.png"),second=path.join(root,'másik.png');
  const read=imageDecoderPool({workers:1,workerScript:new URL('../app/generation-availability-worker.ps1',import.meta.url)});
  t.after(async()=>{
    read.close();
    for(const file of [first,second])await fs.rm(file,{force:true});
    await fs.rmdir(root);
  });
  const states=async files=>[...(await referenceAvailabilityMany(files,read)).values()];
  await fs.writeFile(first,'');
  assert.deepEqual(await states([first]),['local']);
  assert.deepEqual(await states([first,second]),['local','unknown']);
  await fs.rename(first,second);
  assert.deepEqual(await states([first,second]),['unknown','local']);
  assert.equal(read.stats.starts,1);
});

test('no idle attribute worker keeps a one-shot Node command alive',{skip:process.platform!=='win32'},async()=>{
  const moduleUrl=new URL('../app/windows-image-decoder.mjs',import.meta.url);
  const scriptUrl=new URL('../app/generation-availability-worker.ps1',import.meta.url);
  const code=`
    import {imageDecoderPool} from '${moduleUrl}';
    const read=imageDecoderPool({workers:1,workerScript:new URL('${scriptUrl}'),idle:30000,unrefIdle:true});
    const {flags}=await read({paths:[process.execPath]});
    if(flags[0]>=0)console.log('ok');`;
  const {stdout}=await promisify(execFile)(process.execPath,['--input-type=module','-e',code],{timeout:8000,windowsHide:true});
  assert.equal(stdout.trim(),'ok');
});
