import test from 'node:test';
import assert from 'node:assert/strict';
import {buildProviderPrompt,PROMPT_LIMITS} from '../app/provider-prompt.mjs';

const slot=(n,name,appearance)=>({slot:n,name,appearance,references:[{input_index:n,role:'face'}]});

test('an appearance already quoted in the scene is not repeated in its slot',()=>{
  const scene='Photo of A and B.\nApproved appearance notes for A: tall, dark hair.\nComposition: both visible.';
  const text=buildProviderPrompt({bindings:[slot(1,'A','x'.repeat(5000)),slot(2,'B','short')],scene});
  assert.ok(!text.includes('xxxx'));assert.ok(text.includes('"approved_appearance":"short"'));assert.ok(text.endsWith(scene));
});

test('over a model limit only appearance notes shrink; the scene lines stay whole',()=>{
  const lines=['Photo of A and B.','Approved appearance notes for B: '+'y'.repeat(2500),'Palor: '+'z'.repeat(200),'Composition: both visible.'];
  const text=buildProviderPrompt({policyPrompt:'Policy.\n',bindings:[slot(1,'A','a'.repeat(7000)),slot(2,'B','b')],scene:lines.join('\n'),limit:PROMPT_LIMITS['seedream-5-5-uncensored']});
  assert.ok(text.length<=5800);assert.ok(text.startsWith('Policy.\n'));
  for(const line of [lines[0],lines[2],lines[3]])assert.ok(text.includes(line));
});

test('a scene that cannot fit returns null instead of a cut scene',()=>{
  for(const n of [1,300,301,9000]){
    assert.equal(buildProviderPrompt({bindings:[slot(1,'A','a'.repeat(n))],scene:'s'.repeat(7000),limit:6000}),null);
  }
  const scene='s'.repeat(7000)+'\nApproved appearance notes for A: '+'a'.repeat(600);
  assert.equal(buildProviderPrompt({bindings:[slot(1,'A','a')],scene,limit:6000}),null);
});

test('the last removable character includes the ellipsis in its budget',()=>{
  const bindings=[slot(1,'A','a'.repeat(301))],scene='Tiny scene.';
  const limit=buildProviderPrompt({bindings,scene}).length-1;
  assert.equal(buildProviderPrompt({bindings,scene,limit}).length,limit);
  assert.equal(buildProviderPrompt({bindings,scene,limit:limit-1}),null);
});
