import {test} from 'node:test';
import assert from 'node:assert/strict';
import {sceneVariantReviews,pictureGrid,pictureProgress} from '../app/public/picture-order.js';

function fixture(n=2){
  const outputs=Array.from({length:n},(_,i)=>({active:true,media_id:'picture-'+i}));
  const characters=[{slot:2,character_id:'b',name:'Teszt Béla'},{slot:1,character_id:'a',name:'Teszt Ákos'}];
  return {brief:{target:'scene',character_ids:['a','b']},plan:{status:'succeeded',outputs,manifest:{provider:'sogni',characters}},
    variant_reviews:outputs.map(({media_id},index)=>({index,media_id,issues:[],verdict:'match',faces:2,people:2,
      actors:[{slot:1,face:'likely'},{slot:2,face:'likely'}]}))};
}

test('one recommended variant requires every named face, matching slots and no issue, with all choices still available',()=>{
  const o=fixture(4);
  o.variant_reviews[0].actors[1].face='unknown';
  o.variant_reviews[1].issues=['clothing'];
  o.variant_reviews[2].verdict='partial';
  o.variant_reviews[2].actors.reverse();
  o.variant_reviews[2].actors[0].face='unlikely';
  const cards=sceneVariantReviews(o);
  assert.deepEqual(cards.map(c=>c.best),[false,false,false,true]);
  assert.deepEqual(cards[2].actors.map(a=>[a.name,a.face]),[['Teszt Ákos','likely'],['Teszt Béla','unlikely']]);
  const html=pictureGrid(o);
  assert.equal((html.match(/data-select=/g)||[]).length,8);
  assert.equal((html.match(/data-best-face/g)||[]).length,1);
  assert.match(html,/valószínű egyezés/i);
  assert.match(html,/eltérés gyanúja/i);
  assert.match(html,/nem megítélhető/i);
  assert.doesNotMatch(html,/%|garantált|igazolt|biztos egyezés|hiba/i);
  assert.equal(pictureProgress(o,{snapshot:true}).choose,false);
});

test('ties, incomplete or stale submissions and unassessed actors do not invent a winner',()=>{
  for(const [name,change] of Object.entries({
    tie:()=>{},
    pending:o=>{o.finishing=true;o.variant_reviews[0]=null;},
    stale:o=>o.repairs=[{status:'repaired',media_id:'different'}],
    mismatch:o=>o.brief.character_ids.push('other'),
    inactive:o=>{o.plan.outputs[1].active=false;o.variant_reviews[0].verdict='unknown';},
    unknown:o=>o.variant_reviews.forEach(r=>r.verdict='unknown'),
    ambiguous:o=>o.variant_reviews.forEach(r=>r.actors[0].slot=2),
    omitted:o=>o.variant_reviews.forEach(r=>r.actors.pop()),
    wrongCount:o=>o.variant_reviews.forEach(r=>r.faces=3),
    oneSlot:o=>o.plan.manifest.characters[0].slot=1
  })){
    const o=fixture();change(o);
    assert.ok(!sceneVariantReviews(o).some(c=>c.best),name);
  }
});

test('a replaced picture drops stale face data until the exact repaired media has a result',()=>{
  const o=fixture();
  o.finishing=true;
  o.repairs=[{status:'repaired',media_id:'fixed'}];
  const waiting=sceneVariantReviews(o)[0];
  assert.equal(waiting.report,null);
  assert.equal(waiting.pending,true);
  assert.ok(pictureGrid(o).includes('/media/fixed'));
  assert.match(pictureGrid(o),/folyamatban/);
  o.variant_reviews[0].media_id='fixed';
  o.variant_reviews[0].index=1;
  assert.equal(sceneVariantReviews(o)[0].report,null);
  o.variant_reviews[0].index=0;
  o.finishing=false;
  o.status='placed';o.selected={index:0,media_id:'fixed'};
  o.output_review={...o.variant_reviews[0],verdict:'unknown',actors:[]};
  assert.ok(sceneVariantReviews(o)[0].actors.every(a=>a.face==='unknown'));
  assert.match(pictureGrid(o),/Kiválasztva/);
});

test('one clean face-only recommendation can survive an unclassified conversation, but never a failed or incomplete comparison',()=>{
  const o=fixture();
  const [clean,other]=o.variant_reviews;
  clean.verdict=other.verdict='unknown';
  other.actors[0].face='unknown';
  other.actors[0].face_reason='side_view';
  assert.deepEqual(sceneVariantReviews(o).map(c=>c.best),[true,false]);
  assert.match(pictureGrid(o),/Ajánlott az arcok alapján/);
  for(const change of [
    r=>r[0].faces=null,r=>r[0].people=1,r=>r[0].actors[1].pose_fit='check',r=>r[0].reason='unknown',
    r=>r[0].actors[0].face='unknown',r=>r[0].anatomy='extra',r=>r[0].clothing='check',
    r=>r[1].reason='timeout',r=>r[1].reason='unavailable',r=>r[1].actors.pop(),r=>r[1]=null
  ]){
    const trial=structuredClone(o);change(trial.variant_reviews);
    assert.ok(!sceneVariantReviews(trial).some(c=>c.best),String(change));
  }
});

test('uncertainty names side views and small faces, without implying a mismatch or showing a score as certainty',()=>{
  const o=fixture();
  const [a,b]=o.variant_reviews[0].actors;
  Object.assign(a,{face:'unknown',face_reason:'side_view',face_similarity:.27});
  Object.assign(b,{face:'unknown',face_reason:'small',face_width_px:23});
  const html=pictureGrid(o);
  assert.match(html,/oldalnézet/i);
  assert.match(html,/kis méret|túl kicsi/i);
  assert.doesNotMatch(html,/0\.27|%|eltérés gyanúja/i);
});

test('one output still selects normally, historic actor names are escaped, and other workflows stay separate',()=>{
  const o=fixture(1);
  o.output_review=o.variant_reviews[0];delete o.variant_reviews;
  o.plan.manifest.characters[0].name='Béla <em>teszt</em>';
  assert.equal(pictureProgress(o,{snapshot:true}).choose,true);
  assert.match(pictureGrid(o),/Béla &lt;em&gt;teszt&lt;\/em&gt;/);
  assert.doesNotMatch(pictureGrid(o),/data-best-face|<em>/);
  for(const target of ['figure','observation','background']){
    o.brief.target=target;
    assert.deepEqual(sceneVariantReviews(o),[]);
    assert.doesNotMatch(pictureGrid(o),/picture-face/);
  }
});
