import test from 'node:test';
import assert from 'node:assert/strict';
import {seedance,videoModel} from '../app/seedance-provider.mjs';

test('Seedance shows a media-free quote, rejects price increases and sends only the approved frame once',async()=>{
  const jobs=[],prices=[],receipts=[];let disposed=0;
  const connect=async()=>({dispose(){disposed++},projects:{
    estimateVideoCost:async p=>{prices.push(p);return {spark:305,usd:1.53}},
    create:async p=>{jobs.push(p);return {id:'synthetic',waitForCompletion:async()=>{assert.deepEqual(receipts,['synthetic']);return ['https://example.invalid/clip'];}}}
  }});
  const quote=await seedance({connect});
  assert.equal(jobs.length,0);assert.equal(prices[0].referenceImageCount,1);assert.equal(prices[0].referenceImage,undefined);
  const bytes=Buffer.from('synthetic frame');
  await assert.rejects(seedance({connect,bytes,manifest:{video_quote:{spark:304,usd:1.53}}}),{code:'COST_LIMIT'});
  assert.equal(jobs.length,0);
  // 2026-12-07: Exercise the same job receipt callback as the production caller.
  const result=await seedance({connect,bytes,manifest:{video_quote:quote},onProviderJob:id=>receipts.push(id),download:async()=>({stream:[Buffer.from('clip')]})});
  assert.equal(result.bytes.toString(),'clip');assert.equal(jobs.length,1);assert.equal(disposed,3);
  assert.equal(jobs[0].modelId,videoModel);assert.equal(jobs[0].duration,5);assert.equal(jobs[0].generateAudio,false);
  assert.equal(jobs[0].disableNSFWFilter,false);assert.deepEqual(Buffer.from(jobs[0].referenceImage),bytes);
});
test('a late quote cannot submit after the timeout',async()=>{
  let release,submitted=false;
  const connect=async()=>({dispose(){},projects:{estimateVideoCost:()=>new Promise(r=>{release=r}),create(){submitted=true}}});
  await assert.rejects(seedance({connect,manifest:{video_quote:{spark:99,usd:1}},timeoutMs:10}));
  release({spark:1,usd:.01});await new Promise(r=>setImmediate(r));assert.equal(submitted,false);
});
