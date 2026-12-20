import {test} from 'node:test';
import assert from 'node:assert/strict';
import {promises as fs} from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createApp} from '../app/server.mjs';
import {createMockProvider} from '../app/world-ai.mjs';
import {smsHistory} from './helpers/sms-history.mjs';
const entry=value=>({value,kind:'hypothesis',source:'test',visibility:'creator'});

test('NPC invitations obey rate caps, decline cooldown, schedule checks and explicit acceptance',async()=>{
  const base=await fs.mkdtemp(path.join(os.tmpdir(),'lu-lifelike-')),root=path.join(base,'media'),dataDir=path.join(base,'data');await fs.mkdir(root,{recursive:true});
  let gym,day='2026-11-27';const requests=[];
  const provider=createMockProvider(req=>{
    requests.push(req);
    const text=day==='2026-12-01'?'A sarokasztal ma este szabad, beülsz velem?':
      day==='2026-11-28'?'Most érnék rá kávézni, találkozunk?':'Lenne kedved később beszélgetni?';
    return req.system.includes('játékmester')?{events:[]}:{intention:'Kávézni szeretnék.',message_to_palor:null,invite_palor:{location_id:gym,slot:'este',text}};
  });
  const app=await createApp({root,dataDir,port:0,worldProvider:provider,clockBreakCap:false,worldClock:()=>new Date(day+'T10:00:00')});await new Promise(r=>app.server.listen(0,'127.0.0.1',r));
  const call=async(route,body)=>{const r=await fetch('http://127.0.0.1:'+app.server.address().port+route,{method:body?'POST':'GET',headers:{'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined});return {status:r.status,data:await r.json()};};
  try{
    const palor=(await call('/api/characters',{name:'Palor',gender:'férfi'})).data;
    gym=(await call('/api/locations',{name:'Teszt kávézó',kind:'tag'})).data.id;
    const ids=[];
    for(let i=0;i<4;i++){
      const c=(await call('/api/characters',{name:'Teszt férfi '+i,gender:'férfi'})).data;ids.push(c.id);
      app.db.prepare('INSERT INTO application_settings(key,value) VALUES(?,?)').run('ghost:character:'+c.id,JSON.stringify({version:1,values:{goals:entry('Beszélgetni.'),weekly_routine:entry('Rugalmas nap.')},history:[],proposals:[]}));
      app.worldEngine.internals.setLevel(c.id,palor.id,2,{reason:'test',actor:'test'});
      smsHistory(app.db,c.id,day);
      await call('/api/world-engine/places',{character_id:c.id,location_id:gym,role:'routine'});
    }
    assert.equal((await call('/api/play/settings',{invitation_rate:'invalid'})).status,400);
    assert.equal((await call('/api/play/settings',{invitation_rate:'off'})).data.invitation_rate,'off');
    await app.worldEngine.simulateDay(day,{id:'reggel',label:'reggel'});
    assert.equal(app.db.prepare('SELECT count(*) n FROM play_invitations').get().n,0);
    await call('/api/play/settings',{invitation_rate:'rare'});
    await app.worldEngine.simulateDay(day,{id:'delutan',label:'délután'});
    assert.equal(app.db.prepare('SELECT count(*) n FROM play_invitations').get().n,1,'commit caps simultaneous actor proposals');
    const invite=app.db.prepare('SELECT * FROM play_appointments').get();
    assert.equal(invite.status,'invited');
    const oldLevel=app.worldEngine.internals.levelOf(invite.character_id,palor.id);
    assert.equal((await call('/api/play/invitations/'+invite.id,{accept:false})).data.status,'declined_by_palor');
    assert.equal(app.worldEngine.internals.levelOf(invite.character_id,palor.id),oldLevel,'decline has no relationship penalty');
    assert.equal((await call('/api/play/invitations/'+invite.id,{accept:true})).status,409);
    day='2026-11-28';await call('/api/play/settings',{invitation_rate:'frequent'});
    smsHistory(app.db,invite.character_id,day);
    // Other characters may invite; the declined character takes a break.
    await app.worldEngine.simulateDay(day,{id:'reggel',label:'reggel'});
    assert.equal(app.db.prepare("SELECT count(*) n FROM play_appointments WHERE character_id=?").get(invite.character_id).n,1);
    const beforeBlocked=app.db.prepare('SELECT count(*) n FROM play_invitations').get().n;
    day='2026-12-01';
    for(const id of ids)smsHistory(app.db,id,day);
    app.worldEngine.internals.invitationAvailable=()=>false;
    await app.worldEngine.simulateDay(day,{id:'reggel',label:'reggel'});
    assert.equal(app.db.prepare('SELECT count(*) n FROM play_invitations').get().n,beforeBlocked,'unavailable slots do not become invitations');
    app.worldEngine.internals.invitationAvailable=()=>true;
    await app.worldEngine.simulateDay(day,{id:'delutan',label:'délután'});
    assert.ok(app.db.prepare('SELECT count(*) n FROM play_invitations').get().n>beforeBlocked);
    assert.ok(requests.some(r=>r.user.includes('A meghívás a közös beszélgetés folytatása legyen.')));
  }finally{await app.close();await fs.rm(base,{recursive:true,force:true});}
});
