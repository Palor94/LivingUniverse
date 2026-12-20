// Run directly on the laptop to time only the local, pre-dispatch path.
// The synthetic quote and dispatch stub have no network or access to real keys.
import assert from 'node:assert/strict';
import {createHash,randomUUID} from 'node:crypto';
import {promises as fs} from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {deflateSync,crc32} from 'node:zlib';
import {installImageGeneration} from '../app/image-generation.mjs';
import {GenerationError} from '../app/image-providers.mjs';

const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
export function syntheticReferencePng(seed){
  const width=384,height=512,head=Buffer.alloc(13),pixels=Buffer.alloc((width*3+1)*height);
  head.writeUInt32BE(width);head.writeUInt32BE(height,4);head[8]=8;head[9]=2;
  for(let i=0;i<pixels.length;i++){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    if(i%(width*3+1))pixels[i]=seed>>>24;
  }
  const chunk=(tag,data)=>{
    const b=Buffer.alloc(data.length+12);
    b.writeUInt32BE(data.length);b.write(tag,4);data.copy(b,8);
    b.writeUInt32BE(crc32(b.subarray(4,-4)),b.length-4);return b;
  };
  return Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',head),chunk('IDAT',deflateSync(pixels,{level:0})),chunk('IEND',Buffer.alloc(0))]);
}

export async function referenceFixture(options={}){
  const root=await fs.mkdtemp(path.join(os.tmpdir(),'lu-reference-test-'));
  const db=new DatabaseSync(':memory:'),files=[],characters=[],sent=[],quoted=[];
  const one=(s,...a)=>db.prepare(s).get(...a),all=(s,...a)=>db.prepare(s).all(...a),run=(s,...a)=>db.prepare(s).run(...a);
  db.exec(`CREATE TABLE characters(id TEXT PRIMARY KEY,name TEXT);
    CREATE TABLE character_ui(character_id TEXT,merged_into TEXT);
    CREATE TABLE canon(id TEXT,character_id TEXT,appearance TEXT,references_json TEXT);
    CREATE TABLE media(id TEXT PRIMARY KEY,relative_path TEXT,kind TEXT);
    CREATE VIEW active_media AS SELECT * FROM media;`);
  for(let i=0;i<2;i++){
    const character_id=randomUUID(),revision_id=randomUUID(),refs=[];
    run('INSERT INTO characters VALUES(?,?)',character_id,'Test '+i);
    for(const role of ['face','body']){
      const media_id=randomUUID(),name='próba-'+i+'-'+role+'.png',bytes=syntheticReferencePng(files.length+1);
      files.push(path.join(root,name));await fs.writeFile(files.at(-1),bytes);
      run("INSERT INTO media VALUES(?,?,'image')",media_id,name);
      refs.push({media_id,sha256:hash(bytes),role,...(role==='face'?{crop:{x:i/2,y:0,w:.5,h:.75}}:{})});
    }
    run('INSERT INTO canon VALUES(?,?,?,?)',revision_id,character_id,'',JSON.stringify(refs));
    characters.push({character_id,revision_id,reference_ids:refs.map(r=>r.media_id)});
  }
  const fingerprint=refs=>refs.map(r=>[hash(r.bytes),r.contentType]);
  const service=installImageGeneration({db,root,dataDir:root,one,all,run,transaction:action=>action(),
    writeConfig:{enabled:true,login:'test',origin:'https://example.test'},resumeDelayMs:null,
    config:{providers:{sogni:{enabled:true,model:'seedream-5-5-uncensored'}}},env:{SOGNI_API_KEY:'synthetic'},
    ...options,
    estimate:async({references})=>{
      quoted.push(fingerprint(references));
      // Check isolation from a consumer mutating its own buffers.
      for(const r of references)r.bytes.fill(0);
      return {source:'sogni',capacity_units:1,spark:1,usd:0.01};
    },
    generate:async({references})=>{
      sent.push(fingerprint(references));throw new GenerationError('PROVIDER_REJECTED','Local stub ends here.');
    }});
  const prepare=(request_key=randomUUID())=>service.prepare({request_key,provider:'sogni',size:'1536x1024',
    prompt:'Two adults sitting at a table.',characters,max_estimated_capacity_units:3});
  const quote=p=>service.estimateRun(p.run_id,{manifest_hash:p.manifest_hash,acknowledge_external_upload:true},'test');
  const approve=p=>service.decide(p.run_id,{decision:'approve',manifest_hash:p.manifest_hash,acknowledge_external_upload_and_cost:true},'test');
  const dispatch=async p=>{await service.execute(p.run_id);await service.settle();};
  const close=async()=>{
    db.close();
    for(const file of files)await fs.unlink(file);
    await fs.rmdir(root);
  };
  return {files,characters,sent,quoted,one,run,prepare,quote,approve,dispatch,close,prewarm:service.prewarm};
}

if(import.meta.main){
  const f=await referenceFixture();
  try{
    const samples=[];
    for(let i=0;i<5;i++){
      const t=performance.now(),p=await f.prepare(),a=performance.now(),q=await f.quote(p),b=performance.now();
      await f.approve(q);const c=performance.now();await f.dispatch(q);const d=performance.now();
      assert.equal(f.sent.length,i+1);assert.deepEqual(f.sent[i],f.quoted[i]);assert.deepEqual(f.sent[i],f.sent[0]);
      samples.push([a-t,b-a,c-b,d-c,d-t].map(Math.round));
      console.log('prepare, quote, approve, dispatch, total (ms)',samples[i]);
    }
    console.log('Median (ms)',samples.map(s=>s[4]).sort((a,b)=>a-b)[2],'inputs',f.sent[0]);
  }finally{await f.close();}
}
