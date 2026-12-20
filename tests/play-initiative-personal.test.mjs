import {test} from 'node:test';
import assert from 'node:assert/strict';
import {backup} from 'node:sqlite';
import {copyFile,mkdir} from 'node:fs/promises';
import {join} from 'node:path';
import {createApp} from '../app/server.mjs';
import {arrivalWorld} from './helpers/arrival-initiative.mjs';
import {addDays} from '../app/world-common.mjs';
import {desireExchange,desireVoice,desireDecision} from '../app/play/desire.mjs';

const profile=fields=>({values:Object.fromEntries(Object.entries(fields).map(([k,value])=>[k,{value}]))});
const base={actorId:'a',targetId:'p',seed:'shore-12',shore:true};
test('the same moment has distinct personal requests and a bounded memory of recent wording',()=>{
  const spoken=new Set(),followups=new Set();
  for(const key of ['attachment','directness','bluntness','sarcasm','autonomy','openness','attentiveness','expressiveness','security','recognition']){
    const p=profile({[key]:9,secrets:'PRIVATE',anatomy:'PRIVATE',identity:'PRIVATE'});
    const one=desireExchange({...base,profile:p});
    const repeated=desireExchange({...base,profile:p,recent:[one]});
    assert.deepEqual(one,desireExchange({...base,profile:p}));
    assert.equal(one.voice,repeated.voice);
    assert.notEqual(one.gesture,repeated.gesture);
    assert.notEqual(one.followup,repeated.followup);
    assert.doesNotMatch(JSON.stringify(one),/PRIVATE/);
    assert.match(one.gesture,/szeretkez|lefeküd|feküdni/iu);
    assert.match(one.followup,/\?/u);
    spoken.add(one.gesture);followups.add(one.followup);
  }
  assert.equal(spoken.size,10);
  assert.ok(followups.size>=6);
  assert.equal(desireVoice(profile({play_voice:'Röviden, tárgyilagosan szól.'})),'brief');
  assert.notEqual(desireVoice(profile({play_voice:'Nem játékos, nem tréfál.'})),'playful');
});

test('an accepted request to lead can shape the next decision, another action or partner cannot',()=>{
  const now={baseWish:'lead',profile:profile({autonomy:9}),actorId:'a',targetId:'p'};
  const memory={kind:'you',actorId:'a',targetId:'p',line:'confirmed'};
  assert.ok(desireDecision({...now,moment:memory}));
  for(const m of [{...memory,kind:'kiss'},{...memory,targetId:'other'},{...memory,actorId:'other'},null]){
    assert.equal(desireDecision({...now,moment:m}),false);
  }
  assert.equal(desireDecision({...now,baseWish:'rest',moment:memory}),false);
  assert.equal(desireDecision({...now,own:{wish:'activity'},moment:memory}),false);
});

const respond=(w,event,action)=>w.call('/api/play/initiatives/'+event.id+'/respond',{action,expectedRevision:event.revision});
test('four copies of one invitation diverge only after Palor responds or stays silent',async t=>{
  const w=await arrivalWorld(t,{adults:true,wish:'pleasure',tomorrow:'again'});
  await w.wait();
  const offer=(await w.place()).initiative;
  assert.equal(offer.kind,'intimacy');
  for(const action of ['accept',null,'decline','stop']){
    const dataDir=join(w.dataDir,'branch-'+(action||'silent'));
    await mkdir(dataDir);
    await backup(w.app.db,join(dataDir,'universe.sqlite'));
    await copyFile(join(w.dataDir,'location-canvas.json'),join(dataDir,'location-canvas.json'));
    w.setNow(w.day+'T14:00:00');
    const copy=await createApp({...w.opts,dataDir,clockBreakCap:false});
    try{
      await new Promise(resolve=>copy.server.listen(0,'127.0.0.1',resolve));
      const call=async(route,body)=>{
        const response=await fetch('http://127.0.0.1:'+copy.server.address().port+route,
          body?{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)}:{});
        assert.ok(response.ok,route);
        return response.json();
      };
      const current=async()=>(await call('/api/play/place/n-cafe')).initiative;
      assert.deepEqual(await current(),offer);
      if(action)await respond({call},offer,action==='stop'?'accept':action);
      if(action==='stop')await respond({call},await current(),'stop');
      w.setNow(addDays(w.day,1)+'T13:45:00');
      const step=await call('/api/play/wait',{until:'minutes',minutes:15});
      assert.equal(step.clock.day,addDays(w.day,1));
      assert.equal(step.clock.time,'14:15');
      const next=await current();
      if(action==='accept'){
        assert.equal(next?.kind,'intimacy');
        assert.notEqual(next.text,offer.text);
        assert.match(next.text,/múltkor|legutóbb/iu);
        assert.doesNotMatch(next.text,/lefeküdtünk|szeretkeztünk/iu);
      }else assert.notEqual(next?.kind,'intimacy');
      assert.equal(w.requests.length,0);
      assert.equal(copy.db.prepare('SELECT count(*) n FROM active_play_lines').get().n,0);
    }finally{await copy.close();}
  }
});

test('his precise private wish sets the actual pace of the next proposal and disappears on rewind',async t=>{
  const w=await arrivalWorld(t,{adults:true,wish:'game'});
  const quote='Szeretnék veled szeretkezni, de lassan.';
  w.control.reply={...w.control.reply,reply:quote};
  const chat=await w.start('in_person','Szia!');
  w.control.summary={...w.control.summary,pair_notes:[{speaker:'character',kind:'wish',quote}]};
  await w.end(chat);
  await w.wait();
  const offer=(await w.place()).initiative;
  assert.equal(offer.kind,'intimacy');
  assert.ok(!offer.text.includes(quote));
  await respond(w,offer,'accept');
  const next=(await w.place()).initiative;
  assert.match(next.text,/lassan|siet|ráérősen/iu);
  w.app.db.prepare('UPDATE play_conversations SET rewound_at=? WHERE id=?').run(new Date().toISOString(),chat.id);
  assert.ok(!(await w.place()).initiative);
  await assert.rejects(respond(w,next,'stop'));
});

test('a shared gesture belongs to the exact two men, is revocable and reveals no private quote',async t=>{
  const w=await arrivalWorld(t,{adults:true,wish:'lead'});
  const chat=await w.call('/api/play/talk',{character_id:w.a.id,channel:'in_person',intimate:true,text:'Szia!'});
  const kind='you',choice=chat.closeness.actions.find(a=>a.kind===kind);
  w.control.reply={...w.control.reply,reply:'Igen. A közös jelünk a szeder.',beat:'kiss'};
  const agreed=await w.call('/api/play/talk',{conversation_id:chat.id,text:choice.text,
    closeness:{based_on:chat.closeness.based_on,kind,target_id:w.a.id}});
  await w.end(agreed);
  const n=w.requests.length;
  await w.wait();
  const offer=(await w.place()).initiative;
  assert.equal(offer?.kind,'intimacy');
  assert.doesNotMatch(JSON.stringify(offer),/szeder|shared_moments|target_id/);
  await respond(w,offer,'accept');
  const next=(await w.place()).initiative;
  assert.match(next.text,/én (?:kezd|vezet)|én (?:ad|mond)|rám bíznád/iu);
  assert.equal(w.requests.length,n);
  w.app.db.prepare('UPDATE play_conversations SET rewound_at=? WHERE id=?').run(new Date().toISOString(),chat.id);
  assert.ok(!(await w.place()).initiative);
});

test('a confirmed first-person attraction can redirect initiative to another man without speaking for him',async t=>{
  for(const rewound of [false,true]){
    // Both men are present. A simultaneous wish to lead can win the actor
    // tie-break after rewind and obscure the target change being tested.
    const w=await arrivalWorld(t,{adults:true,wish:'pleasure',otherWish:'finish'});
    await w.call('/api/world-engine/places',{character_id:w.b.id,location_id:w.cafe.id,role:'home'});
    const db=w.app.db,x=w.app.worldEngine.internals.experiences;
    const quote='Vonzódom hozzád.';
    const payload={character_ids:[w.a.id,w.b.id],interactions:[{actor_id:w.a.id,recipient_id:w.b.id,kind:'attraction',quote}]};
    db.prepare('INSERT INTO world_events(id,world_day,kind,status,title,summary,payload_json,model,created_at) VALUES(?,?,?,?,?,?,?,?,?)')
      .run('past',addDays(w.day,-1),'meeting','applied','Beszélgetés',w.a.name+': '+w.b.name+', '+quote,JSON.stringify(payload),'mock',addDays(w.day,-1));
    assert.equal(x.recordWorldEvent('past',{},w.palor.id).length,1);
    assert.equal(x.state(w.b.id,w.a.id).scores.attraction,undefined);
    if(rewound)db.prepare("UPDATE world_events SET rewound_at=? WHERE id='past'").run(w.day);
    await w.wait();
    const seen=(await w.place()).initiative;
    assert.equal(seen.actor_id,w.a.id);
    if(rewound)assert.equal(seen.kind,'intimacy');
    else{
      assert.equal(seen.kind,'signal_partner');
      assert.ok(seen.text.includes(w.b.name));
      assert.deepEqual(seen.actions,[]);
      assert.doesNotMatch(JSON.stringify(seen),/Vonzódom|attraction|evidence|desire|intimacy/);
      assert.equal(db.prepare("SELECT target_id FROM play_initiatives WHERE id=? AND state='observed'").get(seen.id).target_id,w.b.id);
      await assert.rejects(respond(w,seen,'accept'));
    }
    assert.equal(w.requests.length,0);
    assert.equal(db.prepare('SELECT count(*) n FROM active_play_lines').get().n,0);
  }
});
