import {test} from 'node:test';
import assert from 'node:assert/strict';
import {updateDynamics,dynamicsPrompt} from '../app/play/scene-dynamics.mjs';

const pair=[{id:'p',name:'Palor'},{id:'a',name:'Teszt Ábel'}];
const group=[...pair,{id:'b',name:'Teszt Béla'}];
const line=(id,text)=>({id,text});
const next=(prev,lines=[],options={})=>updateDynamics(prev,{cast:pair,playerId:'p',lines,...options});

test('initiative, pace and role are independent, and proposals do not change who leads',()=>{
  const first=next(null,[line('p','Én vagyok az aktív fél. *Alattad fekszem.*')]);
  assert.deepEqual([first.leader_id,first.tempo_id,first.pace],[null,null,null]);
  assert.equal(dynamicsPrompt(first,pair),'');
  const led=next(first,[line('p','*Átveszem a kezdeményezést.*'),line('a','A tempót én diktálom.')]);
  assert.deepEqual([led.leader_id,led.tempo_id],['p','a']);
  const ask=next(led,[line('a','Átvehetem az irányítást?'),line('p','Talán később.')]);
  assert.deepEqual([ask.leader_id,ask.tempo_id,ask.requests[0].status],['p','a','open']);
  const pass=next(ask,[line('p','*Átadom neked az irányítást.*'),line('a','*Átadom neked a tempót.*')]);
  assert.deepEqual([pass.leader_id,pass.tempo_id,pass.requests[0].status],['a','p','fulfilled']);
  const slow=next(pass,[],{pace:'slower'});
  const later=next(slow,[line('p','Ha én irányítok, változtatnék.'),line('a','Nem én diktálom a tempót.')]);
  assert.deepEqual([later.leader_id,later.tempo_id,later.pace],['a','p','slower']);
  assert.equal(next(later,[],{pace:'continue'}).pace,'continue');
});

test('explicit controls apply by ID, including clearing a single assignment, never by order',()=>{
  const s=next(null,[],{cast:group,control:{leader_id:'b',tempo_id:'a'}});
  const keep=next(s,[line('p','*Átadom neked az irányítást.*')],{cast:group,control:{tempo_id:'not-present'}});
  assert.deepEqual([keep.leader_id,keep.tempo_id],['b','a']);
  const text=next(keep,[line('p','Ábel, most te irányítasz.')],{cast:group});
  assert.equal(text.leader_id,'a');
  const cleared=next(text,[],{cast:group,control:{leader_id:null}});
  assert.deepEqual([cleared.leader_id,cleared.tempo_id],[null,'a']);
  assert.equal(next(s).leader_id,null);
});

test('a wish, an agreement and an actual action are distinct and immutable across turns',()=>{
  const ask=next(null,[line('a','Szeretném, ha megcsókolnál.')],{turnId:'one'});
  assert.deepEqual(ask.requests.map(r=>[r.by,r.to,r.act,r.status,r.turn_id]),[['a','p','csókol','open','one']]);
  const yes=next(ask,[line('p','Igen, rendben.')],{turnId:'two'});
  const wrong=next(yes,[],{actions:[{by:'a',to:'p',act:'csókol'},{by:'p',to:'a',act:'simogat'}]});
  const done=next(wrong,[line('p','*Az ajkadra hajolok.*')],{actions:[
    {by:'p',to:'a',act:'csókol',quote:'Az ajkadra hajolok'}]});
  assert.deepEqual([ask,yes,wrong,done].map(s=>s.requests[0].status),['open','accepted','accepted','fulfilled']);
  assert.match(dynamicsPrompt(done,pair),/Ábel.*Palor.*teljesült/);
  assert.equal(next(done,[line('p','Nem.')]).requests[0].status,'fulfilled');
});

test('an invitation to act keeps the performer, ignores past or proposed acts, and can be withdrawn',()=>{
  const ask=next(null,[line('p','Megölelhetlek?'),line('a','Igen.')]);
  assert.equal(ask.requests[0].status,'accepted');
  assert.equal(next(ask,[line('a','*Átölellek.*')]).requests[0].status,'accepted');
  assert.equal(next(ask,[line('p','Ha átölellek, jobb lesz?')]).requests[0].status,'accepted');
  assert.equal(next(ask,[line('p','*Átölellek.*')]).requests[0].status,'fulfilled');
  assert.equal(next(ask,[line('p','Mégsem, visszavonom.')]).requests[0].status,'withdrawn');
  const no=next(null,[line('p','Ölelj át!'),line('a','Most nem.')]);
  assert.equal(no.requests[0].status,'declined');
  assert.equal(next(no,[line('a','*Átölellek.*')]).requests[0].status,'declined');
});

test('only an unambiguous addressee can answer, including in groups',()=>{
  const g=(prev,lines,options={})=>next(prev,lines,{cast:group,...options});
  const ask=g(null,[line('p','Csókolj meg!'),line('p','Ábel, simogass meg!'),line('b','Igen.')]);
  assert.deepEqual(ask.requests.map(r=>[r.by,r.to,r.status]),[['p','a','open']]);
  const two=g(ask,[line('b','Ábel, ölelj át!'),line('a','Igen.')]);
  assert.deepEqual(two.requests.map(r=>r.status),['open','open']);
  const answer=g(two,[line('a','Béla, most nem.'),line('a','Palor, rendben.')]);
  assert.deepEqual(answer.requests.map(r=>r.status),['accepted','declined']);
  const changed=next(answer);
  assert.equal(changed.requests.length,1);
  assert.doesNotMatch(dynamicsPrompt(answer,pair),/Béla|ölelj/);
});

test('only first-person facts and grounded, named arc changes drive each participant',()=>{
  const start=next(null,[line('a','Nagyon kívánlak.'),line('p','Mindjárt elélvezek.')],{cast:group,arc:{phase:'peak'}});
  assert.deepEqual(Object.values(start.individual).map(p=>p.phase),['near_peak','building',null]);
  const arc={phase:'peak',climaxes:['a','unknown'],individual:{
    p:{phase:'resting',quote:'Most pihegek.'},b:{phase:'building',quote:'Most pihegek.'}
  }};
  const event=next(start,[line('p','Most pihegek.'),line('a','*Elélveztem.*')],{cast:group,arc});
  assert.deepEqual(Object.values(event.individual).map(p=>p.phase),['resting','peak',null]);
  const rest=next(event,[line('a','Most pihenek.')],{cast:group,arc});
  const later=next(rest,[],{cast:group,arc});
  assert.deepEqual(Object.values(later.individual).map(p=>p.phase),['resting','resting',null]);
  assert.equal(next(later,[line('a','Újra kívánlak.')],{arc}).individual.a.phase,'building');
});

test('questions, negations, quoted claims, others’ descriptions and unknown speakers set no facts',()=>{
  const s=next(null,[line('x','Én irányítok. Ölelj át!'),line('a','Palor már elélvezett.'),
    line('p','Nem élveztem el. Ha elélvezek, pihenek. Azt mondta, hogy „én irányítok”.'),
    line('a','Talán elélvezek? Ne csókolj meg!')]);
  assert.deepEqual([s.leader_id,s.individual.p.phase,s.individual.a.phase],[null,null,null]);
  assert.deepEqual(s.requests,[]);
});

test('stop closes ongoing requests and overrides current lines, controls and old peak records',()=>{
  const s=next(null,[line('p','Kívánlak. Ölelj át!'),line('a','Igen.')],{control:{leader_id:'p',tempo_id:'a'}});
  for(const end of [{pace:'stop'},{arc:{phase:'closed',climaxes:['p']}}]){
    const closed=next(s,[line('a','*Átölellek.*')],{control:{leader_id:'a'},...end});
    assert.deepEqual([closed.leader_id,closed.tempo_id,closed.pace,closed.individual.p.phase],[null,null,'stop',null]);
    assert.equal(closed.requests[0].status,'withdrawn');
    assert.equal(next(closed,[line('p','Szia!')]).requests.length,0);
  }
});

test('gesture requests need confirmation, but explicit assignments take effect as stated',()=>{
  const first=next(null,[line('p','Most te diktálod a tempót. Most te kezdeményezel.')]);
  assert.deepEqual([first.leader_id,first.tempo_id],['a','a']);
  const give=next(null,[line('p','Most te vezess. Mutasd meg, mire vágysz!')]);
  assert.deepEqual([give.leader_id,give.requests[0].status],[null,'open']);
  const take=next(first,[line('p','Most én szeretnélek vezetni. Benne vagy?'),line('a','Igen, de talán majd később.')]);
  assert.deepEqual([take.leader_id,take.requests[0].status],['a','open']);
  const granted=next(take,[line('a','Igen.')],{control:{leader_id:'p'}});
  assert.deepEqual([granted.leader_id,granted.tempo_id,granted.requests[0].status],['p','a','fulfilled']);
});

test('a contact before the request cannot fulfill it, and touch targets stay distinct',()=>{
  const early=next(null,[line('p','*Megcsókollak.*'),line('a','Csókolj meg!')],{actions:[
    {by:'p',to:'a',act:'csókol',quote:'Megcsókollak'}]});
  assert.equal(early.requests[0].status,'open');
  const ask=next(null,[line('a','Simogasd meg a vállam!'),line('a','Simogasd meg a hajam!')]);
  assert.equal(ask.requests.length,2);
  const done=next(ask,[line('p','*Megsimogatom a hajad.*')],{actions:[
    {by:'p',to:'a',act:'simogat',target:'haj',quote:'Megsimogatom a hajad'}]});
  assert.deepEqual(done.requests.map(r=>r.status),['open','fulfilled']);
});

test('a prior question, a prediction or a hypothetical is not fresh permission or a request',()=>{
  const ask=next(null,[line('a','Csókolj meg!')]);
  for(const response of ['Igen, ha egyszer lesz rá idő.','Nem mondtam, hogy igen.','Minden rendben van.','*Bólintok, hogy igen.*']){
    assert.equal(next(ask,[line('p',response)]).requests[0].status,'open',response);
  }
  assert.equal(next(ask,[line('p','Persze!')]).requests[0].status,'accepted');
  assert.equal(next(null,[line('p','*Megcsókolsz.*')]).requests.length,0);
  assert.equal(next(null,[line('p','Ha megcsókolsz, elpirulok.')]).requests.length,0);
});

test('phase changes survive unchanged arc snapshots and never repeat an old climax at load',()=>{
  const arc={phase:'building',climaxes:['a'],individual:{a:{phase:'resting',quote:'Most pihegek.'}}};
  const loaded=next(null,[],{arc});
  assert.equal(loaded.individual.a.phase,'resting');
  const close=next(loaded,[line('a','Közel vagyok a csúcshoz.')],{arc});
  assert.equal(next(close,[line('p','Jó így.')],{arc}).individual.a.phase,'near_peak');
});

test('ordinary travel and excitement do not become intimate declarations',()=>{
  const s=next(null,[line('p','Mindjárt elmegyek. Ma én vezetek hazáig.'),
    line('a','Kiszállok az autóból. Izgatott vagyok az állásinterjú miatt.')]);
  assert.deepEqual([s.leader_id,s.individual.p.phase,s.individual.a.phase],[null,null,null]);
  assert.equal(dynamicsPrompt(s,pair),'');
});

test('a slower pace requested of a named man is fulfilled by a change, not the agreement',()=>{
  const g=(prev,...lines)=>next(prev,lines,{cast:group});
  const ambiguous=g(null,line('b','Palor és Ábel, csókolj meg!'));
  assert.equal(ambiguous.requests.length,0);
  const ask=g(null,line('p','Ábel, lassíts!'),line('a','Palor, rendben.'));
  assert.deepEqual([ask.requests[0].status,ask.pace],['accepted',null]);
  const acted=g(ask,line('a','Palor, *lassítok.*'));
  assert.deepEqual([acted.requests[0].status,acted.pace,acted.tempo_id],['fulfilled','slower',null]);
});

test('a different speaker, stale turn or unsupported claim cannot complete a request',()=>{
  const previous=next(null,[line('p','Ábel, csókolj meg!')],{cast:group});
  const action={by:'a',to:'p',act:'csókol',quote:'Megcsókollak'};
  const current=(id,act)=>next(previous,[line(id,'*Megcsókollak.*')],{cast:group,actions:[act],turnId:'now'});
  assert.equal(current('b',action).requests[0].status,'open');
  assert.equal(current('a',{...action,turnId:'old'}).requests[0].status,'open');
  assert.equal(current('a',{...action,quote:'Másik mondat'}).requests[0].status,'open');
  assert.equal(current('a',action).requests[0].status,'fulfilled');
});

test('a change of mind belongs to the speaker, and the same request is not duplicated',()=>{
  const ask=next(null,[line('p','Csókolj meg!'),line('p','Kérlek, csókolj meg!'),line('a','Igen.')]);
  assert.equal(ask.requests.length,1);
  assert.equal(next(ask,[line('a','Mégsem.')]).requests[0].status,'declined');
  assert.equal(next(ask,[line('p','Mégsem.')]).requests[0].status,'withdrawn');
});

test('asking the other man to lead is distinct from a statement of who leads',()=>{
  const s=next(null,[line('p','Én irányítok. Most te irányíts!')]);
  assert.deepEqual([s.leader_id,s.requests[0].status],['p','open']);
  const t=next(s,[line('a','*Átveszem az irányítást.*')]);
  assert.deepEqual([t.leader_id,t.requests[0].status],['a','fulfilled']);
});
