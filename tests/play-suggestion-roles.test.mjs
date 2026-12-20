import {test} from 'node:test';
import assert from 'node:assert/strict';
import {livingWorld} from './helpers/living-world.mjs';
import {augmentChoices,choiceList,pickChoices,palorReceiving} from '../app/play/suggestions.mjs';
import {suggestionRole} from '../app/play/suggestion-roles.mjs';
import {replyPages} from '../app/public/play-reply-options.js';

const menu=v=>[...v.choices,...v.more_choices];
const active='*Lassabban mozgok benned.*';
const passive='Érzem, ahogy bennem mozogsz.';
const neutral='*Megsimítom a vállad.*';
const open=(w,text)=>w.call('/api/play/talk',{character_id:w.a.id,channel:'in_person',intimate:true,text});
const reload=(w,v)=>w.call('/api/play/conversations/'+v.id);

test('raw group replies still get the existing receiving-side check without assigning a pair',()=>{
  assert.equal(palorReceiving([{id:'first',text:'Benned vagyok.'},{id:'second',text:'Értem.'}]),true);
});

test('active Palor keeps his own perspective on both pages, including after a failed supplement',()=>{
  const reversed=[passive,'*Belül szorítok rád.*','Gyere mélyebbre belém!','Érezni akarom, ahogy belém élvezel.',
    '*Rád szorítok belül.*','Azt akarom, hogy kiürülj belém.','*Ráülök a farkadra.*','Dugj meg!',
    'Maradj bennem.', '*Magamba húzlak.*','*A fenekem izmai megfeszülnek körülötted.*','*A csípőm lassan köröz rajtad.*'];
  for(const text of reversed){
    const inline=[text,active,neutral];
    assert.deepEqual(pickChoices(inline,{role:'active'}),[active,neutral],text);
    assert.deepEqual(augmentChoices(inline,[],{role:'active'}),[active,neutral],text);
  }
  assert.deepEqual(choiceList([active,passive,neutral],{role:'passive'}),[passive,neutral]);
  assert.deepEqual(choiceList([active,passive,neutral]),[active,passive,neutral]);
  const compatible=['Szorítasz belül.','*Alattad fekszem.*','*Magamhoz szorítalak.*','Bennem is felmerült ez a kérdés.'];
  assert.deepEqual(choiceList(compatible,{role:'active'}),compatible);
});

test('a kiss does not turn the receiving partner’s words into Palor choices, even on reload',async t=>{
  const w=await livingWorld(t);
  await w.call('/api/play/settings',{palor_suggestions:'separate',auto_scene:false});
  const wrong=['*Belül szorítok még egyet.*','Azt akarom, hogy belém élvezz.'];
  const inline={reply:'*Megcsókollak.*',beat:'sex',choices:[wrong[0],neutral,wrong[1]]};
  const side={body:{acts:[{by:'Aladár',to:'Palor',act:'csókol',quote:'Megcsókollak'}]},
    choices:[{slot:'lépés',text:active},{slot:'szó',text:passive},{slot:'csavar',text:'Most kicsit lassítok.'}]};
  Object.defineProperty(w.control,'reply',{get(){
    return w.requests.at(-1).system.includes('Palor következő lépéseit javaslod')?side:inline;
  }});
  const v=await open(w,'*Beléd hatolok.*');
  assert.deepEqual(new Set(menu(v)),new Set([neutral,active,'Most kicsit lassítok.']));
  assert.deepEqual(menu(await reload(w,v)),menu(v));
  assert.equal(w.requests.length,2);
  for(const request of w.requests){
    assert.match(request.user,/Palor az aktív[^\n]*Teszt Aladár a passzív/);
    assert.doesNotMatch(request.system,/ha a másik dugja Palort|pózváltás, szerepcsere/);
  }
  assert.ok(wrong.every(s=>!w.requests.at(-1).user.includes(s)));
  const next=await w.turn(v,'Így jó.');
  assert.deepEqual(menu(next),menu(v));
  assert.deepEqual(menu(await reload(w,next)),menu(next));
});

test('only current pair evidence decides a role, including across saved SQL stop markers',()=>{
  const self=text=>({speaker:'palor',text}),partner=text=>({speaker:'character',text});
  const history=[self('Most én vagyok az aktív.'),partner('Veled maradok.')];
  assert.equal(suggestionRole([...history,partner('Benned lehetek?')]),'active');
  assert.equal(suggestionRole([...history,{...partner('Pihenjünk.'),sex_active:0},self('Megölellek.')]),null);
  assert.equal(suggestionRole([...history,partner('Most kihúzod magad belőlem.')]),null);
  assert.equal(suggestionRole([partner('Most én vagyok a passzív.')]),'active');
  assert.equal(suggestionRole([self('Bennem is felmerült, hogy beléd szeretek.')]),null);
  assert.equal(suggestionRole([self('Alul vagyok, te vagy felül.')]),null);
  assert.equal(suggestionRole([self('*Kihúzod magad, most én hatolok beléd.*')]),'active');
  for(const s of ['Beléd szeretek, ha rád gondolok.','*Az ujjaimat beléd csúsztatom.*','*A nyelvemmel hatolok a szádba.*','Tolj belém!','Gyere mélyebbre belém!']){
    assert.equal(suggestionRole([self(s)]),null,s);
  }
  const ids=['p','a'];
  const act={by:'p',to:'a',act:'behatol',with:'pénisz'};
  for(const other of [{with:'ujj'},{target:'száj'},{to:'b'}]){
    assert.equal(suggestionRole([],{ids,body:{acts:[{...act,...other}]}}),null);
  }
  assert.equal(suggestionRole([],{ids,body:{acts:[act]}}),'active');
  assert.equal(suggestionRole([],{ids,body:{acts:[act],owner:{text:'Én vagyok a passzív.'}}}),'passive');
});

test('older mixed suggestions use speaker attribution when the tracked contact no longer says who is active',async t=>{
  const w=await livingWorld(t);
  w.control.reply={reply:'Így lüktetsz bennem.',beat:'sex',choices:[]};
  const v=await open(w,'Látlak.');
  const mixed=['*Körözök rajtad, belül szorítok.*',neutral,'Szeretem a hangod.',active,'Érzem, ahogy kiürülsz belém.',passive];
  w.app.db.prepare('UPDATE play_line_meta SET choices_json=? WHERE line_id=?').run(JSON.stringify(mixed),v.lines.at(-1).id);
  const shown=await reload(w,v);
  assert.deepEqual(menu(shown),[neutral,'Szeretem a hangod.',active]);
  assert.ok(replyPages(shown).flat().every(s=>![mixed[0],mixed[4],passive].includes(s)));
  const fixed=await w.call('/api/play/conversations/'+v.id+'/body',{text:'Palor a passzív, Aladár az aktív fél.'});
  assert.deepEqual(menu(fixed),[mixed[0],neutral,'Szeretem a hangod.',mixed[4],passive]);
  assert.deepEqual(menu(await reload(w,v)),menu(fixed));
});

test('a new ID-bound body from the second call also screens the first three inline buttons',async t=>{
  const w=await livingWorld(t);
  await w.call('/api/play/settings',{palor_suggestions:'separate'});
  const inline={reply:'*A csípőm már a tiéden, teljesen magamba fogadtalak.*',beat:'sex',choices:[passive,neutral,'Jó így veled.']};
  const side={body:{acts:[{by:'Palor',to:'Aladár',act:'behatol',with:'pénisz',quote:'teljesen magamba fogadtalak'}]},choices:[active]};
  Object.defineProperty(w.control,'reply',{get(){
    return w.requests.at(-1).system.includes('Palor következő lépéseit javaslod')?side:inline;
  }});
  const v=await open(w,'Maradjunk így.');
  assert.deepEqual(new Set(menu(v)),new Set([neutral,'Jó így veled.',active]));
  const stored=w.app.db.prepare('SELECT choices_json FROM play_line_meta WHERE line_id=?').get(v.lines.at(-1).id);
  assert.deepEqual(JSON.parse(stored.choices_json),menu(v));
});

test('a current role declaration beats a previous role, posture and an inconsistent model reply',async t=>{
  const w=await livingWorld(t);
  w.control.reply={reply:'*Beléd hatolok.*',beat:'sex',choices:[passive,active]};
  const v=await open(w,'Csak lassan.');
  assert.deepEqual(menu(v),[passive]);
  const changed=await w.turn(v,'Most én vagyok az aktív fél, Aladár a passzív. *Alatta fekszem.*');
  assert.deepEqual(menu(changed),[active]);
  assert.deepEqual(menu(await reload(w,changed)),[active]);
  w.control.reply={reply:'*Hanyatt fekszem.*',beat:'sex',choices:[passive,active]};
  const next=await w.turn(changed,'Így jó.');
  assert.deepEqual(menu(next),[active]);
  w.control.reply={reply:'Igen.',beat:'after',choices:[neutral,passive,active]};
  const resting=await w.turn(next,'Pihenjünk egy kicsit.');
  assert.equal(resting.mode,'intimate');
  assert.deepEqual(new Set(menu(resting)),new Set([neutral,active]));
});

test('a role correction survives a posture update but yields to a new narrated change',async t=>{
  const w=await livingWorld(t);
  w.control.reply={reply:'*Beléd hatolok.*',beat:'sex',choices:[]};
  const v=await open(w,'Csak lassan.');
  await w.call('/api/play/conversations/'+v.id+'/body',{text:'Én aktív, Aladár passzív.'});
  w.control.reply={reply:'*Hanyatt fekszem.*',beat:'sex',choices:[active,passive]};
  const next=await w.turn(v,'Így jó.');
  assert.deepEqual(menu(next),[active]);
  assert.deepEqual(menu(await reload(w,next)),[active]);
  const swap=await w.turn(next,'Most cserélünk. *Már bennem vagy.*');
  assert.deepEqual(menu(swap),[passive]);
});
