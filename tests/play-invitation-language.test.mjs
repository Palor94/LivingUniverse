import {test} from 'node:test';
import assert from 'node:assert/strict';
import {speechMode,adaptInvitation} from '../app/play/invitation-language.mjs';
import {arrivalWorld} from './helpers/arrival-initiative.mjs';

const profile=(speech,play_voice='')=>({values:{speech:{value:speech},play_voice:{value:play_voice},secrets:{value:'PRIVATE'}}});
const guest=profile('Nem beszél: mozdulatokkal, kézjelekkel fejezi ki magát.');
const formal=profile('Csak angolul beszél, udvarias és kimért. A narráció magyar.');
const informal=profile('Könnyed angol spanyol akcentussal. Magyarul csak akkor szól, ha muszáj.');
const mixed=profile('Laza magyar, angol és portugál szavakkal.');
const words={voice:'quiet',step:'kiss',gesture:'„Szeretnél velem lenni?”',followup:'„Megcsókolhatlak?”',alone:true};
const make=(profile,extra={})=>adaptInvitation({profile,seed:'a',kind:'intimacy',words,privateLeisure:true,...extra});

test('only explicit modes in a speech field change the language',()=>{
  assert.equal(speechMode(guest),'gesture');
  for(const p of [formal,informal,profile('Angolul beszél, nyugodt tempóban.'),profile('','Kizárólag angolul beszél.')])assert.equal(speechMode(p),'english');
  for(const p of [mixed,undefined,profile('Nem beszél idegenekkel.'),profile('Nem beszél angolul.'),
    profile('Nem csak angolul beszél, magyarul is.'),profile('Nem beszél, ha ideges.'),
    profile('Néha angolul beszél, egyébként magyarul.'),profile('Kevés szóval, sok gesztussal beszél.'),
    {values:{secrets:{value:'Csak angolul beszél.'}}}]){
    assert.equal(speechMode(p),'default');
    assert.equal(make(p),words);
  }
});

test('speechless invitations stay unquoted and English speech keeps its own voice',()=>{
  assert.notEqual(make(formal).gesture,make(informal).gesture);
  for(const p of [guest,formal,informal])for(const step of ['kiss','hold','slow','touch','lead','follow','ask','privacy','play']){
    const recent=[];
    for(let i=0;i<7;i++){
      const options={words:{...words,step},seed:String(i),recent};
      const r=make(p,options);
      assert.deepEqual(make(p,options),r);
      assert.equal(r.voice,words.voice);assert.equal(r.alone,true);assert.equal(r.step,step);
      for(const field of ['gesture','followup']){
        assert.ok(r[field]);
        assert.doesNotMatch(r[field],/PRIVATE|Szeretnél|Megcsókolhatlak|Hozzád ér\b|megfogja a kezed|átölel|megcsókol/u);
        if(p===guest)assert.doesNotMatch(r[field],/[„”"?!]|mondja|súgja|kérdezi/u);
        else assert.match(r[field],/„[^„”]*[a-z][^„”]*\?”$/u);
        assert.ok(!recent.slice(0,2).some(row=>row[field]===r[field]),step+' '+field);
      }
      if(step==='privacy')assert.doesNotMatch(r.followup,/somewhere|where could|félrevonul|távolabb/iu);
      recent.unshift(r);
    }
  }
});

test('a public aside keeps the history private even after a deferral',()=>{
  for(const p of [guest,formal,informal]){
    const aside=make(p,{aside:true,returning:true,deferred:{step:'kiss',line:'SECRET'}});
    assert.deepEqual(aside,make(p,{aside:true}));
    assert.equal(aside.step,'privacy');
    assert.doesNotMatch(aside.gesture+aside.followup,/SECRET|last time|later|kiss|sleep with|múltkor|csók/iu);
    const later=make(p,{deferred:{step:'kiss',line:'SECRET'}});
    assert.notEqual(later.gesture,make(p).gesture);
    assert.doesNotMatch(later.gesture,/SECRET|we slept|we kissed|lefeküdtünk/iu);
  }
});

test('ordinary invitations follow the speech mode without inventing a second question or addressing an observer',()=>{
  for(const kind of ['offer_seat','challenge','company','closeness','lead','walk','date']){
    const plain={gesture:'„Egyeztessünk?”'};
    const r=make(guest,{kind,words:plain});
    assert.doesNotMatch(r.gesture,/[„”"?!]|mondja|súgja|kérdezi/u);
    assert.ok(!r.followup);
    assert.match(make(formal,{kind,words:plain}).gesture,/„[^„”]*\?”$/u);
    assert.equal(make(mixed,{kind,words:plain}),plain);
  }
  assert.equal(make(guest,{kind:'signal_partner'}),words);
});

for(const p of [guest,formal,informal,mixed])test('the arrival, second question and Play dialogue agree on delivery – '+p.values.speech.value,async t=>{
  const w=await arrivalWorld(t,{adults:true,wish:'pleasure',voice:p.values.speech.value});
  await w.wait();
  const first=(await w.place()).initiative;
  assert.equal(first.kind,'intimacy');
  await w.call('/api/play/initiatives/'+first.id+'/respond',{action:'accept',expectedRevision:first.revision});
  const second=(await w.place()).initiative;
  assert.equal(w.requests.length,0);
  for(const item of [first,second]){
    if(p===guest)assert.doesNotMatch(item.text,/„|mondja|kérdezi/u);
    if(p===formal||p===informal)assert.match(item.text,/„[a-zA-Z ,.?'’-]+\?”$/u);
  }
  await w.call('/api/play/talk',{character_id:w.a.id,channel:'in_person',opener:true});
  const {system,user}=w.requests.at(-1);
  assert.ok(user.includes(first.text)&&user.includes(second.text));
  if(p===guest)assert.match(system,/Nem beszélsz/u);
  if(p===formal||p===informal)assert.match(system,/kimondott szava(?:k|id) angolul/u);
  if(p===mixed)assert.match(system,/magyarul, élőbeszédben/u);
});
