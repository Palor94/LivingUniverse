import {test} from 'node:test';
import assert from 'node:assert/strict';
import {livingWorld} from './helpers/living-world.mjs';
import {speechIssues,speechHint,lightenAside} from '../app/play/dialogue-style.mjs';

const stack='Maradsz? Mit innál? És mikor mész haza?';
const explanation='Várok rád. Úgy értem, azért maradok itt, mert fontos vagy. Más szóval, azt akarom mondani, hogy itt foglak megvárni.';
const familiar=['Hát, elég volt mára, tesó.','*Felnézek.* Hát, rosszul aludtam, tesó.'];

test('one question means one decision, excluding quoted words, gestures, tags and alternatives',()=>{
  for(const s of [stack,'Hogy hívnak? Mi járatban vagy?', 'Maradsz?? *A székre mutatok.* Kérsz kávét?',
    'Hová mész? Mikor látlak megint?', 'How was lunch? Where are you going?']){
    assert.match(speechIssues(s).join(' '),/kérdés/iu,s);
  }
  for(const s of ['Kávét vagy teát?', 'Kávét? Vagy inkább teát?', 'Te is??!', 'Mi? Tényleg elmész?',
    'Azt mondta: „Hogy vagy? Jössz?” Te mit mondtál?', 'Eljössz? Jó?', '*Jöhet? Kérdőn nézek rád.* Indulhatunk?',
    '„Vársz rám?” – ennyi állt a papíron.', 'Itt várok. Te?']){
    assert.deepEqual(speechIssues(s),[],s);
  }
  assert.deepEqual(speechIssues(stack,[],{playerText:'Tegyél fel három kérdést!'}),[]);
  assert.ok(speechIssues(stack,[],{playerText:'Ne tegyél fel több kérdést!'}).length);
  assert.ok(speechIssues(stack,[],{playerText:'Kérdezz a páromról.'}).length);
});

test('explanatory loops differ from a requested story or a detailed action',()=>{
  assert.match(speechIssues(explanation).join(' '),/magyaráz/iu);
  assert.ok(speechIssues(explanation,[],{playerText:'Ne magyarázd túl.'}).length);
  const loop='Örülök, hogy itt vagy. Azért örülök, mert hiányoztál. Ezért örülök annyira, hogy végre ideértél.';
  assert.match(speechIssues(loop).join(' '),/magyaráz/iu);
  assert.deepEqual(speechIssues(loop,[],{playerText:'Fejtsd ki, miért örülsz.'}),[]);
  for(const playerText of ['Fejtsd ki, kérlek.', 'Mondd el részletesen, mire gondolsz!', 'Meséld el az egészet.']){
    assert.deepEqual(speechIssues(explanation,[],{playerText}),[]);
  }
  for(const s of ['Mert hiányoztál.','A fél ötöst lekéstem. A következőn már a sofőr integetett. Utána még futottam is egy kört. Ilyen napom volt.',
    '*'+explanation+'* Csak így.', 'Várj, úgy értem, előbb téged szeretnélek hallani.', 'Nem. Nem akarok most beszélni róla.']){
    assert.deepEqual(speechIssues(s),[],s);
  }
});

test('a motif is counted once per reply and the cue does not repeat private details',()=>{
  const cue=speechHint(familiar,'Aladár');
  assert.match(cue,/Aladár.*megszólítás/iu);
  assert.doesNotMatch(cue,/rosszul|aludtam|tesó|elég/iu);
  assert.match(speechIssues('Na, tesó, most te jössz.',familiar).join(' '),/megszólítás/iu);
  assert.match(speechIssues('Hát, még nem.',familiar).join(' '),/felütés/iu);
  assert.match(speechIssues('Az a helyzet, hogy mennem kell.', ['Az a helyzet, hogy félek.', 'Az a helyzet, másra gondoltam.']).join(' '),/fordulat/iu);
  assert.match(speechIssues('Na, bazmeg, már késő.', ['Baszd meg, havazik!', 'Hát bazdmeg, induljunk.']).join(' '),/fordulat/iu);
  assert.match(speechIssues('A rézfán fütyülőjét, elkéstem.', ['A rézfán fütyülőjét! Hideg van.', 'A rézfán fütyülőjét, még egy kör?']).join(' '),/fordulat/iu);
  assert.match(speechIssues('Indulás, kapitányom!', ['Kapitányom, itt vártalak.', 'Ezt nézd, kapitányom.']).join(' '),/fordulat/iu);
  assert.deepEqual(speechIssues('Köszönöm, jól vagyok.', ['Köszönöm, megvan.', 'Köszönöm, kérek még.']),[]);
  assert.deepEqual(speechIssues('Hát, igen, tesó.',familiar.slice(-1)),[]);
  assert.deepEqual(speechIssues('Megjött a tesó is.',familiar),[]);
  assert.deepEqual(speechIssues('A hátam fáj.',familiar),[]);
  assert.deepEqual(speechIssues('Jó.', ['Jó.', 'Jó.']),[]);
  assert.equal(speechHint(['*Nézd, tesó.*','„Hát, tesó.”']), '');
  assert.match(speechHint(['Sietsz?', 'Jössz?']),/kérdés/iu);
});

async function setup(t,guard='on'){
  const w=await livingWorld(t);
  await w.call('/api/play/settings',{reply_guard:guard,palor_suggestions:'inline'});
  const plan=(first,second)=>{
    const n=w.requests.length;
    Object.defineProperty(w.control,'reply',{configurable:true,get(){
      return {reply:w.requests.length===n+1?first:second,beat:'talk'};
    }});
    return ()=>w.requests.length-n;
  };
  return {...w,plan};
}

test('a first approach and a lead each get at most one combined repair, with one final persisted turn',async t=>{
  const w=await setup(t);
  const count=w.plan(stack,'Hagytam neked helyet.');
  const chat=await w.call('/api/play/talk',{character_id:w.a.id,channel:'in_person',opener:true});
  assert.equal(count(),2);
  assert.match(w.requests.at(-1).user,/egyetlen kérdés/iu);
  assert.equal(chat.lines.at(-1).text,'Hagytam neked helyet.');
  const n=w.plan(explanation+' '+stack,'*Odébb húzom a széket.* Ráérek.');
  const c=await w.call('/api/play/talk',{conversation_id:chat.id,initiative:'lead'});
  assert.equal(n(),2);
  assert.equal(c.lines.length,chat.lines.length+1);
  assert.equal(c.lines.at(-1).text,'*Odébb húzom a széket.* Ráérek.');
  assert.match(w.requests.at(-1).user,/magyaráz/iu);
  assert.doesNotMatch(JSON.stringify(c.lines),/Mit innál/);
});

test('an optional check preserves a personal voice but breaks the third repeated opening or address',async t=>{
  const w=await setup(t);
  w.control.reply={reply:familiar[0]};
  const c=await w.start('in_person');
  w.control.reply={reply:familiar[1]};
  const next=await w.turn(c,'Mi a baj?');
  const count=w.plan('Hát, még zúg a fejem, tesó.', 'A fejem még zúg egy kicsit.');
  const fixed=await w.turn(next,'Jobban vagy már?');
  assert.equal(count(),2);
  assert.match(w.requests.at(-2).user,/megszólítás/u);
  assert.equal(fixed.lines.at(-1).text,'A fejem még zúg egy kicsit.');
});

test('a detachable, repeated aside can be dropped locally without changing an action, quote or attribution',()=>{
  const recent=['Ne siess, Palor.', 'Palor, foglalj helyet!'];
  const fix=reply=>lightenAside({reply},recent).reply;
  assert.equal(fix('Palor, megyek én is.'),'Megyek én is.');
  assert.equal(fix('*Felállok.* Most indulhatunk, Palor?'),'*Felállok.* Most indulhatunk?');
  assert.equal(fix('Palor, épp erre gondoltam.'),'Épp erre gondoltam.');
  assert.equal(fix('Hű, Palor, látod ezt?'),'Hű, látod ezt?');
  for(const s of ['Palor!', 'Szia, Palor!', 'Szia, Palor! Mi újság?', 'Ne, Palor. Kértem, hogy hagyd abba.',
    '*Felnézek.* Ne tedd, Palor!', 'Palor, állj meg egy kicsit.', 'Most lassabban, Palor.',
    'Ő Palor, a barátom.', 'Azt mondta: „Indulunk, Palor?”', 'A neved Palor.', '*Rád nézek.* Palor?']){
    assert.equal(fix(s),s);
  }
  const line='Jössz velem, Palor?';
  assert.deepEqual(speechIssues('Ne, Palor. Kértem, hogy hagyd abba.',recent),[]);
  const draft={reply:line,flow:[{status:'offered',quote:line}]};
  assert.equal(lightenAside(draft,recent),draft);
  assert.equal(lightenAside({reply:line},recent.slice(-1)).reply,line);
  assert.equal(lightenAside({reply:'Hű, bazdmeg, mekkora hal!' },['Bazmeg, mekkora!', 'Na, baszd meg, ez igen.']).reply,'Hű, mekkora hal!');
});

test('a repeated vocative costs no review and the displayed and persisted speech agree',async t=>{
  const w=await setup(t);
  w.control.reply={reply:'Itt a leveled, Palor.'};
  const c=await w.start('in_person');
  w.control.reply={reply:'Palor, egész reggel vártalak.'};
  await w.turn(c,'Jött még valami?');
  const count=w.plan('Menjünk együtt, Palor?', 'Felesleges újrafogalmazás.');
  const reply=await w.call('/api/play/talk',{conversation_id:c.id,initiative:'lead'});
  assert.equal(count(),1);
  assert.equal(reply.lines.at(-1).text,'Menjünk együtt?');
  assert.equal(w.app.db.prepare('select text from active_play_lines where id=?').get(reply.lines.at(-1).id).text,'Menjünk együtt?');
});

test('guard off, explicit requests and a review that did not improve the line preserve the original',async t=>{
  const w=await setup(t,'off');
  let count=w.plan(stack,'Második.');
  const first=await w.start('in_person');
  assert.equal(count(),1);
  assert.equal(first.lines.at(-1).text,stack);
  await w.call('/api/play/settings',{reply_guard:'on'});
  count=w.plan(explanation,'Második.');
  await w.turn(first,'Meséld el részletesen!');
  assert.equal(count(),1);
  count=w.plan('Hová mész? Meddig maradsz?',stack);
  const c=await w.turn(first,'Mi jutott eszedbe?');
  assert.equal(count(),2);
  assert.equal(c.lines.at(-1).text,'Hová mész? Meddig maradsz?');
});
