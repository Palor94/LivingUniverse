import {test} from 'node:test';
import assert from 'node:assert/strict';
import {defaultTemplate} from '../app/ghost-profile.mjs';
import {intimateCard} from '../app/intimate-card.mjs';
import {intimateFieldLimits} from '../app/public/ghost-import.js';
import {castProfileTexts,profileText} from '../app/profile-prompt.mjs';
import {hasBodyDetail,motionFocus} from '../app/play/intimacy-profile.mjs';
import {entry,livingWorld} from './helpers/living-world.mjs';

const profile=fields=>({template:defaultTemplate,values:Object.fromEntries(Object.entries(fields).map(([k,v])=>[k,entry(v)]))});
const data={sexual_role:'aktív',fetishes:'Bőr, Selyem',turn_offs:'selyem, TILTOTT',penis_size:'16,5 cm',pubic_hair:'RÖVIDRE-NYÍRT'};
const large=Object.fromEntries(Object.entries(intimateFieldLimits).map(([k,n])=>[k,k.padEnd(n-4,'x')+'-VÉG']));
const save=(w,c,values)=>{
  const key='ghost:character:'+c.id;
  const record=JSON.parse(w.app.db.prepare('SELECT value FROM application_settings WHERE key=?').get(key).value);
  Object.assign(record.values,profile(values).values);
  w.app.db.prepare('UPDATE application_settings SET value=? WHERE key=?').run(JSON.stringify(record),key);
};
const exact=(text,values)=>{
  assert.equal(text.match(/INTIM ADATLAP/gu)?.length,1);
  for(const [k,v] of Object.entries(values))assert.equal(text.split(v).length,2,k);
};

test('all five maximum-length values survive the tightest group and dialogue budgets once',()=>{
  const p=profile({...large,goals:'ok'.repeat(800),speech:'Hang. '.repeat(400),personality:'Én. '.repeat(900)});
  exact(profileText(p,{explicit:true,dialogue:{text:'Ki vagy?'}}),large);
  const reduced=castProfileTexts([p,p,p],{explicit:true,intimate:true,budget:1});
  for(const text of reduced.texts)exact(text,large);
  for(const text of [profileText(p),profileText(p,{use:'agent'}),profileText(p,{use:'group'}),...castProfileTexts([p]).texts]){
    assert.doesNotMatch(text,/INTIM ADATLAP|-VÉG/);
  }
});

test('late anatomy is quoted intact unless it is uncertain, about somebody else, superseded or withdrawn',()=>{
  const prefix='Korábbi jellemző. '.repeat(900);
  const desc='Pénisz: merevedve kb. 16,5–17 cm. Fanszőrzete rövidre nyírt.';
  const p=profile({anatomy:prefix+desc});
  const before=JSON.stringify(p);
  const text=intimateCard(p);
  assert.match(text,/merevedve kb\. 16,5–17 cm\./);
  assert.match(text,/Fanszőrzete rövidre nyírt\./);
  assert.doesNotMatch(text,/Korábbi/);
  assert.equal(JSON.stringify(p),before);
  for(const anatomy of ['Nem nyírja a fanszőrzetét.','Fanszőrzete természetes, nem borotvált.','Fanszőrzetét nem igazítja.']){
    assert.ok(intimateCard(profile({anatomy})).includes(anatomy));
    assert.doesNotMatch(intimateCard(profile({anatomy}),'flirt'),/fanszőr/iu);
  }
  for(const anatomy of ['Magassága 190 cm. A partnere farka 20 cm. Talán dús a fanszőrzete.',
    'Nem ismert a fanszőrzete.','A partnere nem nyírja a fanszőrzetét.','Fanszőrzetét nem nyírja vagy borotválja.',
    'Mereven 13 cm. Mereven 20 cm.','[Új Grok-javaslat] '+desc,'C. Fanszőrzet','Pénisz: ismeretlen.']){
    assert.equal(intimateCard(profile({anatomy:prefix+anatomy})),'');
  }
  assert.equal(intimateCard(profile({anatomy:desc,penis_size:'',pubic_hair:''})),'');
  const newer=profile({anatomy:desc,penis_size:'21 cm'});
  assert.doesNotMatch(intimateCard(newer),/16,5/);
  assert.match(intimateCard(newer),/21 cm[\s\S]*rövidre nyírt/);
  assert.ok(hasBodyDetail(newer));
  assert.ok(motionFocus(newer,false));
  assert.equal(hasBodyDetail(profile({penis_size:'ismeretlen'})),false);
  for(const size of ['21 cm','']){
    const changed=profile({anatomy:desc+' Kék szem.',sexuality:'Mérete 16,5 cm. Lassan halad.',penis_size:size,pubic_hair:''});
    for(const text of [profileText(changed,{explicit:true}),...castProfileTexts([changed],{explicit:true,intimate:true}).texts]){
      assert.doesNotMatch(text,/16,5|rövidre nyírt/);
      assert.match(text,/Kék szem/);
      assert.match(text,/Lassan halad/);
    }
  }
});

test('a flirt can hint at the permitted role and taste only, an agent can plan with his own boundaries',()=>{
  const p=profile({...data,sexuality:'MÉLYEBB-SZÖVEG',attraction:'EGYEDI-VONZALOM',anatomy:'RÉGI-ANATÓMIA'});
  for(const text of [profileText(p,{flirt:true}),...castProfileTexts([p],{flirt:true,budget:1}).texts]){
    assert.match(text,/aktív[\s\S]+Bőr[\s\S]+finom célzás/);
    assert.doesNotMatch(text,/TILTOTT|16,5|Selyem|NYÍRT|MÉLYEBB|RÉGI-/iu);
  }
  const own=profileText(p,{use:'agent',secrets:true});
  for(const s of ['aktív','Bőr','TILTOTT','MÉLYEBB','EGYEDI'])assert.ok(own.includes(s));
  assert.doesNotMatch(own,/RÉGI-|16,5|NYÍRT/);
  assert.doesNotMatch(profileText(p,{use:'agent'}),/aktív|Bőr|TILTOTT|MÉLYEBB|EGYEDI/);
  assert.doesNotMatch(intimateCard(profile({sexual_role:'váltós',turn_offs:'aktív'}),'flirt'),/aktív|váltós/);
});

test('a stranger with the same role as Palor still gets the full personal card on entering intimacy, respects stop',async t=>{
  const w=await livingWorld(t);
  save(w,w.a,data);
  save(w,w.palor,{sexual_role:'aktív',fetishes:'PALOR-TITKOS',turn_offs:'Bőr'});
  save(w,w.outsider,{fetishes:'KINTI-FÉTIS'});
  const conv=await w.start('in_person','Tetszel.');
  const first=w.requests.at(-1).user;
  assert.match(first,/FLÖRT[\s\S]*Bőr/);
  assert.doesNotMatch(first,/TILTOTT|16,5|NYÍRT|PALOR-TITKOS|KINTI-FÉTIS/);
  const active=await w.call('/api/play/talk',{conversation_id:conv.id,intimate:true,text:'Közelebb jövök.'});
  assert.equal(active.mode,'intimate');
  const request=w.requests.at(-1);
  assert.match(request.system,/Mindenki nyitott a szexre/);
  assert.match(request.user,/Teszt Aladár saját preferenciái:[\s\S]*INTIM ADATLAP/);
  assert.doesNotMatch(request.user,/PALOR-TITKOS|KINTI-FÉTIS/);
  exact(request.user,{...data,sexual_role:'Szerep: aktív'});
  const n=w.requests.length;
  await w.call('/api/play/talk',{conversation_id:conv.id,pace:'stop',text:'Állj meg!'});
  assert.equal(w.requests.length,n);
});

test('one familiar man and a previous flirt do not open a stranger’s full card in a group',async t=>{
  const w=await livingWorld(t);
  save(w,w.a,{penis_size:'A-PRIVÁT'});
  save(w,w.b,{...data,penis_size:'B-PRIVÁT'});
  await w.call('/api/world-engine/levels',{source_id:w.a.id,target_id:w.palor.id,level:1});
  const group=await w.call('/api/play/group-talk',{character_ids:[w.a.id,w.b.id],opener:true});
  const check=()=>{
    const text=w.requests.at(-1).user;
    assert.match(text,/A-PRIVÁT/);
    assert.match(text,/Teszt Béla[\s\S]*FLÖRT[\s\S]*Bőr/);
    assert.doesNotMatch(text,/B-PRIVÁT|TILTOTT|NYÍRT|BELA-EXPLICIT/);
  };
  check();
  w.app.db.prepare("UPDATE play_line_meta SET beat='flirt' WHERE line_id IN (SELECT id FROM active_play_lines WHERE conversation_id=?)").run(group.id);
  await w.turn(group,'Jó itt veletek.');
  check();
});

test('group cards and private whispers are bound to their speakers, including at the first intimate turn',async t=>{
  const w=await livingWorld(t);
  save(w,w.a,large);
  save(w,w.b,{...data,sexual_role:'passzív',fetishes:'BÉLA-SAJÁT'});
  save(w,w.palor,{penis_size:'PALOR-SAJÁT'});
  const group=await w.call('/api/play/group-talk',{character_ids:[w.a.id,w.b.id],opener:true});
  assert.match(w.requests.at(-1).user,/FLÖRT[\s\S]*BÉLA-SAJÁT/);
  assert.doesNotMatch(w.requests.at(-1).user,/16,5|TILTOTT|PALOR-SAJÁT|INTIM ADATLAP/);
  await w.turn(group,'Beszélhetünk a szexről?');
  const text=w.requests.at(-1).user;
  assert.doesNotMatch(text,/PALOR-SAJÁT/);
  const a=text.split('Teszt Aladár saját preferenciái:')[1]?.split('Teszt Béla saját preferenciái:')[0];
  assert.ok(a);
  exact(a,large);
  assert.doesNotMatch(a,/BÉLA-SAJÁT/);
  assert.match(text,/Teszt Béla saját preferenciái:[\s\S]*BÉLA-SAJÁT[\s\S]*16,5 cm/);
  w.app.db.prepare("UPDATE play_conversations SET memo_json=json_set(memo_json,'$.intimacy_arc.phase','building') WHERE id=?").run(group.id);
  const anchor=w.app.db.prepare('SELECT id FROM active_play_lines WHERE conversation_id=? ORDER BY rowid DESC LIMIT 1').get(group.id).id;
  await w.call('/api/play/aside',{conversation_id:group.id,recipient:w.a.id,request_id:'private-check',anchor,words:'Súgd meg, kérlek.'});
  exact(w.requests.at(-1).user,large);
  assert.doesNotMatch(w.requests.at(-1).user,/BÉLA-SAJÁT|PALOR-SAJÁT/);
});
