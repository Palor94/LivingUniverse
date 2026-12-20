import {test} from 'node:test';
import assert from 'node:assert/strict';
import {livingWorld} from './helpers/living-world.mjs';
import {sceneStateHTML} from '../app/public/clothing-continuity.js';
import {t as hu} from '../app/public/i18n.js';
const url=v=>'/api/play/conversations/'+v.id;
const memo=(w,v)=>JSON.parse(w.app.db.prepare('select memo_json from play_conversations where id=?').get(v.id).memo_json).scene_state;
const open=(w,text)=>w.call('/api/play/talk',{character_id:w.a.id,channel:'in_person',intimate:true,text});
const menu=v=>[...v.choices,...v.more_choices];

test('one public exchange updates motives, reactions, motion and spatial facts, with no private data in the frame',async t=>{
  const w=await livingWorld(t);
  await w.call('/api/play/settings',{palor_suggestions:'separate'});
  w.control.reply={reply:'Zavarban vagyok. Most lassítani szeretnék.',beat:'kiss',choices:['*Lassítok.*','*Gyorsítok.*','Örülök, hogy ezt mondod.']};
  const v=await open(w,'*A bal kezemmel a korlátba kapaszkodom, a jobb kezemmel simogatom a vállad. A szemedbe nézek.*');
  const current=memo(w,v);
  assert.equal(current.v,2);
  assert.equal(current.motives[w.a.id].kind,'slower');
  assert.equal(current.motion[0].stage,'begin');
  assert.equal(current.spatial[w.palor.id].left,'támasz');
  assert.ok(current.emotions[w.a.id].embarrassment);
  assert.match(w.requests.at(-2).user,/a címzett reagál/);
  assert.match(w.requests.at(-1).system,/folytatás.*reakció.*szó.*változtatás.*kezdeményezés.*ötlet/i);
  assert.match(w.requests.at(-1).user,/lassít/i);
  assert.ok(!menu(v).includes('*Gyorsítok.*'));
  assert.match(v.picture_description,/korlát/);
  assert.doesNotMatch(v.picture_description,/Zavarban|lassítani|ALADAR-TITOK/);
  const html=sceneStateHTML(v,hu,String);
  for(const key of ['korlát','lassít','zavar'])assert.ok(html.toLowerCase().includes(key),key);
  assert.deepEqual((await w.call(url(v))).scene_state,v.scene_state);
  const count=w.requests.length;
  const edit=await w.call(url(v)+'/body',{reply_id:v.lines.at(-1).id,leader_id:w.a.id});
  assert.deepEqual(edit.scene_state.emotions,v.scene_state.emotions);
  assert.equal(w.requests.length,count);
  w.control.reply={reply:'Jó így.',beat:'kiss'};
  const slow=await w.turn(v,'*Lassítok.*');
  assert.equal(memo(w,slow).motion[0].stage,'slow');
  assert.equal(memo(w,slow).motives[w.a.id],undefined);
  assert.ok(memo(w,slow).emotions[w.a.id].embarrassment.age>=1);
  const undo=await w.call(url(v)+'/turn',{action:'undo',expected_reply_id:slow.last_turn.reply_id,request_key:'undo-current-motion'});
  assert.equal(memo(w,undo).motion[0].stage,'begin');
  assert.equal(memo(w,undo).motives[w.a.id].kind,'slower');
  assert.equal(undo.scene_state.leader_id,w.a.id);
});

test('opening a v1 pair projects public cues without rewriting it, a control correction upgrades only that pair',async t=>{
  const w=await livingWorld(t);
  w.control.reply={reply:'Zavarban vagyok. Most lassítani szeretnék.',beat:'kiss',choices:['*Átölellek.*']};
  const v=await open(w,'Én irányítok. *A bal kezemmel a korlátba kapaszkodom.*');
  const old=memo(w,v);
  for(const key of ['motion','spatial','emotions','reactions','motives'])delete old[key];
  old.v=1;
  old.leader_id=w.a.id;
  w.app.db.prepare("UPDATE play_conversations SET memo_json=json_set(memo_json,'$.scene_state',json(?)) WHERE id=?").run(JSON.stringify(old),v.id);
  const read=await w.call(url(v));
  assert.deepEqual(memo(w,v),old);
  assert.equal(read.scene_state.leader_id,w.a.id);
  assert.deepEqual(read.scene_state.emotions,v.scene_state.emotions);
  assert.equal(read.scene_state.actions.length,0);
  await w.call(url(v)+'/body',{reply_id:v.lines.at(-1).id,tempo_id:w.palor.id});
  const upgraded=memo(w,v);
  assert.equal(upgraded.v,2);
  assert.equal(upgraded.turn_id,old.turn_id);
  assert.equal(upgraded.leader_id,w.a.id);
  assert.equal(upgraded.tempo_id,w.palor.id);
  assert.equal(upgraded.spatial[w.palor.id].left,'támasz');
  assert.equal(upgraded.motives[w.a.id].kind,'slower');
});

test('a change of tempo controller cannot replay an old manual pose',async t=>{
  const w=await livingWorld(t);
  w.control.reply={reply:'Zavarban vagyok.',beat:'kiss'};
  const v=await open(w,'*Megcsókollak.*');
  const prior=memo(w,v);
  assert.equal(prior.actions.length,1);
  w.app.db.prepare("UPDATE play_conversations SET memo_json=json_set(memo_json,'$.body.owner',json_object('text','Eltávolodom tőled.')) WHERE id=?").run(v.id);
  await w.call(url(v)+'/body',{reply_id:v.lines.at(-1).id,tempo_id:w.a.id});
  assert.deepEqual(memo(w,v),{...prior,tempo_id:w.a.id});
});

test('record only verified choices and edits, keep typed style out of the partner prompt, skip forged or stale selections',async t=>{
  const w=await livingWorld(t);
  const rows=()=>w.app.db.prepare('select source,format,edits from play_scene_feedback order by rowid').all();
  w.control.reply={reply:'Jó így veled.',beat:'kiss',choices:['A fény csillog a fákon.','*Felállok.*']};
  let v=await open(w,'Szeretem a szelet.');
  const send=(text,extra)=>w.call('/api/play/talk',{conversation_id:v.id,text,...extra});
  v=await send(v.choices[0],{selected_offer:true});
  const edited=v.choices[0];
  v=await send('*Megigazítom a galléromat.* Mit látsz?',{edited_offer:{reply_id:v.lines.at(-1).id,text:edited}});
  assert.deepEqual(rows().map(r=>r.source),['own','picked','edited']);
  assert.ok(rows()[2].edits);
  const n=rows().length;
  v=await send('Valami más.',{edited_offer:{reply_id:'stale',text:v.choices[0]}});
  v=await send('Ezt sem ajánlottad.',{selected_offer:true});
  assert.equal(rows().length,n);
  await w.start('phone');
  assert.equal(rows().length,n);
  const exported=await w.call('/api/export');
  assert.equal(exported.play_scene_feedback.length,n);
  assert.ok(!JSON.stringify(exported.play_scene_feedback).includes('galléromat'));
});

test('three independent reactions influence the right partner and style only, undo removes their influence',async t=>{
  const w=await livingWorld(t);
  await w.call('/api/play/settings',{palor_suggestions:'separate'});
  w.control.reply={reply:'*Átölellek.*',beat:'kiss'};
  let v=await open(w,'Szia.');
  for(const text of ['Ez nagyon jólesik.','Jólesik az ölelésed.','Ez nekem nagyon jólesik.']){
    v=await w.turn(v,text);
    assert.doesNotMatch(w.requests.at(-2).user,/korábban többször is jól reagált/);
  }
  assert.equal(w.app.db.prepare('select count(*) n from play_scene_feedback where player_like is not null').get().n,3);
  const tmp=await w.turn(v,'Maradjunk így.');
  assert.match(w.requests.at(-2).user,/korábban többször is jól reagált/);
  assert.doesNotMatch(w.requests.at(-2).user,/saját vagy átírt soraiban/);
  assert.match(w.requests.at(-1).user,/saját vagy átírt soraiban/);
  const undo=(x,key)=>w.call(url(x)+'/turn',{action:'undo',expected_reply_id:x.last_turn.reply_id,request_key:key});
  const back=await undo(tmp,'undo-followup-1');
  const first=await undo(back,'undo-reaction-3');
  await w.turn(first,'Rendben.');
  assert.doesNotMatch(w.requests.at(-2).user,/korábban többször is jól reagált/);
});
