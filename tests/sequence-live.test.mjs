import test from 'node:test';
import assert from 'node:assert/strict';
import {createMockProvider,TEXT_MODELS} from '../app/world-ai.mjs';
import {guardedProvider,runSequences,reportOf,CEILING_USD} from '../ops/sequence-live-guided.mjs';

test('multi-turn run (offline mock): one conversation per character, guard line appears once openers repeat',async()=>{
  let k=0;const inner=createMockProvider(()=>({reply:`Drága barátom, ez a ${++k}. válasz.`,choices:[]}));
  const {provider,state}=guardedProvider(inner,{prices:{input:0,cached_input:0,output:0},ceiling:1});
  const turns=await runSequences({provider,state});
  assert.equal(turns.length,25);assert.equal(state.calls.length,25);
  const mine=turns.filter(t=>t.character==='Teszt Béla');
  assert.deepEqual(mine.map(t=>t.guard_line),[false,false,true,true,true]);
  assert.equal(mine[2].boundary_line,true);                       // scenario 3 is the boundary
  assert.ok(turns.filter(t=>t.turn===1).every(t=>t.no_past_line));  // first contact, no memories
  assert.match(reportOf({turns,model:'mock',spent:0,status:'complete',stamp:'x'}).text,/SUMMARY: guard line appeared in 15 prompts/);
});

test('cost guard: stops at the ceiling and never calls again after a failure',async()=>{
  let n=0;const inner=createMockProvider(()=>{n++;return {reply:'x',choices:[]};});
  const prices=TEXT_MODELS['grok-4.20-non-reasoning'].prices;
  const g=guardedProvider(inner,{prices,ceiling:0.0000001});
  await assert.rejects(()=>g.provider.complete({system:'s',user:'u',maxTokens:1000}),/CEILING_REACHED/);
  await assert.rejects(()=>g.provider.complete({system:'s',user:'u',maxTokens:1000}),/RUN_STOPPED/);
  assert.equal(n,0);assert.ok(CEILING_USD<=0.5);
  const bad=guardedProvider({complete:async()=>{throw Error('boom');}},{prices,ceiling:1});
  await assert.rejects(()=>bad.provider.complete({system:'s',user:'u',maxTokens:10}),/boom/);
  await assert.rejects(()=>bad.provider.complete({system:'s',user:'u',maxTokens:10}),/RUN_STOPPED/);
});
