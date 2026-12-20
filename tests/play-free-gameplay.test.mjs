import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {livingWorld} from './helpers/living-world.mjs';
import {installVenueEpisodes} from '../app/play/venue-episodes.mjs';

// Follow the same HTTP conversations as Play. All dialogue fixtures are local.
async function setup(t,style){
  const w=await livingWorld(t,{playRandom:()=>.99});
  const file=join(w.dataDir,'location-canvas.json'),canvas=JSON.parse(await readFile(file,'utf8'));
  const nodes=canvas.revisions[0].state.nodes;
  nodes[0].parent_id='town';
  nodes.push({id:'town',name:'Próbaváros',kind:'place',parent_id:null,placed:true,archived:false,order:0});
  if(style==='sauna_corridor'){
    const cabin=await w.call('/api/locations',{name:'Kabin',kind:'tag'});
    nodes.push({...nodes[0],source_id:cabin.id,name:'Kabin',id:'n-cabin',order:2});
    w.app.db.prepare('INSERT INTO application_settings(key,value) VALUES(?,?)')
      .run('play:outdoor-venue:'+cabin.id,JSON.stringify({style:'sauna_cabin'}));
  }
  await writeFile(file,JSON.stringify(canvas));
  w.app.db.prepare('INSERT INTO application_settings(key,value) VALUES(?,?)')
    .run('play:outdoor-venue:'+w.cafe.id,JSON.stringify({style}));
  w.setNow('2026-11-12T14:00:00');
  await w.call('/api/world-engine/levels',{source_id:w.a.id,target_id:w.palor.id,level:2});
  w.greet=()=>w.call('/api/play/talk',{character_id:w.a.id,channel:'in_person',opener:true});
  w.undo=scene=>w.call('/api/play/conversations/'+scene.id+'/turn',
    {action:'undo',expected_reply_id:scene.last_turn.reply_id,request_key:'undo-current-'+scene.last_turn.reply_id});
  w.answer=()=>Number(w.app.db.prepare("SELECT kind FROM play_venue_lines v JOIN active_play_lines l ON l.id=v.line_id WHERE kind LIKE 'wager_secret_%' ORDER BY l.rowid DESC LIMIT 1").get().kind.at(-1));
  w.round=async(scene,hit=true)=>{
    const ask=await w.turn(scene,'Mondj két lehetőséget, én tippelek!');
    const secret=w.answer();
    return w.turn(ask,ask.choices[hit?secret-1:2-secret]);
  };
  return w;
}

test('a parti igen, halasztás és kérdés a saját következményét kapja reggel',async t=>{
  for(const [text,status,next] of [
    ['Igen, később.',/halaszt/iu,/rád bízom/iu],
    ['Igen, örömmel! Induljunk?',/igent mondott/iu,/igent mondtál/iu],
    ['*Bólintok.* Benne vagyok! Hová mennénk?',/igent mondott/iu,/igent mondtál/iu],
    ['Nem, most inkább maradnék a többiekkel.',/elutasít/iu,/társaságban/iu],
    ['Igen, de mégsem.',/^Válaszolt$/u,/tegnapi társaságból/iu],
    ['Igen? Akkor is, ha most nem érek rá?',/^Válaszolt$/u,/tegnapi társaságból/iu],
    ['„Igen”, ezt várnád?',/^Válaszolt$/u,/tegnapi társaságból/iu]
  ])await t.test(text,async t=>{
    const w=await setup(t,'shore');
    const group=await w.call('/api/play/group-talk',{opener:true,character_ids:[w.a.id,w.b.id]});
    await w.end(await w.turn(group,'Este maradjunk együtt!'));
    w.setNow('2026-11-12T19:00:00');
    const hello=await w.greet();
    w.control.reply.reply=text;
    await w.end(await w.turn(hello,'Maradjunk egy kicsit kettesben?'));
    const entry=(await w.call('/api/play/journal')).weekend.steps.at(-1);
    assert.match(entry.answer,status);
    w.setNow('2026-11-13T09:00:00');
    const morning=await w.start('phone');
    assert.match(morning.weekend.actions[0].text,next);
    assert.doesNotMatch(JSON.stringify(morning.weekend),/együtt továbbmentünk/iu);
  });
});

test('mind az öt fejezet végigjátszható név nélküli páros mondatokkal, a közös címzettet nem találja ki a játék',async t=>{
  const w=await setup(t,'shore');
  const group=await w.call('/api/play/group-talk',{opener:true,character_ids:[w.a.id,w.b.id]});
  await w.turn(group,'Ha melléd telepszem, megsúgod, mi a terved estére?');
  assert.ok(!(await w.call('/api/play/journal')).weekend);
  await w.end(await w.turn(group,'Este maradjunk együtt!'));
  w.setNow('2026-11-12T19:00:00');
  const evening=await w.greet();
  w.control.reply.reply='*Bólintok.* Benne vagyok! Hová mennénk?';
  await w.end(await w.turn(evening,'Maradjunk egy kicsit kettesben?'));
  w.setNow('2026-11-13T09:00:00');
  const morning=await w.start('phone');
  w.control.reply.reply='Igen, később.';
  await w.end(await w.turn(morning,'Délután játszunk egyet a parton?'));
  w.setNow('2026-11-13T15:00:00');
  const afternoon=await w.greet();
  assert.deepEqual(afternoon.weekend.actions.map(a=>a.choice),['space']);
  const response='Rád bízom, mihez van kedved délután. Mit szólsz a mai társasághoz?';
  w.control.reply.reply='Jó lenne beszélgetni egy kicsit.';
  await w.end(await w.turn(afternoon,response));
  assert.equal((await w.call('/api/play/journal')).weekend.steps.at(-1).text,response);
  w.setNow('2026-11-14T09:00:00');
  const last=await w.start('phone');
  w.control.reply.reply='A közös beszélgetésre.';
  await w.end(await w.turn(last,'Most búcsúzzunk el. Te mit viszel haza belőle?'));
  const journal=(await w.call('/api/play/journal')).weekend;
  assert.equal(journal.steps.length,5);
  assert.equal(journal.finished,true);
  assert.match(journal.tip,/elbúcsúztál/iu);
});

for(const style of ['sauna_corridor','hideout'])test(style+' · visszakérdezés után ugyanabból a két lehetőségből lehet választani',async t=>{
  const w=await setup(t,style);
  const question=await w.turn(await w.greet(),'Mondj két lehetőséget, én tippelek!');
  const secret=w.answer(),game=question.encounter.game;
  const repeated=await w.turn(question,'Melyik is az első?');
  assert.deepEqual(repeated.encounter?.game,game);
  assert.equal(repeated.encounter.game.answer,undefined);
  assert.deepEqual(repeated.choices.slice(0,2),question.choices.slice(0,2));
  assert.match(w.requests.at(-1).user,/választásod változatlan/iu);
  const reloaded=await w.call('/api/play/conversations/'+repeated.id);
  assert.deepEqual(reloaded.encounter.game,game);
  const again=await w.turn(reloaded,'Megismételnéd a két lehetőséget?');
  assert.deepEqual(again.encounter.game,game);
  const result=await w.turn(again,'Az elsőre szavazok!');
  assert.equal(result.encounter.game.answer,secret);
  assert.equal(result.encounter.game.hit,secret===1);
  await w.undo(result);
  const retried=await w.turn(repeated,'A másodikat választom.');
  assert.equal(retried.encounter.game.answer,secret);
  assert.equal(retried.encounter.game.hit,secret===2);
  const fresh=await w.turn(retried,'Játsszunk egy kör Mondd vagy mutasd játékot!');
  assert.equal(fresh.encounter?.game?.phase,'guess');
  const left=await w.turn(fresh,'Köszi, mára befejeztem.');
  assert.equal(left.encounter?.game,undefined);
  const late=await w.turn(left,'Az elsőre tippelek.');
  assert.equal(late.encounter?.game,undefined);
});

test('saját szavas tét, játékos bók és visszakérdezés megmarad, másik tárgy mozdulata nem',async t=>{
  const w=await setup(t,'hideout');
  const win=await w.round(await w.greet());
  for(const [request,reply,expected] of [
    ['A tétem az, hogy mondd el, mi tetszik bennem.','A mosolyod tetszik. És neked?','word'],
    ['A tét: mondd el, mi tetszik rajtam!','Tetszik, hogy ilyen pimasz vagy.','word'],
    ['A tét: mutasd meg egy mozdulattal, mi tetszik bennem!','*Rád kacsintok.* Így jó?','sign'],
    [win.encounter.game.rewards.sign,'*Megérintem az ajtókilincset.*',null],
    [win.encounter.game.rewards.word,'A mosolyod tetszik? Talán.',null],
    [win.encounter.game.rewards.word,'A mosolyod tetszik. Csak vicceltem.',null],
    [win.encounter.game.rewards.word,'Majd elmondom, mi tetszik benned.',null],
    ['A tét: mondd el, mi tetszik rajtam! Mégsem.','A mosolyod tetszik.',false],
    ['„A tét: mondd el, mi tetszik rajtam!”','A mosolyod tetszik.',false],
  ]){
    w.control.reply.reply=reply;
    const result=await w.turn(win,request),reward=result.encounter?.game;
    if(expected===false)assert.notEqual(reward?.phase,'reward');
    else {
      assert.equal(reward?.phase,'reward',request);
      assert.equal(reward.keepsake?.kind||null,expected,reply);
      if(expected)assert.equal(reward.keepsake.text,reply);
    }
    await w.undo(result);
  }
});

test('a visszavágó a valódi vezetőt tükrözi, vesztesként nem hívható le nyeremény',async t=>{
  const w=await setup(t,'sauna_corridor');
  const loss=await w.round(await w.greet(),false);
  const invalid=await w.turn(loss,'A tét: mondd el, mi tetszik bennem!');
  assert.notEqual(invalid.encounter?.game?.phase,'reward');
  await w.undo(invalid);
  await w.end(loss);
  await w.greet();
  const prompt=w.requests.at(-1).user;
  assert.doesNotMatch(prompt,/Palor javára 0/iu);
  assert.match(prompt,/te vezetsz|te állsz jobban/iu);
});

test('a kulcs csak az első visszatérést irányítja ugyanott, ugyanazzal a férfival',async t=>{
  const w=await setup(t,'sauna_corridor'),db=w.app.db;
  const episodes=installVenueEpisodes({db,one:(sql,...params)=>db.prepare(sql).get(...params),run:(sql,...params)=>db.prepare(sql).run(...params)});
  const pair=(ids=[w.a.id],style='sauna_corridor',site='town')=>
    episodes.context(style,site,w.cafe.id,{opener:'Szia!'},ids,ids.length>1);
  const corridor=pair();
  const scored=await w.round(await w.greet());
  w.control.reply={reply:'Igen, induljunk!',move_together:'accepted'};
  await w.call('/api/play/go-together',{conversation_id:scored.id,node_id:'n-cabin'});
  await w.call('/api/play/travel',{node_id:'n-cabin'});
  w.control.reply={reply:'*Odanyújtom a régi öltözőkulcsot.* Elteszed?',offers_locker_key:true};
  const offer=await w.turn(scored,'Mit kapok emlékbe?');
  assert.equal(corridor.keyReturn(),false);
  w.control.reply={reply:'Rendben.'};
  const taken=await w.turn(offer,'Köszönöm, elteszem a kulcsot.');
  assert.equal(corridor.keyReturn(),true);
  assert.equal(pair([w.b.id]).keyReturn(),false);
  assert.equal(pair([w.a.id,w.b.id]).keyReturn(),false);
  assert.equal(pair([w.a.id],'sauna_lockers').keyReturn(),false);
  assert.equal(pair([w.a.id],'sauna_corridor','another-town').keyReturn(),false);
  await w.undo(taken);
  assert.equal(corridor.keyReturn(),false);
  await w.end(await w.turn(offer,'Elteszem a kulcsot.'));
  w.setNow('2026-11-13T10:00:00');
  await w.call('/api/play/travel',{node_id:'n-cafe'});
  w.control.reply={reply:'Szia!'};
  const chat=await w.greet();
  assert.match(w.requests.at(-1).user,/A kulcs csak kettőtök emléke/u);
  assert.equal(corridor.keyReturn(),true);
  for(const [reply,sauna_round] of [['Benne vagyok!',true],['Most nem.',false]]){
    w.control.reply={reply,sauna_round};
    const answer=await w.turn(chat,corridor.jointQuestion);
    assert.equal(corridor.keyReturn(),false);
    assert.equal(corridor.hasKey(),true);
    await w.undo(answer);
    assert.equal(corridor.keyReturn(),true);
  }
  w.control.reply={reply:'Játsszunk!'};
  await w.round(chat);
  assert.equal(corridor.keyReturn(),false);
  assert.equal(corridor.hasKey(),true);
});
