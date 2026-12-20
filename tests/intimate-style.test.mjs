import {test} from 'node:test';
import assert from 'node:assert/strict';
import {intimateStyle,personalStep} from '../app/play/intimate-style.mjs';
import {momentValues,planPresence} from '../app/play/intimate-presence.mjs';
import {personalPlan} from '../app/play/featured-invitations.mjs';

const profile=sexuality=>({legacy:{sexuality},values:{}});
const style=text=>intimateStyle(profile(text));
const neutral=style('');

test('one personal style per actor, independently of physical role, pace and control',()=>{
  const a=style('Tempó: lassú; gyengéd érintéseket kedvel; adni szeret; a partnerére bízza az irányítást.');
  const b=style('Gyorsabban szeret haladni; szereti a határozott ritmust; kapni szeret; szeret kezdeményezni.');
  assert.deepEqual(a.preferences,{pace:'slow',manner:'gentle',exchange:'give',direction:'follow'});
  assert.deepEqual(b.preferences,{pace:'brisk',manner:'firm',exchange:'receive',direction:'lead'});
  assert.ok(a.weight.slow>b.weight.slow&&a.weight.hold>b.weight.hold);
  assert.ok(b.weight.lead>a.weight.lead&&a.weight.follow>b.weight.follow);
  assert.equal(style('Adni és kapni is szeret.').preferences.exchange,'both');
  assert.equal(style('Szereti, ha a másik vezet.').preferences.direction,'follow');
  assert.equal(style('Szereti, ha ő irányít.').preferences.direction,'lead');
  assert.equal(style('Szereti, ha őt irányítják.').preferences.direction,'follow');
  assert.equal(style('Általában ő kezdeményez.').preferences.direction,'lead');
  for(const text of ['Adni szeret.','Kapni szeret.','Szereti a határozott tempót.']){
    assert.equal(style(text).weight.lead,neutral.weight.lead);
    assert.equal(style(text).weight.follow,neutral.weight.follow);
  }
});

test('only clear pace descriptions count and the aftercare section is independent',()=>{
  for(const [text,pace] of [['nyugodt tempóban','slow'],['lassú tempóban','slow'],['gyors tempóban','brisk'],
    ['tempója nyugodt','slow'],['tempója kényelmes','slow'],['kényelmes tempóban','slow']]){
    assert.deepEqual(style('Stílus: '+text+'; utána gyorsan szeret felöltözni.').preferences,{pace});
    assert.deepEqual(style(text+', utána szereti a lassú sétát.').preferences,{pace});
    assert.deepEqual(style('Adni vagy kapni szeret, '+text+'.').preferences,{pace});
    assert.deepEqual(style(text+', állva vagy ülve.').preferences,{pace});
  }
  for(const text of ['közepes tempóban','magabiztos tempóban','mély tempóban','kapkodó tempóban',
    'Utána szeret gyengéden ölelni.','Együttlét után gyors tempóban megy a dolgára.']){
    assert.deepEqual(style(text),neutral,text);
  }
  assert.deepEqual(style('Irányítani és követni is szeret.').preferences,{});
});

test('the effective text is the only source of new signals, including a deliberate clear',()=>{
  const p=profile('Gyors tempóban; szeret vezetni.');
  p.values.sexuality={value:'Nyugodt tempóban; követni szeret.'};
  assert.deepEqual(intimateStyle(p).preferences,{pace:'slow',direction:'follow'});
  p.values.sexuality.value='';
  assert.deepEqual(intimateStyle(p),neutral);
});

test('no guesses from size, role, negatives, fantasy, another person or unknown data',()=>{
  for(const text of [
    '19,5 cm; vastag és kemény; aktív; passzív; váltott szerepek.',
    'Szerepe: aktív. Méret: 21 cm. Megjelenése határozott.',
    'Nem szeret vezetni; soha nem szereti a gyors tempót; a csókot kerüli.',
    'Talán szeret kezdeményezni; ha van ideje, lassan szeret haladni.',
    'Fantáziája: irányítani; szeretne egyszer gyors tempót kipróbálni.',
    'A partnere szereti a lassú tempót. Szereti a vezető beosztású férfiakat.',
    'Szeret gyorsan haladni? „Szeretek kezdeményezni.”',
    'Lassú vagy gyors tempó; adni vagy kapni szeret; szerep ismeretlen.',
    'Tempója gyors, közepes vagy lassú.',
    'Szereti a nyugodt vagy a kényelmes tempót.'
  ])assert.deepEqual(style(text),neutral,text);
  assert.deepEqual(style('Nem szereti a gyors tempót; lassan szeret haladni.').preferences,{pace:'slow'});
  assert.deepEqual(style('Lassan szeret haladni. Kedveli a gyors tempót.').preferences,{});
});

test('evidence is bounded, does not quote the profile or replace its other signals',()=>{
  const phrase='Élvezi a játékos csókot; tempó: lassú; gyengéd érintéseket szeret; ';
  const s=style(phrase);
  assert.deepEqual(s,style(phrase.repeat(50)));
  assert.doesNotMatch(JSON.stringify(s),/játékos|tempó|gyengéd|érintés/);
  for(const key of ['play','kiss','slow','touch','hold'])assert.ok(s.weight[key]>neutral.weight[key],key);
  const p={...profile(phrase),values:{desire_spark:{value:'Tréfa és humor.'},security:{value:10},play_voice:{value:'Kivár.'}}};
  const before=structuredClone(p),mixed=intimateStyle(p);
  assert.equal(mixed.authored,true);
  assert.ok(mixed.weight.play>s.weight.play);
  assert.ok(Object.values(mixed.weight).every(n=>n>=0&&n<=1));
  assert.deepEqual(p,before);
});

test('different moment estimates in the same scene, no change to public invitations or player controls',()=>{
  const actor=text=>({id:'partner',name:'Teszt',profile:{...profile(text),values:{desire_spark:{value:'Játékos mosoly.'}}}});
  const a=actor('A lassú tempót kedveli. Gyengéd érintéseket szeret.');
  const b=actor('A gyors tempót szereti. Szeret kezdeményezni.');
  const av=momentValues({actor:a},{}),bv=momentValues({actor:b},{});
  assert.ok(av.restraint>bv.restraint&&av.tenderness>bv.tenderness);
  for(const returning of [false,true]){
    const plan=p=>personalPlan(p,{pid:'p',day:2},'company',returning);
    assert.equal(plan(a),plan(b));
  }
  assert.equal(personalStep(b.profile,'privacy'),'privacy');
  for(const person of [a,b]){
    const p=planPresence({people:[person],playerId:'p',locationId:'r',scene:{pace:'slower'},turn:0,
      active:true,control:{control_mode:'partner'},read:()=>({env:{lines:[]},memory:{lines:[]}})});
    assert.deepEqual(p.prompt,[]);
    const sample=p.commit({state:{},speakers:['partner']});
    assert.equal(sample.actors.partner.focus,'slow');
    assert.doesNotMatch(JSON.stringify(sample),/kezdeményezni|érintéseket|preferences/);
  }
});
