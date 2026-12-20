import test from 'node:test';
import assert from 'node:assert/strict';
import * as review from '../app/scene-output-review.mjs';

const face=(size=140,offset=0)=>({box:[0,0,size,size],kps:[[20,10],[80,10],[50+offset,45],[20,70],[80,70]]});
const frontal=[face(),face()];
const compare=(rows,faces=frontal,other=[])=>review.sceneFaceEvidence(rows,faces,other);

test('two distinguishable portraits may swap sides, but ambiguous candidates remain unassigned',()=>{
  const results=compare([[.25,.78],[.71,.19]]);
  assert.deepEqual(results.map(r=>[r.face,r.index]),[['likely',1],['likely',0]]);
  assert.equal(results[0].face_width_px,140);
  assert.equal(results[0].face_similarity,.78);
  const tie=compare([[.65,.63],[.15,.2]]);
  assert.equal(tie[0].face_reason,'ambiguous');
  assert.equal(tie[0].index,null);
  assert.equal(compare([[.79,.19],[.77,.27]])[1].face_reason,'ambiguous');
});

test('explain insufficient evidence without turning a profile view into a match',()=>{
  const side=compare([[.4,.11],[.09,.39]],[face(63,80),face(59,-75)]);
  assert.deepEqual(side.map(s=>s.face_reason),['side_view','side_view']);
  assert.ok(side.every(s=>s.face==='unknown'&&s.index===null));
  assert.equal(compare([[.4,.1],[.1,.4]],[face(59),face()])[0].face_reason,'small');
  assert.equal(compare([[.4999,.11],[.05,.44]])[0].face,'unknown');
  assert.equal(compare([[.4999,.11],[.05,.44]])[0].face_reason,'uncertain');
  assert.equal(compare([[],[]],[])[0].face_reason,'obscured');
  assert.equal(compare([[],[.17,.82]])[0].face_reason,'no_reference');
  assert.equal(compare([[.12,.11],[.1,.79]])[0].face,'unlikely');
  assert.equal(compare([[.12],[.78]],[face()])[0].face,'unknown');
});

test('a second approved portrait can corroborate or flag disagreement, never rescue an insufficient primary score',()=>{
  const r=compare([[.71,.21],[.2,.46]],frontal,[[.75,.15],[.21,.82]]);
  assert.equal(r[0].face,'likely');
  assert.equal(r[0].corroborated,true);
  assert.equal(r[1].face,'unknown');
  assert.equal(r[1].face_similarity,.46);
  const swapped=compare([[.71,.21],[.15,.69]],frontal,[[.1,.74],[.21,.72]]);
  assert.equal(swapped[0].face,'unknown');
  assert.equal(swapped[0].face_reason,'conflicting_references');
  assert.equal(swapped[0].index,null);
  assert.equal(swapped[1].face,'likely');
  assert.equal(compare([[.69,.2],[.21,.77]],frontal,[[.46,.46],[]])[0].face,'likely');
  assert.equal(compare([[.69,.2],[.21,.77]],frontal,[[.46,.46],[]])[0].corroborated,false);
});

test('only an independent face crop from the current revision can be used as local corroboration',async()=>{
  const ref=(media_id,sha256,role='face')=>({media_id,sha256,role,crop:{x:.1,y:0,w:.8,h:.7}});
  const primary=ref('original','a'),body=ref('torso','b','body');
  const references=[primary,body,ref('copy','a'),ref('current-output','z'),ref('same-output','q'),
    {...ref('whole','c'),crop:null},ref('approved','d'),ref('unused','e')];
  const requests=[];
  const run=review.createSceneReview({
    one:(s,id)=>s.includes('active_media')?{id}:s.includes('FROM canon')?{id:'rev',references_json:JSON.stringify(references)}:null,
    safeFile:async m=>{requests.push(m.id);return import.meta.filename;},
    analyze:async input=>{
      assert.equal(input.actors[0].face.sha256,'a');
      assert.equal(input.actors[0].secondFace.sha256,'d');
      assert.equal(input.actors[0].body.sha256,'b');
      assert.equal(input.actors[1].face,undefined);
      assert.equal(input.actors[1].secondFace,undefined);
      return {people:2,actors:[],faces:0,tags:[]};
    }
  });
  const characters=['rev','stale'].map((revision_id,i)=>({slot:i+1,character_id:String(i),revision_id,references:[primary,body]}));
  await run({order:{brief:{character_ids:['0','1']}},mediaId:'current-output',sha256:'q',manifest:{characters}});
  assert.deepEqual(requests,['current-output','original','torso','approved']);
});

test('only identical verified references within a single set of variants can share local measurements',async()=>{
  const memo=review.variantReferenceMemo();
  let count=0;
  const ref={sha256:'verified',crop:{x:.5,y:0,w:.5,h:1}};
  const measure=async()=>++count;
  const a=memo('first');
  assert.equal(await a('face',ref,measure),1);
  assert.equal(await memo('first')('face',{...ref},measure),1);
  assert.equal(await a('body',ref,measure),2);
  assert.equal(await a('face',{...ref,crop:null},measure),3);
  assert.equal(await a('face',{...ref,sha256:'different'},measure),4);
  assert.equal(await memo('next')('face',ref,measure),5);
  assert.equal(await memo('first')('face',ref,measure),6);
  assert.equal(await memo(null)('face',ref,measure),7);
  assert.equal(await memo(null)('face',ref,measure),8);
});
