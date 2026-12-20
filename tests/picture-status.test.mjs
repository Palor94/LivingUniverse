import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readPictureStatus} from '../app/public/picture-order.js';

test('a lost status response retries the same GET without submitting any writes',async()=>{
  const reads=[],waits=[],saved={status:'placed'};
  const status=await readPictureStatus(async(...args)=>{
    reads.push(args);
    if(reads.length===1)throw Object.assign(Error('offline'),{transport:true});
    if(reads.length===2)throw Object.assign(Error('restart'),{status:503});
    return saved;
  },'order',()=>true,async ms=>waits.push(ms));
  assert.equal(status,saved);
  assert.deepEqual(reads,Array(3).fill(['/api/play/picture-orders/order']));
  assert.deepEqual(waits,[250,750]);
});

test('a permanently unavailable picture status stops after three retries and a 404 stops immediately',async()=>{
  for(const [problem,attempts] of [[{transport:true},4],[{status:404},1],[{status:403},1]]){
    let reads=0;
    await assert.rejects(readPictureStatus(async()=>{reads++;throw Object.assign(Error('read failed'),problem);},
      'order',()=>true,async()=>{}),/read failed/);
    assert.equal(reads,attempts);
  }
});

test('a newer read invalidates both late results and late errors, including during backoff',async()=>{
  for(const outcome of ['success','failure','waiting']){
    let current=true,reads=0;
    const result=await readPictureStatus(async()=>{
      reads++;
      if(outcome!=='waiting')current=false;
      if(outcome==='success')return {status:'placed'};
      throw Object.assign(Error('response lost'),{transport:true});
    },'order',()=>current,async()=>{current=false;});
    assert.equal(result,null);assert.equal(reads,1);
  }
});
