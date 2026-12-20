import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {randomUUID} from 'node:crypto';
import {livingWorld,entry} from './helpers/living-world.mjs';
import {installMcpChanges} from '../app/mcp-changes.mjs';
import {profileVersion} from '../app/character-edit.mjs';
import {defaultTemplate} from '../app/ghost-profile.mjs';
import {playProfileReader,playIntimacyText,hasDirectIntimacy,hasBodyDetail,intimacyExcerpt,preferredEnding} from '../app/play/intimacy-profile.mjs';
import {intimacyPreferences,profileText,castProfileTexts} from '../app/profile-prompt.mjs';
import {prepareIntimacyArc,intimacyArcPrompt,commitIntimacyArc,intimacyArcBeat} from '../app/play/intimacy-arc.mjs';
import {updateDynamics} from '../app/play/scene-dynamics.mjs';
import {updateActions} from '../app/play/scene-actions.mjs';
import {momentValues,planPresence} from '../app/play/intimate-presence.mjs';
import {intimateTopic} from '../app/play/intimate-topic.mjs';
import {intimateCard} from '../app/intimate-card.mjs';
import {npcPreferences,npcFit} from '../app/world-intimacy.mjs';

const date='2026-12-19T16:30:00.000Z',later='2026-12-19T19:00:00.000Z';
const profile=value=>({values:{sexuality:entry(value)},template:defaultTemplate,legacy:{sexuality:'NEW'},proposals:[],history:[]});
function ledger(t){
  const db=new DatabaseSync(':memory:');t.after(()=>db.close());
  db.exec('CREATE TABLE mcp_changes(operation,status,applied_at,payload_json,result_json)');
  const add=({id='a',status='applied',time=date,before='A',text='NEW',auth='trusted_local_configuration'}={})=>
    db.prepare('INSERT INTO mcp_changes VALUES(?,?,?,?,?)').run('character_update',status,time,
      JSON.stringify({character_id:id,before:{sexuality:before},after:{sexuality:text}}),JSON.stringify({authorization:auth}));
  const a=profile('OLD'),b=profile('OTHER'),read=playProfileReader(db,{get:id=>structuredClone(id==='a'?a:b)});
  return {a,b,add,read};
}

test('the current interview drives flirting, the full card and NPC preferences without overwriting fields',t=>{
  const {a,read,add}=ledger(t);
  const text='Meleg. Verzatil, inkább top. Farka keményen kb. 17,5 cm. Szereti a lassú közeledést. Tempója lassú. Utána pihen.';
  a.legacy.sexuality=text;
  a.legacy.appearance='Barna szem. Fanszőrzete rövidre nyírt.';
  a.values.anatomy=entry('Pénisz: 11 cm. Kék tetoválás.');
  add({text});
  const p=read('a'),raw=JSON.stringify(p);
  const arc=intimacyPreferences(p).join('\n');
  assert.match(arc,/Szerep: váltós, inkább top/);
  assert.equal(arc.split('17,5 cm').length,2);
  assert.match(arc,/Fanszőrzete rövidre nyírt/);
  assert.match(arc,/Saját ízlés: Szereti a lassú közeledést/);
  assert.doesNotMatch(arc,/Fétisek:|11 cm|OLD/);
  const body=profileText(p,{explicit:true,preferencesInArc:true});
  assert.doesNotMatch(body,/11 cm/);
  assert.match(body,/Kék tetoválás/);
  const flirt=profileText(p,{flirt:true});
  assert.match(flirt,/váltós[\s\S]*lassú közeledést/);
  for(const s of [flirt,profileText(p,{use:'agent',secrets:true}),...castProfileTexts([p],{flirt:true}).texts]){
    assert.doesNotMatch(s,/11 cm|17,5 cm|Fanszőr|OLD/);
    assert.match(s,/Barna szem/);
  }
  const prefs=npcPreferences(p);
  assert.equal(prefs.role,'váltós');
  assert.equal(prefs.likes.size,0);
  assert.equal(JSON.stringify(p),raw);
  a.values.sexual_role=entry('passzív');
  a.values.penis_size=entry('18 cm');
  a.values.pubic_hair=entry('');
  assert.equal(npcPreferences(read('a')).role,'passzív');
  const updated=intimacyPreferences(read('a')).join('\n');
  assert.match(updated,/Szerep: passzív[\s\S]*18 cm/);
  assert.doesNotMatch(updated,/17,5 cm|11 cm|Fanszőr|inkább top/);
});

test('only clear self labels are read as roles or fetish tags and explicit clears take priority',t=>{
  const {a,read,add}=ledger(t);
  const pick=text=>{a.legacy.sexuality=text;add({text});return read('a');};
  for(const text of ['Aktív sportoló.','Aktív a munkájában.','Partnere top.','Nem passzív.','Inkább bottom lenne?','Domináns és kezdeményez.'])
    assert.equal(npcPreferences(pick(text)).role,'',text);
  const top=pick('Meleg. Agresszív top. Fétisek: bőr (cipő, kabát), latex.');
  assert.deepEqual([...npcPreferences(top).likes],['bőr','latex']);
  const other=pick('Passzív, bottom. Fétise: latex.');
  assert.deepEqual(npcFit(npcPreferences(top),npcPreferences(other)).shared,['latex']);
  assert.match(intimateCard(top,'flirt'),/bőr \(cipő, kabát\)/);
  assert.equal(npcFit(npcPreferences(top),npcPreferences(top)).rank,-1);
  const softer=pick('Inkább top. Szereti a lassú közeledést.');
  assert.ok(npcFit(npcPreferences(top),npcPreferences(softer)).rank>=0);
  for(const text of ['Inkább top, de passzívra is nyitott.','Inkább aktív, de a passzív szerepre is nyitott.','Inkább top, kényelmes, nem sietős tempóval.']){
    const lean=pick(text);
    assert.equal(npcPreferences(lean).role,'aktív',text);
    assert.match(intimateCard(lean,'flirt'),/Szerep: inkább aktív/);
    assert.ok(npcFit(npcPreferences(top),npcPreferences(lean)).rank>=0);
  }
  assert.equal(npcPreferences(pick('Agresszív, kontrollált top.')).role,'aktív');
  assert.equal(npcPreferences(pick('Főleg passzív, „brat” bottom.')).role,'passzív');
  for(const text of ['Top, de csak a partnere szerint.','Passzív, de már nem az.','Top, passzív.','Inkább top vagy bottom?'])
    assert.equal(npcPreferences(pick(text)).role,'',text);
  a.values.sexual_role=entry('');
  a.values.fetishes=entry('');
  const cleared=pick('Passzív, bottom. Fétisek: selyem.');
  assert.equal(npcPreferences(cleared).role,'');
  assert.equal(intimateCard(cleared,'flirt'),'');
  assert.doesNotMatch(intimacyPreferences(cleared).join('\n'),/bottom|selyem/);
});

test('a current interest follows the roommate through names and pronouns, not ordinary conversation',t=>{
  const {a,read,add}=ledger(t);
  const desire='Izgatja, ha a szobatársa rányit egy intim pillanatban.';
  const write=text=>{a.legacy.sexuality=text;add({text});};
  const history=[{speaker:'palor',text:'Dénes, a szobatársad, izgatna téged?'},{speaker:'character',text:'Dénes csak barát.'}];
  const ask=(player,options={})=>intimateTopic(read('a'),{player,history,...options});
  assert.equal(ask('És vele?'),'');
  write(desire);
  for(const s of ['És vele?','És Dénes?','És ha ő is benne lenne?','De miért ne?','Hát egy barát is megdughat.'])
    assert.match(ask(s),/korábbi tartózkodásodat/);
  assert.match(ask('Dénesre nem izgultál még fel korábban?',{history:[],roommateName:'Nagy Dénes'}),/múltra/);
  assert.match(ask('Nem izgatna, ha a szobatársad rányitna?',{history:[]}),/barátság/);
  assert.match(ask('Dugasd meg magad a szobatársaddal!',{history:[]}),/barátság/);
  for(const s of ['A szobatársad ma dolgozik?','Mit szeretnél enni?','Dénes hozza a könyvet?','Hagyjuk a szobatársad, már nem izgat.',
    'Vele dolgozol ma?','Nem érdekel, hogy a szobatársad izgat-e.',
    '*A szobatársad rányitott.*','Az én szobatársamra izgulsz?','„Dénes izgatna?”','Állj meg! Dénesre gondolj.'])
    assert.equal(ask(s),'',s);
  assert.equal(ask('Miért ne?',{history:[...history,{text:'Kérsz kávét?'},{text:'Nem.'}]}),'');
  write('Szereti a szobatársát, mint barátot.');
  assert.equal(ask('És vele?'),'');
  write(desire+' Nem akar szexet a szobatársával.');
  assert.equal(ask('És vele?'),'');
});

test('only the current, applied trusted field switches the private Play source, by ID',t=>{
  const {a,read,add}=ledger(t);
  for(const status of ['pending','approved','rejected','conflict','expired'])add({status});
  add({time:'2026-12-01T10:00:00.000Z'});add({auth:'human_review'});add({before:'NEW'});add({text:'stale'});
  assert.equal(playIntimacyText(read('a')),'OLD');
  add();
  const p=read('a');
  assert.equal(playIntimacyText(p),'NEW');
  assert.equal(playIntimacyText(read('b')),'OTHER');
  assert.equal(JSON.stringify(p),JSON.stringify(a));
  assert.equal(a.values.sexuality.value,'OLD');
  assert.doesNotMatch(profileText(p),/NEW|OLD/);
  assert.doesNotMatch(profileText(p,{use:'agent',explicit:true}),/NEW|OLD/);
  assert.match(profileText(p,{explicit:true}),/NEW/);
  assert.doesNotMatch(profileText(p,{explicit:true,preferencesInArc:true}),/NEW|OLD/);
  assert.match(castProfileTexts([p],{explicit:true,intimate:true}).texts[0],/NEW/);
  a.legacy.sexuality='Different edit';
  assert.equal(hasDirectIntimacy(read('a')),false);
});

test('a later field decision, including explicit clear or re-acceptance, wins over a prior direct edit',t=>{
  const {a,read,add}=ledger(t);add();
  a.history.push({at:later,version:1,values:structuredClone(a.values)});
  a.values.goals=entry('Elsewhere');
  assert.equal(playIntimacyText(read('a')),'NEW');
  a.proposals.push({status:'accepted',accepted_values:{sexuality:entry('OLD')},decided_at:later});
  assert.equal(playIntimacyText(read('a')),'OLD');
  a.proposals.length=0;
  a.history.push({at:later,version:2,manual:true,values:structuredClone(a.values)});
  a.manual={sexuality:3};
  assert.equal(playIntimacyText(read('a')),'OLD');
  a.values.sexuality=entry('');
  assert.equal(playIntimacyText(read('a')),'');
  a.legacy.sexuality='Next';add({text:'Next',time:'2026-12-20T09:00:00.000Z'});
  assert.equal(playIntimacyText(read('a')),'Next');
  a.legacy.sexuality='';add({text:'',time:'2026-12-20T10:00:00.000Z'});
  assert.equal(playIntimacyText(read('a')),'');
  assert.deepEqual(intimacyPreferences(read('a')),[]);
});

test('private group details stay with the right speaker, with late details and no invented player preferences',t=>{
  const {a,b,read,add}=ledger(t);
  const long='Kezdet. '+('Egy mondat. '.repeat(180))+'Mérete 16,5 cm. Utána csendben marad.';
  a.legacy.sexuality=long;b.legacy.sexuality='B-SAJÁT';
  add({text:long});add({id:'b',text:'B-SAJÁT'});
  const cast=[{id:'p',name:'Palor',profile:profile('P-TITOK')},{id:'a',name:'A',profile:read('a')},{id:'b',name:'B',profile:read('b')}];
  const plan=prepareIntimacyArc({enabled:true,active:true,history:[],playerId:'p',cast});
  const text=intimacyArcPrompt(plan);
  assert.match(text,/A saját preferenciái:[\s\S]*16,5 cm[\s\S]*csendben marad[\s\S]*B saját preferenciái:[\s\S]*B-SAJÁT/);
  assert.doesNotMatch(text,/OTHER|OLD|P-TITOK/);
  assert.doesNotMatch(intimacyArcPrompt({...plan,pace:'stop'}),/16,5|B-SAJÁT/);
  assert.ok(intimacyExcerpt(long).length<=1400);
});

test('a measurement belongs to this actor only when attributed to him, even near the end of long text',t=>{
  const {a,read,add}=ledger(t);
  for(const text of ['A partnere 18 cm-t kedvel.','Magassága 190 cm.','Nem tudni, hogy 16 cm-e.','Mérete ismeretlen.']){
    a.legacy.sexuality=text;add({text});
    assert.equal(hasBodyDetail(read('a')),false);
  }
  for(const text of ['Próba, '.repeat(230)+'mérete 16,5 cm.','Próba. '.repeat(225)+'Magassága 190 cm. Mérete 16,5 cm.']){
    a.legacy.sexuality=text;add({text});
    assert.equal(hasBodyDetail(read('a')),true);
    assert.match(intimacyExcerpt(text),/16,5 cm/);
    assert.ok(intimacyExcerpt(text).length<=1400);
  }
  for(const text of ['Utána a partnere csendben marad.','Utána esetenként megölelné.','Utána néha beszélget.'])
    assert.equal(preferredEnding(profile(text)),null);
});

test('same encounter, opposite preferences change delivery and estimates, without scoring size or moving roles',t=>{
  const {a,read,add}=ledger(t);
  const make=text=>{a.legacy.sexuality=text;add({text});return {id:'a',name:'A',profile:read('a')};};
  const x=make('Tempója lassú. 16 cm. Utána csendben marad.'),y=make('Tempója gyors. 16 cm. Utána megöleli a partnerét.');
  const z=make('Tempója lassú. 22 cm. Utána csendben marad.');
  const scene={cast_ids:['p','a'],pace:'slower',actions:[{by:'a',to:'p',act:'behatol'}],individual:{a:{phase:'building'}}};
  const before=structuredClone(scene);
  const plan=(actor,opts={})=>planPresence({people:[actor],playerId:'p',locationId:'r',turn:0,active:true,scene,
    read:()=>({env:{lines:[]},memory:{lines:[]}}),...opts});
  const hint=(actor,opts)=>plan(actor,opts).hints(actor,false).join(' ');
  assert.match(hint(x),/illik az ízlésedhez/);
  assert.match(hint(y),/eltér a megszokottól/);
  assert.ok(momentValues({actor:x},scene).arousal>momentValues({actor:y},scene).arousal);
  assert.deepEqual(momentValues({actor:x},scene),momentValues({actor:z},scene));
  assert.deepEqual(scene,before);
  const contact={...scene,pace:null};
  assert.match(hint(x,{scene:contact}),/méretedhez/);
  for(const action of [{by:'a',to:'p',act:'behatol',with:'ujj'},{by:'a',to:'p',act:'behatol',with:'szexjáték'},{by:'p',to:'a',act:'szop',target:'ujj'}])
    assert.doesNotMatch(hint(x,{scene:{actions:[action]}}),/méretedhez/);
  assert.doesNotMatch(hint(x,{scene:{actions:[{by:'p',to:'a',act:'behatol'}]}}),/méretedhez/);
  assert.doesNotMatch(hint(x,{scene:contact,blocked:true}),/méretedhez/);
  assert.doesNotMatch(hint(x,{scene:contact,initiative:'observe'}),/méretedhez/);
  assert.doesNotMatch(hint(x,{scene:{...scene,tempo_id:'b',actions:[]},group:true}),/ízlésedhez/);
  assert.equal(preferredEnding(x.profile),'quiet');
  assert.equal(preferredEnding(y.profile),'tender');
  assert.equal(preferredEnding(profile('Utána nem akar beszélgetni.')),null);
  assert.doesNotMatch(JSON.stringify(plan(x).commit({state:scene,speakers:['a']})),/cm|lassú|csendben/);
});

test('a current directed request can shape a private gesture, never manufacture contact or a role',t=>{
  const {a,read,add}=ledger(t);
  const request={by:'p',to:'a',act:'behatol',performer:'a',status:'open',turn_id:'preview'};
  const scene={cast_ids:['p','a'],requests:[request],actions:[]},before=structuredClone(scene);
  const response=(text,opts={})=>{
    a.legacy.sexuality=text;add({text});
    const actor={id:'a',name:'A',profile:read('a')};
    const plan=planPresence({people:[actor],playerId:'p',locationId:'r',turn:0,scene,active:true,
      read:()=>({env:{lines:[]},memory:{lines:[]}}),...opts});
    assert.doesNotMatch(JSON.stringify(plan.commit({state:scene,speakers:['a']})),/cm|súly|hossz|ritmus/);
    return plan.delivery.join(' ');
  };
  const long='Szereti, amikor ő diktálja a tempót. Farka kb. 21 cm, hosszú.';
  const wide='Ha megbízik benne, átadja az irányítást. Farka kb. 15–16 cm, vastag.';
  const curved='A ritmust a partner reakciójához igazítja. Farka 17 cm, vastag (kb. 14 cm körfogat), ívelt.';
  assert.match(response(long),/hossz .*tartalékban.*ritmust/);
  assert.match(response(wide),/súlyodat.*bizalom/);
  assert.match(response(curved),/kizárólag a sajátod \(A\).*Palor testére ne vidd át.*ívelő formádat.*szögének.*hangolódsz/);
  assert.deepEqual(scene,before);
  for(const options of [{blocked:true},{initiative:'observe'},{eligible:false},{active:false},{pace:'stop'}])
    assert.equal(response(wide,options),'');
  for(const change of [{performer:'p'},{by:'z'},{turn_id:'old'},{status:'declined'},{act:'csókol'}])
    assert.doesNotMatch(response(wide,{scene:{...scene,requests:[{...request,...change}]}}),/súlyodat/);
  for(const wrong of ['Másik férfi farka 20 cm, hosszú.','A játékszer mérete 21 cm, hosszú.','Farka talán 20 cm, hosszú.'])
    assert.doesNotMatch(response(wrong),/tartalékban/);
  const slower={scene:{...scene,actions:[{by:'a',to:'p',act:'behatol'}],pace:'slower'}};
  assert.match(response(long,slower),/kisebb utat.*önuralmat/);
  assert.match(response(wide,slower),/nyomásnak.*közel/);
  assert.match(response(curved,slower),/szöget.*lélegzeteden/);
  assert.doesNotMatch(response(long,{pace:'slower'}),/kisebb utat|tartalékban/);
  assert.match(response('Utána fogja a másikat.',{after:true}),/UTÁNI.*fogja a másikat/);
  assert.match(response('Utána a társát a mellkasához húzza.',{after:true}),/mellkasához húzza/);
  assert.match(response('Utána a tükröt nézi.',{after:true}),/biztosan van tükör/);
  assert.equal(response('Utána talán megöleli.',{after:true}),'');
});

test('a narrated aftermath supersedes a carried slowdown now, without inferring a climax, a new act or restarting',()=>{
  const saved={phase:'building',slow:true,climaxes:[],individual:{a:{phase:'building'}}};
  const setup={enabled:true,active:true,history:[{beat:'sex'}],playerId:'p',cast:[{id:'p'},{id:'a'}],memo:{intimacy_arc:saved}};
  const playerText='*Az együttlét után kifújom a levegőt. Felülök.*';
  const plan=prepareIntimacyArc({...setup,playerText});
  assert.ok(plan.afterNow);
  assert.doesNotMatch(intimacyArcPrompt(plan),/legutóbb kért lassabb|a — building/);
  const arc=commitIntimacyArc(plan,{phase:'building',quote:'Felülök',participants:[{id:'p',phase:'building',quote:'Felülök'}]},{playerText,beat:'sex'});
  assert.equal(intimacyArcBeat(arc,'sex'), 'after');
  assert.deepEqual(arc.climaxes,[]);
  assert.ok(!arc.slow);
  assert.equal(saved.phase,'building');
  const dynamics=updateDynamics({pace:'slower',requests:[{by:'p',to:'a',act:'slower',status:'open'}]},{...setup,arc,actions:[]});
  assert.equal(dynamics.pace,null);
  assert.equal(dynamics.requests[0].status,'withdrawn');
  for(const text of ['Az együttlét után felülök.','*Az együttlét után majd felülök.*','*Az együttlét után felülök?*','*Ha vége az együttlétnek, felülök.*','*Lassan kifújom a levegőt.*'])
    assert.ok(!prepareIntimacyArc({...setup,playerText:text}).afterNow);
  for(const change of [{active:false},{pace:'stop'},{pace:'continue'},{cast:[...setup.cast,{id:'b'}]}])
    assert.ok(!prepareIntimacyArc({...setup,playerText,...change}).afterNow);
});

test('a passive hold keeps the preceding act and a multi-clause tracker quote needs explicit motion',()=>{
  const cast=[{id:'p',name:'P'},{id:'a',name:'A'}];
  const input=(text,extra={})=>({cast,playerId:'p',lines:[{id:'a',text}],turnId:'one',...extra});
  const actual=updateActions(null,input('*Lassan nyomom beléd a farkam, és ott maradok, nem mozdulok.*'));
  assert.equal(actual.actions[0].act,'behatol');
  assert.equal(updateActions(actual,input('*Kihúzódom belőled.*')).actions.length,0);
  const quote='a farkam hozzád ér, aztán lassan tolom be';
  const act={by:'a',to:'p',act:'behatol',with:'pénisz',target:'végbél'};
  const tracked={body:{acts:[act]},proposal:{acts:[{...act,by:'A',to:'P',quote}]}};
  assert.equal(updateActions(null,input('*'+quote+'*',tracked)).actions[0].act,'behatol');
  for(const s of ['Ha '+quote+'?','*Azt szeretném, hogy '+quote+'*','*Lassan tolom be.*','*A farkam mellett, aztán lassan tolom be.*'])
    assert.equal(updateActions(null,input(s,tracked)).actions.length,0);
});

test('a trusted update made during a live mock conversation reaches the next reply, no extra turn or profile rewrite',async t=>{
  let writer;
  t.after(()=>writer?.close());
  const w=await livingWorld(t,{playRandom:()=>.99}),db=w.app.db,id=w.a.id,key='ghost:character:'+id;
  const one=(s,...args)=>db.prepare(s).get(...args),run=(s,...args)=>db.prepare(s).run(...args);
  const raw=JSON.stringify({version:1,history:[],proposals:[],values:{birth_date:entry('1989-01-01'),sexuality:entry('ELŐZŐ-SZÖVEG')}});
  run('UPDATE application_settings SET value=? WHERE key=?',raw,key);
  run('DELETE FROM world_places WHERE character_id IN (?,?)',w.b.id,w.c.id);
  await w.call('/api/play/settings',{adult:true});
  w.control.reply={reply:'*Rád mosolygok.*',beat:'kiss'};
  const conv=await w.call('/api/play/talk',{character_id:id,channel:'in_person',intimate:true,text:'Szia!'});
  assert.match(w.requests.at(-1).user,/ELŐZŐ-SZÖVEG/);
  writer=new DatabaseSync(db.location());
  const mcp=installMcpChanges({db:writer,one:(s,...args)=>writer.prepare(s).get(...args),run:(s,...args)=>writer.prepare(s).run(...args),
    transaction:f=>f(),clock:()=>Date.parse(date),
    fail:(message,status)=>Object.assign(Error(message),{status}),config:{enabled:true,approval_mode:'trusted',token:'test',origin:'https://test.invalid'}});
  async function send(operation,args){
    let response;
    await mcp.service({p:'/api/mcp-changes',req:{method:'POST',headers:{authorization:'Bearer test'}},
      body:{operation,arguments:args},json:r=>{response=r;}});
    assert.ok(!response.error,response.error);
    return response;
  }
  const before=w.requests.length;
  const change=await send('character_update',{request_key:randomUUID(),character_id:id,
    expected_version:profileVersion(one('SELECT * FROM characters WHERE id=?',id)),
    fields:{sexuality:'ÚJ-SZÖVEG. Tempója lassú. Utána csendben marad. Izgatja, ha a szobatársa rányit.'}});
  assert.equal(change.approval_required,false);
  await send('apply',{change_id:change.change_id});
  assert.equal(w.requests.length,before);
  const response=await w.turn(conv,'Maradj még.');
  const text=w.requests.at(-1).user;
  assert.equal(text.match(/ÚJ-SZÖVEG/g)?.length,1);
  assert.doesNotMatch(text,/ELŐZŐ-SZÖVEG/);
  assert.doesNotMatch(JSON.stringify(response),/ÚJ-SZÖVEG/);
  assert.equal(one('SELECT value FROM application_settings WHERE key=?',key).value,raw);
  const previous=JSON.parse(one('SELECT memo_json FROM play_conversations WHERE id=?',conv.id).memo_json);
  w.control.reply={reply:'Izgatna, ha ő is szeretné.',beat:'sex',intimate:true,scene:'KITALÁLT HELYSZÍN',visual:'KITALÁLT VENDÉG',
    scene_label:'szex',intimacy_arc:{phase:'building'}};
  const fantasy=await w.turn(response,'És Dénes, a szobatársad? Izgatna vele a szex?');
  assert.match(w.requests.at(-1).user,/A SZOBATÁRSAD A TÉMA/);
  assert.doesNotMatch(w.requests.at(-1).user,/KIVULALLO-TITOK|KIVULALLO-ADMIN/);
  assert.equal(fantasy.lines.at(-1).beat,'talk');
  assert.doesNotMatch(fantasy.picture_description,/KITALÁLT/);
  const next=JSON.parse(one('SELECT memo_json FROM play_conversations WHERE id=?',conv.id).memo_json);
  assert.deepEqual(next.intimacy_arc,previous.intimacy_arc);
  assert.equal(next.body?.acts?.length||0,0);
  assert.ok(!fantasy.room_offer);
  await w.turn(fantasy,'És ha ő is benne lenne?');
  assert.match(w.requests.at(-1).user,/A SZOBATÁRSAD A TÉMA/);
  await w.turn(fantasy,'Dénes ma dolgozik?');
  assert.doesNotMatch(w.requests.at(-1).user,/A SZOBATÁRSAD A TÉMA/);
});
