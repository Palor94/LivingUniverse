import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readScene} from '../app/play/scene-state.mjs';
import {choicePlan,choiceWeights} from '../app/play/scene-choices.mjs';
import {pickChoices,augmentChoices,palorSidePrompt} from '../app/play/suggestions.mjs';

const cast=[{id:'p',name:'Palor'},{id:'a',name:'Andor'}];
const scene=extra=>({...readScene({},cast),...extra});
const rows=[
  ['folytatás','*Tovább simogatom a vállad.*'],
  ['reakció','Igen, jólesik, hogy ezt mondtad.'],
  ['szó','Most közelebb érzem magam hozzád.'],
  ['változtatás','*Finomabban folytatom a mozdulatot.*'],
  ['kezdeményezés','*Az ablak felé lépek.*'],
  ['ötlet','Fogadjunk, hogy előbb nevetsz!']
].map(([slot,text])=>({slot,text}));

test('each candidate projects a private next state, not an accepted event, including past refusals and roles',()=>{
  const state=scene({requests:[{by:'a',to:'p',performer:'p',act:'csókol',text:'Csókolj meg!',status:'open'}]});
  const body={people:[],acts:[]};
  const before=JSON.stringify({state,body});
  const plan=choicePlan(state,{cast,body,role:'active',last:'Csókolj meg!'});
  const yes=plan.evaluate('*Megcsókollak.*');
  assert.equal(yes.drop,null);assert.ok(yes.fulfilled);
  assert.equal(plan.evaluate('Hagyjunk egy kis időt.').fulfilled,false);
  assert.equal(plan.guard('*Szerepet cserélünk.*'),'role');
  assert.equal(plan.guard('*Behatolsz belém.*'),'role');
  assert.equal(JSON.stringify({state,body}),before);
  assert.ok(choicePlan({...state,requests:[{...state.requests[0],status:'withdrawn'}]},{cast,body}).guard('*Megcsókollak.*'));
});

test('six different viable directions precede second variants and survive the two sources',()=>{
  assert.deepEqual(Object.values(choiceWeights),[25,20,15,15,10,10,5]);
  const plan=choicePlan(scene({leader_id:'a'}),{cast,last:'Jólesik a közelséged.'});
  const extras=[{slot:'szó',text:'Tetszik ez a szín.'},{slot:'szó',text:'Legyen inkább délután.'}];
  const options={guard:plan.guard,plan,max:6};
  const a=pickChoices([...extras,...rows],options);
  assert.equal(a.length,6);
  for(const row of rows.filter(r=>r.slot!=='szó'))assert.ok(a.includes(row.text),row.slot);
  const merged=augmentChoices(rows.slice(0,3).map(r=>r.text),[...rows.slice(3),...extras],options);
  assert.equal(merged.length,6);
  for(const row of rows.slice(3))assert.ok(merged.includes(row.text));
  assert.match(palorSidePrompt({partner:'Andor',hot:true}).system,/folytatás.*reakció.*szó.*változtatás.*kezdeményezés.*ötlet/i);
});

test('a responsive action ranks first, a known rest vetoes intensification and an unreachable contact cannot buy points',()=>{
  const state=scene({motives:{a:{kind:'hug'}},requests:[{by:'a',to:'p',performer:'p',act:'ölel',status:'open',text:'Ölelj át!'}]});
  const plan=choicePlan(state,{cast,last:'Ölelj át!'});
  const candidates=['*Az ablakhoz lépek.*','*Átölellek.*','Eszembe jutott a tegnapi vacsora.'];
  assert.equal(pickChoices(candidates,{plan,guard:plan.guard})[0],candidates[1]);
  const resting=choicePlan(scene({individual:{a:{phase:'resting'}}}),{cast});
  assert.ok(resting.guard('*Gyorsítok.*'));assert.equal(resting.guard('*Kivárom, amíg kifújod magad.*'),null);
  const far=choicePlan(state,{cast,body:{people:[{id:'p',distance:'több méterre'}]}});
  assert.ok(far.guard('*Átölellek.*'));assert.equal(far.guard('*Odalépek hozzád, és átölellek.*'),null);
});

test('learned voice and situational evidence affect ranking without treating a copied sentence as a preference',()=>{
  const plan=choicePlan(scene({}),{cast,learned:{style:{format:'speech',length:'short',question:false}}});
  assert.ok(plan.evaluate('Rendben, itt maradok.').score>plan.evaluate('*Felkelek.*').score);
  assert.equal(choicePlan(null,{cast:[]}),null);
});

test('a known reaction is scored only in the witnessed direction and a historical tendency cannot override a current cue',()=>{
  const current=scene({});
  const score=learned=>choicePlan(current,{cast,learned}).evaluate('*Átölellek.*').score;
  assert.equal(score({playerLikes:['ölel']}),score({}));
  assert.ok(score({partnerLikes:['ölel']})>score({}));
  const guarded=choicePlan(scene({motives:{a:{kind:'slower'}}}),{cast,learned:{partnerLikes:['faster']}});
  assert.ok(guarded.guard('*Gyorsítok.*'));
});
