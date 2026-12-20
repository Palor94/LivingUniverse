import test from 'node:test';
import assert from 'node:assert/strict';
import {replyPages} from '../app/public/play-reply-options.js';

const he=text=>({speaker:'character',text});
const me=text=>({speaker:'palor',text});
const talk=(text,extra={})=>({lines:[he(text)],...extra});
const all=(...args)=>replyPages(...args).flat().join(' ');

test('Keep the order and page of six supplied responses and leave stored data alone',()=>{
  const first=['*Visszadobom a labdát.*','Egy pont ide!','Átadom a kört.'];
  const second=['Hány pontig megyünk?','Jöhet a visszavágó.','Mára elég lesz.'];
  const t=talk('Te jössz!',{choices:Object.freeze(first),more_choices:Object.freeze(second)});
  assert.deepEqual(replyPages(t),[first,second]);
  const [a,b]=replyPages(talk('Meghívhatlak egy kávéra?',{choices:first.slice(0,1),more_choices:second.slice(0,2)}));
  assert.equal(a[0],first[0]);
  assert.deepEqual(b.slice(0,2),second.slice(0,2));
  assert.equal(a.length,3);
  assert.equal(b.length,3);
});

test('Two distinct pages on first contact, including phone and group',()=>{
  for(const options of [{},{group:true},{phone:true}]){
    const pages=replyPages(null,options);
    assert.deepEqual(pages.map(p=>p.length),[3,3]);
    assert.equal(new Set(pages.flat()).size,6);
  }
  assert.match(all(null,{group:true}),/sziasztok|hozzátok/i);
  assert.match(all(null,{phone:true}),/írok|írsz|üzenet/i);
  assert.doesNotMatch(all(null,{phone:true}),/\*/);
  assert.notDeepEqual(replyPages(null),replyPages(null,{group:true}));
});

test('Answer the last audible question and leave room for humor, alternatives and a refusal',()=>{
  const t={lines:[he('Sétáljunk?'),me('Később.'),he('*Rám néz.* Meghívhatlak egy kávéra?')]};
  const [a,b]=replyPages(t);
  assert.match(a[0],/igen|persze|szívesen|jöhet/i);
  assert.match(a.join(' '),/kávé/i);
  assert.match(b.join(' '),/inkább|kihagyom|nem kérek/i);
  assert.doesNotMatch(all(t),/sétá/i);
  assert.match(all(talk('Hogy iszod a kávéd?')),/tej|cukor|feketén/i);
  assert.match(all(talk('Lenne kedved egy sétához?')),/sétá|indul|kört/i);
  assert.match(all(talk('Van kedved megismerkedni?')),/ismerk|neved|hívnak/i);
  assert.match(all(talk('Tetszem neked?')),/tetszel|bejössz/i);
  assert.match(all(talk('Megcsókolhatlak?')),/csók/i);
  assert.match(all(talk('Ráérsz holnap?')),/holnap|mikor|idő/i);
});

test('No fallback repeats the recent past, even across accents, casing or gesture markers',()=>{
  const t=talk('Sétáljunk egyet?');
  const original=replyPages(t).flat();
  const recent=original[0].normalize('NFD').replace(/\p{M}/gu,'').toUpperCase().replace(/[\p{P}]/gu,'');
  const fresh=replyPages({lines:[me(recent),...t.lines],choices:[original[1],null],more_choices:[original[1],original[2]]});
  assert.equal(fresh[0][0],original[1]);
  assert.equal(fresh[1][0],original[2]);
  assert.ok(!fresh.flat().includes(original[0]));
  assert.equal(new Set(fresh.flat()).size,fresh.flat().length);
});

test('A full primary page still gets a contextual second page without a new server turn',()=>{
  for(const [text,pattern] of [['Egy kávé?',/kávé|koffein|presszó/i],['Sétálunk?',/sétá|kört|indul/i],['Megcsókolhatlak?',/csók/iu]]){
    const choices=['Jól hangzik.','*Bólintok.*','Adj egy percet.'];
    const [a,b]=replyPages(talk(text,{choices}));
    assert.deepEqual(a,choices);
    assert.ok(b.length>=2);
    assert.match(b.join(' '),pattern);
  }
});

test('A refusal, an interrupted turn and the actual pace stop override stale offers in both pages',()=>{
  for(const lines of [
    [he('Most inkább nem. Kösz.')],[he('Ne érj hozzám!')],[he('Csak beszélgessünk.')],
    [he('Lassabban, kérlek.')],[he('Köszönöm, nem kérek kávét.')],[he('Kívánlak, de most nem.')],
    [he('Még ne, kérlek!')],[he('Nem tetszel.')],[he('Ne érj hozzám, jó?')],[he('Nem akarok most semmit.')],
    [me('Álljunk meg!'),he('Rendben.')],[me('*Palor megáll, és megkérdezi, minden rendben van-e.*'),he('*Megállok.*')],
    [me('Most nem.'),he('Várj!'),he('Megcsókolhatlak?')]
  ]){
    const replies=all({lines,choices:['*Megcsókollak.*'],more_choices:['*Közelebb lépek.*']});
    assert.ok(replies);
    assert.doesNotMatch(replies,/csók|közel|kávé|ölel|érint|flört|randiz|találkoz|hozzád/iu);
  }
  for(const s of ['Ne hagyd abba!','Ne állj meg!','Álljunk meg egy kávéra?','Elég jól ment.','Most nem érsz rá?','Hagyd abba?','Nem szeretném, hogy abbahagyd.','Nem akarom hogy vége legyen.','*Megállok melletted.*']){
    assert.equal(replyPages(talk(s,{choices:['Ez az én sorom.']}))[0][0],'Ez az én sorom.');
  }
});

test('Conclude a settled date or a goodbye without another invitation',()=>{
  for(const s of ['Akkor holnap találkozunk.','Rendben, ott leszek!','Megbeszéltük.','Köszi a kávét, jó volt.','Szia, mennem kell!']){
    assert.doesNotMatch(all(talk(s)),/meghív|mikor|hánykor|ráér|séta|randizz|egy kávé|kedved|hol találkoz/i);
  }
  assert.match(all(talk('Akkor holnap találkozunk?')),/igen|holnap|idő/i);
});

test('No offscreen information, pending fragment, or physical narration by text message',()=>{
  const t=talk('Sétáljunk együtt?',{channel:'phone',body_scene:'TITOK',asides:[he('Megcsókolhatlak?')],summary:'TITOK'});
  assert.match(all(t),/sétá/iu);
  assert.doesNotMatch(all(t),/TITOK|\*|csók/iu);
  assert.doesNotMatch(all(talk('Megcsókolhatlak?',{channel:'phone'})),/\*|csókolj meg|megcsókollak/iu);
  assert.match(all(talk('Sétálunk?',{mode:'group'})),/veletek|ti |nektek/iu);
  assert.doesNotMatch(all(talk('Sétálunk?',{mode:'group'})),/\bveled\b/iu);
  assert.deepEqual(replyPages({status:'closed'}),[]);
  assert.deepEqual(replyPages({lines:[me('Szia!'),{...he('Kávé?'),pending:true}]}),[]);
});

test('A topic can be a recollection, a question about a place or a hard day without any invitation',()=>{
  const tough=talk('Kávét ittam, de a mai nap nagyon megviselt.');
  assert.match(all(tough),/történt|hallgat|segít/i);
  for(const s of ['Sétáltam egyet.','Már a kezemben van a kávé.','Tetszik ez a kávézó?','Kávézni voltam.','Ma randiztam.','Tegnap jó volt a csók.']){
    assert.doesNotMatch(all(talk(s)),/hívlak|bejössz|jólesne|ürügy|tetszel|induljunk|szívesen sétálok|szeretnék egy csókot/iu);
  }
  assert.match(all(talk('Tetszik ez a kávézó?')),/kávézó|hely|tetszik/i);
  assert.doesNotMatch(all(talk('Hogy hívnak?')),/\bpalor/iu);
});

test('Desire, closeness and an embrace each get a direct choice and a slower alternative',()=>{
  for(const [text,yes] of [['Kívánlak.',/kívánlak/iu],['Gyere közelebb.',/közelebb/iu],['Ölelj át.',/átölel|ölelés/iu],['Mit szeretnél?',/közel|csók|ölel/iu]]){
    const [page,other]=replyPages(talk(text));
    assert.match(page.join(' '),yes);
    assert.match([...page,...other].join(' '),/lass|még|most csak|inkább/iu);
    assert.doesNotMatch(all(talk(text,{channel:'phone'})),/\*|odamegyek|közelebb lépek|átölellek/iu);
    assert.doesNotMatch(all(talk(text,{mode:'group'})),/\bkívánunk\b|átölellek|odamegyek/iu);
  }
});

test('Fallbacks stay stable on redraw and vary between unrelated new exchanges',()=>{
  const first=talk('Erről mit gondolsz?');
  const next={lines:[...first.lines,me('Hadd gondoljam át.'),he('Ez mennyire fontos neked?')]};
  assert.deepEqual(replyPages(first),replyPages(first));
  assert.notDeepEqual(replyPages(first)[0],replyPages(next)[0]);
  assert.notDeepEqual(replyPages(talk('Az élet szép.')),replyPages(talk('Van ebben valami.')));
  assert.doesNotMatch(all(next),/hadd gondoljam át|nem tudok/iu);
});

test('Intent comes from the verb and the actual question, including either/or and time',()=>{
  for(const text of ['Komoly vagy velem?', 'Még itt vagy?', 'Biztos vagy benne?', 'Te hol vagy most?', 'Sokat vagy erre?', 'Ki vagy te?', 'Ott vagy?']){
    assert.doesNotMatch(all(talk(text)),/elsőt|második|harmadik/iu);
  }
  for(const text of ['Megiszunk egy kávét?', 'Ráérsz egy kávéra?', 'Ugorjunk be egy kávéra!', 'Meginnál velem egy kávét?'])assert.match(all(talk(text)),/kávé/iu);
  assert.match(all(talk('Ott vagy?',{channel:'phone'})),/itt vagyok/iu);
  for(const text of ['Járunk egyet?', 'Szeretnél sétálni?'])assert.match(all(talk(text)),/sétá/iu);
  assert.match(all(talk('Teát vagy kávét kérsz?')),/teát/iu);
  assert.match(all(talk('Mikor találkozunk?')),/délután|este|időpont/iu);
  assert.doesNotMatch(all(talk('Hol találkozunk?')),/randinak|milyen időpontra/iu);
  assert.doesNotMatch(all(talk('Megcsókoltalak tegnap.')),/szeretnék egy csókot/iu);
});

test('A specific question takes precedence over a scene label or an earlier compliment',()=>{
  for(const beat of ['flirt','kiss','sex','after']){
    const text=all({lines:[{...he('Tetszel nekem. Meginnál velem egy kávét?'),beat}]});
    assert.match(text,/kávé/iu);
    assert.doesNotMatch(text,/csók|tetszel|tempó/iu);
  }
  const first='Én is szeretnék még maradni.';
  assert.equal(replyPages(talk('Nem akarok még elmenni.',{choices:[first]}))[0][0],first);
});

test('Scenes offer different follow-ups, with a choice about pace and a genuine pause',()=>{
  const line=beat=>({...he('*Rám néz.*'),beat});
  const first={lines:[line('sex')]};
  assert.match(all(first),/tempó|lassabban/iu);
  assert.match(all(first),/szusszan|álljunk meg|lassabban/iu);
  assert.notDeepEqual(replyPages(first)[0],replyPages({lines:[...first.lines,me('Igen.'),line('sex')]})[0]);
  assert.match(all({lines:[line('after')]}),/vizet|csend/iu);
  assert.doesNotMatch(all({lines:[line('after')]}),/tempó|folytassuk/iu);
  assert.doesNotMatch(all({lines:[line('sex')]},{phone:true}),/tempó|\*/iu);
  assert.doesNotMatch(all({lines:[me('Álljunk meg!'),line('sex')]}),/tempó|folytassuk|csók/iu);
});
