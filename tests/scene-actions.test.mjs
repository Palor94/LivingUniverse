import {test} from 'node:test';
import assert from 'node:assert/strict';
import {updateActions,actionsPrompt,sceneConflict,syncActionBody,targetOf} from '../app/play/scene-actions.mjs';
import {turnBody} from '../app/play/body-tracker.mjs';

const cast=[{id:'p',name:'Palor'},{id:'a',name:'Teszt Ábel'}];
const group=[...cast,{id:'guest:b',name:'Teszt Bence'}];
const pair={cast,playerId:'p',turnId:'one'};
const play=(previous,text,opts={})=>updateActions(previous,{...pair,lines:[{id:'p',text}],...opts});
const conflict=(text,state={},body=null,people=cast)=>sceneConflict(text,state,{cast:people,playerId:'p',body});
const directions=state=>state.actions.map(a=>[a.by,a.act,a.to,a.target]);

test('separate actors, directions and exact evidence persist through dialogue without replaying the act',()=>{
  const first=play(null,'',{lines:[{id:'p',text:'*Simogatom a hátad.*'},{id:'a',text:'*Megcsókollak.*'}]});
  assert.deepEqual(directions(first),[['p','simogat','a','hát'],['a','csókol','p','']]);
  assert.equal(first.actions[0].quote,'Simogatom a hátad');
  assert.equal(first.actions[1].turnId,'one');
  const later=play(structuredClone(first),'Így jó.',{turnId:'two'});
  assert.deepEqual(later,first);
  assert.equal(later.history.length,2);
  assert.equal(Object.hasOwn(later.history[0],'quote'),false);
  assert.match(actionsPrompt(later,cast),/Palor.*Teszt Ábel.*simogat.*hát/u);
  assert.equal(actionsPrompt(null,cast),'');
});

test('wishes, requests, guesses, quotes, future, remembered actions and negation are not performed evidence',()=>{
  for(const text of ['Simogatlak?', 'Kérlek, ölelj át.', 'Ha megcsókollak, jó lesz?', 'Majd megcsókollak.',
    'Szeretném, ha megcsókolnál.', 'Tegnap megcsókoltalak.', '„Megcsókollak” – mondta.', 'Nem simogatom a hátad.',
    'Képzeld el, hogy megölellek.', 'Holnap megölellek.', 'Azt mondtad, hogy megcsókolsz.']){
    assert.deepEqual(play(null,text),{actions:[],history:[]},text);
  }
});

test('the speaker can describe his partner acting, and role IDs prevent a spurious reversed contact',()=>{
  const roles={active_id:'p',passive_id:'a'};
  const scene=play(null,'',{roles,lines:[{id:'p',text:'*Megcsókolsz.*'},{id:'a',text:'*Már bennem vagy.*'}]});
  assert.deepEqual(directions(scene),[['a','csókol','p',''],['p','behatol','a','']]);
  assert.equal(scene.actions[1].with,'pénisz');
  assert.deepEqual(play(scene,'',{roles,lines:[{id:'a',text:'*Beléd hatolok.*'}]}),scene);
  const changed=play(scene,'*Most belém hatolsz.*',{roles:{active_id:'a',passive_id:'p'}});
  assert.deepEqual(directions(changed),[['a','csókol','p',''],['a','behatol','p','']]);
});

test('contact can end selectively, in chronological order, without erasing history or inventing a swap',()=>{
  const first=play(null,'*Beléd hatolok, és simogatom a vállad.*');
  const next=play(first,'*Kihúzom magam belőled, majd megcsókollak.*',{turnId:'two'});
  assert.deepEqual(directions(next),[['p','simogat','a','váll'],['p','csókol','a','']]);
  assert.equal(next.history.length,3);
  const apart=play(next,'*Eltávolodom tőled.*');
  assert.deepEqual(apart.actions,[]);
  assert.deepEqual(apart.history,next.history);
  const paused=play(first,'Pihenjünk.',{paused:true});
  assert.deepEqual(paused.actions,[]);
  assert.deepEqual(paused.history,first.history);
  assert.deepEqual(play(null,'*Megcsókollak, aztán elhúzódom tőled.*').actions,[]);
});

test('in a group a unique name resolves a target, a shared name or bare pronoun does not',()=>{
  const opts={cast:group};
  assert.deepEqual(play(null,'*Megcsókollak.*',opts).actions,[]);
  assert.deepEqual(play(null,'*Megcsókolom Teszt nyakát.*',opts).actions,[]);
  const first=play(null,'*Megcsókolom Bence nyakát.*',opts);
  assert.deepEqual(directions(first),[['p','csókol','guest:b','nyak']]);
  const next=play(first,'*Ábel megsimogatja Bence hátát.*',opts);
  assert.deepEqual(directions(next),[['p','csókol','guest:b','nyak'],['a','simogat','guest:b','hát']]);
  assert.deepEqual(play(next,'Így jó.').actions,[]);
  assert.doesNotMatch(actionsPrompt(next,cast),/Bence|guest:/);
});

test('fresh body evidence can supplement a line while carried acts never refresh history',()=>{
  const lines=[{speaker:'a',text:'*Az ajkamat a nyakadra tapasztom.*'}];
  const body=turnBody(null,{acts:[{by:'Ábel',to:'Palor',act:'csókol',with:'száj',target:'nyak',quote:'ajkamat a nyakadra tapasztom'}]},{cast,lines});
  const next=play(null,'',{lines,body});
  assert.deepEqual(directions(next),[['a','csókol','p','nyak']]);
  const carried=play(next,'Folytasd.',{body,previousBody:body,turnId:'two'});
  assert.deepEqual(carried,next);
  const corrected=play(next,'',{body:{...body,owner:{text:'Eltávolodom tőled.'}},previousBody:body,corrected:true});
  assert.deepEqual(corrected.actions,[]);
  assert.deepEqual(corrected.history,next.history);
  const tracked=syncActionBody(body,corrected,cast);
  assert.deepEqual(tracked.acts,[]);
  assert.equal(body.acts.length,1);
});

test('semantic repetition compares actor, partner, action and target without blocking continuation or change',()=>{
  const scene=play(null,'*Megsimogatom a hátad.*');
  for(const text of ['*Gyengéden cirógatom a hátadat.*','*Végigsimítok a hátadon.*','*Simogatlak.*']){
    assert.ok(conflict(text,scene),text);
  }
  for(const text of ['*Tovább simogatom a hátad.*','*Folytatom a hátad simogatását.*',
    '*Megsimogatom a nyakad.*','*Lassabban simogatom a hátad.*','*Megcsókollak.*','Még mindig jó így?']){
    assert.equal(conflict(text,scene),null,text);
  }
  const reversed=play(null,'',{lines:[{id:'a',text:'*Simogatom a hátad.*'}]});
  assert.equal(conflict('*Megsimogatom a hátad.*',reversed),null);
  const kiss=play(null,'*Megcsókolom Ábel nyakát.*',{cast:group});
  assert.ok(conflict('*Puszit adok Ábel nyakára.*',kiss,null,group));
  assert.equal(conflict('*Megcsókolom Bence nyakát.*',kiss,null,group),null);
});

test('action history stays bounded, survives separation, and does not repeatedly add a carried contact',()=>{
  let state=play(null,'*Átölellek.*');
  const ended=play(state,'*Szétválunk.*');
  assert.ok(conflict('*Megölellek.*',ended));
  for(let i=0;i<60;i++)state=play(state,'*Megcsókollak.*',{turnId:i+1});
  assert.ok(state.history.length<60);
  assert.equal(state.history.at(-1).turnId,60);
  assert.equal(conflict('*Megölellek.*',state),null);
});

test('only reaching the partner before contact resolves an explicit distance',()=>{
  const far={people:[{id:'a',distance:'több méterre Palortól'}]};
  assert.ok(conflict('*Megcsókollak.*',{},far));
  assert.ok(conflict('*Megcsókollak, majd odalépek hozzád.*',{},far));
  assert.equal(conflict('*Közelebb lépek hozzád, és megcsókollak.*',{},far),null);
  assert.equal(conflict('Szép a szemed.',{},far),null);
  assert.equal(conflict('*Megcsókollak.*',{},{people:[{id:'a',distance:'karnyújtásnyira'}]}),null);
  assert.equal(conflict('*Megcsókolom Bencét.*',{},far,group),null);
});

test('a known posture and orientation apply until an explicit transition',()=>{
  const pose={people:[{id:'p',posture:'hanyatt fekszik',relative:'alul'}]};
  assert.ok(conflict('*Állva átölellek.*',{},pose));
  assert.ok(conflict('*Fölötted térdelek, és megsimogatom a nyakad.*',{},pose));
  assert.equal(conflict('*Felállok, és állva átölellek.*',{},pose),null);
  assert.equal(conflict('*Föléd térdelek és megsimogatom a nyakad.*',{},pose),null);
  const back={people:[{id:'a',facing:'háttal Palornak'}]};
  assert.ok(conflict('*Szájon csókollak.*',{},back));
  assert.equal(conflict('*Megfordítalak és szájon csókollak.*',{},back),null);
  assert.equal(conflict('*Megcsókolom a tarkódat.*',{},back),null);
});

test('busy hands constrain only moves requiring those hands',()=>{
  const both={people:[{id:'p',hands:'mindkét keze foglalt'}]};
  assert.ok(conflict('*Megsimogatom az arcodat.*',{},both));
  assert.equal(conflict('*Elengedem a korlátot és megsimogatom az arcodat.*',{},both),null);
  assert.equal(conflict('*Megcsókollak.*',{},both),null);
  const left={people:[{id:'p',hands:'bal kezével kapaszkodik'}]};
  assert.ok(conflict('*Bal kézzel simogatom a nyakad.*',{},left));
  assert.ok(conflict('*Mindkét kezemmel markolom a csípődet.*',{},left));
  assert.equal(conflict('*Jobb kezemmel simogatom a nyakad.*',{},left),null);
  const allFours={people:[{id:'p',posture:'négykézláb'}]};
  assert.ok(conflict('*Mindkét kezemmel megfogom a vállad.*',{},allFours));
  assert.equal(conflict('*Feltérdelek és mindkét kezemmel megfogom a vállad.*',{},allFours),null);
});

test('a simultaneous demand on the mouth requires ending the prior contact first',()=>{
  const current=play(null,'*Szopom a farkad.*');
  assert.ok(conflict('*Szájon csókollak.*',current));
  assert.equal(conflict('*Kiveszem a számból, és szájon csókollak.*',current),null);
  assert.equal(conflict('*Megsimogatom a combodat.*',current),null);
  assert.equal(conflict('*Tovább szopom a farkad.*',current),null);
});

test('named anatomical targets work in both requests and performed movements',()=>{
  assert.equal(targetOf('Megsimítod a karom?'),'kar');
  assert.equal(targetOf('A kezemet fogod?'),'kéz');
  assert.equal(targetOf('Érints meg a kézfejemen.'),'kéz');
  assert.equal(targetOf('Karnyújtásnyi távolságban állok.'),'');
});

test('the body panel can reflect a new locally recognized act without a model update',()=>{
  const scene=play(null,'*Megcsókollak.*');
  assert.deepEqual(syncActionBody(null,scene,cast,'now')?.acts,
    [{by:'p',by_name:'Palor',to:'a',to_name:'Teszt Ábel',act:'csókol',with:'száj',target:''}]);
  assert.equal(syncActionBody(null,{actions:[]},cast),null);
});

test('the exact quoted phrase substantiates a new tracked act in either direction and also its end',()=>{
  const lines=[{speaker:'a',text:'*Teljesen magamba fogadtalak.*'}];
  const proposal={acts:[{by:'Palor',to:'Ábel',act:'behatol',with:'pénisz',quote:'Teljesen magamba fogadtalak'}]};
  const body=turnBody(null,proposal,{cast,lines});
  const state=play(null,'',{body,proposal,lines});
  assert.deepEqual(directions(state),[['p','behatol','a','']]);
  assert.equal(state.actions[0].quote,'Teljesen magamba fogadtalak');
  const leave=[{speaker:'p',text:'*Szabadon hagylak.*'}];
  const end={acts:[],end_quote:'Szabadon hagylak'};
  const closed=turnBody(body,end,{cast,lines:leave});
  assert.deepEqual(play(state,'',{body:closed,previousBody:body,proposal:end,lines:leave}).actions,[]);
  assert.deepEqual(play(state,'',{body,previousBody:body,proposal:end,lines:[{id:'p',text:'Maradok.'}]}),state);
});

test('unique group names bind inflected tracker references with only the exact grounded clause',()=>{
  const lines=[{speaker:'guest:b',text:'*Közelebb lépek. Ábel tenyerébe simul az arcom.*'}];
  const proposal={acts:[{by:'Ábel',to:'Bence',act:'simogat',with:'kéz',target:'arc',quote:'Ábel tenyerébe simul az arcom'}]};
  const body=turnBody(null,proposal,{cast:group,lines});
  const state=play(null,'',{cast:group,body,proposal,lines});
  assert.deepEqual(directions(state),[['a','simogat','guest:b','arc']]);
  assert.equal(state.actions[0].quote,proposal.acts[0].quote);
  assert.equal(Object.hasOwn(state.history[0],'quote'),false);
});

test('a tracker quote of a request is never enough to establish performed contact',()=>{
  for(const text of ['Csókolj meg!','Csókold meg a nyakam!', 'Ölelj át!', 'Simogasd a hátamat!']){
    const lines=[{id:'p',text}];
    const proposal={acts:[{by:'Ábel',to:'Palor',act:'csókol',quote:text.slice(0,-1)}]};
    const body=turnBody(null,proposal,{cast,lines});
    assert.deepEqual(play(null,'',{body,proposal,lines}).actions,[],text);
  }
});

test('a hand on a railing or on the speaker himself does not create partner contact',()=>{
  for(const text of ['*Megfogom a korlátot.*','*Megsimogatom a saját combomat.*','*Dörzsölöm a szemem.*',
    '*Megmarkolom a poharat.*','*A vállam simogatom.*','Meg fogom simogatni a hátad.']){
    assert.deepEqual(play(null,text).actions,[],text);
  }
  assert.deepEqual(directions(play(null,'*Fogom a kezed.*')),[['p','markol','a','kéz']]);
  assert.deepEqual(directions(play(null,'*Megfogom a kezedet.*')),[['p','markol','a','kéz']]);
});

test('a hand release is directional and leaves the other person’s independent action intact',()=>{
  const both=play(null,'',{lines:[{id:'p',text:'*Fogom a karod.*'},{id:'a',text:'*Simogatom a nyakad.*'}]});
  assert.equal(both.actions.length,2);
  const freed=play(both,'*Elengedem a karodat.*',{turnId:'two'});
  assert.deepEqual(directions(freed),[['a','simogat','p','nyak']]);
});

test('stronger hand, posture and distance constraints still permit real transitions',()=>{
  const both=play(null,'*Mindkét kezemmel markolom a csípődet.*');
  assert.ok(conflict('*Megfogom a válladat.*',both));
  assert.equal(conflict('*Elengedlek és megfogom a válladat.*',both),null);
  assert.equal(conflict('*Négykézláb állok.*',{},{people:[{id:'p',posture:'négykézláb'}]}),null);
  assert.equal(conflict('*Megcsókollak.*',{},{people:[{id:'a',distance:'közvetlen távolságban'}]}),null);
  assert.ok(conflict('*Megérintem az arcodat.*',{},{people:[{id:'a',distance:'három méterre'}]}));
  assert.equal(conflict('*Odalépek és megérintem az arcodat.*',{},{people:[{id:'a',distance:'három méterre'}]}),null);
});

test('a newly specified body part or continuation can develop an ongoing action',()=>{
  const kiss=play(null,'*Megcsókollak.*');
  assert.equal(conflict('*Megcsókolom a nyakad.*',kiss),null);
  assert.ok(conflict('*Csókot adok neked.*',kiss));
  const act=play(null,'*Beléd hatolok.*');
  assert.equal(conflict('*Lassan mozgok benned.*',act),null);
  assert.ok(conflict('*Ismét beléd hatolok.*',act));
});
