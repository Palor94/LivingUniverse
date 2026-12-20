import test from 'node:test';
import assert from 'node:assert/strict';
import {shortWant,shortWantDetail} from '../app/wants.mjs';
import {deriveWish,chooseAction} from '../app/play/intentions.mjs';
const candidates=[{kind:'offer_seat',targetId:'p',need:'close',prior:1},{kind:'challenge',targetId:'p',need:'game',prior:2},{kind:'signal_partner',targetId:'b',need:'again',prior:2}];
const shore={actorId:'a',day:'2026-12-10',slot:'delutan',candidates};
test('only the wish changes, then only presence or an actual shared experience',()=>{
  assert.deepEqual(['close','game','again','rest'].map(wish=>chooseAction({...shore,wish}).kind),['offer_seat','challenge','signal_partner','continue']);
  assert.equal(chooseAction({...shore,wish:'close',presentIds:['b']}).targetId,'b');
  assert.equal(chooseAction({...shore,wish:'again',presentIds:['p']}).kind,'continue');
  assert.equal(chooseAction({...shore,wish:'close',busy:'work'}).kind,'keep_commitment');
  assert.equal(chooseAction({...shore,wish:'close',candidates:[{...candidates[2],prior:1}]}).kind,'continue');
  assert.equal(chooseAction({...shore,wish:'game',candidates:[{...candidates[1],audienceIds:['p','b']}],presentIds:['p']}).kind,'continue');
});
test('existing short wants retain fixed wording and map consistently without a profile',()=>{
  const inputs=[10,11,12,13,14].map(d=>({id:'s',day:'2026-12-'+d,slot:'delutan'}));
  assert.deepEqual(inputs.map(shortWant),['egy kis egyedüllétre, a saját tempójára','egy kis szünetre a napközbeni hajtás után','hogy ő legyen a társaság közepe','egy kis közelségre, akár egy érintésre','egy kis szünetre a napközbeni hajtás után']);
  assert.deepEqual(inputs.map(deriveWish),['rest','rest','game','close','rest']);
  for(const input of inputs)assert.equal(shortWantDetail(input).text,shortWant(input));
});
test('a known personal style changes the visible gesture for the same wish, unknown stays neutral',async()=>{
  const {gestureText}=await import('../app/play/initiative-events.mjs');
  const selfDirected={values:{autonomy:{value:10}}};
  assert.notEqual(gestureText('offer_seat',selfDirected),gestureText('offer_seat',{}));
  assert.equal(gestureText('offer_seat'),gestureText('offer_seat',{}));
  for(const wish of ['close','again','game'])assert.equal(chooseAction({...shore,wish,candidates:candidates.map(c=>({...c,need:null}))}).kind,'continue');
});
