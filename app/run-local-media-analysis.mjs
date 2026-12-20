#!/usr/bin/env node
// Explicit finite local runs. No paid API, cloud fallback, training, identity or canon write.
import path from 'node:path';
import {promises as fs} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {cloudAvailability} from './duplicates.mjs';
import {isPlanningSource} from './media-purpose.mjs';
import {LOCAL_MEDIA_METHOD,LOCAL_MODELS,LOCAL_CAPTION_PROMPT,localMediaStatus,createWDTagger,startJoyCaption} from './local-media-analysis.mjs';
import {MODEL_ROOT,ARTIFACTS,externalRoot,hashFile} from '../ops/local-media-models.mjs';

const sha=x=>createHash('sha256').update(x).digest('hex');
const fail=code=>{throw Error(code);};
export async function readLocalImage(root,relative,expected){
 if(typeof relative!=='string'||path.isAbsolute(relative)||path.win32.isAbsolute(relative)||/[\x00:]/.test(relative)||relative.split(/[\\/]/).some(x=>!x||x==='.'||x==='..'||x.startsWith('.')))fail('UNSAFE_IMAGE_PATH');
 const realRoot=await fs.realpath(root);let file=realRoot;
 for(const part of relative.split(/[\\/]/)){file=path.join(file,part);const stat=await fs.lstat(file);if(stat.isSymbolicLink())fail('UNSAFE_IMAGE_SYMLINK');}
 const real=await fs.realpath(file),rel=path.relative(realRoot,real);if(!rel||rel.startsWith('..')||path.isAbsolute(rel))fail('UNSAFE_IMAGE_PATH');
 if(await cloudAvailability(real)!=='local')fail('IMAGE_NOT_LOCAL');
 const before=await fs.stat(real);if(!before.isFile()||before.size<1||before.size>20*1024*1024)fail('IMAGE_SIZE_LIMIT');
 const bytes=await fs.readFile(real),after=await fs.stat(real),hash=sha(bytes);
 if(before.size!==after.size||before.mtimeMs!==after.mtimeMs||before.ctimeMs!==after.ctimeMs||expected&&hash!==expected)fail('SOURCE_CHANGED');
 return {bytes,sha256:hash};
}
export async function prepareLocalPlan({database,mediaRoot,mediaIds,limit=3}){
 if(!Number.isInteger(limit)||limit<1||limit>25||!Array.isArray(mediaIds)||!mediaIds.length||new Set(mediaIds).size!==mediaIds.length||mediaIds.some(id=>typeof id!=='string'))fail('FINITE_IMAGE_SELECTION_REQUIRED');
 const db=new DatabaseSync(database,{readOnly:true});let rows;
 try{rows=mediaIds.slice(0,limit).map(id=>db.prepare("SELECT id,relative_path FROM active_media WHERE id=? AND kind='image'").get(id));}finally{db.close();}
 if(rows.some(r=>!r||!(/\.(png|jpe?g|webp)$/i.test(r.relative_path))||isPlanningSource(r.relative_path)))fail('IMAGE_SELECTION_UNAVAILABLE');
 const items=[];for(const r of rows){const image=await readLocalImage(mediaRoot,r.relative_path);items.push({media_id:r.id,relative_path:r.relative_path,source_sha256:image.sha256});}
 const scope={method:LOCAL_MEDIA_METHOD,models:LOCAL_MODELS,prompt:LOCAL_CAPTION_PROMPT,database:path.resolve(database),media_root:path.resolve(mediaRoot),items};
 return {kind:'local-media-analysis-plan',created_at:new Date().toISOString(),...scope,selection_sha256:sha(JSON.stringify(scope)),uploads:0,provider_usd:0};
}
export function validateLocalPlan(plan){
 if(plan?.kind!=='local-media-analysis-plan'||plan.method!==LOCAL_MEDIA_METHOD||JSON.stringify(plan.models)!==JSON.stringify(LOCAL_MODELS)||plan.prompt!==LOCAL_CAPTION_PROMPT||!Array.isArray(plan.items)||plan.items.length<1||plan.items.length>25||new Set(plan.items.map(x=>x.media_id)).size!==plan.items.length)fail('INVALID_LOCAL_PLAN');
 if(!path.isAbsolute(plan.database)||!path.isAbsolute(plan.media_root)||plan.items.some(x=>typeof x.media_id!=='string'||!x.media_id||!(/^[a-f0-9]{64}$/.test(x.source_sha256))||typeof x.relative_path!=='string'))fail('INVALID_LOCAL_PLAN');
 const {method,models,prompt,database,media_root,items}=plan;if(sha(JSON.stringify({method,models,prompt,database,media_root,items}))!==plan.selection_sha256)fail('LOCAL_PLAN_CHANGED');
 return plan;
}
export async function runLocalPlan(plan,options={}){
 const root=externalRoot(options.modelRoot||MODEL_ROOT);await fs.mkdir(root,{recursive:true});
 const lockFile=path.join(root,'analysis.lock'),lock=await fs.open(lockFile,'wx');
 try{await lock.writeFile(JSON.stringify({pid:process.pid,started_at:new Date().toISOString()}));return await runClaimedPlan(plan,{...options,modelRoot:root});}
 finally{await lock.close();await fs.unlink(lockFile);}
}
async function runClaimedPlan(plan,{reportFile,modelRoot=MODEL_ROOT}={}){
 validateLocalPlan(plan);externalRoot(path.dirname(path.resolve(reportFile)));
 // Refuse an existing completed report or unfinished run; never silently resume.
 await fs.mkdir(path.dirname(reportFile),{recursive:true});try{await fs.access(reportFile);fail('LOCAL_REPORT_ALREADY_EXISTS');}catch(e){if(e.code!=='ENOENT')throw e;}
 const progressFile=reportFile+'.in-progress.json',claim=await fs.open(progressFile,'wx');await claim.close();
 const report={kind:'local-media-analysis-result',method:LOCAL_MEDIA_METHOD,models:LOCAL_MODELS,selection_sha256:plan.selection_sha256,started_at:new Date().toISOString(),uploads:0,provider_usd:0,results:[]};
 const save=()=>fs.writeFile(progressFile,JSON.stringify(report,null,2));
 const images=[];
 try{
  // Verify current catalogue ownership and exact bytes before each inference stage.
  const load=async item=>{const db=new DatabaseSync(plan.database,{readOnly:true});try{if(db.prepare("SELECT relative_path FROM active_media WHERE id=? AND kind='image'").get(item.media_id)?.relative_path!==item.relative_path)fail('CATALOGUE_SOURCE_CHANGED');}finally{db.close();}return readLocalImage(plan.media_root,item.relative_path,item.source_sha256);};
  for(const a of ARTIFACTS.filter(a=>a.file.startsWith('wd/')))if(await hashFile(path.join(modelRoot,a.file))!==a.sha256)fail('LOCAL_TAGGER_HASH_CHANGED');
  const tagger=await createWDTagger({root:modelRoot});
  try{for(const item of plan.items){const row={...item,status:'pending'};report.results.push(row);try{const image=await load(item);row.tagger=await tagger.analyze(image.bytes);images.push(item);}catch(e){row.status='failed';row.error=e.code||e.message;}await save();console.log(JSON.stringify({media_id:item.media_id,stage:'wd',status:row.status==='failed'?'failed':'ok'}));}}finally{await tagger.close();}
  // Release WD's large graph before loading JoyCaption on this 16 GB host.
  let joy=null;try{if(images.length)joy=await startJoyCaption({root:modelRoot,logFile:reportFile+'.runtime.log'});}catch(e){report.caption_error=e.code||e.message;}
  try{for(const item of images){const row=report.results.find(r=>r.media_id===item.media_id);const start=Date.now();try{if(!joy)fail(report.caption_error||'LOCAL_CAPTION_UNAVAILABLE');const image=await load(item);const req=(await import('node:module')).createRequire(path.join(process.env.LOCALAPPDATA||'','LivingUniverse','vision-local','node','package.json'));const sharp=req('sharp');const png=await sharp(image.bytes,{limitInputPixels:40e6,animated:false}).rotate().resize({width:1024,height:1024,fit:'inside',withoutEnlargement:true}).png().toBuffer();row.caption=await joy.analyze(png);await load(item);row.status='ok';}catch(e){row.status='partial';row.error=e.code||e.message;}row.elapsed_ms=Date.now()-start;await save();console.log(JSON.stringify({media_id:item.media_id,stage:'joycaption',status:row.status,elapsed_ms:row.elapsed_ms}));}}finally{await joy?.close();}
  report.finished_at=new Date().toISOString();await save();await fs.link(progressFile,reportFile);await fs.unlink(progressFile);return report;
 }catch(e){report.error=e.code||e.message;report.finished_at=new Date().toISOString();await save();throw e;}
}
async function main(){
 const args=process.argv.slice(2),opts={};for(let i=0;i<args.length;i++){const k=args[i];if(['--status','--prepare','--run'].includes(k))opts[k]=true;else if(['--database','--media-root','--ids-file','--limit','--plan','--report'].includes(k)&&args[i+1])opts[k]=args[++i];else fail('INVALID_LOCAL_COMMAND');}
 if(['--status','--prepare','--run'].filter(k=>opts[k]).length!==1)fail('EXPLICIT_LOCAL_MODE_REQUIRED');
 if(opts['--status'])return console.log(JSON.stringify(await localMediaStatus()));
 if(!opts['--plan'])fail('LOCAL_PLAN_REQUIRED');externalRoot(path.dirname(path.resolve(opts['--plan'])));
 if(opts['--prepare']){for(const k of ['--database','--media-root','--ids-file'])if(!opts[k])fail('FINITE_IMAGE_SELECTION_REQUIRED');const ids=JSON.parse(await fs.readFile(opts['--ids-file'],'utf8'));const plan=await prepareLocalPlan({database:opts['--database'],mediaRoot:opts['--media-root'],mediaIds:ids.media_ids,limit:Number(opts['--limit']||3)});await fs.mkdir(path.dirname(opts['--plan']),{recursive:true});await fs.writeFile(opts['--plan'],JSON.stringify(plan,null,2),{flag:'wx'});return console.log(JSON.stringify({mode:'prepared',images:plan.items.length,selection_sha256:plan.selection_sha256,uploads:0,provider_usd:0}));}
 if(!opts['--report'])fail('LOCAL_REPORT_REQUIRED');const report=await runLocalPlan(JSON.parse(await fs.readFile(opts['--plan'],'utf8')),{reportFile:path.resolve(opts['--report'])});console.log(JSON.stringify({mode:'complete',images:report.results.length,ok:report.results.filter(r=>r.status==='ok').length,uploads:0,provider_usd:0}));
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))main().catch(e=>{console.error(JSON.stringify({code:e.code||e.message}));process.exitCode=1;});
