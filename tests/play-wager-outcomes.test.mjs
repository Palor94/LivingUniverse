import test from 'node:test';
import assert from 'node:assert/strict';
import {promises as fs} from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {livingWorld} from './helpers/living-world.mjs';
import {encounterHTML} from '../app/public/play-encounters.js';

async function setup(t,sauna=false){
  const w=await livingWorld(t,{playRandom:()=>.99});
  const assign=w.app.db.prepare('INSERT INTO application_settings(key,value) VALUES(?,?)');
  assign.run('play:outdoor-venue:'+w.cafe.id,JSON.stringify({style:sauna?'sauna_corridor':'hideout'}));
  const file=path.join(w.dataDir,'location-canvas.json'),canvas=JSON.parse(await fs.readFile(file,'utf8'));
  const nodes=canvas.revisions[0].state.nodes;
  nodes[0].parent_id='town';
  nodes.push({id:'town',name:'Próbaváros',kind:'place',parent_id:null,placed:true,archived:false,order:0});
  if(sauna){
    const locker=await w.call('/api/locations',{name:'Próba öltöző',kind:'tag'});
    nodes.push({...nodes[0],source_id:locker.id,name:'Próba öltöző',id:'n-locker',order:2});
    assign.run('play:outdoor-venue:'+locker.id,JSON.stringify({style:'sauna_lockers'}));
  }
  await fs.writeFile(file,JSON.stringify(canvas));
  w.greet=(person=w.a)=>w.call('/api/play/talk',{character_id:person.id,channel:'in_person',opener:true});
  w.startGame=async()=>{
    const intro=await w.greet();
    return w.turn(intro,intro.encounter?.game?.rematch||intro.choices[0]);
  };
  w.undo=scene=>w.call('/api/play/conversations/'+scene.id+'/turn',
    {action:'undo',expected_reply_id:scene.last_turn.reply_id,request_key:'undo-wager-'+scene.last_turn.reply_id});
  // Only test setup reads the private answer, to cover both outcomes deterministically.
  w.guess=async(scene,hit)=>{
    const row=w.app.db.prepare("SELECT kind FROM play_venue_lines WHERE kind LIKE 'wager_secret_%' ORDER BY rowid DESC LIMIT 1").get();
    const secret=Number(row.kind.at(-1));
    return w.turn(scene,scene.choices[hit?secret-1:2-secret]);
  };
  return w;
}

test('a mozdulat stabil, a megfejtés csak tipp után látható, és csak a közös, érvényes játszmák tanítanak',async t=>{
  const w=await setup(t);
  const first=await w.startGame(),game=first.encounter.game;
  assert.ok(game.tell);
  assert.equal(game.answer,undefined);
  assert.equal(game.learning,undefined);
  assert.ok(encounterHTML(first.encounter,String).includes(game.tell));
  assert.deepEqual((await w.call('/api/play/conversations/'+first.id)).encounter.game,game);
  const loss=await w.guess(first,false);
  assert.equal(loss.encounter.game.hit,false);
  assert.equal(loss.encounter.game.rewards,undefined);
  assert.ok(loss.encounter.game.learning);
  await w.undo(loss);
  const restored=await w.call('/api/play/conversations/'+first.id);
  assert.deepEqual(restored.encounter.game,game);
  const won=await w.guess(restored,true);
  assert.equal(won.encounter.game.answer,loss.encounter.game.answer);
  assert.ok(won.encounter.game.rewards.word);
  assert.ok(won.encounter.game.rewards.sign);
  assert.match(encounterHTML(won.encounter,String),/data-encounter="word"/);
  await w.end(won);
  assert.equal((await w.greet(w.b)).encounter,undefined);
  const again=await w.startGame();
  assert.equal(again.encounter.game.answer,undefined);
  assert.match(again.encounter.game.learning,/korábban|eddig/iu);
});

test('a tétből csak az elhangzott bók marad közös emlék, a visszavágó a szerepcsere után is működik',async t=>{
  const w=await setup(t);
  const game=await w.guess(await w.startGame(),true);
  const request=game.encounter.game.rewards.word;
  w.control.reply.reply='Igen, később elmondom.';
  const proposal=await w.turn(game,request);
  assert.equal(proposal.encounter.game.keepsake,undefined);
  await w.undo(proposal);
  const text='A féloldalas mosolyod tetszik nekem.';
  w.control.reply.reply=text;
  const reward=await w.turn(game,request);
  assert.equal(reward.encounter.game.keepsake.text,text);
  assert.ok(encounterHTML(reward.encounter,String).includes(text));
  const swapped=await w.call('/api/play/talk',{conversation_id:reward.id,text:reward.encounter.game.myTurn,wager_secret:2});
  assert.equal(swapped.encounter.game.phase,'reverse');
  assert.equal(swapped.encounter.game.score.palor+swapped.encounter.game.score.partner,2);
  await w.end(swapped);
  w.control.reply.reply='Szia!';
  const next=await w.greet();
  assert.equal(next.encounter.game.keepsake.text,text);
  assert.match(w.requests.at(-1).user,/féloldalas mosolyod/iu);
  const round=await w.turn(next,next.encounter.game.rematch);
  assert.equal(round.encounter.game.phase,'guess');
  await w.end(round);
  await w.greet(w.b);
  assert.doesNotMatch(w.requests.at(-1).user,/féloldalas mosolyod/iu);
});

test('a mozdulat valódi gesztust igényel, a visszavonás az emlékét is eltünteti',async t=>{
  const w=await setup(t);
  const game=await w.guess(await w.startGame(),true);
  const request=game.encounter.game.rewards.sign;
  w.control.reply.reply='Majd közelebb hajolok hozzád.';
  const future=await w.turn(game,request);
  assert.equal(future.encounter.game.keepsake,undefined);
  await w.undo(future);
  w.control.reply.reply='*Közelebb hajolok hozzád, és rád kacsintok.*';
  const played=await w.turn(game,request);
  assert.equal(played.encounter.game.keepsake.kind,'sign');
  await w.undo(played);
  const restored=await w.call('/api/play/conversations/'+game.id);
  assert.equal(restored.encounter.game.keepsake,undefined);
  assert.ok(restored.encounter.game.rewards.sign);
});

test('a személyes kulcs csak valódi felajánlás és egyértelmű átvétel után, ugyanazzal a férfival indít új kört',async t=>{
  const w=await setup(t,true);
  await w.call('/api/world-engine/levels',{source_id:w.a.id,target_id:w.palor.id,level:2});
  const initial=await w.guess(await w.startGame(),true);
  w.control.reply={reply:'Igen, induljunk!',move_together:'accepted'};
  await w.call('/api/play/go-together',{conversation_id:initial.id,node_id:'n-locker'});
  await w.call('/api/play/travel',{node_id:'n-locker'});
  w.control.reply={reply:'Nem adom oda a kulcsot.',offers_locker_key:true};
  const rejected=await w.turn(initial,'Van nálad emlék?');
  assert.doesNotMatch(rejected.choices.join(' '),/Elteszem a felém/);
  w.control.reply={reply:'*Odanyújtom a régi öltözőkulcsot.* Elteszed?',offers_locker_key:true};
  const offered=await w.turn(initial,'Hogy legyen a visszavágó?');
  assert.match(offered.choices[0],/Elteszem a felém/);
  const held=()=>w.app.db.prepare("SELECT count(*) n FROM play_venue_lines v JOIN active_play_lines l ON l.id=v.line_id WHERE kind='key_taken'").get().n;
  w.control.reply={reply:'Értem.'};
  for(const [text,expected] of [
    ['*Nem veszem át a kulcsot.*',0],['„Elteszem a kulcsot” – ezt szeretnéd?',0],
    ['Ha lehetne, eltenném a kulcsot.',0],['*Elteszem a kulcsot.* Mégsem.',0],
    [offered.choices[0]+' Köszönöm.',1],['*Átveszem és elteszem a kulcsot.* Köszönöm, legközelebb visszahozom.',1]
  ]){
    const turn=await w.turn(offered,text);
    assert.equal(held(),expected,text);
    await w.undo(turn);
    assert.equal(held(),0);
  }
  const taken=await w.turn(offered,'Köszönöm, elteszem a kulcsot.');
  assert.equal(held(),1);
  await w.end(taken);
  w.setNow('2026-11-13T10:00:00');
  await w.call('/api/play/travel',{node_id:'n-cafe'});
  const holder=await w.greet();
  assert.match(holder.encounter.game.rematch,/kulcs/iu);
  const rematch=await w.turn(holder,holder.encounter.game.rematch);
  assert.equal(rematch.encounter.game.phase,'guess');
  assert.doesNotMatch(JSON.stringify((await w.greet(w.b)).encounter||{}),/kulcs/iu);
});

test('a játékpanel gombjai az adott tétet küldik, szerkesztett piszkozatot nem írnak felül',async()=>{
  const source=await fs.readFile(new URL('../app/public/play.js',import.meta.url),'utf8');
  const handler=source.slice(source.indexOf("    for(const button of $$('[data-encounter]')"),source.indexOf("    if($('#vn-go-together'))"));
  const game={phase:'pick',hit:true,score:{palor:1,partner:0},answer:1,guess:1,rewards:{word:'Bók',sign:'Jel'}};
  const offered=encounterHTML({game},String);
  const buttons=[...offered.matchAll(/data-encounter="([^"]+)"/gu)].map(([,encounter])=>({dataset:{encounter},isConnected:true}));
  const calls=[],input={value:'A piszkozat',focus(){}};
  const ui={$$:()=>buttons,$:()=>input,wrap:fn=>fn,busy:false,talk:{encounter:{game}},
    submitWith:(_field,_form,line)=>calls.push(line),toast:()=>{}};
  vm.runInNewContext(handler,ui);
  const click=k=>buttons.find(b=>b.dataset.encounter===k).onclick();
  await click('word');await click('sign');
  assert.equal(input.value,'A piszkozat');
  assert.deepEqual(calls,[]);
  input.value='';
  await click('word');await click('sign');
  assert.deepEqual(calls,['Bók','Jel']);
});
