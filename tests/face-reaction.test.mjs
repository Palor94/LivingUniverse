import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdir,writeFile,unlink} from 'node:fs/promises';
import path from 'node:path';
import {livingWorld} from './helpers/living-world.mjs';
import {sceneOutfitSprite} from '../app/public/play-scene.js';
import {outfitExpressions,poseReaction,reactionPortrait} from '../app/public/play-seating.js';

const base={id:'body',expression:'alap',outfit:'intimate',width:320,height:680};
const face={id:'smile',character_id:'a',expression:'mosoly',outfit:'intimate',face_only:true,width:360,height:400};
const actor={id:'a',sprites_intimate:[face,base]};

test('a face-only expression sits beside the line without replacing a standing or seated figure',()=>{
  const pose={id:'seat',expression:'seated',placement:{outfit:'intimate'}};
  for(const body of [null,pose])assert.equal(poseReaction(actor,body,'mosoly','intimate'),face);
  assert.equal(sceneOutfitSprite(actor,'intimate','mosoly'),base);
  assert.equal(sceneOutfitSprite(actor,'nude','mosoly'),base);
  assert.equal(reactionPortrait(actor,'mosoly','intimate',{stage:true}),base);
  assert.equal(sceneOutfitSprite({...actor,sprites_intimate:[face]},'intimate','mosoly'),null);
  assert.equal(poseReaction(actor,null,'alap','intimate'),null);
  assert.equal(poseReaction(actor,null,'flortol','intimate'),null);
  assert.equal(poseReaction(actor,pose,'mosoly','dressed'),null);
  assert.equal(poseReaction(actor,{...pose,character_id:'b'},'mosoly','intimate'),null);
  assert.equal(poseReaction(actor,null,'mosoly','nude'),null);
  assert.equal(poseReaction({...actor,sprites:[face]},null,'mosoly','dressed'),null);
  for(const change of [{character_id:'b'},{character_id:undefined},{outfit:'swimwear'},{missing:true},{rejected:true},{use_allowed:false},{stale:true}]){
    const wrong={...actor,sprites_intimate:[{...face,...change},base]};
    assert.equal(poseReaction(wrong,null,'mosoly','intimate'),null);
    assert.deepEqual(outfitExpressions(wrong,'intimate'),['alap']);
  }
});

test('a conventional full figure stays eligible even if a dedicated portrait has the same mood',()=>{
  const smile={...base,id:'body-smile',expression:'mosoly'};
  const person={...actor,sprites_intimate:[face,base,smile]};
  assert.equal(sceneOutfitSprite(person,'intimate','mosoly'),smile);
  assert.equal(poseReaction(person,null,'mosoly','intimate'),null);
  assert.equal(poseReaction(person,{id:'seated'},'mosoly','intimate'),face);
  for(const outfit of ['dressed','shirtless','swimwear']){
    const man={id:'a',[outfit==='dressed'?'sprites':'sprites_'+outfit]:[{...smile,outfit}]};
    assert.equal(sceneOutfitSprite(man,outfit,'mosoly')?.id,smile.id);
    assert.equal(poseReaction(man,null,'mosoly',outfit),null);
  }
});

test('sprite scan, Play replies and wardrobe report agree on the same actor’s portrait without editing canon',async t=>{
  const w=await livingWorld(t),db=w.app.db;
  const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aF9sAAAAASUVORK5CYII=','base64');
  const folder=path.join(w.root,'Szereplő-alakok',w.a.name,'intim');
  const canon=()=>db.prepare('SELECT * FROM canon ORDER BY id').all(),before=canon();
  await mkdir(folder,{recursive:true});
  await writeFile(path.join(folder,'..','alap.png'),png);
  for(const file of ['alap.png','mosoly-arc.png','flortol-arc-2.png','alap-arc.png'])await writeFile(path.join(folder,file),png);
  const scan=()=>w.call('/api/sprites/scan',{});
  assert.equal((await scan()).added,5);
  assert.equal((await scan()).added,0);
  const refs=(await w.call('/api/sprites/references/'+w.a.id)).references;
  assert.equal(refs.find(s=>s.expression==='mosoly-arc')?.canon_approved,false);
  const settings=(key,value)=>db.prepare('INSERT OR REPLACE INTO application_settings(key,value) VALUES(?,?)').run(key,JSON.stringify(value));
  settings('play:outdoor-venue:'+w.cafe.id,{style:'hideout',dress_code:'naturist_beach'});
  settings('world:schedule:'+w.a.id,{hours:{'4|h10':{location_id:w.cafe.id,privacy:'public'}},entries:[]});
  const cast=async()=>(await w.call('/api/play/place/n-cafe')).people;
  const people=await cast(),person=people.find(p=>p.id===w.a.id);
  assert.deepEqual(people.find(p=>p.id===w.b.id).sprites_intimate,[]);
  assert.equal(person.beach_outfit,'intimate');
  assert.equal(person.sprites_intimate.length,3);
  assert.deepEqual(outfitExpressions(person,'intimate').sort(),['alap','flortol','mosoly']);
  const original=sceneOutfitSprite(person,'intimate','alap');
  for(const key of ['mosoly','flortol']){
    const reaction=poseReaction(person,null,key,'intimate');
    assert.equal(reaction?.face_only,true);
    assert.equal(reaction.character_id,w.a.id);
    assert.equal(reaction.expression,key);
    assert.equal(reaction.outfit,'intimate');
    assert.equal(sceneOutfitSprite(person,'intimate',key).id,original.id);
  }
  const coverage=async()=>(await w.call('/api/play/pose-coverage')).wardrobe.rows.find(r=>r.actorId===w.a.id&&r.outfit==='intimate');
  const row=await coverage();
  assert.equal(row.reference,original.id);
  assert.deepEqual(row.faceExpressions,['mosoly','flortol']);
  assert.deepEqual(row.missing,[]);
  w.control.reply.mood='mosoly';
  const conversation=await w.start('in_person');
  assert.equal(conversation.mood,'mosoly');
  assert.equal((await w.call('/api/play/conversations/'+conversation.id)).expressions[w.a.id],'mosoly');
  await unlink(path.join(folder,'mosoly-arc.png'));
  assert.equal((await scan()).missing,1);
  assert.deepEqual((await coverage()).missing,['mosoly']);
  assert.equal(poseReaction((await cast()).find(p=>p.id===w.a.id),null,'mosoly','intimate'),null);
  await writeFile(path.join(folder,'flortol.png'),png);await scan();
  const same=(await cast()).find(p=>p.id===w.a.id);
  assert.equal(same.sprites_intimate.filter(s=>s.expression==='flortol').length,2);
  assert.equal(sceneOutfitSprite(same,'intimate','flortol').expression,'flortol');
  assert.equal(poseReaction(same,{id:'seated'},'flortol','intimate')?.face_only,true);
  await unlink(path.join(folder,'alap.png'));await scan();
  assert.equal((await coverage()).reference,null);
  assert.deepEqual(canon(),before);
});
