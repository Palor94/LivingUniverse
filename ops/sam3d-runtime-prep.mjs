// Approved local-only trial preparation. Official pinned portable CPython, no
// global install, no weights/private images/uploads, no automatic live switch.
import {readFile,writeFile,mkdir,open,unlink,cp} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import path from 'node:path';
import plan from './sam3d-body-plan.mjs';
if(!process.argv.includes('--ack-install'))throw Error('OWNER_MODEL_INSTALL_APPROVAL_REQUIRED');
const artifact={version:'3.11.18+20261110',url:'https://github.com/astral-sh/python-build-standalone/releases/download/20261110/cpython-3.11.18%2B20261110-x86_64-pc-windows-msvc-install_only_stripped.tar.gz',bytes:25470122,sha256:'f31751f4a8483f5ac7cd77ad83f8dfb80d9f2a7245bff1585e27516c777fb46f'};
const root=path.resolve(process.env.LOCALAPPDATA,plan.install_subdirectory),base=path.resolve(process.env.LOCALAPPDATA,'LivingUniverse');
if(!root.toLowerCase().startsWith(base.toLowerCase()+path.sep)||root.toLowerCase().includes('onedrive'))throw Error('LOCAL_INSTALL_REQUIRED');
const ledgerFile=path.join(root,'download-ledger.json'),lock=await open(ledgerFile+'.lock','wx'),exec=promisify(execFile),sha=b=>createHash('sha256').update(b).digest('hex');
try{
  const ledger=JSON.parse(await readFile(ledgerFile,'utf8'));
  const archive=path.join(root,'cpython311.tar.gz'),runtimeRoot=path.join(root,'runtime-python311');
  if(ledger.python_runtime&&ledger.python_runtime.status!=='complete'&&process.argv.includes('--retry-runtime-download')){
    // Explicit owner-requested public-download retry only. The aborted transfer's
    // measured bytes stay charged; never discard them or retry a billed call.
    if(ledger.failed_runtime_downloads?.length)throw Error('RUNTIME_RETRY_LIMIT_REACHED');
    ledger.failed_runtime_downloads=[{...ledger.python_runtime,status:'aborted_timeout',released_unused_reservation:ledger.python_runtime.reserved_bytes-ledger.python_runtime.downloaded_bytes}];
    delete ledger.python_runtime;await writeFile(ledgerFile,JSON.stringify(ledger,null,2));
  }
  if(!ledger.python_runtime){
    const used=ledger.previous_successful_artifact_bytes+ledger.downloaded_bytes+plan.metadata_reserve_bytes+(ledger.checkpoint_reservation?.bytes??0)+(ledger.uncertain_checkpoint_attempt?.bytes??0);
    if(used+artifact.bytes>plan.maximum_download_bytes)throw Error('DOWNLOAD_CAP_REACHED');
    ledger.python_runtime={...artifact,status:'reserved',reserved_bytes:artifact.bytes,downloaded_bytes:0};await writeFile(ledgerFile,JSON.stringify(ledger,null,2));
    const r=await fetch(artifact.url,{signal:AbortSignal.timeout(300000)});if(!r.ok)throw Error('PYTHON_HTTP_'+r.status);
    const chunks=[];try{for await(const chunk of r.body){
      ledger.python_runtime.downloaded_bytes+=chunk.length;ledger.downloaded_bytes+=chunk.length;
      if(ledger.python_runtime.downloaded_bytes>artifact.bytes)throw Error('PYTHON_SIZE_EXCEEDED');chunks.push(chunk);
    }}finally{await writeFile(ledgerFile,JSON.stringify(ledger,null,2));}
    const bytes=Buffer.concat(chunks);if(bytes.length!==artifact.bytes||sha(bytes)!==artifact.sha256)throw Error('PYTHON_INTEGRITY_FAILED');
    await writeFile(archive,bytes,{flag:'wx'});ledger.python_runtime.status='complete';await writeFile(ledgerFile,JSON.stringify(ledger,null,2));
  }
  if(ledger.python_runtime.status!=='complete'||sha(await readFile(archive))!==artifact.sha256)throw Error('PRIOR_RUNTIME_DOWNLOAD_INCOMPLETE_NO_RETRY');
  const listing=await exec('tar',['-tf',archive],{windowsHide:true,maxBuffer:6000000});
  for(const name of listing.stdout.trim().split(/\r?\n/)){const s=name.replaceAll('\\','/');if(!s.startsWith('python/')||s.includes(':')||s.split('/').includes('..'))throw Error('PYTHON_ARCHIVE_PATH_ESCAPE');}
  const details=await exec('tar',['-tvf',archive],{windowsHide:true,maxBuffer:9000000});if(details.stdout.trim().split(/\r?\n/).some(s=>!/^[-d]/.test(s)))throw Error('PYTHON_ARCHIVE_LINK_REFUSED');
  try{await readFile(path.join(runtimeRoot,'python.exe'));}catch(e){if(e.code!=='ENOENT')throw e;await mkdir(runtimeRoot);await exec('tar',['-xf',archive,'-C',runtimeRoot,'--strip-components=1'],{windowsHide:true});}
  const python=path.join(runtimeRoot,'python.exe'),env={...process.env,PYTHONDONTWRITEBYTECODE:'1',PIP_DISABLE_PIP_VERSION_CHECK:'1'};
  const version=await exec(python,['--version'],{windowsHide:true,env});if(!version.stdout.includes('3.11.18'))throw Error('PYTHON_VERSION_MISMATCH');
  const original=path.join(root,'sam-3d-body-'+plan.source_commit),cpuRoot=path.join(root,'cpu-source-v1'),patches=[
    {file:'sam_3d_body/sam_3d_body_estimator.py',hash:'8bfa34316d82eabbe185c1cd64a77c47670785cdb0fa489b1481fb468266a145',cuda:0,transfer:1},
    {file:'sam_3d_body/models/meta_arch/sam3d_body.py',hash:'851b7475f18b56891aa02606e7c0ee9e03120fa208cc85df5127b792e1abfeee',cuda:5,transfer:2}
  ];
  let manifest;try{manifest=JSON.parse(await readFile(path.join(cpuRoot,'local-cpu-patch.json'),'utf8'));}catch(e){if(e.code!=='ENOENT')throw e;}
  if(!manifest){
    const edits=[];for(const patch of patches){const bytes=await readFile(path.join(original,patch.file)),s=bytes.toString('utf8');if(sha(bytes)!==patch.hash||(s.match(/\.cuda\(\)/g)||[]).length!==patch.cuda||(s.match(/recursive_to\(batch(?:_lhand|_rhand)?, "cuda"\)/g)||[]).length!==patch.transfer)throw Error('UPSTREAM_CPU_PATCH_STALE');
      edits.push({...patch,text:s.replaceAll('.cuda()','.to(self.device)').replace(/recursive_to\((batch(?:_lhand|_rhand)?), "cuda"\)/g,'recursive_to($1, self.device)')});}
    await cp(original,cpuRoot,{recursive:true,errorOnExist:true,force:false});
    for(const e of edits)await writeFile(path.join(cpuRoot,e.file),e.text);
    manifest={method:'sam3d-vith-local-cpu-prep-v1',source_commit:plan.source_commit,status:'syntax_checked_inference_unvalidated',python:artifact,patches:edits.map(e=>({file:e.file,original_sha256:e.hash,patched_sha256:sha(e.text)})),required_runtime_settings:{device:'cpu',TRAIN_USE_FP16:false,inference_type:'body',detector:null,segmentor:null,fov_estimator:null},weights_loaded:false,private_images_processed:0,uploads:0,paid_usd:0};
    await writeFile(path.join(cpuRoot,'local-cpu-patch.json'),JSON.stringify(manifest,null,2));
  }
  for(const p of manifest.patches){const filename=path.join(cpuRoot,p.file);if(sha(await readFile(filename))!==p.patched_sha256)throw Error('CPU_SOURCE_CHANGED');await exec(python,['-c','import ast, pathlib, sys; ast.parse(pathlib.Path(sys.argv[1]).read_text(encoding="utf-8"))',filename],{windowsHide:true,env});}
  console.log(JSON.stringify({python:python,version:version.stdout.trim(),cpu_source:cpuRoot,status:manifest.status,downloaded_bytes:artifact.bytes,weights_loaded:false}));
}finally{await lock.close();await unlink(ledgerFile+'.lock');}
