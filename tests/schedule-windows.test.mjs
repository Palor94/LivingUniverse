import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {createSchedules} from '../app/play/schedules.mjs';
import {worldDayAt,SLOTS,slotIndexAt,weekdayOf} from '../app/world-common.mjs';

const task={location_id:'work',activity:'Szerel.',privacy:'public'};
const lunch={start:730,end:760,days:[1,3],from:'work',location_id:'yard',activity:'Ebédszünet.',privacy:'private'};
function fixture(t,initial={}){
  const db=new DatabaseSync(':memory:');
  t.after(()=>db.close());
  db.exec(`CREATE TABLE application_settings(key TEXT PRIMARY KEY,value TEXT);
    CREATE TABLE characters(id TEXT PRIMARY KEY,name TEXT);
    CREATE TABLE locations(id TEXT PRIMARY KEY,name TEXT);
    INSERT INTO characters VALUES ('a','Aladár');
    INSERT INTO locations VALUES ('work','Műhely'),('yard','Udvar'),('bath','Fürdő'),('home','Otthon');`);
  const one=(q,...args)=>db.prepare(q).get(...args);
  const run=(q,...args)=>db.prepare(q).run(...args);
  const s=createSchedules({one,run,fail:(message,status)=>Object.assign(Error(message),{status}),
    w:{palor:()=>null,placesOf:()=>[{location_id:'work'}]}});
  const hour={'1|h12':task,'1|h14':task,'3|h12':task};
  run('INSERT INTO application_settings VALUES (?,?)','world:schedule:a',JSON.stringify({entries:[],hours:hour,...initial}));
  const read=()=>s.get('a');
  const save=body=>s.save('a',{grid:{},expected_version:read().version,...body});
  const at=time=>{
    const instant=new Date(time),day=worldDayAt(instant);
    return s.entryAt('a',day,SLOTS[slotIndexAt(instant)].id,weekdayOf(day),Number(day.slice(5,7)),instant);
  };
  return {s,save,read,at,hour};
}

test('A lunch break occupies only its own minutes, survives a grid-only save and respects later edits',t=>{
  const {s,save,read,at,hour}=fixture(t);
  const before=read();
  const v=save({windows:[lunch]});
  assert.deepEqual(v.windows,[lunch]);
  assert.ok(v.places.some(p=>p.id==='yard'));
  assert.throws(()=>save({expected_version:before.version,windows:[]}),{status:409});
  assert.equal(at('2026-12-21T12:09').location_id,'work');
  assert.equal(at('2026-12-21T12:10').location_id,'yard');
  assert.equal(at('2026-12-23T12:39').privacy,'private');
  assert.equal(at('2026-12-23T12:40').location_id,'work');
  assert.ok(s.detourContext('a',new Date('2026-12-21T12:02')).hygieneConflict());
  save({hours:hour});
  assert.equal(at('2026-12-21T12:13').short_visit,true);
  save({hours:{...hour,'1|h12':{...task,location_id:'home'},'3|h12':{...task,privacy:'secret'}}});
  assert.equal(at('2026-12-21T12:13').location_id,'home');
  assert.equal(at('2026-12-23T12:13').privacy,'secret');
  s.undo('a');
  assert.equal(at('2026-12-21T12:13').location_id,'yard');
  save({windows:[]});
  assert.equal(at('2026-12-21T12:13').location_id,'work');
});

test('Scheduled hygiene takes priority and breaks never generate false end-of-shift showers',t=>{
  const shift={sites:['work'],locker_id:'bath',shower_id:'bath',phases:[{room:'locker',minutes:10,activity:'Átöltözik.'}]};
  const {save,at}=fixture(t,{hygiene:{shift,toilet:{days:{1:740},location_id:'bath'}}});
  save({windows:[lunch]});
  assert.equal(at('2026-12-21T12:12').location_id,'yard');
  assert.equal(at('2026-12-21T12:21').location_id,'bath');
  assert.equal(at('2026-12-21T12:25').location_id,'yard');
  assert.equal(at('2026-12-21T16:01').activity,'Átöltözik.');
});

test('Night shift breaks follow the prior working day and retire on rotation replacement',t=>{
  const cycle={start:'2026-12-21',states:[{name:'éjszaka',cells:{ejszaka:task}},{name:'szabad',cells:{ejszaka:task}}]};
  const {s,save,at,read}=fixture(t,{cycle});
  const {days,...base}=lunch;
  save({windows:[{...base,states:[0],start:120,end:145}]});
  assert.equal(at('2026-12-22T02:05').location_id,'yard');
  assert.equal(at('2026-12-23T02:05').location_id,'work');
  s.setCycle('a',{cycle:{...cycle,states:[...cycle.states].reverse()}});
  assert.deepEqual(read().windows,[]);
});

test('Malformed intervals, overlaps and disallowed destinations fail before writing',t=>{
  const {read,save}=fixture(t);
  const before=read().version;
  for(const override of [{start:-5},{days:[7]},{days:[2,2]},{states:[0]},{end:730},{end:1500},
    {end:990},{from:'unknown'},{location_id:'unknown'},{privacy:'unknown'},{start:731},{activity:''},{flexible:true}]){
    assert.throws(()=>save({windows:[{...lunch,...override}]}),{status:400});
  }
  assert.throws(()=>save({windows:[lunch,{...lunch,days:[3],start:735}]}),{status:400});
  assert.throws(()=>save({windows:[lunch],allowed_location_ids:['work']}),{status:400});
  assert.equal(before,read().version);
});
