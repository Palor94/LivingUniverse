import {categorizeScene} from './scene-catalogue.mjs';
import {seedance,videoModel,videoSettings,motion} from './seedance-provider.mjs';
import {wardrobeBases} from './wardrobe-bases.mjs';
import {promises as fs,readFileSync} from 'node:fs';
import path from 'node:path';
import {randomUUID,createHash} from 'node:crypto';
import {backup,DatabaseSync} from 'node:sqlite';
import {referenceCrop,sameCrop,referenceKey} from './reference-crop.mjs';
import {generationInputs} from './generation-reference-inputs.mjs';
import {ImportError} from './safe-download.mjs';
import {buildProviderPrompt,PROMPT_LIMITS} from './provider-prompt.mjs';
import {visualProfile,visualInstructions} from './visual-profile.mjs';
import {configuredImageProviders,imageProviderSpecs,generateProviderImage,estimateProviderImage,GenerationError} from './image-providers.mjs';

const hash=value=>createHash('sha256').update(value).digest('hex');
// Owner 2026-12-02 (sex positions AI): a stick-figure guide of the two men's body positions, drawn from the
// local position library (skeleton numbers only, no picture of anyone). It is the last context image.
export const guideNote=(index,labels,position)=>`Body positions: image ${index} is a stick-figure guide of the two men's poses`+
  (labels?.filter(Boolean).length?` (blue figure: ${labels[0]||'the first man'}, orange figure: ${labels[1]||'the second man'})`:'')+
  (position?.method==='conversation-staging-v1'
    ?'. Use it for body spacing and posture only. Follow the scene text for hands, contact and gaze.'
    :'. Arrange their bodies, limbs and contact exactly like it, from the camera the scene describes.')+
  ' Do not draw the stick figures, their colours or their white background.';
const digest=value=>hash(JSON.stringify(value));
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const fail=(code,message,status=400)=>{throw new GenerationError(code,message,status);};
const shape=(v,keys)=>{if(!v||typeof v!=='object'||Array.isArray(v)||Object.keys(v).some(k=>!keys.includes(k)))fail('INVALID_ARGUMENT','Unexpected generation fields.');};
const id=v=>{if(typeof v!=='string'||!uuid.test(v))fail('INVALID_ID','Use an existing catalogue UUID.');return v;};

export async function backupBeforeImageGeneration(db,dataDir){
  if(db.prepare("SELECT 1 FROM sqlite_master WHERE name='image_generation_runs'").get()||!db.prepare('SELECT 1 FROM characters LIMIT 1').get())return null;
  const dir=path.join(dataDir,'backups');await fs.mkdir(dir,{recursive:true});const file=path.join(dir,'before-image-generation-'+randomUUID()+'.sqlite');await backup(db,file);
  const copy=new DatabaseSync(file,{readOnly:true});try{if(copy.prepare('PRAGMA integrity_check').get().integrity_check!=='ok'||copy.prepare('PRAGMA foreign_key_check').all().length)fail('BACKUP_FAILED','The generation migration backup could not be verified.',500);}finally{copy.close();}return file;
}

export function installImageGeneration({video=seedance,snapshots=null,db,root,dataDir,one,all,run,transaction,mediaImports,characterPolicy,characterOrigin,writeConfig,config={},isBusy=()=>false,clock=()=>Date.now(),availability,availabilityMany,decodeImage,cropImage,generate=generateProviderImage,estimate=estimateProviderImage,env=process.env,saveRetryMs=[500,1500,3500,10000,20000],retryWait=ms=>new Promise(resolve=>setTimeout(resolve,ms)),resumeDelayMs=5000}){
  db.exec(readFileSync(new URL('./migrations/018-image-generation.up.sql',import.meta.url),'utf8'));
  db.exec(readFileSync(new URL('./migrations/050-generation-output-items.up.sql',import.meta.url),'utf8'));
  db.exec(readFileSync(new URL('./migrations/025-mcp-living-world.up.sql',import.meta.url),'utf8'));
  const active=new Map(),localSaves=new Map();let preparing=false,sessions=null;
  const now=()=>new Date(clock()).toISOString();
  const event=(rid,type,actor='service',detail=null)=>run('INSERT INTO image_generation_events VALUES(?,?,?,?,?,?)',randomUUID(),rid,type,actor,detail,now());
  // A network request interrupted by restart must never trigger a second paid call.
  transaction(()=>{for(const row of all("SELECT id FROM image_generation_runs WHERE status='running'")){run("UPDATE image_generation_runs SET status='uncertain',error_code='PROCESS_INTERRUPTED' WHERE id=?",row.id);event(row.id,'interrupted');}});
  function enabled(){if(writeConfig?.enabled!==true)fail('GENERATION_DISABLED','Generation requires the existing authenticated change service.',403);}
  function capabilities(){enabled();return {enabled:true,providers:Object.values(configuredImageProviders(config,env)),host_image_generation_handoff:'unverified',host_attachment_byte_handoff:'unverified',manual_upload_supported:true,canon_approval_available:false,approval_required:true};}
  function get(rid){enabled();id(rid);const row=one('SELECT * FROM image_generation_runs WHERE id=?',rid);if(!row)fail('NOT_FOUND','Generation run not found.',404);return row;}
  function view(rid){const row=get(rid),output=one('SELECT * FROM image_generation_outputs WHERE run_id=?',rid),items=all('SELECT * FROM image_generation_output_items WHERE run_id=? ORDER BY item_index',rid),portable=item=>({media_id:item.media_id,sha256:item.sha256,size:item.size,receipt:JSON.parse(item.receipt_json),active:!!one('SELECT 1 FROM active_media WHERE id=?',item.media_id)});return {run_id:row.id,status:row.status,...(localSaves.has(rid)?{local_save:{...localSaves.get(rid)}}:{}),manifest:JSON.parse(row.manifest_json),manifest_hash:row.manifest_hash,created_at:row.created_at,expires_at:row.expires_at,approval_url:writeConfig.origin+'/image-generation/'+row.id,approved_by:row.approved_by,approved_at:row.approved_at,error_code:row.error_code,error_detail:row.error_code?one("SELECT detail FROM image_generation_events WHERE run_id=? AND event='attempt_stopped' ORDER BY rowid DESC LIMIT 1",rid)?.detail??null:null,output:output?{media_id:output.media_id,sha256:output.sha256,size:output.size,receipt:JSON.parse(output.receipt_json),active:!!one('SELECT 1 FROM active_media WHERE id=?',output.media_id)}:null,outputs:(items.length?items:output?[output]:[]).map(portable),canon_approved:false,events:all('SELECT event,actor,detail,created_at FROM image_generation_events WHERE run_id=? ORDER BY rowid',rid)};}
  function currentBinding(binding){
    characterPolicy?.assertGeneration(binding.character_id);
    const c=one('SELECT c.id,c.name FROM characters c LEFT JOIN character_ui u ON u.character_id=c.id WHERE c.id=? AND u.merged_into IS NULL',id(binding.character_id));
    const canon=one('SELECT * FROM canon WHERE character_id=? ORDER BY rowid DESC LIMIT 1',binding.character_id);
    if(c&&!canon&&binding.revision_id===null&&!binding.references.length&&binding.sprite_inputs?.length&&binding.sprite_inputs.every(ref=>ref.wardrobe_base||ref.sprite_reference))return {c,canon:{id:null,appearance:'',references_json:'[]'}};
    if(!c||!canon||canon.id!==binding.revision_id)fail('STALE_CANON','An approved character revision changed or is unavailable. Prepare and review a fresh plan.',409);
    let refs;try{refs=JSON.parse(canon.references_json);}catch{fail('CANON_INVALID','Review the approved references locally.',409);}
    for(const selected of binding.references)if(!refs.some(r=>r.media_id===selected.media_id&&(!selected.reference_id||r.reference_id===selected.reference_id)&&r.sha256===selected.sha256&&r.role===selected.role&&sameCrop(r.crop,selected.crop)))fail('STALE_REFERENCE','A selected reference is no longer approved.',409);
    return {c,canon};
  }
  function spriteSource(characterId,ref){
    if(ref.sprite_reference){
      const row=one(`SELECT relative_path,sha256 FROM character_sprites s WHERE id=? AND character_id=? AND outfit=? AND expression=? AND sha256=? AND missing=0
        AND NOT EXISTS(SELECT 1 FROM sprite_rejections r WHERE r.sprite_id=s.id AND r.sha256=s.sha256)`,ref.sprite_id,characterId,ref.outfit,ref.expression,ref.sha256);
      if(!row)fail('STALE_REFERENCE','The character sprite changed or is unavailable.',409);
      return row;
    }
    if(ref.wardrobe_base){
      const selected=wardrobeBases(one,characterId)?.bases.find(s=>s.id===ref.sprite_id&&s.sha256===ref.sha256&&s.outfit===ref.outfit);
      if(!selected)fail('STALE_REFERENCE','A selected wardrobe sprite changed or was rejected.',409);
      return one('SELECT relative_path,sha256 FROM character_sprites WHERE id=?',selected.id);
    }
    if(!characterOrigin?.intimateAllowed(characterId))fail('REFERENCE_UNAVAILABLE','This character has no eligible fictional collection media.',409);
    const sprite=one(`SELECT relative_path,sha256 FROM character_sprites s WHERE id=? AND character_id=? AND outfit=? AND expression='alap' AND missing=0
      AND NOT EXISTS(SELECT 1 FROM sprite_rejections r WHERE r.sprite_id=s.id AND r.sha256=s.sha256)`,ref.sprite_id,characterId,ref.outfit);
    if(!sprite||(ref.sha256&&ref.sha256!==sprite.sha256))fail('STALE_REFERENCE','A source sprite changed or is unavailable.',409);
    return sprite;
  }
  const inputs=generationInputs({root,availability,availabilityMany,decodeImage,cropImage,
    lookup:({character_id,ref})=>ref.sprite_id?spriteSource(character_id,ref):
      one("SELECT relative_path FROM active_media WHERE id=? AND kind='image'",ref.media_id)});
  function confirmedInputs(manifest){
    const items=[];
    if(manifest.provider==='seedance'){
      const f=manifest.first_frame;
      if(!one('SELECT 1 FROM active_play_lines WHERE id=? AND conversation_id=?',f.line_id,manifest.play_target.conversation_id)||
         !one("SELECT 1 FROM image_generation_output_items o JOIN image_generation_runs r ON r.id=o.run_id WHERE r.status='succeeded' AND o.run_id=? AND o.media_id=? AND o.sha256=?",f.run_id,f.media_id,f.sha256))
        fail('STALE_PLAN','A kezdőkép vagy a beszélgetés már nem elérhető.',409);
      items.push({ref:f});
    }
    for(const binding of manifest.characters){
      currentBinding(binding);
      for(const ref of [...binding.references,...(binding.sprite_inputs||[])])
        items.push({character_id:binding.character_id,revision_id:binding.revision_id,ref});
    }
    return items;
  }
  async function validate(manifest,requestKey){
    characterPolicy?.assertPrompt(manifest.prompt);
    if(characterPolicy?.enabled&&manifest.character_policy?.reject_female_characters!==true)fail('CHARACTER_POLICY_CHANGED','Prepare and approve a fresh plan under the current character policy.',409);
    if(manifest.play_target?.outfit==='nude'&&!characterOrigin?.intimateAllowed(manifest.play_target.character_id))fail('REFERENCE_UNAVAILABLE','This character has no eligible fictional collection media.',409);
    const items=confirmedInputs(manifest);
    let guide;
    if(manifest.guide){
      let bytes;
      try{bytes=await fs.readFile(path.join(dataDir,'pose-guides',manifest.guide.sha256+'.png'));}
      catch{fail('GUIDE_UNAVAILABLE','The position guide is missing. Prepare a fresh plan.',409);}
      if(hash(bytes)!==manifest.guide.sha256)fail('GUIDE_CHANGED','The position guide changed. No generation was sent.',409);
      guide={bytes,contentType:'image/png'};
    }
    const references=await inputs.read(items,requestKey);
    // Recheck the approved bindings after file reads and before any upload.
    confirmedInputs(manifest);
    if(guide)references.push(guide);
    return references;
  }
  function bindInputs(args,spriteInputs,wardrobeEdit,localVisuals){
    const seen=new Set();let index=0;
    const bindings=args.characters.map((b,slot)=>{
      shape(b,['character_id','revision_id','reference_ids','sprite_references']);id(b.character_id);
      const extra=b.sprite_references??[];
      if(!Array.isArray(extra)||extra.length>16||extra.length&&(spriteInputs||args.provider!=='sogni'))fail('INVALID_ARGUMENT','Invalid sprite references.');
      const selected=extra.map(s=>{
        shape(s,['sprite_id','sha256','outfit','expression','sprite_reference']);
        if(s.sprite_reference!==true||!/^([a-f0-9]{64})$/.test(s.sha256)||typeof s.expression!=='string'||typeof s.outfit!=='string')fail('INVALID_ARGUMENT','Invalid sprite reference.');
        return {...s,sprite_id:id(s.sprite_id)};
      });
      if(new Set(selected.map(s=>s.sprite_id)).size!==selected.length)fail('INVALID_ARGUMENT','Duplicate sprite reference.');
      if((!wardrobeEdit&&!selected.length)||b.revision_id!==null)id(b.revision_id);
      if(seen.has(b.character_id))fail('INVALID_ARGUMENT','Each character needs one distinct binding.');seen.add(b.character_id);
      // A group record mixes several people's faces; generating "it" would blend identities.
      if(one("SELECT 1 FROM sqlite_master WHERE type='table' AND name='character_groups'")&&one('SELECT 1 FROM character_groups WHERE character_id=?',b.character_id))fail('GROUP_CHARACTER','Groups cannot be used for image generation. Create the individual person as a character first.');
      if(!Array.isArray(b.reference_ids)||(!spriteInputs&&!selected.length&&!b.reference_ids.length)||b.reference_ids.length>16||new Set(b.reference_ids).size!==b.reference_ids.length)fail('INVALID_ARGUMENT','Select 1–16 distinct approved reference IDs for each character.');
      const {c,canon}=currentBinding({...b,references:[],sprite_inputs:selected.length?selected:spriteInputs}),refs=JSON.parse(canon.references_json);
      const sprites=spriteInputs?.map(s=>{
        const ref={sprite_id:id(s.sprite_id),outfit:s.outfit,...(wardrobeEdit?{wardrobe_base:true,sha256:s.sha256}:{})};
        return {...ref,input_index:++index,sha256:spriteSource(c.id,ref).sha256};
      });
      const first=index+b.reference_ids.length;
      const supplemental=selected.map((s,i)=>({...s,input_index:first+i+1}));
      const binding={slot:slot+1,...(supplemental.length?{sprite_inputs:supplemental}:{}),...(sprites?{sprite_inputs:sprites}:{}),character_id:c.id,name:c.name,revision_id:canon.id,appearance:canon.appearance,references:b.reference_ids.map(mid=>{id(mid);const r=refs.find(r=>referenceKey(r)===mid)||((refs.filter(r=>r.media_id===mid).length===1)?refs.find(r=>r.media_id===mid):null);if(!r||!/^[a-f0-9]{64}$/.test(r.sha256)||!['face','body','detail','general'].includes(r.role))fail('REFERENCE_NOT_APPROVED','Use fingerprinted references from the exact approved revision.');return {input_index:++index,media_id:r.media_id,...(r.reference_id?{reference_id:r.reference_id}:{}),role:r.role,sha256:r.sha256,...(r.crop?{crop:referenceCrop(r.crop)}:{})};})};
      // Only the existing local Sogni order screens opt in. General MCP
      // preparation and other providers keep their existing data boundary.
      if(localVisuals&&args.provider==='sogni')binding.visual_profile=visualProfile(one,c.id);
      index+=supplemental.length;
      return binding;
    });
    return {bindings,index};
  }
  // An authorized Play order can overlap local decoding with the scene
  // description. No estimate, upload, run or approval is created here.
  async function prewarm(requestKey,characters){
    if(preparing||active.size||isBusy()||!/^[-A-Za-z0-9_]{8,128}$/.test(requestKey||'')||
       !Array.isArray(characters)||!characters.length||characters.length>5)return;
    const provider=configuredImageProviders(config,env).sogni;
    if(!provider.available||!writeConfig?.enabled||one('SELECT id FROM image_generation_runs WHERE request_key=?',requestKey))return;
    preparing=true;
    try{
      const {bindings,index}=bindInputs({provider:'sogni',characters});
      if(index<=provider.max_references)await inputs.read(confirmedInputs({characters:bindings}),requestKey);
    }catch{
      // The final selection may change. prepare() always validates it afresh.
      inputs.forget(requestKey);
    }finally{preparing=false;}
  }
  async function prepareVideo(requestKey,brief,bindings,frame){
    enabled();
    if(!env.SOGNI_API_KEY||brief.content_expected!=='non_intimate'||brief.composition==='cutout'||bindings.length!==2||!brief.line_id)
      fail('VIDEO_UNAVAILABLE','A Seedance két szereplő ruhás jelenetképéből készít videót.',409);
    if(preparing||active.size||isBusy())fail('BUSY','Másik művelet van folyamatban.',409);
    preparing=true;
    try{
      const characters=bindings.map(({character_id,revision_id},i)=>{
        const b={slot:i+1,character_id,revision_id,references:[]};
        return {...b,name:currentBinding(b).c.name};
      });
      const manifest={schema_version:1,provider:'seedance',model:videoModel,task:'image_to_video',n:1,size:'1280x720',
        settings:videoSettings,audio:false,prompt:motion,provider_prompt:motion,identity_guaranteed:false,actual_cost_usd:null,characters,
        first_frame:{...frame,line_id:brief.line_id},play_target:{target:'snapshot',content:'non_intimate',character_id:brief.character_id,location_id:brief.location_id,conversation_id:brief.conversation_id},
        ...(characterPolicy?.description?{character_policy:characterPolicy.description}:{})};
      await validate(manifest);
      const quote=await video({apiKey:env.SOGNI_API_KEY,timeoutMs:25000});
      manifest.video_quote=quote;manifest.estimated_cost_usd=quote.usd;
      const rid=randomUUID();
      transaction(()=>{run("INSERT INTO image_generation_runs VALUES(?,?,?,?,?,'pending',?,?,NULL,NULL,NULL)",rid,requestKey,digest({requestKey,frame}),JSON.stringify(manifest),digest(manifest),now(),new Date(clock()+300000).toISOString());event(rid,'prepared');});
      return view(rid);
    }finally{preparing=false;}
  }
  async function gpuQuote(brief,bindings){
    if(!snapshots)return null;
    try{
      const q=await snapshots.quote(brief,bindings);
      return {hash:q.hash,kind:q.kind,minutes:q.minutes,rate:q.rate,usd:q.estimated_cost_usd,scene:q.scene,description:q.description};
    }catch(e){return {reason:e instanceof GenerationError?e.message:'A saját GPU vagy a helyi modellcsomag nem érhető el.'};}
  }
  // Only the Play worker can construct this plan. No client-supplied graph or media inputs.
  async function prepareGpu(requestKey,brief,bindings,approval){
    enabled();
    if(!snapshots||preparing||active.size||isBusy())fail('BUSY','A saját GPU most nem elérhető.',409);
    preparing=true;
    try{
      const details=await snapshots.prepare(brief,bindings,approval);
      const characters=bindings.map(({character_id,revision_id},i)=>{
        const b={slot:i+1,character_id,revision_id,references:[]};
        return {...b,name:currentBinding(b).c.name};
      });
      const manifest={schema_version:1,...details,characters,...(characterPolicy?.description?{character_policy:characterPolicy.description}:{})};
      await validate(manifest);
      const rid=randomUUID();
      transaction(()=>{run("INSERT INTO image_generation_runs VALUES(?,?,?,?,?,'pending',?,?,NULL,NULL,NULL)",rid,requestKey,digest({requestKey,approval}),JSON.stringify(manifest),digest(manifest),now(),new Date(clock()+300000).toISOString());event(rid,'prepared');});
      return view(rid);
    }finally{preparing=false;}
  }
  async function prepare(args,spriteInputs=null,resolvedObservationId=null,localVisuals=false){
    enabled();shape(args,['request_key','provider','prompt','characters','size','max_estimated_capacity_units','output_count','play_target','guide']);
    if(args.guide!==undefined){shape(args.guide,['sha256','position','labels']);if(!/^[a-f0-9]{64}$/.test(args.guide.sha256||'')||!args.guide.position||typeof args.guide.position!=='object'||!Array.isArray(args.guide.labels)||args.guide.labels.length!==2||args.guide.labels.some(l=>typeof l!=='string'||l.length>60))fail('INVALID_ARGUMENT','Invalid position guide.');}
    if(args.play_target?.target==='observation'){
      // Only a freshly resolved Play brief can label an order as an
      // observation. The generic generation API supplies no third argument.
      const target=args.play_target;
      shape(target,['target','character_id','observation_id','location_id','content']);
      id(target.character_id);id(target.location_id);
      if(args.provider!=='sogni'||target.content!=='non_intimate'||!resolvedObservationId||target.observation_id!==resolvedObservationId||
         args.characters?.[0]?.character_id!==target.character_id||args.characters.length>2||args.guide||spriteInputs)
        fail('INVALID_ARGUMENT','Invalid observation picture.');
    }else if(args.play_target!==undefined){shape(args.play_target,['target','character_id','location_id','expression','outfit','conversation_id','content','composition']);if(args.play_target.composition!==undefined&&(args.play_target.target!=='snapshot'||!['photo','cutout'].includes(args.play_target.composition)))fail('INVALID_ARGUMENT','Ismeretlen képbeállítás.');if(!['figure','snapshot'].includes(args.play_target.target))fail('INVALID_ARGUMENT','Invalid play target.');for(const key of ['character_id','location_id','conversation_id'])if(args.play_target[key]!=null)id(args.play_target[key]);}
    const count=args.output_count??1;if(!Number.isInteger(count)||count<1||count>(args.provider==='sogni'?4:1))fail('INVALID_ARGUMENT','Choose one to four image outputs.');
    if(args.max_estimated_capacity_units!==undefined&&(args.provider!=='sogni'||typeof args.max_estimated_capacity_units!=='number'||!Number.isFinite(args.max_estimated_capacity_units)||args.max_estimated_capacity_units<=0||args.max_estimated_capacity_units>1e9))fail('INVALID_ARGUMENT','Choose a positive Sogni capacity ceiling.');
    if(typeof args.request_key!=='string'||!/^[A-Za-z0-9_-]{8,128}$/.test(args.request_key))fail('INVALID_ARGUMENT','Reuse an 8–128 character request key.');
    if(!Object.hasOwn(imageProviderSpecs,args.provider))fail('INVALID_PROVIDER','Choose a documented API provider.');
    if(typeof args.prompt!=='string'||!args.prompt.trim()||args.prompt.length>12000)fail('INVALID_ARGUMENT','Use a scene prompt of 1–12000 characters.');
    if(!Array.isArray(args.characters)||!args.characters.length||args.characters.length>5)fail('INVALID_ARGUMENT','Select 1–5 distinct character bindings.');
    const size=args.size??'1024x1024';if(!['1024x1024','1536x1024','1024x1536'].includes(size))fail('INVALID_ARGUMENT','Unsupported output size.');
    characterPolicy?.assertPrompt(args.prompt);
    const wardrobeEdit=Array.isArray(spriteInputs)&&spriteInputs.length>=1&&spriteInputs.length<=2&&spriteInputs.every(s=>s.wardrobe_base&&['shirtless','swimwear','underwear'].includes(s.outfit))&&new Set(spriteInputs.map(s=>s.sprite_id)).size===spriteInputs.length;
    if(wardrobeEdit&&(args.provider!=='sogni'||args.play_target?.target!=='figure'||args.characters.length!==1||args.play_target.character_id!==args.characters[0].character_id||args.characters[0].reference_ids?.length))fail('INVALID_ARGUMENT','Invalid wardrobe sprite binding.');
    if(spriteInputs?.some(s=>s.wardrobe_base)&&!wardrobeEdit)fail('INVALID_ARGUMENT','Invalid wardrobe sprite selection.');
    if(spriteInputs && !wardrobeEdit && !(args.provider==='sogni' && args.play_target?.target==='figure' && args.play_target.outfit==='nude' &&
      args.characters.length===1 && args.play_target.character_id===args.characters[0].character_id &&
      (args.play_target.expression==='kezben'
        ?spriteInputs.length===1 && spriteInputs[0].outfit==='nude'
        :spriteInputs.length===2 && spriteInputs[0].outfit==='shirtless' && spriteInputs[1].outfit==='dressed')))fail('INVALID_ARGUMENT','Invalid sprite edit inputs.');
    const requestHash=digest({...args,size,...(spriteInputs?{spriteInputs}:{})}),prior=one('SELECT * FROM image_generation_runs WHERE request_key=?',args.request_key);
    if(prior){if(prior.request_hash!==requestHash)fail('IDEMPOTENCY_CONFLICT','This request key belongs to another plan.',409);return view(prior.id);}
    if(preparing||active.size||isBusy())fail('BUSY','Another generation or file operation is active. Retry this request key.',409);
    const provider=configuredImageProviders(config,env)[args.provider];if(!provider?.available)fail('PROVIDER_DISABLED','Enable this provider/model and its server-side API key before preparing a paid run.',403);
    if(one("SELECT COUNT(*) n FROM image_generation_runs WHERE status IN ('pending','approved') AND expires_at>?",now()).n>=50)fail('RUN_LIMIT','Too many pending plans.',429);
    preparing=true;
    try{
      const {bindings,index}=bindInputs(args,spriteInputs,wardrobeEdit,localVisuals);
      const guideIndex=args.guide?index+1:null;
      if((guideIndex??index)>provider.max_references)fail('REFERENCE_LIMIT','This provider accepts at most '+provider.max_references+' reference images.');
      const policyPrompt=characterPolicy?.enabled?'Only non-female characters may appear. Do not generate women or female characters.\n':'';
      const scene=[args.prompt,args.guide&&guideNote(guideIndex,args.guide.labels,args.guide.position),visualInstructions(bindings)].filter(Boolean).join('\n');
      const promptLimit=PROMPT_LIMITS[provider.model]||30000,providerPrompt=buildProviderPrompt({policyPrompt,bindings,scene,limit:promptLimit,
        snapshotFaces:localVisuals&&args.provider==='sogni'&&provider.model==='seedream-5-5-uncensored'&&args.play_target?.target==='snapshot'});
      if(!providerPrompt)fail('PROMPT_LIMIT','A jelenet és a szereplők leírása rövidítés után sem fér el '+promptLimit+' karakterben. Rövidítsd a jelenetet vagy válassz kevesebb szereplőt. Képrendelés nem indult.');
      const manifest={schema_version:1,...(args.play_target?{play_target:args.play_target}:{}),...(characterPolicy?.description?{character_policy:characterPolicy.description}:{}),provider:args.provider,model:provider.model,task:'reference_conditioned_edit',prompt:args.prompt,...(args.guide?{guide:{sha256:args.guide.sha256,input_index:guideIndex,position:args.guide.position,labels:args.guide.labels}}:{}),provider_prompt:providerPrompt,characters:bindings,size,n:count,estimated_cost_usd:provider.estimated_cost_usd,actual_cost_usd:null,regional_binding:false,safety_identifier:hash(writeConfig.login),identity_guaranteed:false};
      if(args.provider==='sogni')Object.assign(manifest,{safe_content_filter:false,model_label:provider.model_label,loras:provider.loras,lora_strengths:provider.lora_strengths});
      if(args.provider==='sogni'&&(args.max_estimated_capacity_units||provider.max_estimated_capacity_units))manifest.max_estimated_capacity_units=Math.min(args.max_estimated_capacity_units||Infinity,provider.max_estimated_capacity_units||Infinity);
      if(spriteInputs&&args.play_target.outfit==='nude'||args.play_target?.composition==='cutout'){
        if(provider.model!=='seedream-5-5-uncensored')fail('PROVIDER_CHANGED','Átlátszó alakhoz a Seedream 5.5 Uncensored modell választható.',409);
        manifest.background='transparent';
      }
      await validate(manifest,args.request_key);const rid=randomUUID();
      transaction(()=>{run("INSERT INTO image_generation_runs VALUES(?,?,?,?,?,'pending',?,?,NULL,NULL,NULL)",rid,args.request_key,requestHash,JSON.stringify(manifest),digest(manifest),now(),new Date(clock()+86400000).toISOString());event(rid,'prepared');});return view(rid);
    }finally{preparing=false;}
  }
  async function decide(rid,args,actor){
    shape(args,['decision','manifest_hash','acknowledge_external_upload_and_cost']);const row=get(rid);
    if(args.manifest_hash!==row.manifest_hash)fail('STALE_PLAN','Review this exact generation manifest before deciding.',409);
    if(args.decision==='approve'&&row.status==='approved')return view(rid);
    if(row.status!=='pending')fail('INVALID_STATE','This plan is no longer awaiting a decision.',409);
    if(args.decision==='reject'){inputs.forget(row.request_key);transaction(()=>{run("UPDATE image_generation_runs SET status='rejected' WHERE id=?",rid);event(rid,'rejected',actor);});return view(rid);}
    if(args.decision!=='approve'||args.acknowledge_external_upload_and_cost!==true)fail('APPROVAL_REQUIRED','Explicitly approve sending these references and separate API charges.',403);
    if(Date.parse(row.expires_at)<=clock())fail('PLAN_EXPIRED','Prepare a fresh plan for review.',410);
    if(preparing||active.size||isBusy())fail('BUSY','Wait for the current file operation.',409);
    const manifest=JSON.parse(row.manifest_json);checkEstimate(manifest);await validate(manifest,row.request_key);
    transaction(()=>{if(get(rid).status!=='pending')fail('INVALID_STATE','This plan was already decided.',409);run("UPDATE image_generation_runs SET status='approved',approved_by=?,approved_at=? WHERE id=?",actor,now(),rid);event(rid,'approved_external_upload_and_cost',actor);});return view(rid);
  }
  function checkEstimate(manifest){
    if(manifest.play_target?.target==='observation'&&!manifest.sogni_estimate)
      fail('ESTIMATE_REQUIRED','A megfigyelés képéhez előbb kérj árajánlatot a Sognitól.',409);
    if(!manifest.sogni_estimate)return;
    if(clock()-Date.parse(manifest.sogni_estimate.estimated_at)>300000)fail('ESTIMATE_EXPIRED','The cost estimate expired. Prepare and review a fresh plan.',409);
    if(manifest.sogni_estimate.capacity_units>manifest.max_estimated_capacity_units)fail('COST_LIMIT','The Sogni estimate exceeds the approved capacity ceiling.',409);
  }
  async function estimateRun(rid,args,actor){
    shape(args,['manifest_hash','acknowledge_external_upload']);const row=get(rid);
    if(row.status!=='pending'||row.manifest_hash!==args.manifest_hash)fail('STALE_PLAN','Estimate the exact pending plan.',409);
    if(args.acknowledge_external_upload!==true)fail('APPROVAL_REQUIRED','Explicitly allow sending these references for the non-generating estimate.',403);
    const manifest=JSON.parse(row.manifest_json);if(manifest.provider!=='sogni'||!manifest.max_estimated_capacity_units)fail('INVALID_ARGUMENT','Prepare a Sogni plan with a capacity ceiling.');
    if(preparing||active.size||isBusy())fail('BUSY','Wait for the current operation.',409);preparing=true;
    try{
      const references=await validate(manifest,row.request_key);event(rid,'approved_estimate_upload',actor);
      const result=await estimate({manifest,references,config,env,requestKey:'lu_'+rid,clock});
      if(result.source!=='sogni'||!Number.isFinite(result.capacity_units)||result.capacity_units<=0)fail('ESTIMATE_UNAVAILABLE','The provider estimate is invalid.',502);
      const monetary=value=>typeof value==='number'&&Number.isFinite(value)&&value>=0?value:null;
      Object.assign(manifest,{sogni_estimate:{source:'sogni',capacity_units:result.capacity_units,token_type:['spark','sogni'].includes(result.token_type)?result.token_type:null,spark:monetary(result.spark),usd:monetary(result.usd),estimated_at:now()},estimated_cost_usd:monetary(result.usd)});
      transaction(()=>{if(get(rid).status!=='pending'||get(rid).manifest_hash!==row.manifest_hash)fail('STALE_PLAN','The pending plan changed.',409);run('UPDATE image_generation_runs SET manifest_json=?,manifest_hash=? WHERE id=?',JSON.stringify(manifest),digest(manifest),rid);event(rid,'estimated','service');});return view(rid);
    }finally{preparing=false;}
  }
  async function resultDirectory(){const dir=path.join(dataDir,'generation-results');await fs.mkdir(dir,{recursive:true});const s=await fs.lstat(dir);if(s.isSymbolicLink()||!s.isDirectory()||path.resolve(await fs.realpath(dir)).toLowerCase()!==path.resolve(dir).toLowerCase())fail('UNSAFE_STORAGE','Generation recovery storage must be an ordinary local directory.',409);return dir;}
  async function register(rid,manifest,result,validated){
    const outputs=result.outputs||[result];if(outputs.length!==(manifest.n||1))fail('INVALID_OUTPUT','The provider returned a different number of pictures.');
    for(const [index,output] of outputs.entries()){
      if(one('SELECT 1 FROM image_generation_output_items WHERE run_id=? AND item_index=?',rid,index))continue;
      const prepared=validated[index]??=await mediaImports.prepareGenerated(output.bytes);
      if(prepared.kind!==(manifest.provider==='seedance'?'video':'image'))fail('INVALID_OUTPUT','Unexpected output media type.');
      const {fingerprint}=prepared,existing=one('SELECT id FROM media WHERE id=(SELECT media_id FROM imported_media_blobs WHERE sha256=?)',fingerprint),pending=mediaImports.begin({request_key:'generation_'+rid+(index?'_'+index:''),...(manifest.provider==='seedance'?{character_ids:manifest.characters.map(c=>c.character_id)}:{character_id:manifest.characters[0].character_id}),provenance:{provider:manifest.provider,model:manifest.model,prompt:manifest.prompt,generation_id:rid}});
      const imported=await prepared.receive(pending.import_id,'generated_output_01',{name:'generated-'+rid+'-'+index+'.'+prepared.extension,source:{kind:'api_generation',manifest_hash:get(rid).manifest_hash,provider_request_id:output.request_id||result.request_id,usage:output.usage||result.usage,revised_prompt:output.revised_prompt||result.revised_prompt}}),item=imported.items.find(item=>item.slot_key==='generated_output_01'),receipt=JSON.stringify({import_id:pending.import_id,owned_media:output.owned_media??!existing,provider_request_id:output.request_id||result.request_id,usage:output.usage||result.usage,actual_cost_usd:null});
      transaction(()=>{for(const binding of manifest.characters)run('INSERT OR IGNORE INTO depictions VALUES(?,?)',item.media_id,binding.character_id);
        if(manifest.provider==='sogni'&&['snapshot','observation'].includes(manifest.play_target?.target))
          categorizeScene({one,run},item.media_id,manifest.play_target.location_id,now());
        if(index===0)run('INSERT OR IGNORE INTO image_generation_outputs VALUES(?,?,?,?,?,?)',rid,item.media_id,fingerprint,item.size,receipt,now());run('INSERT INTO image_generation_output_items VALUES(?,?,?,?,?,?,?)',rid,index,item.media_id,fingerprint,item.size,receipt,now());});
    }
    run("UPDATE image_generation_runs SET status='succeeded',error_code=NULL WHERE id=?",rid);event(rid,'registered');
  }
  // Owner 2026-11-30: the local save of a finished picture always happens on its own. It reads
  // only the staged provider result, so a retry never calls or charges the provider again.
  // error_code stays empty while retries are pending; it is set only when they are used up.
  const PERMANENT_SAVE_ERRORS=new Set(['INVALID_OUTPUT','INVALID_MEDIA','MEDIA_LIMIT','UNSAFE_STORAGE',
    'IDEMPOTENCY_CONFLICT','HASH_MISMATCH','TYPE_MISMATCH','STORAGE_CONFLICT','MEDIA_ERASED','MEDIA_HIDDEN',
    'IMPORT_CANCELLED','IMPORT_EXPIRED']);
  // Only application codes reach the status and audit trail, never filesystem
  // paths or a decoder's raw error message.
  const saveError=error=>error instanceof GenerationError||error instanceof ImportError?error.code:'REGISTRATION_FAILED';
  async function saveStaged(rid,manifest,result){
    // Keep a successful decode only for this save. A failed decode is always
    // retried from the staged result, with no external submission.
    const validated=[],progress={attempt:1,max_attempts:saveRetryMs.length+1,last_error:null,retry_at:null};
    localSaves.set(rid,progress);
    try{
      for(let attempt=0;;attempt++){
        try{return await register(rid,manifest,result,validated);}
        catch(error){
          const code=saveError(error);
          if(PERMANENT_SAVE_ERRORS.has(code)||attempt>=saveRetryMs.length)throw error;
          const wait=saveRetryMs[attempt];
          progress.attempt=attempt+2;progress.last_error=code;progress.retry_at=new Date(clock()+wait).toISOString();
          event(rid,'local_save_retry','service',code);
          await retryWait(wait);
          progress.retry_at=null;
        }
      }
    }finally{localSaves.delete(rid);}
  }
  async function saveFromStage(rid){
    const row=get(rid);run('UPDATE image_generation_runs SET error_code=NULL WHERE id=?',rid);
    try{const file=path.join(await resultDirectory(),rid+'.json'),s=await fs.lstat(file);if(s.isSymbolicLink()||s.size>128*1024*1024)fail('UNSAFE_STORAGE','Invalid recovery artifact.',409);const saved=JSON.parse(await fs.readFile(file,'utf8'));await saveStaged(rid,JSON.parse(row.manifest_json),{...saved,bytes:Buffer.from(saved.bytes||saved.outputs?.[0]?.bytes,'base64'),...(saved.outputs?{outputs:saved.outputs.map(output=>({...output,bytes:Buffer.from(output.bytes,'base64')}))}:{})});}
    catch(error){const code=saveError(error);run('UPDATE image_generation_runs SET error_code=? WHERE id=?',code,rid);event(rid,'registration_retry_failed','service',code);}
  }
  // On start: pictures whose local save was cut off (restart, error) are saved one by one.
  async function resumeStaged(){
    for(const row of all("SELECT id FROM image_generation_runs WHERE status='generated'")){
      if(active.has(row.id))continue;
      const task=saveFromStage(row.id).finally(()=>active.delete(row.id));active.set(row.id,task);await task;
    }
  }
  async function perform(rid,manifest,references){
    try{
      const onProviderJob=job=>event(rid,'provider_job_created','service',job);
      const result=manifest.provider==='seedance'?await video({apiKey:env.SOGNI_API_KEY,manifest,bytes:references[0].bytes,onProviderJob}):
        await (manifest.provider==='private_gpu'?snapshots.generate:generate)({manifest,references,config,env,requestKey:'lu_'+rid,onProviderJob,
          ...(manifest.provider==='sogni'?{onProviderSubmit:()=>event(rid,'provider_submitting'),onProviderReady:()=>event(rid,'provider_ready')}:{})});
      for(const output of result.outputs||[result]){if(!Buffer.isBuffer(output.bytes))fail('INVALID_OUTPUT','The provider must return a decoded image.');output.owned_media=!one('SELECT 1 FROM imported_media_blobs WHERE sha256=?',hash(output.bytes));}
      // Persist verified provider bytes before registration. Registration retries never call the provider.
      const dir=await resultDirectory(),file=path.join(dir,rid+'.json');
      const handle=await fs.open(file,'wx',0o600);try{await handle.writeFile(JSON.stringify({...result,bytes:result.outputs?null:result.bytes.toString('base64'),...(result.outputs?{outputs:result.outputs.map(output=>({...output,bytes:output.bytes.toString('base64')}))}:{})}));await handle.sync();}finally{await handle.close();}
      run("UPDATE image_generation_runs SET status='generated' WHERE id=?",rid);event(rid,'provider_result_staged');
      await saveStaged(rid,manifest,result);
    }catch(error){const state=get(rid).status,code=state==='generated'?saveError(error):error instanceof GenerationError?error.code:'REGISTRATION_FAILED';
      run('UPDATE image_generation_runs SET status=?,error_code=? WHERE id=?',state==='generated'?'generated':code==='PROVIDER_REJECTED'?'failed':'uncertain',code,rid);event(rid,'attempt_stopped','service',error instanceof GenerationError&&error.message?(code+' · '+error.message).slice(0,400):code);
    }
  }
  async function execute(rid,sessionId=null){
    const row=get(rid);if(active.has(rid)||['succeeded','running','uncertain','failed','rejected','withdrawn'].includes(row.status))return view(rid);
    if(row.status==='generated'){
      if(active.size||preparing||isBusy())fail('BUSY','Wait for the current operation.',409);
      const task=saveFromStage(rid).finally(()=>active.delete(rid));active.set(rid,task);return view(rid);
    }
    if(!sessionId&&(row.status!=='approved'||!row.approved_by))fail('APPROVAL_REQUIRED','Open the private review page and approve this exact plan first.',403);
    if(sessionId&&!['pending','approved'].includes(row.status))fail('INVALID_STATE','This plan cannot be submitted.',409);
    if(Date.parse(row.expires_at)<=clock())fail('PLAN_EXPIRED','This plan expired. Prepare a fresh plan.',410);
    if(preparing||active.size||isBusy())fail('BUSY','Another generation or file operation is active.',409);
    preparing=true;
    try{const manifest=JSON.parse(row.manifest_json),local=manifest.provider==='private_gpu';
      if(local&&(!snapshots||sessionId))fail('PROVIDER_DISABLED','A saját GPU csak egyedi játékbeli megrendeléshez használható.',409);
      const isVideo=manifest.provider==='seedance';
      if(isVideo&&(sessionId||!env.SOGNI_API_KEY||manifest.model!==videoModel||manifest.prompt!==motion||digest(manifest.settings)!==digest(videoSettings)))fail('PROVIDER_CHANGED','Kérj új Seedance-ajánlatot.',409);
      const provider=local||isVideo?{available:true,model:manifest.model,estimated_cost_usd:manifest.estimated_cost_usd}:configuredImageProviders(config,env)[manifest.provider];
      if(!provider?.available||provider.model!==manifest.model||!manifest.sogni_estimate&&provider.estimated_cost_usd!==manifest.estimated_cost_usd)fail('PROVIDER_CHANGED','Provider configuration changed; prepare a fresh plan for approval.',409);
      checkEstimate(manifest);
      if(provider.max_estimated_capacity_units&&(!manifest.max_estimated_capacity_units||manifest.max_estimated_capacity_units>provider.max_estimated_capacity_units))fail('PROVIDER_CHANGED','The capacity ceiling changed. Prepare a fresh plan.',409);
      if(manifest.provider==='sogni'&&(JSON.stringify(manifest.loras??[])!==JSON.stringify(provider.loras)||JSON.stringify(manifest.lora_strengths??[])!==JSON.stringify(provider.lora_strengths)))fail('PROVIDER_CHANGED','Sogni LoRA settings changed; prepare a fresh plan for approval.',409);
      const references=await validate(manifest,row.request_key);
      inputs.forget(row.request_key);
      if(Date.parse(row.expires_at)<=clock())fail('PLAN_EXPIRED','This plan expired. Prepare a fresh plan.',410);
      checkEstimate(manifest);
      transaction(()=>{const latest=get(rid);if(latest.manifest_hash!==row.manifest_hash||!['pending','approved'].includes(latest.status))fail('INVALID_STATE','Run status changed.',409);if(sessionId){if(!sessions)fail('APPROVAL_REQUIRED','Session approval is unavailable.',403);const actor=sessions.reserve(sessionId,rid,row.manifest_hash);run('UPDATE image_generation_runs SET approved_by=?,approved_at=? WHERE id=?',actor,now(),rid);event(rid,'session_approved',actor,sessionId);}else if(latest.status!=='approved')fail('APPROVAL_REQUIRED','Explicit approval is required.',403);run("UPDATE image_generation_runs SET status='running' WHERE id=?",rid);event(rid,'submitted');});
      const task=perform(rid,manifest,references).finally(()=>active.delete(rid));active.set(rid,task);return view(rid);
    }finally{preparing=false;}
  }
  function withdraw(rid,args,actor){
    shape(args,['manifest_hash']);const row=get(rid);if(row.manifest_hash!==args.manifest_hash)fail('STALE_PLAN','Reload the stored run.',409);if(row.status==='withdrawn')return view(rid);if(row.status!=='succeeded')fail('INVALID_STATE','Only a completed generation can be withdrawn.',409);
    const outputs=all('SELECT * FROM image_generation_output_items WHERE run_id=? ORDER BY item_index',rid);if(!outputs.length)outputs.push(one('SELECT * FROM image_generation_outputs WHERE run_id=?',rid));const ownImports=JSON.stringify(outputs.map(output=>JSON.parse(output.receipt_json).import_id)),targets=[];
    for(const output of outputs){const receipt=JSON.parse(output.receipt_json),media=one('SELECT * FROM media WHERE id=?',output.media_id),shared=one("SELECT 1 FROM media_import_items WHERE media_id=? AND status='committed' AND import_id NOT IN(SELECT value FROM json_each(?))",media.id,ownImports)||one('SELECT 1 FROM image_generation_outputs WHERE media_id=? AND run_id<>?',media.id,rid)||one('SELECT 1 FROM image_generation_output_items WHERE media_id=? AND run_id<>?',media.id,rid),hide=receipt.owned_media&&!shared;
      if(hide&&one("SELECT 1 FROM canon c WHERE c.rowid=(SELECT MAX(c2.rowid) FROM canon c2 WHERE c2.character_id=c.character_id) AND EXISTS(SELECT 1 FROM json_each(c.references_json) WHERE json_extract(value,'$.media_id')=?)",media.id))fail('CANON_REFERENCE_PROTECTED','Retire this approved reference explicitly before withdrawing its media.',409);targets.push({media,hide});}
    transaction(()=>{for(const {media,hide} of targets)if(hide){run('INSERT OR IGNORE INTO media_hidden VALUES(?,?,0,?)',media.id,media.relative_path,now());run('UPDATE characters SET cover_id=NULL WHERE cover_id=?',media.id);}run("UPDATE image_generation_runs SET status='withdrawn' WHERE id=?",rid);event(rid,targets.some(target=>target.hide)?'withdrawn_media_to_catalogue_trash':'withdrawn_shared_media_retained',actor);});return view(rid);
  }
  async function previewReference(rid,cid,mid,referenceId){const manifest=view(rid).manifest,binding=manifest.characters.find(b=>b.character_id===cid),ref=binding?.references.find(r=>r.media_id===mid&&(!referenceId||referenceKey(r)===referenceId))||(!referenceId&&binding?.sprite_inputs?.find(r=>r.sprite_id===mid));if(!ref)fail('NOT_FOUND','Reference not found in this plan.',404);currentBinding(binding);const [input]=await inputs.read([{ref,character_id:cid,revision_id:binding.revision_id}]);currentBinding(binding);if(ref.sprite_id)spriteSource(cid,ref);return {bytes:input.bytes,mimeType:input.contentType,sha256:hash(input.bytes)};}
  function summary(args={}){
    enabled();shape(args,['character_id','limit','offset']);
    const page=(v,f,max)=>{if(v===undefined)return f;if(!Number.isInteger(v)||v<0||v>max)fail('INVALID_ARGUMENT','Pagination is outside the allowed range.');return v;};
    const limit=page(args.limit,20,50),offset=page(args.offset,0,100000);if(!limit)fail('INVALID_ARGUMENT','Limit must be positive.');
    if(args.character_id!==undefined)id(args.character_id);
    const rows=all('SELECT id,status,manifest_json,created_at,error_code FROM image_generation_runs ORDER BY rowid DESC');
    const matched=[];for(const row of rows){const manifest=JSON.parse(row.manifest_json);if(args.character_id&&!(manifest.characters||[]).some(c=>c.character_id===args.character_id))continue;matched.push({row,manifest});}
    const by_status={};let estimated=0,actual=0,estimated_known=0,actual_known=0;
    for(const {row,manifest} of matched){by_status[row.status]=(by_status[row.status]||0)+1;if(typeof manifest.estimated_cost_usd==='number'){estimated+=manifest.estimated_cost_usd;estimated_known++;}const output=one('SELECT receipt_json FROM image_generation_outputs WHERE run_id=?',row.id);if(output){const receipt=JSON.parse(output.receipt_json);if(typeof receipt.actual_cost_usd==='number'){actual+=receipt.actual_cost_usd;actual_known++;}else if(typeof manifest.actual_cost_usd==='number'){actual+=manifest.actual_cost_usd;actual_known++;}}}
    const pageRows=matched.slice(offset,offset+limit).map(({row,manifest})=>{const output=one('SELECT media_id,sha256,size,receipt_json,created_at FROM image_generation_outputs WHERE run_id=?',row.id);return {run_id:row.id,status:row.status,created_at:row.created_at,error_code:row.error_code,provider:manifest.provider||null,model:manifest.model||null,estimated_cost_usd:typeof manifest.estimated_cost_usd==='number'?manifest.estimated_cost_usd:null,characters:(manifest.characters||[]).map(c=>({character_id:c.character_id,revision_id:c.revision_id})),output:output?{media_id:output.media_id,sha256:output.sha256,size:output.size,created_at:output.created_at,actual_cost_usd:JSON.parse(output.receipt_json).actual_cost_usd??null}:null};});
    return {total_runs:matched.length,by_status,estimated_cost_usd_total:estimated,estimated_cost_runs:estimated_known,actual_cost_usd_total:actual,actual_cost_runs:actual_known,currency:'USD',canon_approved:false,paid_calls_made:false,runs:pageRows,next_offset:matched.length>offset+limit?offset+limit:null};
  }
  function feedback(args){
    enabled();shape(args,['request_key','media_id','character_id','run_id','decision','rating','face_verdict','body_verdict','notes']);
    const requestKey=typeof args.request_key==='string'?args.request_key:'';if(!/^[A-Za-z0-9_-]{8,128}$/.test(requestKey))fail('INVALID_ARGUMENT','Use an 8–128 character idempotency key for this intent.');
    const mediaId=id(args.media_id),characterId=id(args.character_id);if(!['approved','rejected','unreviewed'].includes(args.decision))fail('INVALID_ARGUMENT','Choose approved, rejected, or unreviewed.');
    const rating=args.rating===undefined||args.rating===null?null:args.rating;if(rating!==null&&(!Number.isInteger(rating)||rating<1||rating>5))fail('INVALID_ARGUMENT','Rating must be 1–5 or null.');
    const face=args.face_verdict??'unknown',body=args.body_verdict??'unknown';if(!['unknown','matches','mismatch','uncertain'].includes(face)||!['unknown','matches','mismatch','uncertain'].includes(body))fail('INVALID_ARGUMENT','Invalid face or body verdict.');
    const notes=typeof args.notes==='string'?args.notes:'';if(notes.length>5000)fail('INVALID_ARGUMENT','Keep feedback under 5,000 characters.');
    if(args.run_id!==undefined)id(args.run_id);
    const requestHash=digest({operation:'feedback',args});
    const duplicate=one('SELECT * FROM generation_feedback WHERE request_key=?',requestKey);if(duplicate){if(duplicate.request_hash!==requestHash)fail('IDEMPOTENCY_CONFLICT','This request key already belongs to different feedback.',409);return viewFeedback(duplicate);}
    if(!one('SELECT 1 FROM active_media WHERE id=?',mediaId)||!one('SELECT 1 FROM depictions WHERE media_id=? AND character_id=?',mediaId,characterId))fail('MEDIA_NOT_ASSIGNED','Feedback requires active media assigned to the character.',409);
    if(args.run_id&&!one('SELECT 1 FROM image_generation_outputs WHERE run_id=? AND media_id=? UNION SELECT 1 FROM image_generation_output_items WHERE run_id=? AND media_id=?',args.run_id,mediaId,args.run_id,mediaId))fail('RUN_MISMATCH','run_id must match the feedback media output.',409);
    if(characterPolicy)characterPolicy.assertGeneration(characterId);
    return transaction(()=>{
      const existing=one('SELECT * FROM generation_feedback WHERE request_key=?',requestKey);if(existing){if(existing.request_hash!==requestHash)fail('IDEMPOTENCY_CONFLICT','This request key already belongs to different feedback.',409);return viewFeedback(existing);}
      const fid=randomUUID(),created=now();
      run('INSERT INTO generation_feedback VALUES(?,?,?,?,?,?,?,?,?,?,?,?)',fid,requestKey,requestHash,mediaId,characterId,args.run_id??null,args.decision,rating,face,body,notes,created);
      run('INSERT INTO reviews VALUES(?,?,?,?,?,?,?)',randomUUID(),mediaId,characterId,args.decision,rating,notes,created);
      return viewFeedback(one('SELECT * FROM generation_feedback WHERE id=?',fid));
    });
  }
  function viewFeedback(row){return {feedback_id:row.id,request_key:row.request_key,media_id:row.media_id,character_id:row.character_id,run_id:row.run_id,decision:row.decision,rating:row.rating,face_verdict:row.face_verdict,body_verdict:row.body_verdict,notes:row.notes,created_at:row.created_at,canon_changed:false,message:'Feedback saved. Canon and approved references were not changed.'};}
  // A little after start (the app finishes loading first); a closed database just ends it.
  if(Number.isFinite(resumeDelayMs)){const timer=setTimeout(()=>{resumeStaged().catch(()=>{});},resumeDelayMs);timer.unref?.();}
  return {prewarm,prepareVideo,videoEnabled:!!env.SOGNI_API_KEY,gpuQuote,prepareGpu,capabilities,summary,feedback,prepare,view,decide,estimateRun,execute,withdraw,previewReference,resumeStaged,setSessions:value=>{sessions=value;},isBusy:()=>preparing||active.size>0,settle:()=>Promise.allSettled([...active.values()])};
}
