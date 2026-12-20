import {test} from 'node:test';
import assert from 'node:assert/strict';
import {livingWorld} from './helpers/living-world.mjs';
import {buildWeeklyRoutine,raiseMappedCoverage} from '../app/play/weekly-routine.mjs';

test('exclusive scope survives schedules, older appointments, summons and undo',async t=>{
 const w=await livingWorld(t);
 const other=await w.call('/api/locations',{name:'Másik teszthely',kind:'tag'});
 const url='/api/play/schedules/'+w.a.id,old=await w.call(url);
 const saved=await w.call(url,{grid:{'4|reggel':{location_id:w.cafe.id,activity:'Pihen.'}},expected_version:old.version,allowed_location_ids:[w.cafe.id]});
 assert.deepEqual(saved.allowed_location_ids,[w.cafe.id]);
 assert.deepEqual(saved.places.map(p=>p.id),[w.cafe.id]);
 const origin='http://127.0.0.1:'+w.app.server.address().port;
 const bad=await fetch(origin+url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({grid:{'4|reggel':other.id},expected_version:saved.version})});
 assert.equal(bad.status,400);
 w.app.db.prepare("INSERT INTO play_appointments(id,character_id,location_id,world_day,slot,status,created_at) VALUES(?,?,?,?,?,'accepted',?)").run('scope-old-appointment',w.a.id,other.id,'2026-11-12','reggel',new Date().toISOString());
 const overview=await w.call('/api/play');
 assert.equal(overview.people.find(p=>p.id===w.a.id)?.location_id??null,null,'a stale appointment cannot place him outside');
 assert.equal((await w.call('/api/play/place/n-cafe')).people.some(p=>p.id===w.b.id),true,'other characters unaffected');
 await w.call('/api/play/schedules/'+w.b.id,{grid:{},allowed_location_ids:[other.id]});
 for(const route of ['invite','summon']){
  const denied=await fetch(origin+'/api/play/'+route,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({character_id:w.b.id,node_id:'n-cafe',slot_index:0})});
  assert.equal(denied.status,409,route+' cannot bypass scope');
 }
 // Corrupt/legacy events are gated too, independently of their priority.
 w.app.db.prepare("DELETE FROM play_appointments WHERE id='scope-old-appointment'").run();
 w.app.db.prepare('UPDATE application_settings SET value=json_set(value,\'$.hours\',json(?)) WHERE key=?').run(JSON.stringify({'4|h10':{location_id:other.id,activity:'Old routine'}}),'world:schedule:'+w.a.id);
 assert.equal((await w.call('/api/play')).people.find(p=>p.id===w.a.id)?.location_id??null,null);
 const undone=await w.call(url+'/undo',{});assert.equal(undone.allowed_location_ids,null);
});

test('weekly fill and mapped coverage stay inside the explicit location scope',()=>{
 const town={id:'t',name:'Székesfehérvár',kind:'place'};
 const place=(name,id)=>({name,id,location_id:id,parent_id:'t',path:town.name+' › '+name,kind:'place'});
 const nodes=[town,place('Nudi','beach'),place('Nádas','reeds'),place('Park','park'),place('Bolt','shop')];
 const tree={nodes,byId:new Map(nodes.map(n=>[n.id,n])),byLocation:new Map(nodes.filter(n=>n.location_id).map(n=>[n.location_id,n]))};
 const allowed=['beach','reeds'],args={id:'synthetic',name:'Teszt',race:'human',profile:{},linked:[{role:'routine',location_id:'beach'}],tree,current:{allowed_location_ids:allowed}};
 const hours=buildWeeklyRoutine(args),filled=raiseMappedCoverage({...args,hours,allowed_location_ids:allowed});
 assert.equal(Object.keys(filled).length,84);
 assert.ok(Object.values(filled).every(c=>!c.location_id||allowed.includes(c.location_id)));
 const legacy=Object.fromEntries(Object.keys(hours).map(k=>[k,{location_id:'park',activity:'Old walk.'}]));
 for(const rebuilt of [buildWeeklyRoutine({...args,current:{...args.current,hours:legacy}}),raiseMappedCoverage({...args,hours:legacy,allowed_location_ids:allowed})])assert.ok(Object.values(rebuilt).every(c=>!c.location_id||allowed.includes(c.location_id)),'existing invalid cells cannot survive regeneration');
});
