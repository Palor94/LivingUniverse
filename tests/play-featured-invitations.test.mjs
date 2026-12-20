import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {addDays,SLOTS} from '../app/world-common.mjs';
import {featuredIds} from '../app/public/play-featured-cast.js';
import {deriveWish} from '../app/play/intentions.mjs';
import {adultCastMember} from '../app/play/desire.mjs';
import {desireRefusal} from '../app/play/pair-memory.mjs';
import {invitationStyle,personalInterest} from '../app/play/featured-invitations.mjs';
import {installInitiatives} from '../app/play/initiative-events.mjs';

const profile=fields=>({values:Object.fromEntries(Object.entries(fields).map(([k,value])=>[k,{value}]))});
const adult=()=>profile({age:31,identity:'PRIVATE',reward:8,directness:8});
const atDay=(a,wish,start='2026-12-19')=>{
  for(let day=start,n=0;n<1000;n++,day=addDays(day,1)){
    if(deriveWish({...a,day,slot:'este'})===wish)return day;
  }
  throw Error('cannot find '+wish);
};
const beforeAgain=a=>{
  let day='2026-12-19';
  for(let n=0;n<500;n++){
    day=atDay(a,'pleasure',day);
    if(deriveWish({...a,day:addDays(day,1),slot:'este'})==='again')return day;
    day=addDays(day,1);
  }
  throw Error('cannot find consecutive pleasure and again');
};
// Run the actual resolver, migration, active-source queries and revision
// checks in isolation. No catalogue or real biography is copied.
function fixture(t,id=featuredIds[0],isHome=true){
  const db=new DatabaseSync(':memory:');
  t.after(()=>db.close());
  db.exec(`CREATE TABLE application_settings(key TEXT PRIMARY KEY,value TEXT);
    CREATE TABLE play_conversations(id,character_id,channel,status,mode,world_day,summary_json,rewound_at);
    CREATE TABLE active_play_lines(id,conversation_id,speaker,text);
    CREATE TABLE play_line_speaker(line_id);
    CREATE TABLE play_guests(conversation_id);`);
  const one=(q,...args)=>db.prepare(q).get(...args);
  const all=(q,...args)=>db.prepare(q).all(...args);
  const run=(q,...args)=>db.prepare(q).run(...args);
  const reason={kind:'schedule',location_id:'x',timed:true,privacy:isHome?'private':'public',activity:'Szabadideje van.'};
  const actor={id,name:'Minta',profile:adult(),reason,privateLeisure:isHome,publicLeisure:!isHome};
  const c={location:'x',pid:'palor',occupants:1,rate:'normal',people:new Map([[id,actor]]),
    index:SLOTS.findIndex(s=>s.id==='este'),slot:'este'};
  const service=installInitiatives({db,one,all,run,transaction:f=>f(),context:()=>c,
    w:{profile:adult,palor:()=>({id:c.pid}),canInvite:()=>false},
    again:()=>null,fail:(message,status)=>Object.assign(Error(message),{status})});
  const resolver={...service,visible:()=>service.visible({location_id:c.location})};
  const visit=day=>{
    c.day=day;c.iso=day+'T19:00:00.000Z';
    resolver.resolve('travel');
    return resolver.visible();
  };
  const answer=(offer,action)=>resolver.respond(offer.id,{expectedRevision:offer.revision,action});
  return {actor,c,one,run,visit,answer,resolver};
}

test('all featured adults can ask in their own voice before any Palor line; accepting opens a question only',t=>{
  const offers=new Set(),followups=new Set();
  for(const id of featuredIds){
    const {actor,visit,answer,resolver,one}=fixture(t,id);
    const offer=visit(atDay(actor,'pleasure'));
    assert.equal(offer?.kind,'intimacy');
    assert.equal(offer.actor_id,id);
    assert.match(offer.text,/szeretkez|lefeküd|feküdni/iu);
    assert.doesNotMatch(JSON.stringify(offer),/PRIVATE|evidence|profile|wishLine/);
    offers.add(offer.text);
    assert.deepEqual(resolver.visible(),offer);
    answer(offer,'accept');
    const next=resolver.visible();
    assert.match(next.text,/\?/);
    assert.deepEqual(next.actions.map(a=>a.action),['talk','stop']);
    followups.add(next.text);
    assert.equal(one('SELECT COUNT(*) n FROM active_play_lines').n,0);
    assert.equal(one('SELECT COUNT(*) n FROM play_conversations').n,0);
    assert.equal(one('SELECT COUNT(*) n FROM play_initiatives').n,1);
    assert.throws(()=>answer(offer,'accept'),{status:409});
  }
  assert.equal(offers.size,16);
  assert.equal(followups.size,16);
});

test('a public invitation asks to find privacy, never references private history, and expires when the audience changes',t=>{
  for(const id of featuredIds){
    const {actor,c,visit,answer,resolver}=fixture(t,id,false);
    const offer=visit(atDay(actor,'pleasure'));
    assert.equal(offer?.kind,'intimacy');
    assert.match(offer.text,/Kívánlak/u);
    assert.doesNotMatch(offer.text,/szeretkez|lefeküd|múltkor|PRIVATE/iu);
    c.occupants=2;
    assert.equal(resolver.visible(),null);
    assert.throws(()=>answer(offer,'accept'),{status:409});
    assert.equal(resolver.forTalk(id,'x',[id],'')?.kind,undefined);
  }
});

test('on a compatible later visit acceptance, silence, a deferral and a stop lead to different results',t=>{
  const id=featuredIds[10];
  const day=beforeAgain({id,profile:adult()});
  for(const action of ['accept','later','stop','decline','silent']){
    const {visit,answer,resolver}=fixture(t,id);
    const offer=visit(day);
    if(action!=='silent')answer(offer,action==='stop'?'accept':action);
    if(action==='stop')answer(resolver.visible(),'stop');
    const next=visit(addDays(day,1));
    if(action==='accept'){
      assert.equal(next?.kind,'intimacy');
      assert.match(next.text,/múltkor/iu);
      assert.doesNotMatch(next.text,/szeretkeztünk|lefeküdtünk/iu);
    }else if(action==='later'){
      assert.equal(next?.kind,'intimacy');
      assert.match(next.text,/későbbre/iu);
      assert.ok(!next.actions.some(x=>x.action==='later'));
    }else assert.notEqual(next?.kind,'intimacy');
  }
});

test('a later offer based on a typed acceptance expires if that private reply becomes unavailable',t=>{
  for(const revoke of ["DELETE FROM active_play_lines WHERE id='answer'",
    "UPDATE play_conversations SET rewound_at='now' WHERE id='chat'",
    "INSERT INTO play_guests VALUES('chat')"]){
    const {actor,c,run,resolver,visit,answer}=fixture(t,featuredIds[10]);
    const day=beforeAgain(actor);
    visit(day);
    const event=resolver.forTalk(actor.id,c.location,[actor.id]);
    run("INSERT INTO play_conversations VALUES('chat',?,'in_person','closed','normal',?,null,null)",actor.id,day);
    run("INSERT INTO active_play_lines VALUES('answer','chat','palor','Én is kívánlak.')");
    resolver.recordLine(event,'answer','Én is kívánlak.');
    const next=visit(addDays(day,1));
    assert.match(next.text,/múltkor/iu);
    run(revoke);
    assert.equal(resolver.visible(),null);
    assert.equal(resolver.forTalk(actor.id,c.location,[actor.id]),null);
    assert.throws(()=>answer(next,'accept'),{status:409});
  }
});

test('a clear refusal stops an advance without treating an unrelated negative sentence as a refusal',t=>{
  for(const line of ['Nem, köszönöm.','Köszi, nem.', 'Kérlek, ne.', 'Ne érj hozzám, jó?',
    'Nem akarok lefeküdni veled.', 'Nem akarok most semmit.', 'Nem kívánlak.']){
    assert.ok(desireRefusal(line),line);
    const {actor,c,run,resolver,visit,one}=fixture(t);
    const day=atDay(actor,'pleasure');
    visit(day);
    const event=resolver.forTalk(actor.id,c.location,[actor.id]);
    run("INSERT INTO play_conversations VALUES('chat',?,'in_person','closed','normal',?,null,null)",actor.id,day);
    run("INSERT INTO active_play_lines VALUES('answer','chat','palor',?)",line);
    resolver.recordLine(event,'answer',line,{stop:desireRefusal(line)});
    assert.equal(one('SELECT state FROM play_initiatives WHERE id=?',event.id).state,'stopped');
    assert.equal(resolver.visible(),null);
  }
  for(const line of ['Nem akarok még elmenni.', 'Kérlek, ne állj meg.', 'Nem akarok egyedül lefeküdni.',
    'Nem akarok lefeküdni aludni.', 'Talán majd egyszer.', 'Később.', 'Nem, köszönöm a meghívást, ott leszek.'])
    assert.equal(desireRefusal(line),false,line);
});

test('an accepted then stopped offer blocks a pleasure wish even in another room the next day',t=>{
  const {actor,c,visit,answer,resolver}=fixture(t);
  let day='2026-12-19';
  for(let n=0;n<500;n++){
    day=atDay(actor,'pleasure',day);
    if(deriveWish({...actor,day:addDays(day,1),slot:'este'})==='pleasure')break;
    day=addDays(day,1);
  }
  const offer=visit(day);answer(offer,'accept');answer(resolver.visible(),'stop');
  c.location=actor.reason.location_id='other';
  assert.ok(!['intimacy','closeness'].includes(visit(addDays(day,1))?.kind));
});

test('a typed postponement uses a single still-active Palor line and cannot be recycled',t=>{
  const {actor,c,one,run,resolver,visit}=fixture(t);
  const day=atDay(actor,'pleasure');
  visit(day);
  const event=resolver.forTalk(actor.id,c.location,[actor.id]);
  run("INSERT INTO play_conversations VALUES('chat',?,'in_person','closed','normal',?,null,null)",actor.id,day);
  run("INSERT INTO active_play_lines VALUES('answer','chat','palor','Később.')");
  resolver.recordLine(event,'answer','Később.');
  assert.equal(one('SELECT state FROM play_initiatives WHERE id=?',event.id).state,'deferred');
  const subsequent=visit(addDays(day,1));
  assert.equal(subsequent?.kind,'intimacy');
  assert.ok(!subsequent.actions.some(a=>a.action==='later'));
  run("DELETE FROM active_play_lines WHERE id='answer'");
  assert.equal(resolver.visible(),null);
});

test('a private offer becomes stale when another person enters, even after acceptance',t=>{
  const {actor,c,answer,visit,resolver}=fixture(t);
  const offer=visit(atDay(actor,'pleasure'));
  answer(offer,'accept');
  const followup=resolver.visible();
  c.occupants=2;
  assert.equal(resolver.visible(),null);
  assert.equal(resolver.forTalk(actor.id,c.location,[actor.id]),null);
  assert.throws(()=>answer(followup,'stop'),{status:409});
});

test('a matching social wish can lead to each signature activity without implying intimacy',t=>{
  const lines=new Set();
  for(const id of featuredIds){
    const {actor,c,visit}=fixture(t,id,false);
    c.occupants=2;
    const style=invitationStyle(id);
    const offer=visit(atDay(actor,style.wish));
    assert.equal(offer?.kind,style.kind);
    assert.ok(offer.text.includes(style.ordinary));
    lines.add(offer.text);
  }
  assert.equal(lines.size,16);
});

test('a legitimate private time slot does not override commitments, privacy, rest, safety or invitation settings',t=>{
  for(const mutate of [
    ({actor})=>actor.reason.work=true,
    ({actor})=>actor.reason.hygiene=true,
    ({actor})=>actor.reason.privacy='secret',
    ({actor})=>actor.reason.kind='appointment',
    ({actor})=>actor.reason.activity='Már alszik.',
    ({actor})=>actor.reason.activity='Egyedül szeretne lenni.',
    ({actor})=>actor.reason.fixed=true,
    ({actor})=>actor.reason.location_id='elsewhere',
    ({actor})=>actor.resting=true,
    ({actor})=>actor.profile.values.age={value:17},
    ({c})=>c.rate='off',
    ({c})=>c.occupants=2
  ]){
    const w=fixture(t);
    mutate(w);
    assert.notEqual(w.visit(atDay(w.actor,'pleasure'))?.kind,'intimacy',String(mutate));
  }
});

test('the public venue fallback respects a blocked activity on a flexible schedule',t=>{
  for(const change of [{fixed:true},{short_visit:true},{street_walk:true},{role:'work'},
    {activity:'Tanul.'},{activity:'Vizsgázik.'},{activity:'Átöltözik.'},null]){
    const {actor,visit,resolver,answer}=fixture(t,featuredIds[0],false);
    actor.publicLeisure=false;
    actor.reason.flexible=true;
    const day=atDay(actor,'pleasure');
    const offer=visit(day);
    assert.equal(offer?.kind,'intimacy');
    if(change)Object.assign(actor.reason,change);
    else actor.leisureBlocked=true;
    assert.equal(resolver.visible(),null);
    assert.throws(()=>answer(offer,'accept'),{status:409});
    assert.equal(visit(atDay(actor,'pleasure',addDays(day,1))),null);
  }
});

test('motive strength and independently expressed interest affect the decision; rest and own plans still win',()=>{
  const actor={id:featuredIds[0],privateLeisure:true},baseWish=invitationStyle(actor.id).wish;
  const count=(level,extra={})=>Array.from({length:400},(_,n)=>personalInterest({
    actor:{...actor,profile:profile({autonomy:level})},context:{rate:'normal',occupants:1},
    baseWish,seed:'scene'+n,...extra})).filter(Boolean).length;
  assert.ok(count(9)>count(1));
  assert.ok(count(9,{scores:{attraction:1}})>count(9));
  assert.ok(count(9,{returning:true})>count(9));
  for(const extra of [{baseWish:'rest'},{baseWish:'finish'},{own:{wish:'activity'}},{deferred:{kind:'walk'}}])
    assert.equal(count(9,extra),0);
});

test('positively adult biographies distinguish dated history and annotated dates from conflicting present ages',()=>{
  const ok=fields=>adultCastMember('a',profile(fields),'2026-12-19');
  for(const entry of [{birth_date:'1991.12.12 (fiktív)'},{identity:'- Kor: 23\n- Gyerekkor: régebben'},
    {identity:'Életkor: 18'},{identity:'**Életkora**: 30'}, {identity:'Age is 40.'},
    {identity:'An adult. As a child, he read. As a teenager, he played.',birth_date:'1991-04-04'},
    {identity:'A is a 35-year-old man. Child-rearing expenses.'},
    {identity:'[Kánon] 32 éves férfi',birth_date:'Ismeretlen; becsült életkor kb. 24–26 év (20-as évei közepe).'}])
    assert.ok(ok(entry),JSON.stringify(entry));
  for(const entry of [{identity:'- Kor: 17\n- Gyerekkor: régebben'},{identity:'17-year-old boy',birth_date:'1990-04-05'},
    {identity:'A is a 35-year-old man. 16 éves.'},{identity:'Child'},{identity:'Életkora ismeretlen',birth_date:'1990-04-05'},
    {identity:'As a teenager, he played.'},{birth_date:'2010.12.12 (fiktív)'},{identity:'Kiskorú',age:31},
    {identity:'[Kánon] 32 éves férfi',birth_date:'Ismeretlen; becsült életkor kb. 16–22 év.'}])
    assert.equal(ok(entry),false,JSON.stringify(entry));
  for(const identity of ['Életkor: 17','Életkor: 17–19','Életkora: 17','- **Életkor**: **17**',
      'Kor: ismeretlen','Age: unknown','Age is 17','I am 15.','He is 17.','Kora: bizonytalan']){
    assert.equal(ok({identity,age:31}),false,identity);
    assert.equal(ok({appearance_detail:identity,birth_date:'1985'}),false,identity);
  }
});
