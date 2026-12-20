import test from 'node:test';
import assert from 'node:assert/strict';
import {bindCaptionFigures,captionRoles,captionUsable,captionDescription} from '../app/scene-caption-store.mjs';

const people=()=>({identity_reviewed:true,participants:[
  {id:'p1',character_id:'A',identity_state:'reviewed',ignored:false,description:'Bal oldalon',region:null},
  {id:'p2',character_id:'B',identity_state:'reviewed',ignored:false,description:'Jobb oldalon',region:null}]});
const raw=()=>({scene_details:{participants:[{id:'p2',screen_position:{hu:'Bal oldalon'},region:null},{id:'p1',screen_position:{hu:'Jobb oldalon'},region:null}],activities:[{id:'a1',uncertain:false,visibility:'visible',roles:[{participant_id:'p2',role:'penetrating',uncertain:false,evidence:'visible'},{participant_id:'p1',role:'receiving_penetration',uncertain:false,evidence:'visible'}]}]}});

test('same-image owner bindings preserve actor direction even when a new analysis swaps participant IDs',()=>{
  const r=raw(),bound=bindCaptionFigures(r,'hash',{source_sha256:'hash'},people());
  assert.deepEqual(bound.map(p=>[p.participant_id,p.character_id]),[['p2','A'],['p1','B']]);
  assert.deepEqual(captionRoles(r,bound).map(p=>[p.character_id,p.role]),[['A','penetrating'],['B','receiving_penetration']]);
  r.scene_details.activities[0].uncertain=true;assert.deepEqual(captionRoles(r,bound),[]);
});

test('unreviewed names, ambiguous positions, changed bytes and changed figure counts abstain',()=>{
  assert.deepEqual(bindCaptionFigures(raw(),'changed',{source_sha256:'hash'},people()),[]);
  const doc=people();doc.identity_reviewed=false;assert.deepEqual(bindCaptionFigures(raw(),'hash',{source_sha256:'hash'},doc),[]);
  const r=raw();r.scene_details.participants.pop();assert.deepEqual(bindCaptionFigures(r,'hash',{source_sha256:'hash'},people()),[]);
  const ambiguous=people();ambiguous.participants[1].description='Bal oldalon';assert.deepEqual(bindCaptionFigures(raw(),'hash',{source_sha256:'hash'},ambiguous),[]);
});

test('unclear content waits for review; upper-body display captions omit unsupported standing claims',()=>{
  const r={description:{hu:'Egy férfi az ablak mellett álló helyzetben kifelé néz.'},world_details:{content:{level:'non_intimate',uncertain:false},camera:{framing:'upper_body'}}};
  assert.equal(captionUsable(r),true);assert.equal(captionDescription(r),'Egy férfi az ablak mellett kifelé néz.');
  assert.match(r.description.hu,/álló/,'provider response remains immutable');
  r.world_details.content.uncertain=true;assert.equal(captionUsable(r),false);
});
