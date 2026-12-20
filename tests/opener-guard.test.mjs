// Real talk route with a mock provider: the opening guard and the answer-first agenda reach the prompt.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {promises as fs} from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createApp} from '../app/server.mjs';
import {createMockProvider} from '../app/world-ai.mjs';

const entry=value=>({value,interpretation:'',kind:'hypothesis',source:'synthetic test',visibility:'creator'});

test('a character who keeps opening with his card line is told not to; one who varies is not; the aim waits for the answer',async t=>{
  const base=await fs.mkdtemp(path.join(os.tmpdir(),'lu-opener-'));
  const root=path.join(base,'media'),dataDir=path.join(base,'data');await fs.mkdir(root,{recursive:true});
  const requests=[];let varied=0;
  const provider=createMockProvider(req=>{
    requests.push(req);
    if(/foglalsz össze/.test(req.system))return {title:'Teszt',summary:'Beszélgettek.',level_delta:0};
    const stuck=req.user.includes('Teszt Béla');
    return {reply:stuck?'Ennyi? Ezért hívtál? Mondd gyorsan.':['Rendben, kezdjük.','Hát persze, miért ne.','Ez most nem fér bele.','Igen, ráérek.'][varied++%4]+' A dobozok jöhetnek.',beat:'talk',spark:0,photo:'none',choices:[]};
  });
  const app=await createApp({root,dataDir,mcpWrites:null,privateAccess:null,imageGeneration:{},grokConfig:null,worldProvider:provider,worldClock:()=>new Date('2026-11-12T10:00:00')});
  t.after(async()=>{await app.close();await fs.rm(base,{recursive:true,force:true});});
  await new Promise(r=>app.server.listen(0,'127.0.0.1',r));
  const origin='http://127.0.0.1:'+app.server.address().port;
  const call=async(route,body)=>{const res=await fetch(origin+route,{method:body?'POST':'GET',headers:body?{'Content-Type':'application/json'}:{},body:body?JSON.stringify(body):undefined});const data=await res.json();assert.ok(res.ok,JSON.stringify(data));return data;};
  await call('/api/characters',{name:'Palor',gender:'férfi'});
  const cafe=await call('/api/locations',{name:'Teszt kávézó',kind:'tag'});
  const node={id:'n-cafe',name:'Teszt kávézó',parent_id:null,kind:'place',source_id:cafe.id,placed:true,archived:false,order:0};
  await fs.writeFile(path.join(dataDir,'location-canvas.json'),JSON.stringify({schema:1,head:'r1',approved_head:'r1',revisions:[{id:'r1',parent_id:null,kind:'approved',state:{schema:1,types:[],nodes:[node]}}]}));
  await call('/api/play/travel',{node_id:'n-cafe'});
  const run=async(name,lines)=>{
    const c=await call('/api/characters',{name,gender:'férfi'});
    const values=Object.fromEntries(Object.entries({goals:'Megtervezni a hetet.',play_voice:'Száraz, rövid.',play_lines:lines}).map(([k,v])=>[k,entry(v)]));
    app.db.prepare('INSERT INTO application_settings(key,value) VALUES(?,?)').run('ghost:character:'+c.id,JSON.stringify({version:1,values,history:[],proposals:[]}));
    await call('/api/world-engine/places',{character_id:c.id,location_id:cafe.id,role:'home'});
    let conv;const users=[];
    for(let turn=0;turn<4;turn++){conv=await call('/api/play/talk',conv?{conversation_id:conv.id,text:'Segítesz a dobozokkal? '+turn}:{character_id:c.id,channel:'in_person',text:'Segítesz a dobozokkal?'});users.push(requests.at(-1).user);}
    return users;
  };
  const stuck=await run('Teszt Béla','Ennyi? Ezért hívtál?');
  assert.ok(!stuck[0].includes('NYITÁS:'),'nothing to guard on the first turn');
  assert.ok(stuck[3].includes('NYITÁS: az utóbbi válaszaid többször így kezdődtek: „Ennyi? Ezért hívtál'),stuck[3].match(/NYITÁS[^\n]*/)?.[0]);
  assert.ok(stuck[3].includes('A válasz első mondata Palor mostani üzenetére reagáljon'));
  const free=await run('Teszt Aladár','Drága barátom, mondd csak.');
  assert.ok(free.every(u=>!u.includes('NYITÁS:')),'varied openings: no line');
  // Answer first, aim second: the aim is there, and it waits for the answer.
  assert.ok(free[0].includes('A SAJÁT CÉLOD EBBEN A BESZÉLGETÉSBEN: közelebb jutni a célodhoz: Megtervezni a hetet')&&free[0].includes('csak miután Palor legutóbbi kérdésére vagy tettére érdemben válaszoltál'));
});
