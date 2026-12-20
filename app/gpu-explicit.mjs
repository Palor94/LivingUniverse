// Explicit two-man scenes on the private GPU (owner 2026-12-03: "be tudnád kötni az explicit jelenetekhez a
// szerver általi generálást?"). Same base as the clothed snapshots (gpu-snapshot-graph.mjs: Krea 2 RAW BF16 and
// each man's own identity adapter), plus the public SNOFS explicit LoRA (on the server since the 2026-12-03 trial,
// where it gave nudity and distinct builds). One picture: the act is drawn with SNOFS plus both men's adapters at
// 0.6 of their strength, then each man's face is redrawn with only his own adapter. Live comparison 2026-12-03 (same
// scene and seed, local face match Palor/Pákozdi): adapters in the act 0.53/0.41; face pass only 0.19/0.39; wider
// two-round face pass 0.18/0.20; Codex's half-picture passes 0.21/0.40. Only the first gave Pákozdi his own build.
//
// The prompt comes from a finite vocabulary: the tracked act and postures (play/body-tracker.mjs), the place and
// the time of day. Dialogue, the scene description and catalogue text stay on this PC, as in the clothed snapshots.
// There is no pose control on Krea 2: the position is described in words only.
import {wantedPosition} from './pose-library.mjs';

export const EXPLICIT_LORA=Object.freeze({lora_name:'snofs_krea_v1_4.safetensors',strength_model:1,
  sha256:'767888edde83003f14cf930f13f174fe2a7431e252a515ddf04bd93d382a8932'});
export const ACT_ADAPTER=.6;
export const EXPLICIT_SIZE=Object.freeze({width:1536,height:1024});
// The face pass uses ComfyUI Impact Pack and Subpack (installed by ops/gpu/setup.sh) and the face detector
// downloaded with them. Only their required inputs are sent; the server's node list is checked before submitting.
export const FACE_DETECTOR='bbox/face_yolov8m.pt';

const POSTURE={'hanyatt fekszik':'lying on his back','hason fekszik':'lying on his stomach','oldalt fekszik':'lying on his side',
  'térdel':'kneeling','négykézláb':'on all fours','ül':'sitting','guggol':'squatting','áll':'standing','előrehajol':'bent forward'};
const PART={'ánusz':'anus','pénisz':'penis','fasz':'penis','farok':'penis','herék':'balls','here':'balls','mellbimbó':'nipple','mellkas':'chest',
  'nyak':'neck','száj':'mouth','ajak':'lips','fenék':'buttocks','segg':'buttocks','comb':'thigh','has':'belly','hát':'back'};
const part=value=>PART[String(value||'').toLowerCase().trim()]||null;
// Which man is on the left in a side view of each position (from the hand-drawn and learned stick figures).
const GIVER_LEFT=new Set(['doggy','riding','standing_behind','reverse_riding','seated_lap','oral_seated','prone']);
const ON={bedroom:'on the bed','hotel room':'on the bed','living room':'on the couch'};

function place(name){
  const s=String(name||'').toLowerCase();
  return [[/háló|ágy|szoba|szállás|szálló|hotel|motel|panzió/,'bedroom'],[/fürdő|zuhany|szauna|gőz/,'bathroom'],[/nappali|lakás|ház|otthon/,'living room'],
    [/konyha/,'kitchen'],[/iroda/,'office'],[/öltöző|edző|gym/,'locker room'],[/erdő|rét|park|kert|strand|tópart|vízpart/,'secluded outdoor spot']]
    .find(([re])=>re.test(s))?.[1]||'bedroom';
}
const light=slot=>/este|éj|night|evening/i.test(slot||'')?'warm evening lamplight':/reggel|morning/i.test(slot||'')?'soft morning light':'soft daylight';

// body: the talk's tracked body state; people: [{character_id, trigger}] (the identity adapters, Palor first).
// Returns the scene for explicitGraph: a short English description and the left-to-right order of the men.
export function explicitScene({body,people,location='',slot='',beat=''}){
  const ids=people.map(p=>p.character_id),who=id=>people.find(p=>p.character_id===id)?.trigger;
  const where=place(location),on=ON[where]?' '+ON[where]:'';
  const posture=id=>POSTURE[(body?.people||[]).find(p=>p.id===id)?.posture]||null;
  const want=wantedPosition(body);
  let act,left=0;
  if(want&&who(want.giver)&&who(want.receiver)){
    const g=who(want.giver),r=who(want.receiver),inside=`his erect penis inside ${r}'s anus`;
    act={
      seated_lap:g+' sits upright with '+r+' facing him on his lap, '+inside,
      reverse_riding:r+' sits astride '+g+' facing his feet, '+inside,
      prone:r+' lies face down with '+g+' lying behind him, '+inside,
      oral_seated:g+' kneels in front of seated '+r+' during oral sex',
      missionary:`${r} lies on his back${on} with his legs raised, ${g} kneels between his legs and penetrates him, ${inside}`,
      doggy:`${r} is on all fours${on}, ${g} kneels behind him and penetrates him from behind, ${inside}`,
      riding:`${g} lies on his back${on}, ${r} sits astride his hips facing him and rides his erect penis, the penis inside ${r}'s anus`,
      standing_behind:`${r} stands bent forward with his hands braced, ${g} stands behind him and penetrates him, ${inside}`,
      spooning:`both men lie on their sides${on}, ${g} lies behind ${r} and penetrates him, ${inside}`,
      oral_standing:`${r} stands with an erect penis, ${g} kneels in front of him and sucks his erect penis, lips around the shaft`,
      oral_lying:`${r} lies on his back${on} with an erect penis, ${g} lies between his legs and sucks his erect penis, lips around the shaft`,
      sixty_nine:`${r} lies on his back${on}, ${g} lies on top of him facing the other way, each sucking the other's erect penis`
    }[want.key];
    left=ids.indexOf(GIVER_LEFT.has(want.key)?want.giver:want.receiver);
  }
  if(!act){
    // No known position: the tracked contacts in plain words, then each man's posture.
    const said=(body?.acts||[]).filter(a=>who(a.by)&&who(a.to)).slice(0,3).map(a=>{
      const by=who(a.by),to=who(a.to),target=part(a.target);
      return {behatol:`${by} penetrates ${to}, his erect penis inside ${to}'s ${target==='mouth'?'mouth':'anus'}`,szop:`${by} sucks ${to}'s erect penis`,
        nyal:`${by} licks ${to}'s ${target||'body'}`,csókol:a.by===a.to?null:`${by} kisses ${to}${target&&target!=='mouth'&&target!=='lips'?` on the ${target}`:''}`,
        simogat:`${by} caresses ${to}'s ${target||'body'}`,markol:`${by} grips ${to}'s ${target||'buttocks'}`,dörzsöl:`${by} rubs ${to}'s ${target||'body'}`,
        maszturbál:a.by===a.to?`${by} strokes his own erect penis`:`${by} strokes ${to}'s erect penis with his hand`}[a.act];
    }).filter(Boolean);
    const poses=ids.map(id=>posture(id)&&`${who(id)} is ${posture(id)}`).filter(Boolean);
    act=[...said,...poses].join(', ')||(beat==='after'?`the two men lie close together${on}, relaxed after sex`:`the two men embrace${on}, both with erect penises`);
  }
  const order=left===1?[1,0]:[0,1],[l,r]=order.map(i=>people[i].trigger);
  const builds=people.filter(p=>typeof p.body==='string'&&/^[a-z ,'-]{3,120}$/.test(p.body)).map(p=>`${p.trigger}: ${p.body}`);
  // The triggers stay lower case wherever they stand: the text encoder reads "Pkzdi" as a different word.
  const text=`Explicit candid photograph of two different naked adult men having consensual sex in a ${where}, ${light(slot)}. In the picture ${act}. `+
    `Both bodies fully naked and visible, ${l} on the left side of the frame and ${r} on the right side, both faces visible.`+
    (builds.length?' '+builds.join('; ')+'.':'')+' Realistic unretouched skin, natural body hair and anatomy.';
  return {kind:'explicit',text,order,place:where};
}

// The ComfyUI API graph. Node 4 is the scene prompt, 8 the first sampler (its seed identifies the picture)
// and 10 the saved picture, as in snapshotGraph, so gpu-snapshots.mjs reads both kinds the same way.
export function explicitGraph(scene,people,seed){
  const g={},add=(id,class_type,inputs)=>{g[id]={class_type,inputs};return [String(id),0];};
  const model=add(1,'UNETLoader',{unet_name:'krea2_raw_bf16.safetensors',weight_dtype:'default'});
  const clip=add(2,'CLIPLoader',{clip_name:'qwen3vl_4b_fp8_scaled.safetensors',type:'krea2',device:'default'});
  const vae=add(3,'VAELoader',{vae_name:'qwen_image_vae.safetensors'});
  const positive=add(4,'CLIPTextEncode',{clip,text:scene.text});
  const negative=add(5,'CLIPTextEncode',{clip,text:'woman, female, breasts, vagina, child, teenager, clothes, underwear, extra people, twins, extra limbs, extra penis, fused bodies, deformed genitals, airbrushed skin, text, watermark'});
  const explicit=add(7,'LoraLoaderModelOnly',{model,lora_name:EXPLICIT_LORA.lora_name,strength_model:EXPLICIT_LORA.strength_model});
  let act=explicit;
  for(const [i,p] of people.entries())act=add(11+i,'LoraLoaderModelOnly',{model:act,lora_name:p.lora_name,strength_model:+(ACT_ADAPTER*p.strength_model).toFixed(2)});
  const base=add(8,'KSampler',{model:act,positive,negative,latent_image:add(6,'EmptyLatentImage',{...EXPLICIT_SIZE,batch_size:1}),
    seed,steps:44,cfg:3.5,sampler_name:'euler',scheduler:'simple',denoise:1});
  let image=add(9,'VAEDecode',{samples:base,vae});
  const detector=add(40,'UltralyticsDetectorProvider',{model_name:FACE_DETECTOR});
  const found=add(41,'BboxDetectorSEGS',{bbox_detector:detector,image,threshold:.4,dilation:10,crop_factor:3,drop_size:24,labels:'all'});
  // The largest faces belong to the two men; then left to right, matching the order the prompt asked for.
  const faces=add(42,'ImpactSEGSOrderedFilter',{segs:found,target:'area(=w*h)',order:true,take_start:0,take_count:people.length});
  // Denoise 0.55 (live tests 2026-12-03): faces stay intact but keep mostly the base face (local match 0.39 and
  // 0.19, gate 0.65); 0.72 smeared both faces of men lying or turned away. Identity in explicit scenes is still open.
  for(const [slot,index] of scene.order.entries()){
    const p=people[index],k=50+slot*10;
    const face=add(k,'ImpactSEGSOrderedFilter',{segs:faces,target:'x1',order:false,take_start:slot,take_count:1});
    const own=add(k+1,'LoraLoaderModelOnly',{model,lora_name:p.lora_name,strength_model:p.strength_model});
    const prompt=add(k+2,'CLIPTextEncode',{clip,text:`A close photograph of the face of ${p.trigger}, flushed with arousal, natural skin texture, realistic.`});
    image=add(k+3,'DetailerForEach',{image,segs:face,model:own,clip,vae,guide_size:768,guide_size_for:true,max_size:1024,seed:seed+slot+1,
      steps:30,cfg:3,sampler_name:'euler',scheduler:'simple',positive:prompt,negative,denoise:.55,feather:8,noise_mask:true,force_inpaint:true,wildcard:'',cycle:1});
  }
  add(10,'SaveImage',{images:image,filename_prefix:'LivingUniverse/explicit'});
  return g;
}

// Before submitting: every node class exists on the server, gets each input it requires, and every chosen file
// (model, LoRA, detector) is in the server's list, so a version or file difference stops the order before any
// picture is started. objectInfo: ComfyUI's /object_info answer. Returns the problems, empty when ready.
export function missingNodeInputs(graph,objectInfo){
  const problems=[];
  const options=spec=>Array.isArray(spec?.[0])?spec[0]:spec?.[0]==='COMBO'&&Array.isArray(spec[1]?.options)?spec[1].options:null;
  for(const [id,node] of Object.entries(graph)){
    const info=objectInfo?.[node.class_type];
    if(!info){problems.push(node.class_type);continue;}
    for(const [name,spec] of Object.entries(info.input?.required||{})){
      if(!(name in node.inputs)){problems.push(node.class_type+'.'+name+' ('+id+')');continue;}
      const value=node.inputs[name],list=options(spec);
      if(list&&typeof value==='string'&&!list.includes(value))problems.push(node.class_type+'.'+name+': '+value);
    }
  }
  return problems;
}
