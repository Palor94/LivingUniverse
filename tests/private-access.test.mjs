import {test} from 'node:test';
import assert from 'node:assert/strict';
import {promises as fs} from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import http from 'node:http';
import {createApp} from '../app/server.mjs';
import {createPrivateServer} from '../app/private-access.mjs';

test('private approvals require identity and origin, and cannot open Play or edit the desktop catalogue',async()=>{
  const temp=await fs.mkdtemp(path.join(os.tmpdir(),'living-universe-test-')),root=path.join(temp,'resources');await fs.mkdir(root);
  const origin='https://laptop.example.ts.net',login='Palor94@github';
  const app=await createApp({root,dataDir:path.join(temp,'data'),privateAccess:{enabled:true,origin,login}});
  await new Promise(resolve=>app.server.listen(0,'127.0.0.1',resolve));await new Promise(resolve=>app.privateServer.listen(0,'127.0.0.1',resolve));
  const local='http://127.0.0.1:'+app.server.address().port,remote='http://127.0.0.1:'+app.privateServer.address().port;
  function request(base,route,body,method='GET',headers={}){return new Promise((resolve,reject)=>{const req=http.request(base+route,{method,headers:{...(body?{'Content-Type':'application/json'}:{}),...headers}},res=>{const chunks=[];res.on('data',chunk=>chunks.push(chunk));res.on('end',()=>{const text=Buffer.concat(chunks).toString('utf8'),type=res.headers['content-type'];resolve({status:res.statusCode,headers:new Headers(res.headers),data:type?.includes('json')?JSON.parse(text):text});});});req.on('error',reject);req.end(body?JSON.stringify(body):undefined);});}
  async function desktop(route,body,method=body?'POST':'GET'){const r=await request(local,route,body,method);assert.ok(r.status<300,JSON.stringify(r));return r.data;}
  try{
    const c=await desktop('/api/characters',{name:'Ádám'}),p=await desktop('/api/characters',{name:'Palor'});
    assert.equal((await request(remote,'/')).status,403);
    assert.equal((await request(remote,'/',null,'GET',{'Tailscale-User-Login':'someone@github'})).status,403);
    const auth={'Tailscale-User-Login':login};
    assert.equal((await request(remote,'/api/session',null,'GET',{...auth,Host:'evil.ts.net'})).status,403);
    assert.equal((await request(remote,'/api/session',null,'GET',{...auth,Host:'127.0.0.1:'+app.server.address().port})).status,403);
    assert.equal((await request(remote,'/api/session',null,'GET',{...auth,Origin:'https://evil.test','X-Forwarded-Host':'laptop.example.ts.net'})).status,403);
    assert.equal((await request(remote,'/api/session',null,'GET',{...auth,'Sec-Fetch-Site':'cross-site'})).status,403);
    const session=await request(remote,'/api/session',null,'GET',auth);assert.equal(session.status,200);assert.ok(session.data.csrf);
    const write={...auth,Origin:origin,'X-LU-CSRF':session.data.csrf};
    assert.equal(session.headers.get('cache-control'),'no-store');
    assert.match(session.headers.get('content-security-policy'),/frame-ancestors 'none'/);
    assert.equal((await request(remote,'/private-access.css',null,'GET',auth)).status,200);
    const retired=['/play','/play-mobile.js','/play-mobile.html','/play.webmanifest','/mobile.html','/mobile.css','/mobile.js','/mobile-sorting.js','/mobile-create.js'];
    for(const route of retired)assert.equal((await request(local,route)).status,404,route);
    const desktopReads=[];app.server.on('request',req=>desktopReads.push(req.url));
    for(const route of ['/',...retired,'/api/play','/api/play/unread','/play.js','/play-arrival.js','/style.css','/thumb/test','/api/sprites/test','/api/dev/weekly',
        '/api/characters','/api/characters/'+c.id,'/api/location-editor','/api/sorting/images','/api/sorting/relink-preview','/api/export','/api/storage','/api/state','/api/removed','/client.js','/media/test'])
      assert.equal((await request(remote,route,null,'GET',auth)).status,404,route);
    for(const route of ['/api/play/talk','/api/play/settings','/api/play/travel','/api/play/group-talk','/api/world-engine/levels','/api/dev/ux-measurements','/api/restore','/api/media/test/remove','/api/media/test/move','/api/characters/'+c.id+'/canon'])
      assert.equal((await request(remote,route,{},'POST',write)).status,405,route);
    for(const route of ['/api/characters/'+c.id+'/create','/api/relationships/'+c.id+'/'+p.id,'/api/location-editor','/api/sorting/scan','/api/sorting/relink-confirm'])
      assert.equal((await request(remote,route,{},'PUT',write)).status,404,route);
    assert.equal((await request(remote,'/api/characters/'+c.id+'/fields',{},'PATCH',write)).status,405);
    assert.equal((await request(remote,'/api/characters/'+c.id,null,'DELETE',write)).status,405);
    assert.deepEqual(desktopReads,[],'the private listener never proxies to Play or the editor');
    // Concurrent desktop windows still use optimistic checks.
    await desktop('/api/characters/'+c.id+'/profile-field',{field:'biography',value:'New desktop version'});
    assert.equal((await request(local,'/api/characters/'+c.id+'/profile-field',{field:'biography',value:'Stale desktop draft',expected:''},'POST')).status,409);
    assert.equal((await request(local,'/api/characters/'+c.id,{name:c.name,biography:'Old desktop full form',expected:{biography:''}},'PUT')).status,409);
    await desktop('/api/relationships',{source_id:c.id,target_id:p.id,description:'Friend of Palor',expected:null});
    assert.equal((await desktop('/api/characters/'+c.id)).relationships[0].description,'Friend of Palor');
    assert.equal((await request(local,'/api/relationships',{source_id:c.id,target_id:p.id,description:'Old desktop relationship',expected:null},'POST')).status,409);
    assert.equal((await request(local,'/api/state',null,'GET',{Origin:origin})).status,403);
    assert.equal((await request(local,'/api/state',null,'GET',{Host:'laptop.example.ts.net'})).status,403);
    assert.throws(()=>createPrivateServer({config:{enabled:true,origin:'http://laptop.example.ts.net',login}}));
    assert.throws(()=>createPrivateServer({config:{enabled:true,origin,login:''}}));
  }finally{await app.close();assert.equal(path.dirname(path.resolve(temp)),path.resolve(os.tmpdir()));await fs.rm(temp,{recursive:true,force:true});}
});
