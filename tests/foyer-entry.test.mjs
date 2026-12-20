import {test} from 'node:test';
import assert from 'node:assert/strict';
import {originChild,originIndex,arrivalOf} from '../app/place-network.mjs';
import {promises as fs} from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createApp} from '../app/server.mjs';

test('foyers are entry points without redirecting movement inside the building',()=>{
  const nodes=[{id:'town',name:'Budapest'},
    {id:'site',name:'Tesztüzem',parent_id:'town'},
    {id:'foyer',name:'Tesztüzem - Előtér',parent_id:'site'},
    {id:'production',name:'Tesztüzem - Gyártási terület',parent_id:'site'},
    {id:'locker',name:'Tesztüzem - Öltöző',parent_id:'site'},
    {id:'shower',name:'Tesztüzem - Zuhanyzó',parent_id:'locker'},
    {id:'old-foyer',name:'Előtér',parent_id:'site',archived:true}];
  const byId=new Map(nodes.map(n=>[n.id,n])),index=originIndex(nodes);
  assert.equal(originChild(nodes,'site')?.id,'foyer');
  assert.equal(index.get('site')?.id,'foyer');
  assert.equal(arrivalOf(nodes,byId,'town','site',index),'foyer');
  assert.equal(arrivalOf(nodes,byId,'shower','site',index),'site');
  assert.equal(arrivalOf(nodes,byId,'foyer','production',index),'production');
  assert.equal(originChild(nodes,'locker',index),null);
});

test('factory routes pass through foyer and locker room; a marked garden gate reaches street',async t=>{
  const base=await fs.mkdtemp(path.join(os.tmpdir(),'lu-foyer-')),root=path.join(base,'media'),dataDir=path.join(base,'data');
  await fs.mkdir(root,{recursive:true});
  const app=await createApp({root,dataDir,mcpWrites:null,privateAccess:null,imageGeneration:{},grokConfig:null});
  t.after(async()=>{await app.close();await fs.rm(base,{recursive:true,force:true});});
  await new Promise(r=>app.server.listen(0,'127.0.0.1',r));
  const origin='http://127.0.0.1:'+app.server.address().port;
  const call=async(route,body)=>{const res=await fetch(origin+route,{method:body?'POST':'GET',headers:body?{'Content-Type':'application/json'}:{},body:body?JSON.stringify(body):undefined});assert.equal(res.status,200);return res.json();};
  const places={};for(const name of ['Tesztüzem','Tesztüzem - Előtér','Tesztüzem - Gyártási terület','Tesztüzem - Öltöző','Tesztüzem - Zuhanyzó','Teszt ház','Teszt ház - Nappali','Teszt ház - Udvar'])places[name]=(await call('/api/locations',{name,kind:'tag'})).id;
  const defs=[['Tesztüzem','town'],['Tesztüzem - Előtér',places.Tesztüzem],['Tesztüzem - Gyártási terület',places.Tesztüzem],['Tesztüzem - Öltöző',places.Tesztüzem],['Tesztüzem - Zuhanyzó',places['Tesztüzem - Öltöző']],['Teszt ház','town'],['Teszt ház - Nappali',places['Teszt ház']],['Teszt ház - Udvar',places['Teszt ház']]];
  const nodes=[{id:'town',name:'Budapest',kind:'place',parent_id:null,source_id:null,placed:true},...defs.map(([name,parent_id])=>({id:places[name],name,parent_id,kind:'place',source_id:places[name],placed:true}))];
  await fs.writeFile(path.join(dataDir,'location-canvas.json'),JSON.stringify({schema:1,head:'r',approved_head:'r',revisions:[{id:'r',state:{nodes}}]}));
  const neighbours=async name=>(await call('/api/play/room-exits/'+places[name])).neighbours.map(n=>n.id).sort();
  assert.deepEqual(await neighbours('Tesztüzem'),[places['Tesztüzem - Előtér']]);
  assert.deepEqual(await neighbours('Tesztüzem - Gyártási terület'),[places['Tesztüzem - Előtér']]);
  assert.deepEqual(await neighbours('Tesztüzem - Öltöző'),[places['Tesztüzem - Előtér'],places['Tesztüzem - Zuhanyzó']].sort());
  assert.deepEqual(await neighbours('Tesztüzem - Zuhanyzó'),[places['Tesztüzem - Öltöző']]);
  assert.deepEqual(await neighbours('Teszt ház - Udvar'),[places['Teszt ház - Nappali']]);
  await call('/api/play/room-exits/'+places['Teszt ház - Udvar'],{exits:[{to_place_id:'town',x:.9,y:.5}]});
  assert.deepEqual(await neighbours('Teszt ház - Udvar'),[places['Teszt ház - Nappali'],'town'].sort());
});
