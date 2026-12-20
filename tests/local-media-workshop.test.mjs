import test from 'node:test';
import assert from 'node:assert/strict';
import {promises as fs} from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {createApp} from '../app/server.mjs';
import {recordsFromLocalReport,LOCAL_MEDIA_METHOD,LOCAL_MODELS} from '../app/local-media-analysis.mjs';
import {createHash} from 'node:crypto';

test('workshop makes a bounded local plan, displays supplementary results and preserves the paid-tagging queue',async()=>{
 const tmp=await fs.mkdtemp(path.join(os.tmpdir(),'lu-local-workshop-')),root=path.join(tmp,'media'),dataDir=path.join(tmp,'data');await fs.mkdir(root);
 const bytes=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aP3sAAAAASUVORK5CYII=','base64');await fs.writeFile(path.join(root,'test.png'),bytes);
 const app=await createApp({root,dataDir,privateAccess:null,mcpWrites:null,imageGeneration:{},grokConfig:null,worldReviewAvailability:async()=>'local'});
 await new Promise(r=>app.server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+app.server.address().port;
 const call=async(route,body)=>{const res=await fetch(origin+route,{method:body?'POST':'GET',headers:body?{'Content-Type':'application/json'}:{},body:body?JSON.stringify(body):undefined});return {status:res.status,data:await res.json()};};
 try{
  await call('/api/scan',{});const media=(await call('/api/media')).data.items[0];assert.ok(media);
  const initial=(await call('/api/workshop/local-analysis')).data;assert.equal(initial.next.length,1);assert.equal(initial.items.length,0);
  assert.equal((await call('/api/workshop/local-analysis/run',{limit:4})).status,400);
  assert.equal((await call('/api/workshop/local-analysis/run',{})).status,400,'opening or probing the route never picks a batch implicitly');
  const plan=(await call('/api/workshop/local-analysis/plan',{limit:1,media_ids:[media.id]})).data;
  const saved=JSON.parse(await fs.readFile(plan.file,'utf8'));assert.deepEqual(saved.items.map(x=>x.media_id),[media.id]);assert.equal(saved.uploads,0);assert.equal(saved.provider_usd,0);
  assert.equal((await call('/api/workshop/local-analysis/plan',{limit:26})).status,400);
  const report={kind:'local-media-analysis-result',method:LOCAL_MEDIA_METHOD,models:LOCAL_MODELS,selection_sha256:'a'.repeat(64),finished_at:new Date().toISOString(),results:[{status:'ok',media_id:media.id,source_sha256:createHash('sha256').update(bytes).digest('hex'),caption:{text:'A synthetic white test picture.',language:'en'},tagger:{tags:[{name:'white_background',score:0.9}],ratings:{general:0.9}}}]};
  const {records}=recordsFromLocalReport(report,()=>media.relative_path);const preview=await app.worldReview.previewImport(records);await app.worldReview.importCaptions(records,preview.preview_hash);
  const after=(await call('/api/workshop/local-analysis')).data;assert.equal(after.items.length,1);assert.equal(after.next.length,0);assert.equal(after.items[0].caption.text,report.results[0].caption.text);
  assert.equal(after.items[0].tagger.tags[0].name,'white_background');assert.equal((await call('/api/workshop/tagging')).data.untagged,1,'unvalidated local output cannot satisfy the existing caption task');
  assert.equal(app.db.prepare('SELECT count(*) n FROM world_review_sources').get().n,0);assert.equal(app.db.prepare('SELECT count(*) n FROM canon').get().n,0);
 }finally{await app.close();await fs.rm(tmp,{recursive:true,force:true});}
});
