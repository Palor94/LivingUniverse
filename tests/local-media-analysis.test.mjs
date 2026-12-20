import test from 'node:test';
import assert from 'node:assert/strict';
import {promises as fs} from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {DatabaseSync} from 'node:sqlite';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {existsSync} from 'node:fs';
import {parseTagCSV,tagScores,wdInputPixels,localRuntime,localObservationRaw,recordsFromLocalReport,LOCAL_MEDIA_METHOD,LOCAL_MODELS} from '../app/local-media-analysis.mjs';
import {prepareLocalPlan,validateLocalPlan,readLocalImage,runLocalPlan} from '../app/run-local-media-analysis.mjs';
import {reviewRaw} from '../app/world-review-fields.mjs';
import {captionUsable} from '../app/scene-caption-store.mjs';
import {recordsFromReport} from '../app/import-vision-tag.mjs';
import {installWorldReview} from '../app/world-review.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex');

test('real WD image preparation keeps the center pixels and produces exactly 448-square RGB with white padding',async t=>{
 if(!existsSync(localRuntime()))return t.skip('Optional local sharp runtime is not installed.');
 const sharp=createRequire(localRuntime())('sharp');
 const image=await sharp({create:{width:320,height:200,channels:4,background:{r:255,g:0,b:0,alpha:1}}}).png().toBuffer();
 const pixels=await wdInputPixels(image,sharp);assert.equal(pixels.length,448*448*3);
 assert.deepEqual([...pixels.subarray(0,3)],[255,255,255]);const center=(224*448+224)*3;assert.deepEqual([...pixels.subarray(center,center+3)],[255,0,0]);
 const transparent=await sharp({create:{width:200,height:320,channels:4,background:{r:255,g:0,b:0,alpha:0}}}).png().toBuffer();
 const white=await wdInputPixels(transparent,sharp);assert.deepEqual([...white.subarray(center,center+3)],[255,255,255]);
});

test('WD parses quoted CSV names, preserves rating scores and never offers character identities',()=>{
 const labels=parseTagCSV('tag_id,name,category,count\r\n1,general,9,100\r\n2,"a,b",0,20\r\n3,known_character,4,10\r\n4,shirt,0,50\r\n');
 const out=tagScores(Float32Array.from([0.1,0.9,1,0.2]),labels);
 assert.deepEqual(out.tags.map(x=>x.name),['a,b']);assert.ok(out.ratings.general>0.09);assert.equal(out.identity_tags_suppressed,true);
 assert.throws(()=>tagScores([NaN],labels));assert.throws(()=>parseTagCSV('name,category\na,0'));assert.throws(()=>parseTagCSV('tag_id,name,category,count\n1,"a,0,1'));
});

test('a local caption cannot certify content, invent bilingual text or become an identity observation',()=>{
 const raw=localObservationRaw('A dog sits beside a red chair.');assert.deepEqual(reviewRaw(raw),raw);
 assert.equal(raw.description.hu,'');assert.deepEqual(raw.scene_details.participants,[]);assert.deepEqual(raw.tags,[]);
 assert.equal(raw.world_details.content.level,'unclear');assert.equal(captionUsable(raw),false);
 const report={kind:'local-media-analysis-result',method:LOCAL_MEDIA_METHOD,models:LOCAL_MODELS,selection_sha256:'b'.repeat(64),finished_at:'2026-11-24T20:00:00Z',results:[{status:'ok',media_id:'m',source_sha256:'a'.repeat(64),caption:{text:raw.description.en,language:'en'},tagger:{tags:[{name:'dog',score:0.95}],ratings:{general:0.9}}}]};
 const {records}=recordsFromReport(report,()=> 'test.png');assert.equal(records[0].provenance.local_analysis.tagger.tags[0].name,'dog');
 assert.equal(records[0].provenance.models.tagger.revision,LOCAL_MODELS.tagger.revision);
 assert.throws(()=>recordsFromLocalReport({...report,models:{}},()=> 'test.png'));
 assert.throws(()=>recordsFromLocalReport({...report,results:[...report.results,...report.results]},()=> 'test.png'));
 const partial={...report,results:[{...report.results[0],status:'partial',caption:null,error:'LOCAL_CAPTION_REFUSED'}]};
 const kept=recordsFromLocalReport(partial,()=> 'test.png').records[0];assert.equal(kept.raw.description.en,'');assert.equal(kept.provenance.local_analysis.tagger.tags[0].name,'dog');assert.equal(kept.provenance.local_analysis.error,'LOCAL_CAPTION_REFUSED');
});

test('frozen local selection refuses changed bytes, removed IDs, plans, path escapes and model substitution',async()=>{
 const tmp=await fs.mkdtemp(path.join(os.tmpdir(),'lu-local-plan-')),root=path.join(tmp,'media'),database=path.join(tmp,'catalogue.sqlite');await fs.mkdir(root);await fs.writeFile(path.join(root,'test.png'),'synthetic image');
 const db=new DatabaseSync(database);db.exec('CREATE TABLE media(id TEXT,relative_path TEXT,kind TEXT);CREATE VIEW active_media AS SELECT * FROM media;');db.prepare('INSERT INTO media VALUES(?,?,?)').run('m','test.png','image');db.close();
 try{
  const plan=await prepareLocalPlan({database,mediaRoot:root,mediaIds:['m']});assert.equal(validateLocalPlan(plan),plan);
  assert.throws(()=>validateLocalPlan({...plan,models:{}}));assert.throws(()=>validateLocalPlan({...plan,items:[]}));
  await assert.rejects(readLocalImage(root,'../escape.png'),/UNSAFE_IMAGE_PATH/);
  await assert.rejects(readLocalImage(root,'C:\\escape.png'),/UNSAFE_IMAGE_PATH/);
  await fs.writeFile(path.join(root,'test.png'),'changed image');await assert.rejects(readLocalImage(root,'test.png',plan.items[0].source_sha256),/SOURCE_CHANGED/);
  await assert.rejects(prepareLocalPlan({database,mediaRoot:root,mediaIds:['missing']}),/IMAGE_SELECTION_UNAVAILABLE/);
  await assert.rejects(prepareLocalPlan({database,mediaRoot:root,mediaIds:['m','m']}),/FINITE_IMAGE_SELECTION_REQUIRED/);
  const modelRoot=path.join(tmp,'models');await fs.mkdir(modelRoot);await fs.writeFile(path.join(modelRoot,'analysis.lock'),'another run');
  await assert.rejects(runLocalPlan(plan,{reportFile:path.join(tmp,'report.json'),modelRoot}),e=>e.code==='EEXIST');
  assert.equal(await fs.readFile(path.join(modelRoot,'analysis.lock'),'utf8'),'another run');
 }finally{await fs.rm(tmp,{recursive:true,force:true});}
});

test('local import is additive, portable and refuses stale bytes without resetting a reviewed document',async()=>{
 const tmp=await fs.mkdtemp(path.join(os.tmpdir(),'lu-local-import-'));const db=new DatabaseSync(':memory:');
 try{
  db.exec('PRAGMA foreign_keys=ON;CREATE TABLE media(id TEXT PRIMARY KEY,relative_path TEXT,kind TEXT,size INTEGER,modified_at TEXT);CREATE VIEW active_media AS SELECT * FROM media;CREATE TABLE media_hidden(media_id TEXT,created_at TEXT);CREATE TABLE characters(id TEXT PRIMARY KEY,name TEXT);CREATE TABLE character_ui(character_id TEXT,merged_into TEXT);');
  const bytes=Buffer.from('synthetic local image');await fs.writeFile(path.join(tmp,'test.png'),bytes);db.prepare('INSERT INTO media VALUES(?,?,?,?,?)').run('m','test.png','image',bytes.length,'fixed');
  const service=installWorldReview({db,root:tmp,availability:async()=>'local'});
  const original=localObservationRaw('Original caption from another producer.');original.description.hu='Megőrzendő képleírás.';
  const record={media_id:'m',source_sha256:sha(bytes),source_path:'test.png',raw:original,provenance:{model:'original'}};
  const first=await service.previewImport([record]);await service.importRecords([record],first.preview_hash);
  const before=db.prepare('SELECT * FROM world_review_documents').all();
  const report={kind:'local-media-analysis-result',method:LOCAL_MEDIA_METHOD,models:LOCAL_MODELS,selection_sha256:'b'.repeat(64),finished_at:new Date().toISOString(),results:[{status:'ok',media_id:'m',source_sha256:sha(bytes),caption:{text:'A dog sits beside a red chair.',language:'en'},tagger:{tags:[{name:'dog',score:0.9}],ratings:{general:0.9}}}]};
  const {records}=recordsFromLocalReport(report,()=> 'test.png');const preview=await service.previewImport(records);assert.equal(preview.summary.eligible,1);await service.importCaptions(records,preview.preview_hash);
  assert.deepEqual(db.prepare('SELECT * FROM world_review_documents').all(),before);assert.equal(db.prepare('SELECT count(*) n FROM world_review_sources').get().n,1);
  assert.equal(service.exportData().media_scene_captions.length,1);service.validateRestored();
  await service.importCaptions(records,(await service.previewImport(records)).preview_hash);assert.equal(service.exportData().media_scene_captions.length,1,'same evidence is idempotent');
  await fs.writeFile(path.join(tmp,'test.png'),'changed bytes');const stale=await service.previewImport(records);assert.equal(stale.summary.stale_source,1);await service.importCaptions(records,stale.preview_hash);assert.equal(service.exportData().media_scene_captions.length,1,'stale source cannot create an overlay');
 }finally{db.close();await fs.rm(tmp,{recursive:true,force:true});}
});
