import {test} from 'node:test';
import assert from 'node:assert/strict';
import {livingWorld} from './helpers/living-world.mjs';
import {installCloseness} from '../app/play/intimate-choices.mjs';
import {closenessHTML} from '../app/public/play-closeness.js';

async function fixture(t){
  const w=await livingWorld(t),db=w.app.db;
  for(const man of [w.a,w.b])await w.call('/api/world-engine/levels',{source_id:man.id,target_id:w.palor.id,level:2});
  const service=installCloseness({one:(q,...args)=>db.prepare(q).get(...args),all:(q,...args)=>db.prepare(q).all(...args)});
  const prior=(id=w.a.id)=>service.priorProposal(id,w.palor.id,'2026-11-01','2026-11-12');
  const respond=(reply,beat='kiss')=>{w.control.reply={...w.control.reply,reply,beat};};
  const open=(text,man=w.a)=>w.call('/api/play/talk',{character_id:man.id,intimate:true,text});
  const reload=conv=>w.call('/api/play/conversations/'+conv.id);
  const choose=(talk,kind)=>{
    const {based_on,actions,moments}=talk.closeness;
    const action=actions.find(a=>a.kind===kind);
    assert.ok(action,kind);
    return {conversation_id:talk.id,text:action.text,closeness:{kind,based_on,target_id:w.a.id,
      ...(['again','tradition'].includes(kind)?{moment_id:moments[0].id}:{})}};
  };
  const settle=async()=>{
    respond('Imádom, ahogy megcsókolsz.','sex');
    const talk=await open('*Megcsókollak.*');
    respond('Jó egy kicsit pihenni.','after');
    return w.turn(talk,'Jó így.');
  };
  return {...w,db,prior,respond,open,reload,choose,settle};
}

test('a typed private exchange can return to this pair only, and the next offer carries no quote',async t=>{
  const w=await fixture(t);
  w.respond('Imádom, ahogy megcsókolsz.');
  const talk=await w.open('*Megcsókollak.*');
  const [m]=talk.closeness.moments;
  assert.equal(m?.kind,'kiss');
  assert.equal(m.text,'*Megcsókollak.*');
  assert.equal(m.quotes[0].text,'Imádom, ahogy megcsókolsz.');
  assert.ok(!m.tradition);
  await w.end(talk);
  assert.deepEqual(w.prior(),{actorId:w.a.id,targetId:w.palor.id,kind:'kiss',line:m.id});
  assert.equal(w.prior(w.b.id),null);
  w.respond('Szia!');
  const other=await w.open('Szia!',w.b);
  assert.deepEqual(other.closeness.moments,[]);
  await w.end(other);
  const back=await w.open('Szia!');
  assert.equal(back.closeness.moments[0].id,m.id);
  const request=w.choose(back,'again');
  w.db.prepare("UPDATE play_lines SET text='Nem jó így.' WHERE conversation_id=? AND speaker='character'").run(talk.id);
  assert.equal(w.prior(),null);
  assert.deepEqual((await w.reload(back)).closeness.moments,[]);
  await assert.rejects(w.call('/api/play/talk',request),/megváltozott/);
});

test('a clear proposal can come from him, with Palor’s own answer in the correct order',async t=>{
  const w=await fixture(t);
  w.respond('Megcsókolhatlak?');
  const first=await w.open('Szia!');
  assert.deepEqual(first.closeness.moments,[]);
  w.respond('Örülök neki.');
  const yes=await w.turn(first,'Igen, szeretném.');
  const [m]=yes.closeness.moments;
  assert.equal(m?.kind,'kiss');
  assert.equal(m.quotes[0].text,'Megcsókolhatlak?');
  assert.equal(m.text,'Igen, szeretném.');
  assert.ok(!m.tradition);
  const ui=closenessHTML(yes,String);
  assert.ok(ui.includes('Igen, szeretném.')&&ui.includes('Megcsókolhatlak?'));
  assert.ok(ui.indexOf('Megcsókolhatlak?')<ui.indexOf('Igen, szeretném.'));
  const undone=await w.call('/api/play/conversations/'+yes.id+'/turn',
    {request_key:'undo-free-exchange',expected_reply_id:yes.last_turn.reply_id,action:'undo'});
  assert.deepEqual(undone.closeness.moments,[]);
});

test('his actual gesture is distinct from a request, and only Palor’s own positive reaction counts',async t=>{
  const w=await fixture(t);
  w.respond('*Átölellek.*');
  const first=await w.open('Szia!');
  w.respond('Maradjunk így.');
  const next=await w.turn(first,'Ez nekem nagyon jólesik.');
  assert.equal(next.closeness.moments[0]?.quotes[0].text,'*Átölellek.*');
  assert.equal(next.closeness.moments[0].text,'Ez nekem nagyon jólesik.');
  assert.equal(next.closeness.leader,undefined);
  await w.end(next);
  assert.equal(w.prior().kind,'near');
});

test('uncertainty, an unrelated yes, a question or a reported wish cannot become a shared proposal',async t=>{
  const w=await fixture(t);
  let talk;
  for(const [text,reply] of [['Megcsókolhatlak?','Igen, de inkább máskor.'],['Megcsókolhatlak?','Igen?'],
    ['Ő kérdezte, hogy megcsókolhatlak?','Igen.'],['Megcsókolhatlak? Kérsz teát?','Igen.'],
    ['Átölelhetlek?','„Igen.”'],['Kérsz teát?','Igen.'],['Megcsókolhatlak?','Jó kérdés.']]){
    w.respond(reply);
    talk=talk?await w.turn(talk,text):await w.open(text);
    assert.deepEqual(talk.closeness.moments,[],text+' '+reply);
  }
  w.respond('Persze!');
  talk=await w.turn(talk,'Megcsókolhatlak?');
  assert.equal(talk.closeness.moments[0]?.kind,'kiss');
  assert.match(talk.closeness.moments[0].label,/kér|javaslat/iu);
});

test('settling offers a future habit and quiet closure only, without replay or automatic consent',async t=>{
  const w=await fixture(t),talk=await w.settle();
  assert.ok(talk.closeness?.settling);
  assert.deepEqual(talk.closeness.actions.map(a=>a.kind).sort(),['quiet','tradition']);
  const ui=closenessHTML(talk,String);
  assert.match(ui,/Legyen a szokásunk/);
  assert.match(ui,/csend/iu);
  assert.doesNotMatch(ui,/data-gesture="again"|data-gesture="kiss"|Te vezetsz/u);
  const n=w.requests.length;
  const forged={...w.choose(talk,'quiet'),text:'*Az ajkaidra nézek.* Megcsókolhatlak?'};
  forged.closeness.kind='kiss';
  await assert.rejects(w.call('/api/play/talk',forged),/megváltozott/);
  const closed=await w.call('/api/play/talk',w.choose(talk,'quiet'));
  assert.equal(w.requests.length,n);
  assert.equal(closed.mode,'normal');
  assert.equal(closed.closeness,undefined);
  assert.match(closed.lines.at(-2).text,/csend/iu);
  assert.ok(!w.db.prepare("SELECT 1 FROM play_conversations WHERE memo_json LIKE '%pair_tradition%'").get());
});

test('a shared habit confirmed as the scene closes can be revisited and is withdrawn with the source',async t=>{
  const w=await fixture(t),talk=await w.settle();
  assert.ok(talk.closeness?.settling);
  w.respond('Igen, legyen ez a közös szokásunk!','talk');
  const closed=await w.call('/api/play/talk',w.choose(talk,'tradition'));
  assert.equal(closed.mode,'normal');
  await w.end(closed);
  w.respond('Jó újra látni.');
  const back=await w.open('Szia!');
  assert.equal(back.closeness.moments[0]?.tradition,true);
  assert.match(w.requests.at(-1).user,/KETTŐTÖK SZOKÁSA/);
  w.db.prepare('UPDATE play_conversations SET rewound_at=? WHERE id=?').run('2026-11-12',talk.id);
  assert.deepEqual((await w.reload(back)).closeness.moments,[]);
});

test('a later guest, changed frame or a different protagonist cannot inherit the exchange',async t=>{
  const w=await fixture(t);
  w.respond('Igen.');
  const first=await w.open('Megcsókolhatlak?');
  const [m]=first.closeness.moments;
  assert.equal(m.kind,'kiss');
  const run=(q,...a)=>w.db.prepare(q).run(...a);
  const frame=w.db.prepare('SELECT state_json FROM play_line_frames WHERE line_id=?').get(m.id).state_json;
  run("UPDATE play_line_frames SET state_json=json_set(state_json,'$.members',json_array(?,?)) WHERE line_id=?",w.a.id,w.b.id,m.id);
  assert.deepEqual((await w.reload(first)).closeness.moments,[]);
  run('UPDATE play_line_frames SET state_json=? WHERE line_id=?',frame,m.id);
  assert.equal((await w.reload(first)).closeness.moments[0].id,m.id);
  await w.end(first);
  const db=w.db;
  const service=installCloseness({one:(q,...args)=>db.prepare(q).get(...args),all:(q,...args)=>db.prepare(q).all(...args)});
  assert.equal(service.priorProposal(w.a.id,w.b.id,'2026-11-01','2026-11-12'),null);
  run("UPDATE play_line_frames SET state_json=json_set(state_json,'$.guests',json_array('guest:test')) WHERE line_id=?",m.id);
  assert.equal(w.prior(),null);
});
