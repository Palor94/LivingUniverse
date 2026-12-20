import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {mkdirSync,readFileSync,writeFileSync,unlinkSync} from 'node:fs';
import {randomInt} from 'node:crypto';
import path from 'node:path';
import {setTimeout as sleep} from 'node:timers/promises';
import {recordedGpu,vast,gpuSshArgs} from '../ops/vast-gpu.mjs';
import {GenerationError} from './image-providers.mjs';
import {adapters,fingerprint,sceneDescription,snapshotGraph} from './gpu-snapshot-graph.mjs';
import {explicitScene,explicitGraph,missingNodeInputs} from './gpu-explicit.mjs';
// Owner 2026-12-03: explicit scenes (sex, undressing, afterwards) use their own graph (gpu-explicit.mjs).
const build=(scene,people,seed)=>scene.kind==='explicit'?explicitGraph(scene,people,seed):snapshotGraph(scene,people,seed);
const EXPLICIT=['sexual_activity','nudity'];

const fail=message=>{throw new GenerationError('GPU_SNAPSHOT',message,409)};
async function power(id,state){
  if(!(await vast('/instances/'+id+'/',{method:'PUT',body:{state}})).success)fail('A szerver állapotváltása nem sikerült.');
}
async function idle(i){
  // Refuse shutdown if another GPU process or training task is present.
  const cmd=`set -e
pids=$(nvidia-smi --query-compute-apps=pid --format=csv,noheader)
for pid in $pids; do ps -p "$pid" -o args= | grep -q 'ComfyUI/main.py' || exit 1; done
if pgrep -f '[t]rain_network.py|[c]ache_latents.py|[r]ender.py' >/dev/null; then exit 1; fi
if pgrep -f '^[^ ]*python[^ ]* .*ComfyUI/main[.]py' >/dev/null; then
  python -c "import json,urllib.request; q=json.load(urllib.request.urlopen('http://127.0.0.1:8188/queue',timeout=4)); assert q['queue_running']==[] and q['queue_pending']==[]"
fi
echo idle`;
  const r=await promisify(execFile)('ssh',[...gpuSshArgs(i),'root@'+i.ssh_host,cmd],{timeout:15000,windowsHide:true});
  return r.stdout.trim().endsWith('idle');
}
async function http(url,body,image=false){
  const r=await fetch(url,{method:body?'POST':'GET',redirect:'error',signal:AbortSignal.timeout(30000),
    ...(body?{headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})});
  if(!r.ok)fail('A ComfyUI nem teljesítette a kérést. Ellenőrizd a feladat állapotát.');
  if(!image)return r.json();
  if(!r.headers.get('content-type')?.startsWith('image/png'))fail('A szerver nem PNG képet adott vissza.');
  const parts=[];let size=0;
  for await(const chunk of r.body){size+=chunk.length;if(size>32000000)fail('Túl nagy kép.');parts.push(chunk)}
  return Buffer.concat(parts);
}
const empty=q=>Array.isArray(q.queue_running)&&Array.isArray(q.queue_pending)&&!q.queue_running.length&&!q.queue_pending.length;
export function gpuSnapshots({gpu,one,root=path.join(process.env.LOCALAPPDATA,'LivingUniverse'),lookup=recordedGpu,
  models=()=>adapters(path.join(root,'lora-models','krea2-identity-v1')),change=power,isIdle=idle,request=http,wait=sleep}){
  const dir=path.join(root,'gpu'),lease=path.join(dir,'snapshot-power.json');
  let busy=false,cleaning=false;
  function owned(){try{return JSON.parse(readFileSync(lease,'utf8')).id}catch(e){if(e.code!=='ENOENT')throw e;return null}}
  async function cleanup(){
    if(busy||cleaning)return;
    cleaning=true;
    try{
      const id=owned();if(!id)return;
      const i=await lookup();if(i.id!==id)return;
      if(i.actual_status==='exited'&&i.intended_status==='stopped'){unlinkSync(lease);return}
      if(i.actual_status!=='running'||i.intended_status!=='running'||!await isIdle(i))return;
      // The SSH idle check also covers failed ComfyUI startup. Never start it just to stop the instance.
      await change(id,'stopped');
    }catch{/* Keep the ownership record and check again, including after desktop restart. */}
    finally{cleaning=false}
  }
  const timer=setInterval(cleanup,60000);timer.unref();
  async function quote(brief,bindings){
    const explicit=EXPLICIT.includes(brief.content_expected);
    if(brief.target!=='scene'||!explicit&&brief.content_expected!=='non_intimate'||brief.composition==='cutout'||bindings.length!==2||!brief.line_id)
      fail('A saját GPU itt két szereplő beszélgetéséhez vagy szexjelenetéhez használható.');
    if(bindings.some((b,i)=>b.character_id!==brief.character_ids?.[i])||new Set(brief.character_ids).size!==2)fail('A szereplők megváltoztak.');
    const available=models(),people=bindings.map(b=>{
      const p=available.get(b.character_id);
      if(!p||p.revision!==b.revision_id)fail('Az egyik szereplő aktuális változatához nincs beállított LoRA.');
      return p;
    });
    const row=one('SELECT l.text,l.speaker,c.slot,x.name FROM active_play_lines l JOIN play_conversations c ON c.id=l.conversation_id LEFT JOIN locations x ON x.id=c.location_id WHERE l.id=? AND c.id=? AND c.rewound_at IS NULL',brief.line_id,brief.conversation_id);
    if(!row)fail('A kiválasztott beszélgetés már nem érhető el.');
    const recent=one('SELECT beat FROM play_line_meta WHERE line_id=?',brief.line_id);
    if(!explicit&&['sex','undress','after'].includes(recent?.beat))fail('Ehhez a jelenethez nem érhető el a ruhás GPU-próba.');
    let body=null;if(explicit)try{body=JSON.parse(one('SELECT memo_json FROM play_conversations WHERE id=?',brief.conversation_id)?.memo_json||'{}').body||null;}catch{}
    const clothes=['palor','character'].map(speaker=>one('SELECT group_concat(text, char(32)) AS words FROM (SELECT text FROM active_play_lines WHERE conversation_id=? AND speaker=? AND rowid<=(SELECT rowid FROM active_play_lines WHERE id=?) ORDER BY rowid DESC LIMIT 3)',brief.conversation_id,speaker,brief.line_id)?.words||'');
    const scene=explicit?explicitScene({body,people,location:row.name||'',slot:row.slot,beat:recent?.beat||''})
      :sceneDescription({location:row.name||'',line:row.text,speaker:row.speaker,slot:row.slot,beat:recent?.beat||'',clothes});
    const i=await lookup(),rate=i.dph_total,up=i.inet_up_cost,down=i.inet_down_cost;
    if(![rate,up,down].every(v=>Number.isFinite(v)&&v>=0)||!rate)fail('Nincs ellenőrizhető díjbecslés.');
    // The explicit picture runs the act and two face passes: a quarter hour instead of ten minutes.
    const minutes=explicit?15:10,estimated_cost_usd=Math.ceil((rate*minutes/60+.032*up+.001*down)*100)/100;
    const data={kind:explicit?'explicit':'clothed',minutes,description:build(scene,people,1)[4].inputs.text,instance:i.id,rate,up,down,estimated_cost_usd,people,scene,line_id:brief.line_id,location_id:brief.location_id,conversation_id:brief.conversation_id};
    return {...data,hash:fingerprint(data)};
  }
  async function prepare(brief,bindings,approval){
    const q=await quote(brief,bindings);
    if(q.hash!==approval)fail('A jelenet vagy a díj megváltozott. Nyisd meg újra a pillanatképet.');
    const graph=build(q.scene,q.people,randomInt(1,2147483640));
    return {provider:'private_gpu',model:'Krea 2 RAW BF16'+(q.kind==='explicit'?' + SNOFS':''),task:q.kind==='explicit'?'explicit_scene':'clothed_conversation',n:1,size:'1536x1024',
      prompt:graph[4].inputs.text,provider_prompt:graph[4].inputs.text,regional_binding:true,identity_guaranteed:false,
      estimated_cost_usd:q.estimated_cost_usd,actual_cost_usd:null,gpu:{...q,graph},play_target:{target:'snapshot',content:brief.content_expected,character_id:brief.character_id,location_id:q.location_id,conversation_id:q.conversation_id}};
  }
  async function validate(m){
    const q=m.gpu,b={...m.play_target,target:'scene',character_ids:m.characters.map(c=>c.character_id),content_expected:m.play_target.content,line_id:q.line_id};
    const current=await quote(b,m.characters);
    if(current.hash!==q.hash||fingerprint(build(current.scene,current.people,q.graph[8].inputs.seed))!==fingerprint(q.graph))
      fail('A jelenet, a modell vagy a díj megváltozott. Készíts új megrendelést.');
  }
  async function generate({manifest:m,onProviderJob}){
    if(busy||cleaning)fail('A saját GPU foglalt.');
    busy=true;
    try{
      await validate(m);
      let i=await lookup();const id=m.gpu.instance;
      if(i.id!==id)fail('Másik szerver van beállítva.');
      if(i.intended_status==='stopped'&&i.actual_status==='exited'){
        if(owned()===id)unlinkSync(lease);
        mkdirSync(dir,{recursive:true});writeFileSync(lease,JSON.stringify({id}),{flag:'wx',mode:0o600});
        await change(id,'running');
      }else if(i.intended_status!=='running')fail('A szerver állapotot vált. Várd meg a befejezést.');
      let url;
      for(let n=0;n<36&&!url;n++){
        i=await lookup();if(i.id!==id)fail('Megváltozott a szerver.');
        if(i.actual_status==='running'&&i.intended_status==='running')try{url=(await gpu.connect()).url}catch{}
        if(!url)await wait(5000);
      }
      if(!url)fail('A szerver nem lett elérhető. Ellenőrizd a Saját GPU lapot.');
      if(!empty(await request(url+'/queue')))fail('Másik feladat fut a szerveren.');
      // The explicit graph needs Impact Pack nodes and three model files: check them before any picture starts.
      if(m.gpu.scene?.kind==='explicit'){const missing=missingNodeInputs(m.gpu.graph,await request(url+'/object_info'));
        if(missing.length)throw new GenerationError('PROVIDER_REJECTED','A szerveren hiányzik az explicit képhez szükséges elem: '+missing.slice(0,4).join(', ')+'. Nem indult képkészítés.',409);}
      await validate(m);
      const ticket=await request(url+'/prompt',{prompt:m.gpu.graph});
      if(!/^[a-f0-9-]{36}$/i.test(ticket.prompt_id))fail('Bizonytalan beküldés. Ellenőrizd a ComfyUI előzményeit.');
      const key=ticket.prompt_id;onProviderJob(key);
      for(let n=0;n<180;n++){
        await wait(3000);
        const item=(await request(url+'/history/'+key))[key];if(!item)continue;
        const images=item.outputs?.['10']?.images;
        if(item.status?.status_str!=='success'||images?.length!==1||images[0].type!=='output')fail('A ComfyUI feladata nem adott egy kész képet.');
        const {filename,subfolder,type}=images[0];
        return {bytes:await request(url+'/view?'+new URLSearchParams({filename,subfolder,type}),null,true),request_id:key};
      }
      fail('A feladat állapota bizonytalan. Ellenőrizd az előzményeket, mielőtt új képet kérsz.');
    }finally{busy=false;void cleanup()}
  }
  return {quote,prepare,validate,generate,cleanup,close:()=>clearInterval(timer)};
}
