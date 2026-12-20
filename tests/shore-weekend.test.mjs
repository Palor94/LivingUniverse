import test from 'node:test';
import assert from 'node:assert/strict';
import {promises as fs} from 'node:fs';
import path from 'node:path';
import {livingWorld} from './helpers/living-world.mjs';

async function setup(t){
  const w=await livingWorld(t,{playRandom:()=>.99});
  const assign=w.app.db.prepare('INSERT INTO application_settings(key,value) VALUES(?,?)');
  assign.run('play:outdoor-venue:'+w.cafe.id,JSON.stringify({style:'shore'}));
  const file=path.join(w.dataDir,'location-canvas.json'),canvas=JSON.parse(await fs.readFile(file,'utf8'));
  const nodes=canvas.revisions[0].state.nodes;
  nodes[0].parent_id='town';
  const reeds=await w.call('/api/locations',{name:'Próba nádas',kind:'tag'});
  nodes.push({id:'town',name:'Próbaváros',kind:'place',parent_id:null,placed:true,archived:false,order:0});
  nodes.push({...nodes[0],source_id:reeds.id,name:'Próba nádas',id:'n-reeds',order:2});
  await fs.writeFile(file,JSON.stringify(canvas));
  assign.run('play:outdoor-venue:'+reeds.id,JSON.stringify({style:'reeds'}));
  w.group=(members=[w.a,w.b])=>w.call('/api/play/group-talk',{opener:true,character_ids:members.map(p=>p.id)});
  w.pick=(chat,choice,who=null,edited)=>{
    const {actions,anchor,previous,day,chapter}=chat.weekend;
    const index=actions.findIndex(a=>a.choice===choice&&a.partner_id===(who?.id||null));
    assert.ok(index>=0,'A várt választás hiányzik: '+choice+' '+JSON.stringify(chat.weekend));
    return w.call(chat.mode==='group'?'/api/play/group-talk':'/api/play/talk',{
      conversation_id:chat.id,text:edited??actions[index].text,weekend:{anchor,previous,day,chapter,index},
      ...(who&&chat.mode==='group'?{address_id:who.id}:{})
    });
  };
  w.log=async()=> (await w.call('/api/play/journal')).weekend;
  w.setNow('2026-11-12T14:00:00');
  await w.call('/api/world-engine/levels',{source_id:w.a.id,target_id:w.palor.id,level:2});
  return w;
}

async function evening(t,reply){
  const w=await setup(t);
  await w.end(await w.pick(await w.group(),'company'));
  w.setNow('2026-11-12T19:00:00');
  const chat=await w.start('in_person');
  w.control.reply.reply=reply;
  const scene=await w.pick(chat,'invite',w.a);
  return {w,scene};
}

test('az elfogadott terv és a tényleges közös út csak a megfelelő partnernek ad más reggelt és búcsút',async t=>{
  const {w,scene}=await evening(t,'Igen, örömmel!');
  w.control.reply={reply:'Igen, veled tartok!',move_together:'accepted'};
  const offer=await w.call('/api/play/go-together',{conversation_id:scene.id,node_id:'n-reeds'});
  assert.equal(offer.together.status,'accepted');
  assert.equal((await w.log()).steps.at(-1).answer,'Igent mondott az ajánlatra');
  const trip=await w.call('/api/play/travel',{node_id:'n-reeds'});
  assert.equal(trip.trip.companion_id,w.a.id);
  assert.match((await w.log()).steps.at(-1).answer,/együtt továbbmentetek/iu);
  await w.end(scene);
  w.setNow('2026-11-13T09:00:00');
  const other=await w.start('phone','Szia!',w.b.id);
  assert.doesNotMatch(JSON.stringify(other.weekend.actions),/továbbment|félrevonul|igent mondtál/iu);
  await w.end(other);
  const same=await w.start('phone');
  assert.match(same.weekend.actions[0].text,/együtt továbbmentünk/iu);
  const checked=await w.pick(same,'check',w.a);
  assert.match(w.requests.at(-1).user,/együtt továbbmentetek/iu);
  await w.end(checked);
  w.setNow('2026-11-14T09:00:00');
  const last=await w.start('phone');
  assert.match(last.weekend.actions[0].text,/ketten|együtt/iu);
  await w.pick(last,'again',w.a);
  assert.match((await w.log()).tip,/közös|ketten/iu);
});

test('az esti igen nem jelent közös utat, a későbbre hagyott és az elutasított ajánlatnak is van saját folytatása',async t=>{
  for(const [reply,answer,morning] of [
    ['Igen, benne vagyok!',/Igent mondott/,/igent mondtál/iu],
    ['Inkább később.',/halaszt/iu,/rád bízom/iu],
    ['Nem, maradnék itt.',/elutasít/iu,/társaság/iu],
    ['„Igen” volt a jelszó?',/^Válaszolt$/u,/tegnap/iu]
  ])await t.test(reply,async t=>{
    const {w,scene}=await evening(t,reply);
    await w.end(scene);
    assert.match((await w.log()).steps.at(-1).answer,answer);
    w.setNow('2026-11-13T09:00:00');
    const next=await w.start('phone');
    assert.match(next.weekend.actions[0].text,morning);
    assert.doesNotMatch(JSON.stringify(next.weekend.actions),/együtt továbbmentünk/iu);
  });
});

test('saját megfogalmazásnál a teljes mondat, az idősáv és a címzett számít, visszavonáskor eltűnik a döntés',async t=>{
  const w=await setup(t);
  await w.end(await w.pick(await w.group(),'pair',w.a));
  w.setNow('2026-11-12T19:00:00');
  const chat=await w.start('in_person');
  for(const phrase of ['„Menjünk félre?”','Ha maradnál, menjünk félre?','Menjünk félre? Mégsem.','Most nem akarok kettesben lenni.']){
    await w.turn(chat,phrase);
    assert.equal((await w.log()).steps.length,1);
  }
  const text='Maradjunk egy kicsit kettesben?';
  const updated=await w.turn(chat,text);
  assert.equal((await w.log()).steps.at(-1).text,text);
  await w.call('/api/play/conversations/'+chat.id+'/turn',{request_key:'undo_shore_weekend_1',action:'undo',expected_reply_id:updated.last_turn.reply_id});
  assert.equal((await w.log()).steps.length,1);
});

test('a társaság és másik partner külön folytatást kap, idegen előtt nincs személyes felidézés',async t=>{
  const w=await setup(t);
  await w.end(await w.pick(await w.group(),'pair',w.a));
  w.setNow('2026-11-12T19:00:00');
  const evening=await w.group();
  const alternative=evening.weekend.actions.find(a=>a.partner_id===w.b.id&&a.choice==='invite');
  assert.match(alternative.label,/másik|most vele/iu);
  await w.end(await w.pick(evening,'host',w.b));
  // A break can pause the clock the following morning.
  w.setNow('2026-11-13T07:00:00');
  await w.call('/api/play');
  w.setNow('2026-11-13T15:00:00');
  const strangers=await w.group([w.a,w.c]);
  assert.equal(strangers.weekend,undefined);
  await w.end(strangers);
  const reunion=await w.group();
  w.control.reply.reply='Igen, benne vagyok!';
  const game=await w.pick(reunion,'duet');
  assert.match(w.requests.at(-1).user,/egymásnak/iu);
  await w.end(game);
  assert.match((await w.log()).steps.at(-1).answer,/mindketten/iu);
  w.setNow('2026-11-14T09:00:00');
  const final=await w.group();
  assert.match(final.weekend.actions.map(a=>a.text).join(' '),/kettőtök|ketten/iu);
  assert.doesNotMatch(JSON.stringify(final.weekend.actions),/nyertél|vesztettél/iu);
});

test('a szabad reggeli kihívás halasztása délután is érvényes, a harmadik szereplő nem kapja meg az üzenetet',async t=>{
  const w=await setup(t);
  const intro=await w.group();
  await assert.rejects(w.pick(intro,'pair',w.a,w.b.name+', megsúgod, mi a terved estére?'));
  await w.end(await w.pick(intro,'company',null,'Este maradjunk együtt!'));
  w.setNow('2026-11-13T09:00:00');
  const chat=await w.start('phone');
  w.control.reply.reply='Talán később.';
  await w.end(await w.turn(chat,'Délután játszunk egyet a parton?'));
  assert.match((await w.log()).steps.at(-1).answer,/halaszt/iu);
  w.setNow('2026-11-13T15:00:00');
  const privateChat=await w.start('in_person');
  assert.deepEqual(privateChat.weekend.actions.map(a=>a.choice),['space']);
  await w.end(privateChat);
  const group=await w.group();
  assert.doesNotMatch(JSON.stringify(group.weekend.actions),/igent mondtál|rád bízom/iu);
  await w.pick(group,'duet');
  assert.doesNotMatch(w.requests.at(-1).user,/Délután játszunk egyet|Későbbre halasztotta/iu);
  assert.match((await w.log()).steps.at(-1).answer,/nem érkezett két igen/iu);
});
