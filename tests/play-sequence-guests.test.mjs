import {test} from 'node:test';
import assert from 'node:assert/strict';
import {canContinue} from '../app/public/play-sequence.js';

test('an automatic sequence pauses for a guest arriving, leaving or being replaced',()=>{
  const before={id:'a',status:'open',mode:'normal',character:{id:'b'},lines:[{id:'one'}]};
  const after={...before,lines:[...before.lines,{id:'two',speaker:'character',text:'Mindjárt jövök.'}]};
  const guests=[{id:'c'}];
  assert.equal(canContinue(before,after),true);
  assert.equal(canContinue({...before,guests},{...after,guests:[{id:'c',image:'ready'}]}),true);
  assert.equal(canContinue(before,{...after,guests}),false);
  assert.equal(canContinue({...before,guests},after),false);
  assert.equal(canContinue({...before,guests},{...after,guests:[{id:'d'}]}),false);
});
