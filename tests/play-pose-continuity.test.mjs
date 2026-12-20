import test from 'node:test';
import assert from 'node:assert/strict';
import {turnBody,bodyPrompt} from '../app/play/body-tracker.mjs';
import {readScene,advanceScene,playerPosePrompt,choiceGuard,scenePrompt} from '../app/play/scene-state.mjs';
import {livingWorld} from './helpers/living-world.mjs';

const cast=[{id:'p',name:'Palor'},{id:'a',name:'Teszt Ábel'}];
function step(saved,player,partner='',proposal=null){
  const lines=[{id:'p',text:player}];
  if(partner)lines.push({id:'a',text:partner});
  const previousBody=saved?.body;
  const body=partner?turnBody(previousBody,proposal,{cast,lines:lines.map(({id,text})=>({speaker:id,text}))}):previousBody;
  return advanceScene(readScene({scene_state:saved?.state,body:previousBody},cast),
    {cast,lines,previousBody,body,proposal,turnId:partner?'turn':'preview'});
}
const supine='*A hátamon fekszem, te fölém hajolsz.* Készen állok.';

test('the preview sees lying on the back even when readiness follows, without editing the saved scene',()=>{
  const prior=step(null,'*Felállok.*','Rendben.');
  const {state,body}=step(prior,supine);
  assert.equal(prior.state.spatial.p.posture,'áll');
  assert.match(bodyPrompt(prior.body),/Palor: áll/);
  assert.doesNotMatch(bodyPrompt(body),/Palor: áll/);
  assert.equal(state.spatial.p.posture,'hanyatt fekszik');
  assert.equal(state.spatial.p.relative,'alul');
  assert.equal(state.spatial.a.relative,'felül');
  const beside=step(step(prior,supine,'Rendben.'),'*Az ágyon maradok melletted.*').state;
  assert.equal(beside.spatial.p.relative,'mellette');
  assert.notEqual(beside.spatial.a.relative,'felül');
  assert.match(playerPosePrompt(state,cast),/Palor hanyatt fekszik.*háta alul/);
  assert.doesNotMatch(scenePrompt(state,cast),/Palor – áll/);
  assert.equal(playerPosePrompt(null,cast),'');
  assert.equal(playerPosePrompt(step(null,'Készen állok.').state,cast),'');
  assert.equal(playerPosePrompt(step(null,'*Készen is állok.*').state,cast),'');
  const onlyReady=step(null,'Készen állok.','Jó.',{people:[{name:'Palor',posture:'áll',quote:'Készen állok.'}]});
  assert.equal(onlyReady.body,null);
});

test('both the initial Play request and the next reply use the same confirmed position',async t=>{
  const w=await livingWorld(t);
  await w.call('/api/play/settings',{palor_suggestions:'inline'});
  w.control.reply={reply:'Fordulj hasra!',beat:'kiss',body:{people:[{name:'Palor',posture:'hason fekszik',quote:'hasra'}]}};
  const first=await w.call('/api/play/talk',{character_id:w.a.id,channel:'in_person',intimate:true,text:supine});
  assert.match(w.requests.at(-1).user,/MOST Palor hanyatt fekszik/);
  w.control.reply={reply:'Jó.',beat:'kiss'};
  await w.turn(first,'*A kezedet fogom.* Maradj így.');
  assert.match(w.requests.at(-1).user,/MOST Palor hanyatt fekszik/);
  assert.doesNotMatch(w.requests.at(-1).user,/Palor[: –]+hason fekszik/);
});

test('an invitation and a quoted fragment do not turn the player onto his stomach, including in the next reply',()=>{
  for(const invite of ['Fordulj hasra!','Átfordulnál hasra?', 'Ha hasra fordulsz, folytatom.','Majd hasra fordulsz.']){
    const first=step(null,supine,'Rendben.');
    const second=step(first,'Várj egy kicsit.',invite,
      {people:[{name:'Palor',posture:'hason fekszik',quote:'hasra'}],position:'hason'});
    assert.match(bodyPrompt(second.body),/Palor: hanyatt fekszik/,invite);
    assert.doesNotMatch(bodyPrompt(second.body),/hason fekszik|Póz: hason/);
    const preview=step(second,'*A csípődre teszem a kezem.*');
    assert.equal(preview.state.spatial.p.posture,'hanyatt fekszik');
    const guard=choiceGuard(second.state,cast,second.body);
    assert.equal(guard('Készen állok.'),null);
    assert.ok(guard('*A hasamon fekve megfogom a kezed.*'));
    assert.equal(guard('*A hasamra fordulok, és megfogom a kezed.*'),null);
  }
});

test('actual changes work in either direction and the partner turning does not turn the player',()=>{
  let prev=step(null,supine,'*Az oldalamon fekszem.*');
  assert.equal(prev.state.spatial.a.posture,'oldalt fekszik');
  assert.equal(prev.state.spatial.p.posture,'hanyatt fekszik');
  for(const [text,expected] of [
    ['*A hasamra fordulok.*','hason fekszik'],['*Az oldalamra gördülök. Az oldalamon fekszem.*','oldalt fekszik'],
    ['*A hátamra fordulok.*','hanyatt fekszik'],['*Felülök.*','ül'],['*Felállok.*','áll']
  ]){
    prev=step(prev,text,'Jó.');
    assert.equal(prev.state.spatial.p.posture,expected,text);
    assert.equal(prev.body.people.find(p=>p.id==='p').posture,expected,text);
  }
});
