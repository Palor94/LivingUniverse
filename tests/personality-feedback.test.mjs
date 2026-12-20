import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {beliefEvidence} from '../app/world-social.mjs';
import {validateExperience} from '../app/social-experiences.mjs';
import {installGhostProfiles} from '../app/ghost-profile.mjs';
import {installProfileGrowth,GROWTH_SOURCE} from '../app/profile-growth.mjs';
import {livingWorld} from './helpers/living-world.mjs';

test('a changed belief does not inherit evidence for its opposite; unchanged confirmations may retain support',()=>{
  const refs=['new','new'];
  assert.deepEqual(beliefEvidence(['old'],refs,{change:'revise',text:'Megbízható.',previousText:'Megbízhatatlan.'}),['new']);
  assert.deepEqual(beliefEvidence(['old'],refs,{change:'confirm',text:'Megbízható.',previousText:'Megbízhatatlan.'}),['new'],'a mislabeled confirmation still cannot silently inherit contrary support');
  assert.deepEqual(beliefEvidence(['old'],refs,{change:'confirm',text:' Megbízható. ',previousText:'megbízható.'}),['old','new']);
});

test('reflection requires distinct new memories to revise a strong belief and preserves old historical sources',async t=>{
  const w=await livingWorld(t),social=w.app.worldEngine.internals.social,engine=w.app.worldEngine.internals;
  const cast=[{id:w.a.id,name:w.a.name}],people=()=>[w.a,w.b,w.palor];
  const batch=(prefix)=>{for(let n=0;n<5;n++)engine.remember(w.a.id,prefix+' '+n,'synthetic-'+prefix+'-'+n,{importance:5});};
  batch('Korábbi eset');
  await social.reflect(cast,'2026-11-12',{people,model:'mock',ask:async()=>({beliefs:[{about:'Palor',text:'Palor megbízhatatlan.',memories:[1,2,3,4],change:'new'}]})});
  w.setNow('2026-11-13T10:00:00');batch('Új tapasztalat');
  await social.reflect(cast,'2026-11-13',{people,model:'mock',ask:async()=>({beliefs:[{about:'Palor',text:'Palor megbízható.',memories:[1,1],change:'revise'}]})});
  assert.equal(social.beliefsFor(w.a.id).find(b=>b.about_name==='Palor').text,'Palor megbízhatatlan.','duplicated index is not two independent observations');
  w.setNow('2026-11-14T10:00:00');batch('Második új tapasztalat');
  await social.reflect(cast,'2026-11-14',{people,model:'mock',ask:async()=>({beliefs:[{about:'Palor',text:'Palor megbízható.',memories:[1,2],change:'revise'}]})});
  const current=social.beliefsFor(w.a.id).find(b=>b.about_name==='Palor');
  assert.equal(current.text,'Palor megbízható.');assert.equal(current.evidence,2);
  const rows=w.app.db.prepare("SELECT text,memory_ids_json FROM world_beliefs WHERE character_id=? AND about_name='Palor' ORDER BY rowid").all(w.a.id);
  assert.equal(rows.length,2);assert.equal(JSON.parse(rows[0].memory_ids_json).length,4,'original source links remain immutable');
});

test('repair requires a specific receipt and the affected character’s explicit own release, not an apology or a guest line',()=>{
  const resolves=['11111111-1111-4111-8111-111111111111'],raw={kind:'repair',quote:'Megbocsátok.',resolves};
  assert.ok(validateExperience(raw,[{id:'l',speaker:'character',text:raw.quote}],{name:'Teszt Ádám'}));
  for(const speaker of ['palor','narrator'])assert.equal(validateExperience(raw,[{speaker,text:raw.quote}],{}),null);
  assert.equal(validateExperience(raw,[{speaker:'character',speaker_id:'guest:wrong',text:raw.quote}],{}),null);
  assert.equal(validateExperience({...raw,quote:'Megbocsátok?'},[{speaker:'character',text:'Megbocsátok?'}],{}),null);
  assert.equal(validateExperience({...raw,quote:'Bocsánatot kérek.'},[{speaker:'character',text:'Bocsánatot kérek.'}],{}),null);
  assert.equal(validateExperience({...raw,resolves:[]},[{speaker:'character',text:raw.quote}],{}),null);
  assert.equal(validateExperience(raw,[{speaker:'character',speaker_name:'Másik férfi',text:raw.quote}],{name:'Teszt Ádám',group:true}),null);
});

test('explicit repair lowers only the linked unresolved resentment, gives no trust or attraction and cannot get duplicate credit',async t=>{
  const w=await livingWorld(t),x=w.app.worldEngine.internals.experiences;
  const criticism=async()=>{const c=await w.start('in_person','Ez hibás.');w.control.summary={...w.control.summary,experiences:[{kind:'criticism',quote:'Ez hibás.'}]};await w.end(c);return c;};
  await criticism();const source=x.state(w.a.id,w.palor.id).evidence[0].id;
  assert.equal(x.state(w.a.id,w.palor.id).scores.resentment,2);assert.match(x.repairContext(w.a.id,w.palor.id),new RegExp(source));
  w.control.reply={...w.control.reply,reply:'Értem.'};
  let c=await w.start('in_person','Bocsánatot kérek.');
  w.control.summary={...w.control.summary,experiences:[{kind:'repair',quote:'Bocsánatot kérek.',resolves:[source]}]};await w.end(c);
  assert.equal(x.state(w.a.id,w.palor.id).scores.resentment,2,'an apology does not force forgiveness');
  w.setNow('2026-11-12T10:30:00');w.control.reply={...w.control.reply,reply:'Megbocsátok.'};
  c=await w.start('in_person','Rendezhetjük ezt?');
  w.control.summary={...w.control.summary,experiences:[{kind:'repair',quote:'Megbocsátok.',resolves:[source]}]};await w.end(c);
  const fixed=x.state(w.a.id,w.palor.id);assert.equal(fixed.scores.resentment,0);assert.equal(fixed.scores.trust,-1,'forgiveness does not create trust');assert.ok(!('attraction' in fixed.scores));
  const repair=fixed.evidence.find(e=>e.kind==='repair');assert.deepEqual(repair.resolves,[source]);assert.equal(repair.method,'social-repair-v1');assert.deepEqual(repair.deltas,{resentment:-2});
  assert.doesNotMatch(x.repairContext(w.a.id,w.palor.id),new RegExp(source));
  w.setNow('2026-11-12T10:40:00');await criticism();
  w.setNow('2026-11-12T10:50:00');c=await w.start('in_person','Megbeszéljük?');
  w.control.summary={...w.control.summary,experiences:[{kind:'repair',quote:'Megbocsátok.',resolves:[source]}]};await w.end(c);
  assert.equal(x.state(w.a.id,w.palor.id).scores.resentment,2,'reusing an old repair cannot erase a new injury');
  assert.equal(x.state(w.a.id,w.palor.id).evidence.filter(e=>e.kind==='repair').length,1);
  const exported=await w.call('/api/export');assert.ok(exported.social_experiences.some(e=>e.id===source));assert.ok(exported.social_experiences.some(e=>JSON.parse(e.deltas_json)._resolves?.includes(source)));
});

function profileFixture(t){
  const db=new DatabaseSync(':memory:');t.after(()=>db.close());
  db.exec("CREATE TABLE characters(id TEXT PRIMARY KEY,name TEXT NOT NULL,aliases TEXT NOT NULL DEFAULT '',biography TEXT NOT NULL DEFAULT '',personality TEXT NOT NULL DEFAULT '',appearance TEXT NOT NULL DEFAULT '',notes TEXT NOT NULL DEFAULT '',cover_id TEXT,created_at TEXT NOT NULL DEFAULT '',sexuality TEXT NOT NULL DEFAULT '',speech_style TEXT NOT NULL DEFAULT '');CREATE TABLE application_settings(key TEXT PRIMARY KEY,value TEXT NOT NULL);");
  db.prepare("INSERT INTO characters(id,name) VALUES('c','Teszt Ádám')").run();
  const one=(s,...a)=>db.prepare(s).get(...a),all=(s,...a)=>db.prepare(s).all(...a),run=(s,...a)=>db.prepare(s).run(...a);
  const transaction=fn=>{db.exec('BEGIN');try{const out=fn();db.exec('COMMIT');return out;}catch(e){db.exec('ROLLBACK');throw e;}};
  let date='2026-11-24T10:00:00.000Z';const ghost=installGhostProfiles({one,all,run,transaction});
  const growth=installProfileGrowth({one,all,run,transaction,ghostProfiles:ghost,now:()=>new Date(date)});
  return {db,ghost,growth,at:d=>date=d};
}

test('a transient personality impression stays outside durable profile values until two distinct conversations agree',t=>{
  const w=profileFixture(t),observation=[{field:'personality',text:'Csendesebben nyílik meg új emberek előtt.',kind:'impression'}];
  w.growth.apply('c',observation,{conversationId:'first'});assert.equal(w.ghost.get('c').values.personality,undefined);
  w.growth.apply('c',observation,{conversationId:'first'});assert.equal(w.ghost.get('c').values.personality,undefined,'same talk is not independent evidence');
  w.at('2026-11-24T11:00:00.000Z');w.growth.apply('c',observation,{conversationId:'second'});
  assert.equal(w.ghost.get('c').values.personality.kind,'impression');assert.match(w.ghost.get('c').values.personality.value,/Csendesebben/);assert.equal(w.growth.recent('c')[0].supporting_observation_ids.length,2,'promotion retains links to both observations');
});

test('fact, missing and unknown labels cannot bypass corroboration for psychological traits',t=>{
  for(const suppliedKind of ['fact',undefined,'verified']){
    const w=profileFixture(t);
    for(const field of ['personality','conflicts','fears','coping','speech','relationship_speech','emotional_traits','memory_traits']){
      const item={field,text:'Új emberek előtt lassabban nyílik meg.',...(suppliedKind===undefined?{}:{kind:suppliedKind})};
      w.growth.apply('c',[item]);assert.equal(w.ghost.get('c').values[field],undefined,'no conversation is not evidence');
      w.growth.apply('c',[item],{conversationId:'first'});
      w.growth.apply('c',[item],{conversationId:'first'});
      assert.equal(w.ghost.get('c').values[field],undefined,field+' must not become durable from '+suppliedKind+' in one talk');
      w.growth.apply('c',[item],{conversationId:'second'});
      assert.equal(w.ghost.get('c').values[field].kind,'impression',field+' is still an inference after corroboration');
      const row=w.growth.recent('c').find(g=>g.field===field);
      assert.equal(row.after_entry.kind,'impression');assert.equal(row.supporting_observation_ids.length,2);
    }
    assert.ok(w.ghost.get('c').growth_observations.every(o=>o.kind==='impression'),'observation metadata never repeats the supplied fact label');
  }
});

test('corroborated psychological appends retain impression kind and the earlier fact-labelled history',t=>{
  const w=profileFixture(t),old={value:'Nyugodt férfi.',kind:'fact',interpretation:'',source:GROWTH_SOURCE,visibility:'creator'};
  w.db.prepare('INSERT INTO application_settings(key,value) VALUES(?,?)').run('ghost:character:c',JSON.stringify({version:1,values:{personality:old},history:[],proposals:[]}));
  const item={field:'personality',text:'Új emberek előtt lassabban nyílik meg.',kind:'fact'};
  w.growth.apply('c',[item],{conversationId:'first'});assert.deepEqual(w.ghost.get('c').values.personality,old,'pending evidence cannot alter a prior value');
  w.growth.apply('c',[item],{conversationId:'second'});
  const profile=w.ghost.get('c');assert.equal(profile.values.personality.kind,'impression');assert.match(profile.values.personality.value,/^Nyugodt férfi\./);
  assert.equal(profile.history.at(-1).values.personality.kind,'fact','history preserves the old evidence label');
  assert.equal(w.growth.recent('c')[0].before.kind,'fact');
});

test('concrete biography facts stay immediate while authored and accepted psychological facts remain untouched',t=>{
  const w=profileFixture(t);let g=w.ghost.get('c');
  w.ghost.saveManual('c',{expected_version:g.version,template_version:g.template.version,expected_legacy:{personality:''},values:{personality:{value:'Nyugodt és közvetlen.',kind:'fact',interpretation:'',source:'owner',visibility:'creator'}}});
  g=w.ghost.get('c');const accepted={emotional_traits:{value:'Türelmesen kezeli a vitákat.',kind:'fact',interpretation:'',source:'Elfogadott profiljavaslat',visibility:'creator'}};
  const p=w.ghost.propose('c',{expected_version:g.version,template_version:g.template.version,profile_version:g.profile_version,model:'Synthetic approved profile',values:accepted});
  w.ghost.decide('c',p.id,{expected_version:g.version,decision:'accept',values:accepted});
  const out=w.growth.apply('c',[
    {field:'occupation',text:'Hangtechnikus.',kind:'fact'},
    {field:'residence',text:'Székesfehérváron lakik.'},
    {field:'birth_date',text:'1990-04-12',kind:'verified'},
    {field:'personality',text:'Mindenkitől tart.',kind:'fact'},
    {field:'emotional_traits',text:'Minden vitát kerül.',kind:'fact'}
  ],{conversationId:'first'});
  assert.deepEqual(out.added,['occupation','residence','birth_date']);assert.equal(out.skipped,2);
  w.growth.apply('c',[{field:'personality',text:'Mindenkitől tart.',kind:'fact'},{field:'emotional_traits',text:'Minden vitát kerül.',kind:'fact'}],{conversationId:'second'});
  g=w.ghost.get('c');
  for(const field of ['occupation','residence','birth_date'])assert.equal(g.values[field].kind,'fact',field+' remains a concrete fact');
  assert.equal(g.values.personality.value,'Nyugodt és közvetlen.');assert.equal(g.values.personality.kind,'fact');
  assert.deepEqual(g.values.emotional_traits,accepted.emotional_traits);assert.equal(g.growth_observations,undefined,'protected traits never collect inferred replacement evidence');
});

test('one save point cannot erase several independent grievances',async t=>{
  const w=await livingWorld(t),x=w.app.worldEngine.internals.experiences;
  for(let n=0;n<2;n++){
    const c=await w.start('in_person','Ez hibás.');w.control.summary={...w.control.summary,experiences:[{kind:'criticism',quote:'Ez hibás.'}]};await w.end(c);
  }
  const sources=x.state(w.a.id,w.palor.id).evidence.filter(e=>e.kind==='criticism').map(e=>e.id);assert.equal(sources.length,2);
  w.control.reply={...w.control.reply,reply:'Megbocsátok.'};const c=await w.start('in_person','Beszéljük meg.');
  w.control.reply={...w.control.reply,reply:'Ezt a sérelmet elengedem.'};await w.turn(c,'És a másik?');
  w.control.summary={...w.control.summary,experiences:[{kind:'repair',quote:'Megbocsátok.',resolves:[sources[0]]},{kind:'repair',quote:'Ezt a sérelmet elengedem.',resolves:[sources[1]]}]};await w.end(c);
  const state=x.state(w.a.id,w.palor.id);assert.equal(state.scores.resentment,2);assert.equal(state.evidence.filter(e=>e.kind==='repair').length,1);
});
