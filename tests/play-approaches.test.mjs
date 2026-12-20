import test from 'node:test';
import assert from 'node:assert/strict';
import {replyApproaches,choiceKind} from '../app/public/play-approaches.js';

const other=text=>({speaker:'character',text});
const me=text=>({speaker:'palor',text});
const coffee='Meginnál velem egy kávét?';
const chat=(text=coffee,extra={})=>({channel:'in_person',status:'open',mode:'normal',lines:[other(text)],...extra});
const options=text=>replyApproaches(chat(text));

test('unstructured current cues support a range of choices without reviving an old stop',()=>{
  const turn={...other('*Elmosolyodom.* Talán sejted, miért.'),beat:'flirt',spark:1};
  const past=[me('Álljunk meg!'),other('Rendben.')];
  const page=replyApproaches(chat('',{lines:[...past,me('Szia!'),other('Szia!'),me('Mi újság?'),turn]}));
  assert.equal(page.length,3);
  for(const item of page)assert.equal(choiceKind(item.text),item.kind);
  assert.deepEqual(replyApproaches(chat('',{lines:[me('Álljunk meg!'),turn]})),[]);
  assert.deepEqual(replyApproaches(chat('',{lines:[{...turn,spark:-1}]})),[]);
  assert.equal(choiceKind('*Kicsit közelebb lépek.* Hogy vagy?'),'gesture');
  assert.equal(choiceKind('Tényleg örülök, hogy találkoztunk.'),'honest');
  assert.equal(choiceKind('*Rám néz, aztán felém fordul.*'),null);
});

test('The three tones answer the actual coffee offer in order, even after narration',()=>{
  const expected=[
    {kind:'humor',text:'A kávé csak ürügy, ugye?'},
    {kind:'honest',text:'Igen, jó veled lenni.'},
    {kind:'gesture',text:'*Rád mosolygok.* Jöhet.'}
  ];
  for(const s of [coffee,'*Elmosolyodom.* Meghívhatlak egy kávéra?', 'Igyunk egy kávét!', 'Egy kávé?'])assert.deepEqual(options(s),expected);
  assert.deepEqual(replyApproaches(chat(coffee,{side_game:{stage:'start'}})),expected);
});

test('Do not add a page to a private, ended, busy, group, or game turn',()=>{
  for(const extra of [
    {channel:'phone'},{mode:'group'},{status:'closed'},{guests:[{id:'one'}]},{participants:[{id:'one'},{id:'two'}]},
    {mode:'intimate'},{intimate_now:true},{leaving:'Indulok'},{encounter:{game:{phase:'guess'}}},
    {side_game:{stage:'play'}},{side_game:{stage:'waiting'}},{side_game:{stage:'date'}},
    {lines:[]},{lines:[other(coffee),me('Jó.')]},{lines:[{...other(coffee),pending:true}]},
    {lines:[{...other(coffee),speaker_id:'guest:a'}]},{lines:[{...other(coffee),sex_active:1}]}
  ])assert.deepEqual(replyApproaches(chat(coffee,extra)),[]);
  assert.deepEqual(replyApproaches(null),[]);
});

test('Prior boundaries, goodbyes and distress suppress the humorous page even with a tempting keyword',()=>{
  for(const s of ['Állj meg!', 'Most inkább nem.', 'Ne érj hozzám.', '*Megállok.*', 'Csak beszélgessünk.']){
    for(const speaker of [me,other])assert.deepEqual(replyApproaches(chat(coffee,{lines:[speaker(s),other('Rendben.'),other(coffee)]})),[]);
  }
  for(const s of ['Szia! Mennem kell.', 'Tetszel, de most nem.', 'Meghalt a barátom. '+coffee,
    'Kicsit félek. Sétáljunk?', 'Nagyon rossz napom volt, meginnál velem egy kávét?',
    'Megbeszéltük, holnap találkozunk.', 'Nem akarlak megbántani. Sétáljunk?', 'Ne viccelj, ez komoly. Hogy vagy?',
    'Most sem tetszel nekem.', 'Nem is tetszem neked, ugye?', 'Örülök, hogy látlak, de sietnem kell.', 'Kívánlak. Sétáljunk?']){
    assert.deepEqual(options(s),[],s);
  }
});

test('Only public, current clues count. A recollection or an uncertain situation is not an invitation',()=>{
  for(const s of ['Kávét ittam.', 'Most sétáltam egyet.', 'Azt mondta, hogy tetszel neki.', 'Tegnap hívtalak kávézni.', 'Ablak.',
    'Ő kérdezte: „Meginnál velem egy kávét?”','Én kávét ittam, te mit kérsz?', 'Azt kérdezted, hogy meginnál velem egy kávét?']){
    assert.deepEqual(replyApproaches(chat(s,{asides:[other(coffee)],summary:coffee,lines:[other(coffee),me('Rendben.'),other(s)]})),[],s);
  }
  const lines=[other(coffee),me('Máskor.'),other('*Rád nézek.* Van kedved sétálni?')];
  const walk=replyApproaches(chat(coffee,{lines}));
  assert.match(walk.map(x=>x.text).join(' '),/séta|sétá|kör/iu);
  assert.doesNotMatch(walk.map(x=>x.text).join(' '),/kávé/iu);
  assert.notDeepEqual(options('Kávét vagy teát kérsz?'),options(coffee));
  assert.deepEqual(replyApproaches(chat(coffee,{lines:[me('Igen, jó veled lenni.'),other(coffee)]})),[]);
});

test('Variations stay in first person, are deterministic and round-trip to their tone',()=>{
  const all=new Set();
  for(const text of [coffee,'Hogy iszod a kávéd?','Sétálnál velem?','Szia!','Hogy vagy?','Tetszem neked?',
    'Jó veled lenni.', 'Van kedved ismerkedni?', 'Jól nézel ki.', 'Mi jár a fejedben?', 'Örülök, hogy látlak!',
    'Kérsz egy teát?', 'Kávét vagy teát kérsz?', 'Találkozzunk újra!', 'Mesélsz magadról?', '*Elmosolyodom.*']){
    const rows=options(text);
    assert.deepEqual(options(text),rows);
    assert.deepEqual(rows.map(r=>r.kind),['humor','honest','gesture'],text);
    assert.match(rows[2].text,/^\*[^*]+\*/u);
    for(const row of rows){
      assert.equal(choiceKind(row.text),row.kind,row.text);
      assert.doesNotMatch(row.text,/\bPalor\b|ígérem|ott leszek|találkozzunk|holnap|leülök|felállok|asztal|pohár|megfogom|ölellek/iu);
      all.add(row.text);
    }
  }
  assert.ok(all.size>=28);
});

test('Hand-typed cues are recognized conservatively without inferring a tone from ordinary prose',()=>{
  for(const [kind,texts] of Object.entries({
    gesture:['*Rád mosolygok.*','*Bólintok.*','*Rád kacsintok.* Igen.', '*Elmosolyodom.*'],
    humor:['A kávé csak ürügy, ugye?', 'Csak vicceltem!', 'Csak ugratlak.'],
    honest:['Jó veled lenni.', 'Őszintén, jól érzem magam veled.', 'Nagyon tetszel nekem.', 'Kedvellek.'],
    pause:['Álljunk meg!', 'Most inkább nem.', 'Lassítsunk egy kicsit.', 'Tartsunk egy kis szünetet.']
  }))for(const text of texts)assert.equal(choiceKind(text),kind,text);
  for(const text of [null,'','Kávé.', 'Igen.', 'Nem tudom.', 'Ő nevet.', '*Rám mosolyog.*','Ne állj meg!',
    'Jó veled lenni?', 'Nem viccelek.', 'Hogy vagy?', 'Kedvellek, de most mennem kell.'])assert.equal(choiceKind(text),null,text);
});
