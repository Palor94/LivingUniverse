import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import path from 'node:path';

export const fingerprint=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
export function adapters(root){
  const read=file=>JSON.parse(readFileSync(path.join(root,file),'utf8'));
  const index=read('index.json'),out=new Map();
  for(const [key,workflow] of Object.entries(index.snapshot_defaults??{palor:'palor_palorfocus_300_portrait',pakozdi:'pakozdi_office_120_front'})){
    const person=index.training[key],file='workflows/'+workflow+'.json';
    if(!person||!/^\w+$/.test(workflow)||!/^\w+ man$/.test(person.trigger))continue;
    const sha=createHash('sha256').update(readFileSync(path.join(root,file))).digest('hex');
    if(sha!==index.workflows[workflow]?.sha256)continue;
    const graph=read(file),node=Object.values(graph).find(n=>n.class_type==='LoraLoaderModelOnly'&&n.inputs.strength_model>0);
    if(!node)continue;
    const {lora_name,strength_model}=node.inputs,hash=index.models['loras/'+lora_name];
    if(!/^[\w-]+\/[\w-]+\.safetensors$/.test(lora_name)||!(/^[a-f0-9]{64}$/.test(hash)))continue;
    out.set(person.character_id,{...person,lora_name,strength_model,sha256:hash});
  }
  return out;
}

// Map local scene cues to a finite vocabulary. Dialogue and catalogue text stay local.
export function sceneDescription({location='',line='',speaker,slot='',beat='',clothes=[]}){
  const pick=(s,choices,fallback)=>choices.find(([re])=>re.test(s.toLowerCase()))?.[1]??fallback;
  const place=pick(location,[[/iroda|office/,'office'],[/kávé|café|cafe/,'cafe'],[/étter|restaurant/,'restaurant'],[/park|kert/,'garden'],[/utca|tér|street/,'city street'],[/strand|part/,'waterfront'],[/bolt|üzlet/,'shop'],[/konyha/,'kitchen'],[/nappali|lakás|ház/,'living room'],[/iskola|egyetem/,'classroom'],[/edző|gym/,'gym']], 'quiet everyday setting');
  const light=pick(slot,[[/este|éj|night|evening/,'warm evening light'],[/reggel|morning/,'morning light']],'soft daylight');
  const action=pick(line+' '+beat,[[/nevet|laugh/,'laughing together'],[/mosoly|smil/,'smiling at one another'],[/sétál|walk/,'walking together'],[/leül|ülnek|ülök|seated/,'sitting beside each other'],[/állnak|standing/,'standing together'],[/integet|wave/,'greeting one another'],[/düh|harag|angry/,'having a tense conversation'],[/szomor|sad/,'speaking quietly with serious expressions']],'talking together');
  const outfits=[0,1].map(i=>pick(clothes[i]||'',[[/pulóver|sweater/,'knitted sweater'],[/zakó|suit/,'suit jacket and shirt'],[/kabát|coat/,'coat over a shirt'],[/póló|t-shirt/,'crew neck T-shirt'],[/ing\b|shirt/,'collared shirt']],i?'dark collared shirt':'light crew neck T-shirt'));
  return {place,light,action,outfits,speaking:speaker==='palor'?'left':'right'};
}

// One composition, followed by independent masked passes. The two adapters never share a model chain.
export function snapshotGraph(scene,people,seed){
  const g={},add=(id,class_type,inputs)=>{g[id]={class_type,inputs};return [String(id),0]};
  const model=add(1,'UNETLoader',{unet_name:'krea2_raw_bf16.safetensors',weight_dtype:'default'});
  const clip=add(2,'CLIPLoader',{clip_name:'qwen3vl_4b_fp8_scaled.safetensors',type:'krea2',device:'default'});
  const vae=add(3,'VAELoader',{vae_name:'qwen_image_vae.safetensors'});
  const text=(id,text)=>add(id,'CLIPTextEncode',{clip,text});
  const prompt='Candid waist-up photograph of exactly two different fully clothed adult men '+scene.action+' in a '+scene.place+', '+scene.light+'. One man centered in the left half wearing a '+scene.outfits[0]+', one centered in the right half wearing a '+scene.outfits[1]+'. The man on the '+scene.speaking+' speaks. Both faces visible in three-quarter view, separate silhouettes, realistic unretouched skin.';
  const positive=text(4,prompt),negative=text(5,'nudity, undressed, sexual activity, twins, extra people, overlapping faces, airbrushed skin');
  const sample=(id,m,pos,latent_image,denoise,offset)=>add(id,'KSampler',{model:m,positive:pos,negative,latent_image,seed:seed+offset,steps:32,cfg:3.2,sampler_name:'euler',scheduler:'simple',denoise});
  let latent=sample(8,model,positive,add(6,'EmptyLatentImage',{width:1536,height:1024,batch_size:1}),1,0);
  const black=add(12,'SolidMask',{value:0,width:1536,height:1024}),white=add(13,'SolidMask',{value:1,width:768,height:1024});
  for(const [i,p] of people.entries()){
    const k=20+i*10,side=i?'right':'left';
    const m=add(k,'LoraLoaderModelOnly',{model,lora_name:p.lora_name,strength_model:p.strength_model});
    const pos=text(k+1,'The fully dressed man on the '+side+' is '+p.trigger+', wearing a '+scene.outfits[i]+'. '+prompt);
    const half=add(k+2,'FeatherMask',{mask:white,left:i?64:0,right:i?0:64,top:0,bottom:0});
    const mask=add(k+3,'MaskComposite',{destination:black,source:half,x:i*768,y:0,operation:'add'});
    latent=sample(k+5,m,pos,add(k+4,'SetLatentNoiseMask',{samples:latent,mask}),.64,i+1);
  }
  add(10,'SaveImage',{images:add(9,'VAEDecode',{samples:latent,vae}),filename_prefix:'LivingUniverse/snapshot'});
  return g;
}
