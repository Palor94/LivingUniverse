import {test} from 'node:test';import assert from 'node:assert/strict';
import {promises as fs} from 'node:fs';import path from 'node:path';import os from 'node:os';
import {createApp} from '../app/server.mjs';
test('seed character life: his places, weekly and seasonal cells (summer beach), kept by a later weekly save',async t=>{
  const base=await fs.mkdtemp(path.join(os.tmpdir(),'lu-sl-')),root=path.join(base,'media'),dataDir=path.join(base,'data');await fs.mkdir(root,{recursive:true});
  const app=await createApp({root,dataDir,mcpWrites:null,privateAccess:null,imageGeneration:{},grokConfig:null,worldProvider:null});
  t.after(async()=>{await app.close();await fs.rm(base,{recursive:true,force:true});});
  await new Promise(r=>app.server.listen(0,'127.0.0.1',r));const o='http://127.0.0.1:'+app.server.address().port;
  const call=async(r,b)=>(await fetch(o+r,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(b)})).json();
  const c=await call('/api/characters',{name:'Géza',gender:'férfi'}),b=await call('/api/locations',{name:'Strand',kind:'tag'}),n=await call('/api/locations',{name:'Nádas',kind:'tag'});
  const r=app.playMode.seedLife(c.id,{places:[{location_id:b.id,role:'routine'},{location_id:n.id,role:'routine'}],week:[
    {day:6,slot:'delutan',location_id:b.id,activity:'Napozik',months:[5,6,7,8,9]},{day:6,slot:'este',location_id:n.id,activity:'A nádasban',privacy:'secret',months:[6,7,8]},{day:3,slot:'reggel',location_id:b.id,activity:'Séta'},{day:2,slot:'reggel',location_id:'x'}]});
  assert.deepEqual(r,{places_linked:2,week_cells:1,seasonal_cells:2});
  const rec=JSON.parse(app.db.prepare('SELECT value FROM application_settings WHERE key=?').get('world:schedule:'+c.id).value);
  assert.equal(rec.entries.length,3);assert.deepEqual(rec.entries[1].months,[6,7,8]);
  // a later weekly save keeps the seasonal entries
  const s=await call('/api/play/schedules/'+c.id,{grid:{'1|este':{location_id:b.id,activity:'x'}}});
  assert.equal(s.seasonal.length,2);
});
