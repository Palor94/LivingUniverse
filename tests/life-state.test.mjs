import test from 'node:test';
import assert from 'node:assert/strict';
import {livingWorld} from './helpers/living-world.mjs';
import {createSchedules} from '../app/play/schedules.mjs';
import {createLifeState} from '../app/play/life-state.mjs';
import {worldDayAt} from '../app/world-common.mjs';

const clock=time=>new Date('2026-11-'+time);
const stamp=time=>clock(time).toISOString();
const day='2026-11-13';
const sleep={activity:'Alszik.',location_id:'home'};
const work={activity:'Éjszakai ügyelet.',location_id:'work'};
async function fixture(t){
  const {app:{db},a,b,c,cafe}=await livingWorld(t);
  const reads=[];
  const one=(sql,...args)=>db.prepare(sql).get(...args);
  const all=(sql,...args)=>{reads.push(sql);return db.prepare(sql).all(...args);};
  const run=(sql,...args)=>db.prepare(sql).run(...args);
  const setting=(key,value)=>run('INSERT OR REPLACE INTO application_settings(key,value) VALUES(?,?)',key,JSON.stringify(value));
  const schedules=createSchedules({one});
  const life=createLifeState({one,all,schedules});
  function chat(id,who,time,mode='normal',channel='in_person'){
    run(`INSERT INTO play_conversations(id,character_id,channel,world_day,slot,status,created_at,mode,participants_json)
      VALUES(?,?,?,?,'éjszaka','open',?,?,?)`,id,who.id,channel,worldDayAt(clock(time)),stamp(time),mode,JSON.stringify([who.id,b.id]));
  }
  function line(id,chat,time,speaker){
    run("INSERT INTO play_lines VALUES(?,?,'character','Titkos szöveg.',?)",id,chat,stamp(time));
    if(speaker)run('INSERT INTO play_line_speaker VALUES(?,?)',id,speaker.id);
  }
  return {a,b,c,cafe,one,run,reads,life,setting,chat,line,schedule:v=>setting('world:schedule:'+a.id,v)};
}

test('A conversation at 02:00 delays sleep and its effect fades. No effects from stale, retracted or rewound lines',async t=>{
  const {a,b,life,chat,line,run}=await fixture(t);
  const early=life.at(a,clock('13T01:00')),normal=life.day(a,day),other=life.day(b,day);
  const breakfast=life.at(a,clock('13T07:20')),recovered=life.day(a,'2026-11-15');
  chat('late',a,'12T22:30');
  assert.deepEqual(life.day(a,day),normal);
  line('reply','late','13T02:00');
  const late=life.day(a,day);
  assert.deepEqual(life.at(a,clock('13T01:00')),early);
  assert.deepEqual(life.day(b,day),other);
  assert.ok(late.sleepMinutes<normal.sleepMinutes-180);
  assert.equal(late.lateMinutes,240);
  assert.ok(late.fatigue>normal.fatigue+20&&late.sleepDebt>normal.sleepDebt+25);
  assert.ok(late.socialNeed<normal.socialNeed);
  const sleeping=life.at(a,clock('13T07:20')),fed=life.at(a,clock('13T08:00')),napped=life.at(a,clock('13T09:00'));
  assert.ok(sleeping.sleepMinutes>late.sleepMinutes+50&&sleeping.hunger>breakfast.hunger);
  assert.ok(fed.hunger<sleeping.hunger&&napped.sleepDebt<fed.sleepDebt);
  assert.ok(life.day(a,'2026-11-14').sleepDebt<late.sleepDebt);
  assert.ok(life.day(a,'2026-11-15').fatigue<=recovered.fatigue);
  run("UPDATE play_conversations SET rewound_at=? WHERE id='late'",stamp('13T04:00'));
  assert.deepEqual(life.day(a,day),normal);
  run("UPDATE play_conversations SET rewound_at=NULL WHERE id='late'");
  run("INSERT INTO play_turn_revisions VALUES('r','r','late','reply','undo','completed','{}',?)",stamp('13T04:00'));
  run("INSERT INTO play_line_retractions VALUES('reply','r')");
  assert.deepEqual(life.day(a,day),normal);
});

test('Group bystanders are not kept awake. A phone exchange costs minutes and repeated replies cannot double-count sleep',async t=>{
  const {a,b,life,chat,line}=await fixture(t);
  const normal=life.day(a,day),other=life.day(b,day);
  chat('group',a,'12T23:00','group');
  line('group1','group','13T02:00',b);
  line('group2','group','13T02:00',b);
  assert.deepEqual(life.day(a,day),normal);
  const awake=life.day(b,day);
  assert.ok(awake.sleepMinutes<other.sleepMinutes-180&&awake.lateMinutes<260);
  chat('phone',a,'13T01:00','normal','phone');
  line('phone1','phone','13T02:00');
  assert.equal(life.day(a,day).sleepMinutes,normal.sleepMinutes-15);
});

test('Overnight duty, daytime recovery, hunger after meals and future schedule edits use the same local game clock',async t=>{
  const {a,life,schedule}=await fixture(t);
  const normal=life.day(a,day);
  const hours={'4|h22':work,'5|h0':work,'5|h2':work,'5|h4':work,'5|h6':sleep,'5|h8':sleep,
    '5|h10':{activity:'Reggelizik.',location_id:'home'}};
  schedule({hours,updated_at:stamp('14T10:00')});
  assert.deepEqual(life.day(a,day),normal);
  schedule({hours});
  const post=life.day(a,day),rested=life.at(a,clock('13T10:00')),fed=life.at(a,clock('13T10:25'));
  assert.equal(post.workMinutes,480);
  assert.equal(post.lateMinutes,480);
  assert.ok(post.stress>normal.stress+25&&post.fatigue>normal.fatigue+30);
  assert.equal(rested.sleepMinutes,240);
  assert.ok(rested.fatigue<post.fatigue);
  assert.ok(fed.hunger<life.at(a,clock('13T09:59')).hunger);
  assert.ok(life.at(a,clock('13T12:00')).hunger>fed.hunger);
});

test('Unknown room, missing home and unlabelled overnight cells use neutral food and sleep estimates',async t=>{
  const {a,run,life,schedule}=await fixture(t);
  run('DELETE FROM world_places WHERE character_id=?',a.id);
  const before=life.at(a,clock('13T13:05'));
  schedule({entries:['reggel','delutan','este','ejszaka'].map(slot=>({slot,days:[0,1,2,3,4,5,6],location_id:'unknown'}))});
  const state=life.at(a,clock('13T13:05'));
  assert.deepEqual(state,before);
  assert.ok(state.sleepMinutes>400&&state.sleepDebt<20&&state.stress<30&&state.hunger<40);
});

test('Only confirmed contacts, appointments and the character’s own commitments affect his day, without exposing their contents',async t=>{
  const {a,b,c,cafe,run,life}=await fixture(t);
  const before=life.day(a,day),other=life.at(c,clock('13T15:00'));
  run('INSERT INTO world_relationship_levels VALUES(?,?,3,?)',a.id,b.id,stamp('13T10:00'));
  run("INSERT INTO play_appointments VALUES('appt',?,?,?,'delutan','accepted',?)",a.id,cafe.id,day,stamp('13T11:00'));
  run("INSERT INTO play_dates(appointment_id,created_at,met_at) VALUES('appt',?,?)",stamp('13T14:00'),stamp('13T16:30'));
  run("INSERT INTO play_appointments VALUES('invite',?,?,?,'este','invited',?)",a.id,cafe.id,day,stamp('13T11:00'));
  for(const by of ['character','palor'])run(`INSERT INTO world_threads(id,character_id,promised_by,text,due_day,status,created_at,updated_at)
    VALUES(?,?,?,'Titkos ígéret.',?,'open',?,?)`,by,a.id,by,day,stamp('13T11:00'),stamp('13T11:00'));
  assert.deepEqual(life.day(a,day),before);
  assert.equal(life.at(a,clock('13T13:59')).obligations,1);
  const midday=life.at(a,clock('13T15:00'));
  assert.equal(midday.obligations,2);
  assert.equal(midday.closeContacts,1);
  assert.equal(life.at(a,clock('13T16:30')).obligations,1);
  assert.equal(life.at(a,clock('13T19:00')).obligations,1);
  const payload={slot:'delutan',character_ids:[a.id,b.id],private:true,intimate:true,memories:[{text:'Titok'}]};
  run(`INSERT INTO world_events(id,world_day,kind,status,title,summary,payload_json,model,created_at)
    VALUES('e',?,'serious','proposed','Titok','Titkos.',?,'rules',?)`,day,JSON.stringify(payload),stamp('13T12:00'));
  assert.deepEqual(life.at(a,clock('13T15:00')),midday);
  run("UPDATE world_events SET status='accepted',decided_at=? WHERE id='e'",stamp('13T16:00'));
  assert.deepEqual(life.at(a,clock('13T15:00')),midday);
  const met=life.at(a,clock('13T16:00'));
  assert.ok(met.socialNeed<midday.socialNeed&&met.desire<midday.desire&&met.stress>midday.stress);
  assert.ok(Object.values(met).every(Number.isInteger));
  assert.deepEqual(life.at(c,clock('13T15:00')),other);
});

test('Snapshots are read-only and reuse cast-wide SQL. Preferences and attended outings shape the simulated leisure budget',async t=>{
  const {a,b,c,one,life,setting,schedule,reads}=await fixture(t);
  const changes=()=>one('SELECT total_changes() n').n;
  const count=changes(),at=clock('13T14:00'),get=life.snapshot(at),initial=get(a);
  assert.ok(Object.isFrozen(initial));
  const queries=reads.length;
  get(b);get(c);
  assert.equal(life.at(a,at),initial);
  assert.equal(changes(),count);
  assert.equal(reads.length,queries);
  const sociable={...a,profile:{values:{extraversion:{value:10},reward:{value:10}}}};
  assert.ok(get(sociable).socialNeed>initial.socialNeed&&get(sociable).desire>initial.desire);
  schedule({preferences:{budget:'limited'}});
  assert.ok(life.at(a,at).budget<initial.budget);
  schedule({preferences:{budget:'comfortable'}});
  const spare=life.at(a,at);
  assert.ok(spare.budget>initial.budget);
  setting('play:hangouts:'+a.id,[{venue:'cafe',attendedAt:+clock('13T13:00')},{venue:'pub',attendedAt:+clock('13T18:00')}]);
  const after=life.at(a,at);
  assert.ok(after.budget<spare.budget&&after.budget>=spare.budget-16);
});
