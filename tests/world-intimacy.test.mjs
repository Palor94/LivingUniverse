import test from 'node:test';
import assert from 'node:assert/strict';
import {entry,livingWorld} from './helpers/living-world.mjs';
import {nextPrivateStep} from '../app/private-life.mjs';
import {npcPreferences,npcFit,npcPairGuide,worldIntimacy} from '../app/world-intimacy.mjs';
import {SLOTS,pairKey} from '../app/world-common.mjs';

const profile=(role,likes='',limits='')=>({values:{
  sexual_role:entry(role),fetishes:entry(likes),turn_offs:entry(limits)
}});
const person=(id,...args)=>({id,name:id,profile:profile(...args)});
const fit=(a,b)=>npcFit(npcPreferences(a.profile),npcPreferences(b.profile));
const date=(a,b,extra={})=>nextPrivateStep({a,b,day:'2026-11-12',slot:'este',known:true,
  previous:{day:'2026-11-11',phase:'accepted',from:a.id},home:'room',roll:()=>0,...extra})?.payload;

test('only mutually compatible private visits can become intimate, independent of who initiated',()=>{
  const a=person('a',' Aktív ','Latex; bőr, latex');
  for(const role of ['passzív','VÁLTÓS']){
    const b=person('b',role,'bőr\nLATEX','latex');
    assert.deepEqual(fit(a,b).shared,['bőr']);
    for(const [x,y] of [[a,b],[b,a]]){
      const event=date(x,y);
      assert.equal(event.intimate,true);
      assert.doesNotMatch(JSON.stringify(event),/latex|bőr|aktív|passzív/iu,'no profile data persisted');
      assert.equal(date(x,y,{roll:key=>key.endsWith('interest|b')?.99:0}).intimate,false);
    }
  }
  for(const b of [person('b','aktív','latex'),person('b','passzív','selyem'),person('b','váltós','latex','latex'),
    person('b','','','latex, bőr')]){
    const p=date(a,b);
    assert.equal(p.private_life.phase,'date');
    assert.equal(p.private_life.count,0);
    assert.equal(p.intimate,false);
  }
  assert.equal(date(person('a','passzív'),person('b','passzív')).intimate,false);
  assert.equal(date(person('a','váltós'),person('b','váltós')).intimate,true);
});

test('missing preferences stay neutral and no role is inferred from free prose or anatomy',()=>{
  const a=person('a','aktív'),b=person('b','aktív sportoló');
  b.profile.values.sexuality=entry('Aktív szerepet szokott vállalni.');
  b.profile.values.penis_size=entry('20 cm');
  assert.equal(fit(a,b).rank,0);
  assert.equal(date(a,b).intimate,true);
  assert.equal(fit(person('a','','nincs'),person('b','','ismeretlen')).rank,0);
  assert.ok(fit(a,person('b','passzív')).rank>0);
});

test('a blocked role cannot be used even by a versatile NPC, on either route',()=>{
  const a=person('a','váltós','bőr','aktív'),b=person('b','passzív','bőr'),c=person('c','aktív','bőr');
  const gm=(x,y)=>worldIntimacy({intimate:true},[x.id,y.id],id=>id===x.id?x.profile:y.profile);
  assert.equal(date(a,b).intimate,false);
  assert.equal(gm(b,a),null);
  assert.equal(date(c,a).intimate,true);
  assert.equal(gm(a,c),true);
  assert.match(npcPairGuide([a,c],new Set(['a|c']),[]),/passzív \/ aktív/);
  const d=person('d','passzív','bőr','passzív');
  assert.equal(date(d,c).intimate,false);
  assert.equal(gm(c,d),null);
  assert.equal(worldIntimacy({intimate:true},['a','b','c'],id=>({a,b,c})[id].profile),null);
});

test('a negation, question or previous encounter is not upgraded to sex',()=>{
  for(const summary of ['Nem szexeltek.','Mégsem szeretkeztek.','Szeretkeztek?','Korábban lefeküdtek egymással.',
    'Arról beszélgettek, hogy szexeltek.']){
    assert.equal(worldIntimacy({summary},['a','b'],()=>null),false,summary);
  }
});

test('shared interests choose between simultaneous private dates without involving Palor or adding calls',async t=>{
  const w=await livingWorld(t),db=w.app.db,life=w.app.worldEngine.internals.privateLife;
  const cast=[person(w.a.id,'aktív','latex'),person(w.b.id,'passzív'),person(w.c.id,'váltós','latex'),person(w.palor.id,'passzív','latex')];
  const positions=new Map(cast.map(c=>[c.id,w.cafe.id]));
  const home=await w.call('/api/locations',{name:'Külön otthon',kind:'tag'});
  positions.set(w.a.id,home.id);
  positions.why=new Map(cast.map(c=>[c.id,{kind:'place',role:c.id===w.a.id?'home':'routine'}]));
  for(const c of cast.slice(1))db.prepare("INSERT INTO world_events(id,world_day,kind,status,title,summary,payload_json,model,created_at) VALUES(?,'2026-11-11','meeting','applied','Terv','Terv',?,'rules','2026')").run('plan-'+c.id,JSON.stringify({
    character_ids:[w.a.id,c.id],private:true,invitation_answer:{id:'invite',accepted:true}
  }));
  const calls=w.requests.length;
  const advance=()=>life.advance({day:'2026-11-12',slot:'este',cast,positions,palorId:w.palor.id,homeFor:id=>id===w.a.id,limit:1});
  assert.equal(advance(),1);
  const key=pairKey(w.a.id,w.c.id);
  assert.equal(life.overview('2026-11-12')[0].key,key);
  db.prepare("UPDATE world_events SET rewound_at='undo' WHERE model='private-life-v1'").run();
  cast[2].profile.values.turn_offs=entry('Latex');
  assert.equal(advance(),1);
  assert.equal(life.overview('2026-11-12')[0].key,pairKey(w.a.id,w.b.id));
  assert.equal(w.requests.length,calls);
});

test('world round enforces NPC pairing and limits before saving events, memories or acquaintance changes',async t=>{
  const w=await livingWorld(t),db=w.app.db;
  const save=(c,p)=>{
    const key='ghost:character:'+c.id;
    const data=JSON.parse(db.prepare('SELECT value FROM application_settings WHERE key=?').get(key).value);
    Object.assign(data.values,p.values);
    db.prepare('UPDATE application_settings SET value=? WHERE key=?').run(JSON.stringify(data),key);
  };
  const a=profile('aktív','bőr; latex','latex');
  a.values.attraction=entry('EGYEDI-VONZALOM');
  a.values.sexuality=entry('EGYEDI-SZEXUALITÁS');
  save(w.a,a);
  save(w.b,profile('passzív','BŐR,latex'));
  save(w.c,profile('aktív','bőr'));
  save(w.palor,profile('passzív','PALOR-SAJÁT'));
  await w.call('/api/world-engine/settings',{tempo:'lively'});
  await w.call('/api/world-engine/levels',{source_id:w.a.id,target_id:w.b.id,level:1});
  w.app.worldEngine.internals.meetable();
  const event=(other,title,extra={})=>({kind:'meeting',title,summary:'Ketten voltak.',intimate:true,
    character_ids:[w.a.id,other.id],memories:[{character_id:w.a.id,text:title+' emléke.'}],...extra});
  w.control.worldEvents=[
    event(w.palor,'Nem résztvevő'),
    event(w.c,'Ütköző szerepek',{new_acquaintances:[[w.a.id,w.c.id]]}),
    event(w.c,'Hamis ismeretség',{intimate:false}),
    event(w.c,'Jelöletlen',{new_acquaintances:[[w.a.id,w.c.id]],intimate:false,summary:'Szeretkeztek.'}),
    event(w.c,'Csak emlékben',{new_acquaintances:[[w.a.id,w.c.id]],intimate:false,memories:[{character_id:w.a.id,text:'Szexeltünk.'}]}),
    event(w.b,'Tiltott részlet',{memories:[{character_id:w.a.id,text:'Latexben voltunk.'}]}),
    event(w.b,'Közös ízlés',{summary:'Mindketten akarták. Szeretkeztek.'}),
    event(w.c,'Beszélgetés',{intimate:false,new_acquaintances:[[w.a.id,w.c.id]]})
  ];
  await w.app.worldEngine.simulateDay('2026-11-12',SLOTS[0]);
  const rows=db.prepare("SELECT title,payload_json FROM world_events WHERE model='mock' ORDER BY rowid").all();
  assert.deepEqual(rows.map(r=>r.title),['Közös ízlés','Beszélgetés']);
  assert.equal(JSON.parse(rows[0].payload_json).private,true);
  const gm=w.requests.find(req=>req.system.includes('játékmester'));
  assert.match(gm.user,/közös.*bőr/iu);
  assert.doesNotMatch(gm.user,/PALOR-SAJÁT|EGYEDI-VONZALOM|EGYEDI-SZEXUALITÁS|ALADAR-TITOK/);
  const agent=c=>w.requests.find(req=>req.system.includes('Te most '+c.name+' vagy.')).user;
  assert.match(agent(w.a),/EGYEDI-VONZALOM/);
  assert.match(agent(w.a),/EGYEDI-SZEXUALITÁS/);
  assert.match(agent(w.a),/Szerep: aktív/);
  assert.match(agent(w.a),/Fétisek: bőr; latex/);
  assert.match(agent(w.a),/Tiltólista: latex/);
  assert.doesNotMatch(agent(w.a),/ALADAR-EXPLICIT/);
  assert.doesNotMatch(agent(w.c),/EGYEDI-VONZALOM|EGYEDI-SZEXUALITÁS|PALOR-SAJÁT/);
});
