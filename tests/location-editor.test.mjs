import {approveCanon} from './canon-client.mjs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {promises as fs,readFileSync} from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {createApp} from '../app/server.mjs';

test('desktop location editor synchronizes names/tags, preserves IDs/canon/files, refuses stale conflicts and round-trips metadata',async()=>{
  const temp=await fs.mkdtemp(path.join(os.tmpdir(),'lu-location-editor-')),root=path.join(temp,'media');await fs.mkdir(root);const app=await createApp({root,dataDir:path.join(temp,'data'),privateAccess:null});let restored;
  await new Promise(r=>app.server.listen(0,'127.0.0.1',r));const desktop='http://127.0.0.1:'+app.server.address().port;
  async function request(base,route,body,method=body?'POST':'GET',headers={}){const r=await fetch(base+route,{method,headers:{...(body?{'Content-Type':'application/json'}:{}),...headers},body:body?JSON.stringify(body):undefined});return{status:r.status,data:await r.json()};}
  async function call(...args){const r=await request(...args);assert(r.status<300,JSON.stringify(r));return r.data;}
  try{
    await fs.writeFile(path.join(root,'picture.png'),'canonical picture');await call(desktop,'/api/scan',{});const mid=(await call(desktop,'/api/media')).items[0].id,c=await call(desktop,'/api/characters',{name:'Palor'}),beach=await call(desktop,'/api/locations',{name:'Beach',kind:'folder',folder:'Locations/Beach'}),town=await call(desktop,'/api/locations',{name:'Fenyves'});
    await fs.writeFile(path.join(root,'Locations','Beach','keep.txt'),'untouched');await call(desktop,'/api/media/'+mid,{character_ids:[c.id],tags:'Beach',notes:'Keep note',location_reference:true,location_id:beach.id,categorization_complete:true},'PUT');const canon=await approveCanon((...args)=>call(desktop,...args),c.id,{appearance:'Approved',references:[{media_id:mid,role:'body'}]});
    const route='/api/location-editor/'+beach.id,original=await call(desktop,route);
    const fields={name:'Strand',english_name:'Beach',category:'strand',description:'Homokos part.\nÁrvíztűrő tükörfúrógép.',parent_id:town.id},saved=await call(desktop,route,{expected_version:original.version,fields},'PUT');
    assert.equal(saved.id,beach.id);assert.equal(saved.tag_id,beach.tag_id);assert.equal(saved.tag_name,'Strand');assert.equal(saved.folder,path.join('Locations','Beach'));assert.equal(await fs.readFile(path.join(root,'Locations','Beach','keep.txt'),'utf8'),'untouched');assert.equal(await fs.readFile(path.join(root,'picture.png'),'utf8'),'canonical picture');
    assert.equal((await call(desktop,'/api/locations')).items.find(p=>p.id===beach.id).name,'Strand');assert.equal((await call(desktop,'/api/taxonomy')).tags.find(t=>t.id===beach.tag_id).name,'Strand');const media=await call(desktop,'/api/media/'+mid);assert.equal(media.location.id,beach.id);assert.equal(media.location.name,'Strand');assert.equal(media.tags,'Beach');assert.equal(media.notes,'Keep note');assert.equal((await call(desktop,'/api/characters/'+c.id)).canon.id,canon.id);
    assert.equal((await request(desktop,route,{expected_version:original.version,fields:{description:'Stale overwrite'}},'PUT')).status,409);
    assert.equal((await call(desktop,route,{expected_version:original.version,fields},'PUT')).version,saved.version);
    assert.equal((await request(desktop,route,{expected_version:saved.version,fields:{name:'Fenyves',description:'Must not partly save'}},'PUT')).status,409);assert.equal((await call(desktop,route)).description,fields.description);
    assert.equal((await request(desktop,route,{expected_version:saved.version,fields:{folder:'Elsewhere'}},'PUT')).status,400);assert.equal((await request(desktop,route,{expected_version:saved.version,fields:{description:'x'.repeat(30001)}},'PUT')).status,400);
    const parent=await call(desktop,'/api/location-editor/'+town.id);assert.equal((await request(desktop,'/api/location-editor/'+town.id,{expected_version:parent.version,fields:{parent_id:beach.id}},'PUT')).status,400);assert.equal((await call(desktop,'/api/location-editor/'+town.id)).parent_id,null);
    const tag=await call(desktop,'/api/taxonomy/tags',{group_id:'group-setting',name:'Forest'}),virtualRoute='/api/location-editor/'+encodeURIComponent('tag:'+tag.id);assert((await call(desktop,'/api/location-editor')).items.some(i=>i.id==='tag:'+tag.id));const virtual=await call(desktop,virtualRoute),promoted=await call(desktop,virtualRoute,{expected_version:virtual.version,fields:{name:'Erdő',english_name:'Forest',category:'erdő'}},'PUT');assert.equal(promoted.tag_id,tag.id);assert.equal(promoted.tag_name,'Erdő');assert.equal(promoted.tag_only,false);assert.equal((await call(desktop,'/api/media/'+mid)).locations.length,1);
    const snapshot=await call(desktop,'/api/export');assert.equal(snapshot.location_profiles.length,2);restored=await createApp({root,dataDir:path.join(temp,'restored'),privateAccess:null});await new Promise(r=>restored.server.listen(0,'127.0.0.1',r));const restoredBase='http://127.0.0.1:'+restored.server.address().port;await call(restoredBase,'/api/restore',snapshot);const roundtrip=await call(restoredBase,route);assert.equal(roundtrip.description,fields.description);assert.equal(roundtrip.parent_id,town.id);assert.equal(roundtrip.english_name,'Beach');
    restored.db.exec(readFileSync(new URL('../app/migrations/016-location-profiles.down.sql',import.meta.url),'utf8'));assert.equal(restored.db.prepare('SELECT name FROM locations WHERE id=?').get(beach.id).name,'Strand');assert.equal(restored.db.prepare('SELECT COUNT(*) n FROM media_locations WHERE media_id=?').get(mid).n,1);assert.equal(app.db.prepare('PRAGMA integrity_check').get().integrity_check,'ok');assert.equal(app.db.prepare('SELECT COUNT(*) n FROM file_moves').get().n,0);
  }finally{await restored?.close();await app.close();assert.equal(path.dirname(temp),os.tmpdir());await fs.rm(temp,{recursive:true,force:true});}
});
