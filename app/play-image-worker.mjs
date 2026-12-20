import {poseMeasures} from './pose-measures.mjs';
import {randomBytes,timingSafeEqual} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
import {GenerationError} from './image-providers.mjs';
import {limitedVisibility} from './anatomy-check.mjs';
import {cutoutPrompt} from './figure-prompts.mjs';
import {spriteReferences,spriteBinding} from './sprite-references.mjs';
import {referenceKey} from './reference-crop.mjs';
import {readLineFrame} from './play/line-frames.mjs';
import {frameKey} from './play/snapshot-match.mjs';
import {visualProfile} from './visual-profile.mjs';
import {referenceHistory} from './reference-history.mjs';
import {snapshotSprite} from './play/snapshot-staging.mjs';
import {choosePortraitPack,cropped,soloReference,preferUnshared} from './play/portrait-index.mjs';

// A finite executor over the existing needs -> brief -> job -> place pipeline.
// It never estimates/uploads, grants a session or resumes work on its own.
export function installPlayImageWorker({one,all,run,imageGeneration,assetGeneration=null,sessions,playAssets,playMode,origin,palor,identity,identityQuality=null,anatomy=null,repair=null,poseGuides=null,sceneReview=null,portraitIndex=null}){
  const csrf=randomBytes(32).toString('hex'),prefix='play-image-order:',active=new Map();
  const fail=(code,message,status=409)=>{throw new GenerationError(code,message,status);};
  const shape=(args,keys)=>{if(!args||typeof args!=='object'||Array.isArray(args)||Object.keys(args).some(key=>!keys.includes(key)))fail('INVALID_ARGUMENT','Invalid picture order fields.',400);};
  const save=value=>run('INSERT INTO application_settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value',prefix+value.run_id,JSON.stringify(value));
  async function checkFigure(cid,mid){
    const check=await identity.checkGenerated(cid,mid);
    const review=await identityQuality?.figureReview(cid,mid);
    if(!review)return check;
    return {...check,review_id:review.id,human_face:review.face_verdict,body_verdict:review.body_verdict};
  }
  const faceAllowed=check=>check.face_verdict==='matches'&&check.human_face!=='mismatch';
  const autoAllowed=check=>faceAllowed(check)&&check.human_face==='match'&&check.body_verdict==='match'&&!!check.review_id;
  const get=rid=>{const row=one('SELECT value FROM application_settings WHERE key=?',prefix+rid);if(!row)fail('NOT_FOUND','Picture order not found.',404);return JSON.parse(row.value);};
  // Owner 2026-12-01: an uncropped approved reference that shows several people does not say whose
  // face or body it is. Prefer one that is cropped or shows exactly one face in the local face scan;
  // otherwise keep the first, as before. Only the choice among approved references changes, never canon.
  const solo=ref=>soloReference(one,ref);
  const pickReference=(refs,role)=>refs.find(ref=>ref.role===role&&solo(ref))||refs.find(ref=>ref.role===role);
  function bindings(ids,intimate,limit,outfit,{observation=false,pools,frame,snapshotContent,identityOnly,omitDressed,guidance}={}){
    if(ids.length>limit)fail('REFERENCE_LIMIT','A kiválasztott modell '+limit+' referenciát fogad, a képen '+ids.length+' külön szereplő van.');
    const candidates=ids.map(cid=>{
      const canon=one('SELECT id FROM canon WHERE character_id=? ORDER BY rowid DESC LIMIT 1',cid);
      let refs=intimate?origin.allowedReferences(cid):origin.everydayReferences(cid);
      // Watching is a dressed scene. Never substitute an intimate sprite or
      // use an uncropped reference that is also assigned to someone else.
      if(observation)refs=refs.filter(ref=>!one("SELECT 1 FROM play_content WHERE media_id=? AND level IN ('nudity','sexual_activity')",ref.media_id)&&
        (cropped(ref)||!one('SELECT 1 FROM depictions WHERE media_id=? AND character_id<>?',ref.media_id,cid)));
      // One visible face does not identify a second person's body. If the
      // same role has an unshared input, omit the shared whole frame from
      // both the default pack and the historical alternatives.
      let shared;
      if(snapshotContent&&one("SELECT 1 FROM sqlite_master WHERE name='depictions'")){
        shared=new Set(refs.filter(r=>!cropped(r)&&one('SELECT 1 FROM depictions WHERE media_id=? AND character_id<>?',r.media_id,cid)));
        refs=preferUnshared(refs,shared);
      }
      const pool=spriteReferences(all,cid);
      pools.set(cid,[...refs,...pool]);
      let sprite=snapshotContent?snapshotSprite(pool,frame,cid,snapshotContent):
        observation?pool.find(s=>s.outfit==='dressed'):pool.find(s=>s.outfit===outfit)||pool[0];
      if(sprite?.outfit==='dressed'&&omitDressed?.includes(cid))sprite=null;
      let face=pickReference(refs,'face'),body=pickReference(refs,'body');
      if(snapshotContent){
        const pack=choosePortraitPack({cid,revision:canon?.id??null,entries:portraitIndex,refs,face,body,sprite,pool,shared});
        ({face,body,sprite}=pack);
        guidance?.set(cid,pack.guidance);
      }
      const primary=face||body||pickReference(refs,'general')||pickReference(refs,'detail');
      if(snapshotContent&&!primary&&!sprite){
        sprite=pool.find(s=>s.outfit==='dressed'&&s.expression==='alap');
        if(sprite)identityOnly?.add(cid);
      }
      if(!primary&&!sprite)fail('REFERENCE_NOT_APPROVED','Every pictured character needs eligible approved references.');
      return {character_id:cid,revision_id:canon?.id??null,reference_ids:primary?[referenceKey(primary)]:[],sprite,extra:body&&referenceKey(body)!==referenceKey(primary)?referenceKey(body):null};
    });
    let slots=limit-ids.length;
    for(const b of candidates)if(b.extra&&slots>0){b.reference_ids.push(b.extra);slots--;}
    return candidates.map(({extra,sprite,...b})=>{
      if(sprite&&(!b.reference_ids.length||slots>0)){
        if(b.reference_ids.length)slots--;
        b.sprite_references=[spriteBinding(sprite)];
      }else if(sprite&&guidance?.has(b.character_id)){
        const g=guidance.get(b.character_id);
        g.sprite='none';
        delete g.figure_change;
        if(g.reason==='portrait'){g.state='single';g.reason='single';}
      }
      return b;
    });
  }
  // describe: only prepare() asks Grok for the scene description (owner 2026-11-30); the panel's
  // preview does not, so opening the panel costs nothing.
  async function context(args,{describe=false,selectionOnly=false,requestKey}={}){
    const observation=args?.target==='observation';
    let frame,omitDressed;
    shape(args,observation?['target','character_id','observation_id']:['target','character_id','location_id','expression','outfit','conversation_id','time_of_day','line_id','composition']);let brief,participants;
    const provider=args.target==='background'?null:imageGeneration.capabilities().providers.find(p=>p.provider==='sogni');
    const limit=provider?.max_references??16;
    if(args.composition!==undefined&&(args.target!=='snapshot'||!['photo','cutout'].includes(args.composition)))fail('INVALID_ARGUMENT','Ismeretlen képbeállítás.',400);
    if(args.composition==='cutout'&&provider?.model&&provider.model!=='seedream-5-5-uncensored')fail('INVALID_ARGUMENT','Átlátszó alakhoz a Seedream 5.5 Uncensored modell választható.');
    if(args.line_id!==undefined&&(args.target!=='snapshot'||typeof args.line_id!=='string'))fail('INVALID_ARGUMENT','Only a talk snapshot can picture a chosen line.',400);
    if(args.target==='background'){
      if(!assetGeneration)fail('PROVIDER_DISABLED','Background generation is unavailable.');
      const {csrf:unused,...details}=await assetGeneration.context('background',args.location_id,args.time_of_day);brief=await playAssets.brief(args);return {csrf,args,brief,runs:[],characters:[],provider:details.provider};
    }else if(observation){
      // Resolve the same moment again on Make. No caller-supplied prompt,
      // guest, location or conversation can be added to this picture.
      const {character_id,observation_id}=args;
      if(typeof character_id!=='string'||!character_id||typeof observation_id!=='string'||!/^[a-f0-9]{64}$/.test(observation_id))
        fail('INVALID_ARGUMENT','Válassz ki egy megfigyelést.',400);
      brief=await playMode.observationBrief({character_id,observation_id});
      participants=brief?.character_ids;
      if(brief?.target!=='observation'||brief.character_id!==character_id||brief.observation_id!==observation_id||
          brief.content_expected!=='non_intimate'||!Array.isArray(participants)||participants[0]!==character_id||
          participants.length>2||participants.includes(palor()?.id)||new Set(participants).size!==participants.length)
        fail('SCENE_UNAVAILABLE','A megfigyelt jelenet már nem érhető el.');
    }else if(args.target==='snapshot'){
      // Owner 2026-11-30: a closed (not rewound) face-to-face talk can be pictured too.
      const conv=one("SELECT * FROM play_conversations WHERE id=? AND character_id=? AND channel='in_person' AND rewound_at IS NULL",args.conversation_id||'',args.character_id||'');
      if(!conv)fail('SCENE_UNAVAILABLE','A kiválasztott személyes beszélgetés nem érhető el.');
      const player=palor(),pid=player?.id;
      let ids=[args.character_id];
      if(conv.mode==='group'){try{ids=JSON.parse(conv.participants_json);}catch{ids=null;}}
      if(!pid||!Array.isArray(ids)||ids.length<(conv.mode==='group'?2:1)||ids.length>4||!ids.includes(args.character_id)||ids.includes(pid)||new Set(ids).size!==ids.length)fail('SCENE_UNAVAILABLE','A beszélgetés szereplőlistája hiányos.');
      const latest=one('SELECT id FROM active_play_lines WHERE conversation_id=? ORDER BY rowid DESC LIMIT 1',conv.id)?.id;
      const anchor=args.line_id||latest||null;
      if(args.line_id&&!one('SELECT 1 FROM active_play_lines WHERE conversation_id=? AND id=?',conv.id,args.line_id))fail('SCENE_UNAVAILABLE','Ez a megszólalás nem tartozik a beszélgetéshez.');
      frame=readLineFrame(one,anchor);
      if(conv.location_id!==args.location_id&&!(frame&&frame.location_id===args.location_id))fail('SCENE_UNAVAILABLE','A képet a kiválasztott személyes beszélgetés helyszínén lehet megrendelni.');
      if(frame){
        if(frame.palor_id!==pid||!Array.isArray(frame.members)||!frame.members.length||!frame.members.every(id=>ids.includes(id))||new Set(frame.members).size!==frame.members.length)fail('SCENE_UNAVAILABLE','A mentett résztvevők nem egyeznek a beszélgetéssel.');
        ids=frame.members;
      }
      participants=[pid,...ids];
      if(participants.length>limit)fail('REFERENCE_LIMIT','A modell '+limit+' szereplő referenciájához ad helyet, a jelenetben '+participants.length+' férfi szerepel.');
      // Only after the scene has passed validation. A two-person guide uses
      // at most one extra slot. Leave tight budgets and owner choices to the
      // final selection. The local cache is revalidated by prepare().
      let warming,scene;
      const onDescribe=content=>{
        if(!requestKey||!imageGeneration.prewarm||limit<participants.length*3+(participants.length===2?1:0))return;
        const refs=bindings(participants,content!=='non_intimate',limit,null,{pools:new Map(),frame,snapshotContent:content});
        warming=imageGeneration.prewarm(requestKey,refs);
      };
      try{
        scene=(await playMode.prompts({...args,...(anchor?{line_id:anchor}:{}),describe_talk:describe,...(describe&&requestKey?{onDescribe}:{})})).scene;
      }finally{if(warming)await warming;}
      omitDressed=scene.omit_dressed;
      const content=scene.content_expected??(/intimate, consensual/.test(scene.prompt)?'sexual_activity':/flirty/.test(scene.prompt)?'nudity':'non_intimate');
      brief={target:'scene',character_id:scene.capture?.character_id||args.character_id,character_ids:participants,conversation_id:conv.id,location_id:frame?frame.location_id:args.location_id,...(args.composition?{composition:args.composition}:{}),prompt:args.composition==='cutout'?cutoutPrompt(scene.prompt):scene.prompt,content_expected:content,...(anchor?{line_id:anchor}:{}),...(!describe&&scene.capture?{capture:scene.capture}:{})};
      if(anchor)brief.snapshot_origin={ordered_current:anchor===latest,...(frame?{frame_key:frameKey(frame)}:{})};
      if(describe&&poseGuides&&participants.length===2&&limit>participants.length&&(frame||anchor===latest)&&!frame?.partial&&!frame?.guests?.length){
        let body;try{body=frame?frame.body:JSON.parse(conv.memo_json||'{}').body;}catch{}
        if(frame?.spatial)body={...body,spatial:frame.spatial};
        const canGuide=content==='sexual_activity'||(body?.template||limit>participants.length*2)&&!(body?.acts||[]).some(a=>['behatol','szop'].includes(a.act));
        if(body&&!body.owner?.text&&canGuide){
          const partner=one('SELECT name FROM characters WHERE id=?',brief.character_id)?.name||'';
          const guide=await poseGuides.guide(body,{[pid]:player.name||'Palor',[brief.character_id]:partner},Object.fromEntries(participants.map(id=>[id,poseMeasures(one,id)])));
          if(guide)brief.guide=guide;
        }
      }
    }else if(args.target==='figure'){
      const {conversation_id,...target}=args;brief=await playAssets.brief(target,{sogni:true});participants=[args.character_id];
    }else fail('INVALID_ARGUMENT','Choose a figure or conversation snapshot.',400);
    const runs=all(`SELECT value FROM application_settings WHERE key LIKE ?
      AND json_extract(value,'$.request.character_id')=? AND json_extract(value,'$.request.target')=?
      AND COALESCE(json_extract(value,'$.request.conversation_id'),'')=?
      AND COALESCE(json_extract(value,'$.request.observation_id'),'')=?
      AND COALESCE(json_extract(value,'$.brief.line_id'),'')=?
      AND COALESCE(json_extract(value,'$.request.expression'),'alap')=?
      AND COALESCE(json_extract(value,'$.request.composition'),'photo')=? AND COALESCE(json_extract(value,'$.request.outfit'),'dressed')=?
      ORDER BY rowid DESC LIMIT 10`,prefix+'%',args.character_id,args.target,args.conversation_id||'',args.observation_id||'',brief.line_id||'',args.expression||'alap',args.composition||'photo',args.outfit||'dressed')
      .map(row=>{const order=JSON.parse(row.value);return {run_id:order.run_id,status:order.status,created_at:order.created_at};});
    let characters;
    const pools=new Map(),identityOnly=new Set(),guidance=new Map();
    if(brief.sprite_inputs){
      const revision=one('SELECT id FROM canon WHERE character_id=? ORDER BY rowid DESC LIMIT 1',brief.character_id);
      if(!revision&&!brief.sprite_inputs.every(ref=>ref.wardrobe_base))fail('STALE_CANON','Missing character revision.');
      characters=[{character_id:brief.character_id,revision_id:revision?.id??null,reference_ids:[]}];
    }else characters=bindings(participants,brief.content_expected!=='non_intimate',limit-(brief.guide?1:0),brief.outfit,
      {observation,pools,frame,identityOnly,omitDressed,guidance,snapshotContent:args.target==='snapshot'?brief.content_expected:null});
    for(const id of identityOnly){
      brief.prompt+='\nSlot '+(participants.indexOf(id)+1)+' — use the dressed figure for identity only. Follow the scene for clothing, posture and expression.';
    }
    // Keep visual metadata in the local preview. Only verified bindings are
    // passed to generation, which builds its own frozen facts at preparation.
    const visual_inputs=!one("SELECT 1 FROM sqlite_master WHERE name='characters'")?[]:characters.map(b=>{
      const {character_id:cid,revision_id}=b,pool=pools.get(cid)||[];
      const ids=[...b.reference_ids,...(b.sprite_references||[]).map(s=>'sprite:'+s.sprite_id+':'+s.sha256)];
      const selected=ids.map(id=>pool.find(r=>referenceKey(r)===id));
      const history=pool.length?referenceHistory(one,all,cid,revision_id,provider,pool):[];
      const track=history.find(h=>isDeepStrictEqual(h.ids,ids));
      // Retain every existing role, wardrobe and per-person image budget.
      // Smooth small samples. A single lucky result must not displace a
      // consistently strong pack. A suggestion still requires owner opt-in.
      const reliability=h=>(h.both+1)/(h.outputs+2);
      const better=history.filter(h=>h.both&&(!track||h.both/h.outputs>track.both/track.outputs&&reliability(h)>reliability(track))&&
        h.ids.length===ids.length&&h.ids.every((id,i)=>{
          if(i>=b.reference_ids.length)return ids[i]===id;
          const ref=pool.find(r=>referenceKey(r)===id);
          return ref&&ref.role===selected[i]?.role&&(ids[i]===id||!solo(selected[i])||solo(ref));
        })).sort((a,b)=>reliability(b)-reliability(a))[0];
      const refs=list=>list.filter(Boolean).filter(r=>!r.sprite_id).map(({reference_id,media_id,role,crop})=>({reference_id,media_id,role,crop}));
      return {character_id:cid,revision_id,name:one('SELECT name FROM characters WHERE id=?',cid)?.name,
        ...(identityOnly.has(cid)?{identity_only:true}:{}),
        ...(guidance.has(cid)?{face_guidance:guidance.get(cid)}:{}),
        visual_profile:visualProfile(one,cid),references:refs(selected),track,
        ...(better?{alternative:{...better,references:refs(better.ids.map(id=>pool.find(r=>referenceKey(r)===id)))}}:{})};
    });
    if(selectionOnly)return {visual_inputs,characters};
    const gpu=args.target==='snapshot'&&!describe?await imageGeneration.gpuQuote?.(brief,characters):null;
    let video=null;
    if(args.target==='snapshot'&&!describe&&imageGeneration.prepareVideo){
      const eligible=brief.content_expected==='non_intimate'&&brief.composition!=='cutout'&&characters.length===2&&!!brief.line_id;
      const frames=[];
      if(eligible)for(const r of runs){
        const order=get(r.run_id);
        if(order.status!=='placed'||order.brief.content_expected!=='non_intimate'||order.brief.composition==='cutout'||order.request.video_frame||!isDeepStrictEqual(order.brief.character_ids,brief.character_ids))continue;
        const output=imageGeneration.view(r.run_id).outputs[order.selected?.index];
        if(output?.active)frames.push({run_id:r.run_id,media_id:output.media_id,sha256:output.sha256});
      }
      video={frames,reason:!imageGeneration.videoEnabled?'A Sogni-kapcsolat nincs beállítva.':!eligible?'A videóhoz két szereplő ruhás jelenete és egy kiválasztott megszólalás szükséges.':!frames.length?'Először készíts és helyezz el egy ruhás állóképet ennél a megszólalásnál, majd nyisd meg újra a Pillanatképet.':null};
    }
    return {csrf,args,brief,runs,characters,visual_inputs,provider,...(gpu?{gpu}:{}),...(video?{video}:{})};
  }
  const preparing=new Map(),placing=new Map(),finishing=new Map(),listeners=new Map();
  let lastRequestTime=0;
  const finished=order=>order.status==='placed'||order.status==='catalogued';
  async function prepare(args){
    const key=args?.request_key,entry=preparing.get(key);
    if(entry){
      if(!isDeepStrictEqual(entry.args,args))fail('IDEMPOTENCY_CONFLICT','This request key belongs to a different picture order.');
      return entry.promise;
    }
    const promise=prepareOrder(args);preparing.set(key,{args,promise});
    try{return await promise;}finally{preparing.delete(key);}
  }
  async function prepareOrder(args){shape(args,['request_key','target','character_id','location_id','expression','outfit','conversation_id','time_of_day','line_id','composition','output_count','max_estimated_capacity_units','gpu_quote','video_frame','observation_id','reference_choices']);const {request_key,output_count,max_estimated_capacity_units,gpu_quote,video_frame,reference_choices,...target}=args;
    if(reference_choices!==undefined&&(gpu_quote!==undefined||video_frame!==undefined||target.target==='background'||!Array.isArray(reference_choices)||reference_choices.length>5))fail('INVALID_ARGUMENT','Érvénytelen referenciaválasztás.',400);
    // Order by the user's click, not by the duration of a scene description.
    const requested_at=lastRequestTime=Math.max(Date.now(),lastRequestTime+1);
    const local=gpu_quote!==undefined;
    if(local&&(target.target!=='snapshot'||output_count!==1||typeof gpu_quote!=='string'||!/^[a-f0-9]{64}$/.test(gpu_quote)))fail('INVALID_ARGUMENT','Érvénytelen GPU-rendelés.',400);
    if(typeof request_key!=='string'||!/^[A-Za-z0-9_-]{8,128}$/.test(request_key))fail('INVALID_ARGUMENT','Reuse an 8–128 character request key.',400);
    const minCount=target.target==='background'?2:1;
    const count=output_count??minCount;
    if(!Number.isInteger(count)||count<minCount||count>4)fail('INVALID_ARGUMENT','Choose the variation count and a positive capacity ceiling.',400);
    if((max_estimated_capacity_units!==undefined||target.target==='background')&&(!Number.isFinite(max_estimated_capacity_units)||max_estimated_capacity_units<=0||max_estimated_capacity_units>1e9))fail('INVALID_ARGUMENT','Choose a positive Sogni capacity ceiling.',400);
    const saved=one("SELECT value FROM application_settings WHERE key LIKE ? AND json_extract(value,'$.request.request_key')=? LIMIT 1",prefix+'%',request_key);
    const previous=saved?JSON.parse(saved.value):null;
    if(previous){if(!isDeepStrictEqual(previous.request,args))fail('IDEMPOTENCY_CONFLICT','This request key belongs to a different picture order.');return view(previous.run_id);}
    const prior=one('SELECT id FROM image_generation_runs WHERE request_key=?',request_key);
    if(prior){const order=get(prior.id);if(!isDeepStrictEqual(order.request,args))fail('IDEMPOTENCY_CONFLICT','This request key belongs to a different picture order.');return view(prior.id);}
    if(video_frame!==undefined){
      if(local||target.target!=='snapshot'||count!==1||typeof video_frame!=='string')fail('INVALID_ARGUMENT','Érvénytelen videórendelés.',400);
      const selected=await context(target),frame=selected.video?.frames.find(f=>f.run_id===video_frame);
      if(!frame||selected.video.reason)fail('STALE_PLAN','Válassz elérhető kezdőképet.');
      const plan=await imageGeneration.prepareVideo(request_key,selected.brief,selected.characters,frame);
      save({run_id:plan.run_id,request:args,requested_at,job_id:null,brief:{...selected.brief,prompt:plan.manifest.prompt},status:'prepared',selected:null,checks:[],created_at:new Date().toISOString()});
      return view(plan.run_id);
    }
    if(target.target==='snapshot'&&imageGeneration.isBusy?.())fail('BUSY','Egy másik kép még készül. A jelenetleírás nem indult el.');
    const selectReferences=selection=>{
      const seen=new Set();
      for(const choice of reference_choices||[]){
        shape(choice,['character_id','revision_id','ids']);
        const candidate=selection.visual_inputs?.find(v=>v.character_id===choice.character_id);
        if(!candidate?.alternative||seen.has(choice.character_id)||choice.revision_id!==candidate.revision_id||!isDeepStrictEqual(choice.ids,candidate.alternative.ids))
          fail('STALE_REFERENCE','Az ajánlott referencia időközben változott. Nyisd meg újra a képrendelést.');
        seen.add(choice.character_id);
        selection.characters.find(c=>c.character_id===choice.character_id).reference_ids=candidate.alternative.references.map(referenceKey);
      }
    };
    // Reject a stale recommendation before asking for a scene description,
    // then recheck it against the actual slot budget including a pose guide.
    if(reference_choices?.length&&target.target==='snapshot')selectReferences(await context(target,{selectionOnly:true}));
    const selected=await context(target,{describe:!local,requestKey:!local&&!reference_choices?.length?request_key:null});
    selectReferences(selected);
    if(target.target==='snapshot'||target.target==='observation'){target.location_id=selected.brief.location_id;target.character_id=selected.brief.character_id;}
    const plan=local?await imageGeneration.prepareGpu(request_key,selected.brief,selected.characters,gpu_quote):target.target==='background'?await assetGeneration.prepare('background',{request_key,target_id:target.location_id,time_of_day:target.time_of_day||'nappal',prompt:selected.brief.prompt,count:output_count??2,max_estimated_capacity_units}):await imageGeneration.prepare({
      request_key,provider:'sogni',prompt:selected.brief.prompt,characters:selected.characters,...(selected.brief.guide?{guide:selected.brief.guide}:{}),
      output_count:output_count??1,max_estimated_capacity_units,size:target.target==='figure'?'1024x1536':'1536x1024',
      play_target:{...(({line_id,...rest})=>rest)(target),content:selected.brief.content_expected}
    },selected.brief.sprite_inputs,selected.brief.observation_id,true);
    if(local)selected.brief.prompt=plan.manifest.prompt;
    // The usual shared-scene job would add Palor. These outputs are already
    // registered by imageGeneration for exactly the observed characters.
    const job=target.target==='observation'?null:await playAssets.startJob(target.target==='snapshot'?{target:'scene',character_id:target.character_id,location_id:target.location_id}:target.target==='background'?{target:'background',location_id:target.location_id,time_of_day:target.time_of_day||'nappal'}:{target:'figure',character_id:target.character_id,expression:target.expression||'alap',outfit:target.outfit||'dressed'},'',{sogni:!local,privateGpu:local,...(target.target==='snapshot'?{preparedScene:selected.brief}:{})});
    const order={run_id:plan.run_id,request:args,requested_at,job_id:job?.job_id??null,brief:selected.brief,status:'prepared',selected:null,checks:[],created_at:new Date().toISOString()};save(order);return view(plan.run_id);
  }
  const planOf=rid=>get(rid).brief.target==='background'?assetGeneration.view(rid):imageGeneration.view(rid);
  function view(rid){
    const order=get(rid),plan=order.brief.target==='background'?assetGeneration.view(rid):imageGeneration.view(rid);
    // A repair may have been removed while the chooser was closed. Never
    // present its report beside the original, even on a read-only reconnect.
    if(order.variant_reviews)for(const [i,output] of plan.outputs.entries()){
      const mediaId=shownMedia(order,i,output);
      if(order.repairs?.[i]?.status==='repaired'&&mediaId!==order.repairs[i].media_id)
        order.repairs[i]={status:'unavailable'};
      if(!sameVariant(order.variant_reviews[i],i,mediaId,output))order.variant_reviews[i]=null;
    }
    return {...order,...(finishing.has(rid)&&!finished(order)?{finishing:true}:{}),plan};
  }
  // Only watch a submission which this Play action has already authorized.
  // A GET, a reconnect or a restart must never dispatch a provider job.
  function finishSnapshot(rid,originalSubmission){
    if(finishing.has(rid))return;
    const task=Promise.resolve().then(async()=>{
      if(planOf(rid).manifest.provider!=='seedance'){
        try{sceneReview?.warm?.();}catch{} // Local warmup is optional.
      }
      await imageGeneration.settle();
      const plan=planOf(rid);
      if(plan.status!=='succeeded'||finished(get(rid)))return;
      await withAnatomy(rid);
      if(originalSubmission)startRepairs(rid);
      await repairing.get(rid);
      if(plan.outputs.length===1&&plan.outputs[0].active&&!finished(get(rid)))await place(rid,0);
      else if(variantOrder(get(rid),plan))await reviewVariants(rid,plan.outputs.length);
    }).catch(error=>{
      const latest=get(rid);
      if(!finished(latest)){latest.status='review_required';latest.error_code=error.code||'PLACEMENT_FAILED';save(latest);}
    }).finally(()=>{
      finishing.delete(rid);
      for(const notify of [...(listeners.get(rid)||[])])notify();
    });
    finishing.set(rid,task);
  }
  function watch(rid,res){
    const order=get(rid);
    if(order.request.target!=='snapshot')fail('INVALID_ARGUMENT','Csak pillanatképhez kérhető értesítés.',400);
    res.writeHead(200,{'Content-Type':'text/event-stream','Cache-Control':'no-store','X-Accel-Buffering':'no'});
    const waiting=listeners.get(rid)||new Set();
    const clean=()=>{clearTimeout(timer);waiting.delete(notify);if(!waiting.size)listeners.delete(rid);};
    const notify=()=>{clean();if(!res.destroyed)res.end('data: ready\n\n');};
    const timer=setTimeout(notify,300000);timer.unref?.();
    res.once('close',clean);
    if(!finishing.has(rid))return notify();
    listeners.set(rid,waiting);waiting.add(notify);res.write(': waiting\n\n');
  }
  // Owner 2026-12-01: a local, informational penis count on each finished explicit snapshot
  // variant (Palor and one partner, so two men). It never chooses, hides, reorders or regenerates;
  // the owner still picks. Computed once, when the order is first seen finished.
  const checking=new Map();
  const explicitScene=order=>order.brief.target==='scene'&&order.brief.content_expected==='sexual_activity';
  async function withAnatomy(rid){
    const order=get(rid),plan=planOf(rid),finished=plan.status==='succeeded'&&plan.outputs?.length>0;
    if(anatomy&&explicitScene(order)&&!order.anatomy&&finished){
      if(!checking.has(rid))checking.set(rid,(async()=>{const results=[];for(const output of plan.outputs)results.push(await anatomy.check(output.media_id,{men:plan.manifest.characters?.length||order.brief.character_ids?.length||2}));
        if(results.every(result=>result.verdict!=='unavailable')){const latest=get(rid);latest.anatomy=results;save(latest);}})().finally(()=>checking.delete(rid)));
      await checking.get(rid);
    }
    settleRepairs(rid);return view(rid);
  }
  // Only eligible variants run the anatomy repair chain (anatomy-repair.mjs),
  // one after another in the background. The panel shows the repaired picture when there is one, and
  // choosing a variant places the repaired picture, else the original. An uncertain billed outcome
  // stops the rest of the queue; a repair cut off by an app restart is marked interrupted. Nothing is
  // ever resubmitted on its own.
  const repairing=new Map();
  function settleRepairs(rid){
    const order=get(rid);if(order.repair_status!=='running'||repairing.has(rid))return;
    order.repairs=(order.repairs||[]).map(item=>['queued','running'].includes(item?.status)?{status:item.status==='running'?'interrupted':'skipped'}:item);order.repair_status='done';save(order);
  }
  function startRepairs(rid){
    // A private GPU picture is not sent to Sogni for repair: its one click covered only the GPU time (owner 2026-12-03).
    const order=get(rid),plan=planOf(rid);if(plan.manifest?.provider==='private_gpu'||order.brief.composition==='cutout'||(order.brief.character_ids?.length||2)>2||!repair||repair.available?.()===false||order.repair_status||finished(order)||!explicitScene(order)||plan.status!=='succeeded'||!plan.outputs?.length)return;
    order.repairs=plan.outputs.map((_,index)=>limitedVisibility(order.anatomy?.[index])
      ?{status:'abstained',reason:'LIMITED_VISIBILITY'}:{status:'queued'});
    order.repair_status=order.repairs.some(item=>item.status==='queued')?'running':'done';
    save(order);
    if(order.repair_status==='done')return;
    const characterIds=(plan.manifest.characters||[]).map(binding=>binding.character_id);
    const work=(async()=>{for(const [index,output] of plan.outputs.entries()){
        if(order.repairs[index].status!=='queued')continue;
        let latest=get(rid);latest.repairs[index]={status:'running'};save(latest);
        const result=await repair.repair({mediaId:output.media_id,scenePrompt:plan.manifest.prompt,characterIds,runId:rid,index}).catch(error=>({status:'failed',reason:error?.code||'REPAIR_FAILED'}));
        latest=get(rid);latest.repairs[index]=result;save(latest);if(result.status==='uncertain')break;
      }})().catch(()=>{}).finally(()=>{repairing.delete(rid);settleRepairs(rid);});
    repairing.set(rid,work);
  }
  const shownMedia=(order,index,output)=>{const item=order.repairs?.[index];return item?.status==='repaired'&&one('SELECT 1 FROM active_media WHERE id=?',item.media_id)?item.media_id:output.media_id;};
  function variantOrder(order,plan){
    const n=plan.manifest?.n;
    return !!sceneReview&&order.request?.target==='snapshot'&&order.brief.target==='scene'&&
      plan.manifest?.provider==='sogni'&&plan.status==='succeeded'&&Number.isInteger(n)&&n>=2&&n<=4&&
      (order.request.output_count??n)===n&&plan.outputs?.length===n;
  }
  function sameVariant(report,index,mediaId,output){
    if(report?.index!==index||report.media_id!==mediaId)return false;
    if(mediaId===output.media_id&&report.source_sha256&&output.sha256&&report.source_sha256!==output.sha256)return false;
    return output.active?report.reason!=='inactive':report.reason==='inactive';
  }
  // Only local, advisory work on already registered images. The analyzer has
  // its own process timeout. Bound the queue as well if a worker never returns.
  async function reviewVariant(order,plan,index,mediaId,remaining=40000){
    const output=plan.outputs[index],started=Date.now();
    let report,timer;
    const timeout={verdict:'unknown',reason:'timeout'};
    if(!output.active)report={verdict:'unknown',reason:'inactive'};
    else if(remaining<=0)report=timeout;
    else try{
      report=await Promise.race([
        sceneReview({mediaId,order,manifest:plan.manifest,sha256:mediaId===output.media_id?output.sha256:null}),
        new Promise(resolve=>{timer=setTimeout(()=>resolve(timeout),Math.min(40000,remaining));})
      ]);
    }catch{report={verdict:'unknown',reason:'unavailable'};}
    finally{clearTimeout(timer);}
    return {...(report||{verdict:'unknown',reason:'unavailable'}),index,media_id:mediaId,elapsed_ms:Date.now()-started};
  }
  async function reviewVariants(rid,count){
    let deadline=Date.now()+90000;
    for(let i=0;i<count;i++){
      const order=get(rid),plan=planOf(rid);
      if(finished(order)||!variantOrder(order,plan))return;
      const output=plan.outputs[i],mediaId=shownMedia(order,i,output),prior=order.variant_reviews?.[i];
      if(sameVariant(prior,i,mediaId,output))continue;
      const report=await reviewVariant(order,plan,i,mediaId,deadline-Date.now());
      if(report.reason==='timeout')deadline=0;
      const latest=get(rid),now=planOf(rid);
      if(finished(latest)||!variantOrder(latest,now))return;
      latest.variant_reviews??=Array(count).fill(null);
      if(now.outputs[i].active!==output.active||shownMedia(latest,i,now.outputs[i])!==mediaId)continue;
      latest.variant_reviews[i]=report;
      save(latest);
    }
  }
  async function place(rid,index,{automatic=false}={}){
    const entry=placing.get(rid);
    if(entry){
      if(entry.index!==index||entry.automatic!==automatic)fail('BUSY','Another variant is being placed.');
      return entry.promise;
    }
    const promise=placeOutput(rid,index,automatic);placing.set(rid,{index,automatic,promise});
    try{return await promise;}finally{placing.delete(rid);}
  }
  async function placeOutput(rid,index,automatic){
    // The local batch never calls place(). Wait for it before accepting a
    // simultaneous manual choice, then fetch the current selection and plan.
    if(!automatic&&finishing.has(rid)&&variantOrder(get(rid),planOf(rid)))await finishing.get(rid);
    const order=get(rid),plan=planOf(rid);if(finished(order))return view(rid);
    if(order.brief.target==='background'){
      if(automatic)fail('SELECTION_REQUIRED','Choose a background variation first.');
      const selected=await assetGeneration.select(rid,{manifest_hash:plan.manifest_hash,index},'local-creator',{saveOutput:async(bytes,record)=>playAssets.finishJob({job_id:order.job_id,outcome:'done',model:record.manifest.model+' · '+rid},{bytes,source:'Sogni'})});
      order.status='placed';order.selected=selected.selected;save(order);return view(rid);
    }
if(plan.status!=='succeeded'||!Number.isInteger(index)||!plan.outputs[index]?.active)fail('INVALID_STATE','Choose a completed, active output.');const output=plan.outputs[index];
    if(order.brief.target==='figure'){
      const check=await checkFigure(order.brief.character_id,output.media_id);order.checks[index]=check;save(order);
      if(!faceAllowed(check)){order.status='review_required';save(order);fail('FACE_REVIEW_REQUIRED','Az arc eltér vagy nem ellenőrizhető. A kép a katalógusban maradt.');}
      if(check.body_verdict==='mismatch'||automatic&&!autoAllowed(check)){
        order.status='review_required';save(order);fail('BODY_REVIEW_REQUIRED','A figura testalkata eltér vagy külön ellenőrzésre vár.');
      }
    }else if(automatic)fail('SCENE_REVIEW_REQUIRED','Multi-character scene fidelity requires owner selection.');
    if(['queued','running'].includes(order.repairs?.[index]?.status))fail('REPAIR_RUNNING','Wait until the anatomy repair of this variant finishes.',409);
    const mediaId=shownMedia(order,index,output);
    if(order.brief.target==='observation'){
      order.status='placed';order.selected={index,media_id:mediaId};save(order);return view(rid);
    }
    if(plan.manifest.provider==='seedance'){
      return complete(order,{index,media_id:mediaId,kind:'video'});
    }
    let checkedBytes;
    if(variantOrder(order,plan)){
      const prior=order.variant_reviews?.[index];
      // Re-read the manually chosen file, even after a restart. Supply the
      // same verified bytes to placement so they cannot change between steps.
      const selected=await playAssets.imageBytes?.({media_id:mediaId});
      if(selected&&mediaId===output.media_id&&output.sha256&&selected.sha!==output.sha256)
        fail('STALE_OUTPUT','A kiválasztott kép fájlja megváltozott. Ellenőrizd a katalógusban.');
      const reusable=sameVariant(prior,index,mediaId,output)&&(!selected||prior.source_sha256===selected.sha);
      const report=reusable?prior:await reviewVariant(order,plan,index,mediaId);
      const current=get(rid),now=planOf(rid);
      if(!variantOrder(current,now)||!now.outputs[index].active||shownMedia(current,index,now.outputs[index])!==mediaId||
        selected&&report.source_sha256&&report.source_sha256!==selected.sha)
        fail('STALE_OUTPUT','A kép időközben változott. Nyisd meg újra a képrendelést.');
      checkedBytes=selected?.bytes;
      current.variant_reviews??=Array(plan.outputs.length).fill(null);
      current.variant_reviews[index]=current.output_review=report;
      save(current);
    }else if(sceneReview&&order.brief.target==='scene'){
      const started=Date.now();
      let review;
      try{review=await sceneReview({mediaId,order,manifest:plan.manifest,sha256:mediaId===output.media_id?output.sha256:null});}catch{}
      const current=get(rid);
      current.output_review={...(review||{verdict:'unknown',reason:'unavailable'}),index,media_id:mediaId,elapsed_ms:Date.now()-started};
      save(current);
    }
    const source=plan.manifest.provider==='private_gpu'?'Vast.ai':'Sogni';
    const result=await playAssets.finishJob({job_id:order.job_id,outcome:'done',media_id:mediaId,model:source+' '+plan.manifest.model+(mediaId!==output.media_id?' + anatomy repair':'')+' · '+rid,content:order.brief.content_expected},{source,...(checkedBytes?{bytes:checkedBytes}:{})});const latest=get(rid);
    return complete(latest,{index,media_id:mediaId,...result});
  }
  function complete(order,selection){
    const rid=order.run_id;
    if(order.brief.target==='scene'&&order.brief.line_id){
      order.attachment=attachToLine(order,selection.placed?.placed_media_id||selection.media_id,rid,selection.kind);
    }
    order.status=['retracted','superseded'].includes(order.attachment)?'catalogued':'placed';
    if(order.status==='placed')order.placed_at=Date.now();
    order.selected=selection;save(order);return view(rid);
  }
  // Owner 2026-12-01: a placed snapshot belongs to the talk line it shows, so the talk history shows
  // it at that line (it replaces an automatically chosen scene picture on that line).
  function attachToLine(order,mediaId,rid,kind='image'){
    const lineId=order.brief.line_id,cid=order.request.conversation_id;
    if(!one("SELECT 1 FROM sqlite_master WHERE type='table' AND name='play_line_scene'")||
      !one('SELECT 1 FROM active_play_lines WHERE id=? AND conversation_id=?',lineId,cid))return 'retracted';
    const previous=one(`SELECT s.value,json_extract(l.display_json,'$.requested_at') requested_at FROM play_line_scene l LEFT JOIN application_settings s
      ON s.key=?||json_extract(l.display_json,'$.run_id') WHERE l.line_id=?`,prefix,lineId);
    const time=o=>o.requested_at??Date.parse(o.created_at);
    if(previous&&(previous.requested_at??(previous.value?time(JSON.parse(previous.value)):0))>time(order))return 'superseded';
    const active=one('SELECT id FROM active_play_lines WHERE conversation_id=? ORDER BY rowid DESC LIMIT 1',cid)?.id===lineId&&
      one('SELECT location_id FROM play_conversations WHERE id=?',cid)?.location_id===order.brief.location_id;
    run("INSERT INTO play_line_scene VALUES(?,?,?,?, (SELECT beat FROM play_line_meta WHERE line_id=?),NULL,?,?) ON CONFLICT(line_id) DO UPDATE SET media_id=excluded.media_id,kind=excluded.kind,level=excluded.level,start_at=NULL,display_json=excluded.display_json,created_at=excluded.created_at",
      lineId,mediaId,kind,order.brief.content_expected||'non_intimate',lineId,JSON.stringify({scene_match:order.output_review?.verdict!=='conflict',
        ...(order.output_review?{output_review:{verdict:order.output_review.verdict,reason:order.output_review.reason}}:{}),
        ...(!active?{history_only:true}:{}),source:'picture_order',...order.brief.snapshot_origin,...(order.brief.composition==='cutout'?{composition:'cutout'}:{}),run_id:rid,requested_at:time(order)}),new Date().toISOString());
    return active?'current':'history';
  }
  async function startWorker(sid){
    if(active.has(sid))return {session_id:sid,running:true};if(active.size)fail('BUSY','Another finite queue is running.');const session=sessions.get(sid);if(session.status!=='approved')fail('APPROVAL_REQUIRED','Approve the exact finite session first.');for(const job of session.scope.jobs){const order=get(job.run_id);if(!['figure','background'].includes(order.brief.target))fail('SCENE_REVIEW_REQUIRED','Only figure orders can be automatically placed.');}
    const work=(async()=>{for(const job of session.scope.jobs){if(sessions.get(sid).status!=='approved')break;const order=get(job.run_id);if(['placed','selection_required'].includes(order.status))continue;
      if(order.status==='review_required')break;
      try{
        if(order.brief.target==='background'){
          const plan=assetGeneration.view(job.run_id);await assetGeneration.execute(job.run_id,{manifest_hash:plan.manifest_hash},sid);await assetGeneration.settle();const done=assetGeneration.view(job.run_id);order.status=done.status==='generated'?'selection_required':done.status;save(order);if(done.status!=='generated')break;continue;
        }
        await imageGeneration.execute(job.run_id,sid);await imageGeneration.settle();const plan=imageGeneration.view(job.run_id);if(plan.status!=='succeeded'){order.status=plan.status;save(order);if(plan.status==='failed')await playAssets.finishJob({job_id:order.job_id,outcome:'refused',note:'Provider declined; no retry or rewording.',model:plan.manifest.model});break;}
        let chosen=-1;
        for(const [index,output] of plan.outputs.entries()){
          if(!output.active)continue;
          const check=await checkFigure(order.brief.character_id,output.media_id);
          order.checks[index]=check;
          if(autoAllowed(check)&&chosen<0)chosen=index;
        }
        save(order);
        if(chosen<0){order.status='review_required';save(order);break;}
        await place(job.run_id,chosen,{automatic:true});
      }catch(error){const latest=get(job.run_id);latest.status='review_required';latest.error_code=error.code||'WORKER_STOPPED';save(latest);break;}
    }})().finally(()=>active.delete(sid));active.set(sid,work);return {session_id:sid,running:true};
  }
  async function handle({p,req,res,body,url,json}){
    const stream=req.method==='GET'&&p.match(/^\/api\/play\/picture-orders\/([a-f0-9-]{36})\/events$/i);
    if(stream){try{watch(stream[1],res);}catch(e){json({code:e.code||'NOT_FOUND'},e.status||404);}return true;}
    if(p==='/api/play/picture-queue'&&req.method==='GET'){json({csrf,orders:all('SELECT value FROM application_settings WHERE key LIKE ? ORDER BY rowid DESC LIMIT 50',prefix+'%').map(row=>view(JSON.parse(row.value).run_id)),workers:[...active.keys()]});return true;}
    const match=p.match(/^\/api\/play\/picture-orders(?:\/([a-f0-9-]{36})(?:\/(estimate|approve|execute|select))?)?$/i),worker=p.match(/^\/api\/play\/picture-worker\/([a-f0-9-]{36})$/i);if(!match&&!worker)return false;
    try{if(req.method==='GET'){if(worker)json({running:active.has(worker[1]),session:sessions.get(worker[1])});else if(match[1])json(await withAnatomy(match[1]));else json(await context(Object.fromEntries(url.searchParams)));return true;}
      const token=req.headers['x-lu-asset-csrf'];if(req.method!=='POST'||typeof token!=='string'||!/^[a-f0-9]{64}$/.test(token)||!timingSafeEqual(Buffer.from(token),Buffer.from(csrf)))fail('FORBIDDEN','Reload the image panel before continuing.',403);
      if(worker){shape(body,[]);json(await startWorker(worker[1]));return true;}const [,rid,op]=match;if(!rid)json(await prepare(body));else{const order=get(rid),plan=planOf(rid);if(order.brief.target==='background'&&['estimate','approve','execute'].includes(op)){const action=op==='estimate'?assetGeneration.estimate:op==='approve'?assetGeneration.approve:assetGeneration.execute;json({...order,plan:await action(rid,body,...(op==='execute'?[]:['local-creator']))});return true;}if(op==='estimate')json({...order,plan:await imageGeneration.estimateRun(rid,body,'local-creator')});else if(op==='approve')json({...order,plan:await imageGeneration.decide(rid,{...body,decision:'approve'},'local-creator')});else if(op==='execute'){shape(body,['manifest_hash']);if(body.manifest_hash!==plan.manifest_hash)fail('STALE_PLAN','Review this exact plan.');const done=await imageGeneration.execute(rid);
        if(order.request.target==='snapshot'&&['running','generated','succeeded'].includes(done?.status)&&!finished(order))finishSnapshot(rid,plan.status==='approved');
        json(finishing.has(rid)?view(rid):done?.status==='succeeded'?await withAnatomy(rid):{...order,plan:done});}else if(op==='select'){shape(body,['manifest_hash','index']);if(body.manifest_hash!==plan.manifest_hash)fail('STALE_PLAN','Review this exact plan.');json(await place(rid,body.index));}else fail('INVALID_ARGUMENT','Choose a picture action.',400);}return true;
    }catch(error){json({code:error.code||'PICTURE_UNAVAILABLE',error:error.status?error.message:'The picture order could not be processed.'},error.status||500);return true;}
  }
  const isBusy=()=>active.size+repairing.size+preparing.size+placing.size+finishing.size+checking.size>0;
  return {context,prepare,view,place,startWorker,handle,isBusy,settle:async()=>{while(isBusy())await Promise.allSettled([...active.values(),...finishing.values(),...checking.values(),...repairing.values(),...[...preparing.values(),...placing.values()].map(entry=>entry.promise)]);}};
}
