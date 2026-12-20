// Owner 2026-12-01 ("Kapsz akármennyi keretet … találd ki és alkalmazd a legjobb beállítást
// szexjelenetekre"): eligible variants with sufficiently visible regions are checked for repair by
// the chain that won trials A–G (DECISIONS 2026-12-01):
//   1. the local check (anatomy-check.mjs) finds the penises; a square around them is cropped;
//   2. Sogni Dark Beast Krea 2 Identity Edit + LoRA Mystic X v4 at 0.5 redraws the crop with the right
//      anatomy (it recomposes the crop, so it is only a guide);
//   3. Seedream 5.5 Uncensored edits the ORIGINAL crop, copying the genitals from the Krea guide (it
//      keeps the layout);
//   4. the result is pasted back through a feathered circle: every pixel outside it stays the original
//      picture (faces, bodies, room). A result whose edge does not line up is not used.
// Each provider call takes its own quote under a per-call ceiling and is submitted once; a billed call
// with an uncertain outcome is never retried, resumed or reworded. Nothing here approves canon.
import path from 'node:path';
import {createRequire} from 'node:module';
import {randomUUID} from 'node:crypto';
import {localDir} from './local-identity.mjs';
import {organsOf,judgeAnatomy,limitedVisibility,anatomyCheckAvailable} from './anatomy-check.mjs';
import {safeDownload} from './safe-download.mjs';

// v2 (trial H, 2026-12-01): one scrotum per man; below the receiving man's scrotum only the perineum
// and anus (v1 left a second scrotum where the anus should be).
export const REPAIR_METHOD='anatomy-region-chain-v4';
export const REPAIR_STEPS=Object.freeze({
  guide:{model:'dark_beast_krea2_identity_edit_v1_2',loras:['krea2-mystic-x-v4'],loraStrengths:[0.5],steps:10,guidance:1},
  final:{model:'seedream-5-5-uncensored'}
});
export const REPAIR_SIZE=1024,RING_LIMIT=12,MAX_USD_PER_CALL=0.1;
const sharpOf=dir=>createRequire(path.join(dir,'node','package.json'))('sharp');

// Square centred on the detected penis box(es): 2.2× their larger side, at least 480 px and at most
// 60% of the shorter picture side, so both groins and the point of entry fit inside.
export function regionOf(found,{width,height}){
  const pen=organsOf(found,0.25);if(!pen.length)return null;
  const x1=Math.min(...pen.map(d=>d.box[0])),y1=Math.min(...pen.map(d=>d.box[1])),x2=Math.max(...pen.map(d=>d.box[2])),y2=Math.max(...pen.map(d=>d.box[3]));
  const side=Math.round(Math.min(Math.min(width,height)*0.6,Math.max(480,Math.max(x2-x1,y2-y1)*2.2)));
  if(side<2||x2-x1>side||y2-y1>side)return null;
  const cx=(x1+x2)/2,cy=(y1+y2)/2;
  return {left:Math.round(Math.min(Math.max(0,cx-side/2),width-side)),top:Math.round(Math.min(Math.max(0,cy-side/2),height-side)),width:side,height:side};
}

// The act comes from the snapshot's own scene prompt (Scene/Act lines); penetration wording only when
// the scene itself describes penetration, so the repair never adds an act the story does not have.
export function repairPrompts(scenePrompt=''){
  const lines=String(scenePrompt).split(/\r?\n/).filter(line=>/^(Scene|Act):/.test(line));
  const act=lines.map(line=>line.replace(/^(Scene|Act):\s*/,'')).join(' ').replace(/\s+/g,' ').trim().slice(0,1200);
  const structured=lines.filter(line=>line.startsWith('Act:'));
  const fragments=(structured.length?structured:lines).flatMap(line=>line.toLowerCase().split(/[.!?;\n]/));
  const penetration=fragments.some(text=>/\b(?:penetrat(?:e|es|ing|ion|ed)|anal sex|enters? (?:him|his)|(?:penis|shaft|cock).{0,32}(?:inside|into))\b/.test(text)&&!/\b(?:not|no|without|stops?|stopped|withdraws?|fingers?|thumb|toy|dildo|mouth|oral)\b/.test(text));
  const anatomy="Preserve the original framing, body positions and natural occlusion. Correct only visible details. Never expose a hidden part, add parts to match the cast count, or merge, duplicate or detach them.";
  const contact=penetration?' Keep the portion hidden by contact out of view.':'';
  return {penetration,
    guide:`Preserve the scene, bodies, hands, surroundings and lighting.\n${act?'Scene: '+act+'\n':''}${anatomy}${contact}`,
    final:`Keep the first image as the source for position, visibility, camera and lighting. The second image is only a guide for details already visible in the first. ${anatomy}${contact}`};
}

export async function cropFor(sharp,file,region,size=REPAIR_SIZE){
  return sharp(file).removeAlpha().extract(region).resize(size,size,{kernel:'lanczos3'}).png().toBuffer();
}
// Feathered circle (radius 42% of the crop). Returns the composite PNG and the mean absolute difference
// on the crop's outer ring, where the original is kept: about 1–5 when the edit kept the framing.
export async function pasteBack(sharp,file,region,edited){
  const side=region.width,orig=await sharp(file).toColourspace('srgb').removeAlpha().raw().toBuffer({resolveWithObject:true});
  const patch=await sharp(edited).toColourspace('srgb').removeAlpha().resize(side,side,{kernel:'lanczos3'}).raw().toBuffer();
  const r=side*0.42,svg=`<svg width="${side}" height="${side}" xmlns="http://www.w3.org/2000/svg"><rect width="100%" height="100%" fill="black"/><ellipse cx="${side/2}" cy="${side/2}" rx="${r}" ry="${r}" fill="white"/></svg>`;
  const mask=await sharp(Buffer.from(svg)).removeAlpha().blur(Math.max(1,side*0.04)).greyscale().raw().toBuffer();
  const out=Buffer.from(orig.data),W=orig.info.width;let ring=0,n=0;
  for(let y=0;y<side;y++)for(let x=0;x<side;x++){
    const m=mask[y*side+x]/255,o=((region.top+y)*W+region.left+x)*3,p=(y*side+x)*3;
    for(let c=0;c<3;c++){const a=orig.data[o+c],b=patch[p+c];out[o+c]=Math.round(a*(1-m)+b*m);if(m<0.01){ring+=Math.abs(a-b);n++;}}
  }
  return {png:await sharp(out,{raw:{width:W,height:orig.info.height,channels:3}}).png().toBuffer(),ring_mad:n?ring/n:0};
}

function sdkClient(apiKey){
  const base=process.env.LOCALAPPDATA||'';
  const {SogniClient}=createRequire(path.join(base,'LivingUniverse','sogni-sdk','package.json'))('@sogni-ai/sogni-client');
  return SogniClient.createInstance({appId:'living-universe-'+randomUUID(),appSource:'living-universe',network:'fast',apiKey,logLevel:'none'});
}
const stop=(code,submitted,detail='')=>Object.assign(new Error(code),{code,submitted,detail:String(detail).replace(/\s+/g,' ').slice(0,200)});

export function installAnatomyRepair({one,safeFile,detector,importImage,apiKey,connect=sdkClient,download=safeDownload,dir=localDir(),now=()=>new Date().toISOString()}){
  async function call(client,step,{prompt,contexts},record){
    const entry={model:step.model,...(step.loras?{loras:step.loras,lora_strengths:step.loraStrengths}:{}),contexts:contexts.length};record.steps.push(entry);
    let q;try{q=await client.projects.estimateCost({network:'fast',tokenType:'spark',billingMode:'tokens',model:step.model,imageCount:1,stepCount:step.steps||1,previewCount:0,contextImages:contexts.length,width:REPAIR_SIZE,height:REPAIR_SIZE,outputFormat:'png'});}
    catch(error){throw stop('ESTIMATE_UNAVAILABLE',false,error?.message);}
    const usd=Number(q?.usd);entry.quote_usd=usd;
    if(!Number.isFinite(usd)||usd<=0||usd>MAX_USD_PER_CALL)throw stop('COST_LIMIT',false,'quote '+usd);
    let project;
    try{
      project=await client.projects.create({type:'image',network:'fast',tokenType:'spark',billingMode:'tokens',modelId:step.model,positivePrompt:prompt,numberOfMedia:1,
        contextImages:contexts.map(c=>new Uint8Array(c)),width:REPAIR_SIZE,height:REPAIR_SIZE,sizePreset:'custom',outputFormat:'png',disableNSFWFilter:true,
        ...(step.steps?{steps:step.steps,guidance:step.guidance}:{}),...(step.loras?{loras:step.loras,loraStrengths:step.loraStrengths}:{}),
        ...(step.model.startsWith('seedream')?{seedreamBackground:'opaque'}:{})});
      entry.provider_project=project.id;
      const urls=await project.waitForCompletion();if(urls.length!==1)throw Error('unexpected output count');
      const response=await download(urls[0],{maxBytes:20*1024*1024,deadline:Date.now()+60000});const chunks=[];for await(const chunk of response.stream)chunks.push(chunk);
      const bytes=Buffer.concat(chunks);if(bytes.length<33||!bytes.subarray(0,8).equals(Buffer.from('89504e470d0a1a0a','hex')))throw Error('not a PNG');
      return bytes;
    }catch(error){const uncharged=/nothing was charged/i.test(String(error?.message||''));throw stop(uncharged?'PROVIDER_REJECTED':'PROVIDER_OUTCOME_UNKNOWN',!uncharged,error?.message);}
  }
  // One variant: returns a record; status 'repaired' (with media_id), 'abstained', 'failed' (stopped
  // with every submitted call finished; record.steps shows what was quoted and billed) or 'uncertain'
  // (a submitted call did not finish cleanly).
  async function repair({mediaId,scenePrompt,characterIds,runId,index}){
    const record={method:REPAIR_METHOD,source_media_id:mediaId,started_at:now(),steps:[]};
    const media=one("SELECT * FROM active_media WHERE id=? AND kind='image'",mediaId);if(!media)return {...record,status:'abstained',reason:'SOURCE_MISSING'};
    const key=apiKey?.();if(!key)return {...record,status:'failed',reason:'PROVIDER_DISABLED'};
    let client;
    try{
      const sharp=sharpOf(dir),file=await safeFile(media),meta=await sharp(file).metadata(),detect=await detector();
      const original=await detect.detect(file),before=judgeAnatomy(original,{men:characterIds.length});
      if(limitedVisibility(before))return {...record,status:'abstained',reason:'LIMITED_VISIBILITY',finished_at:now()};
      const region=regionOf(original,meta);if(!region)return {...record,status:'abstained',reason:'NO_REGION'};
      record.region=region;const crop=await cropFor(sharp,file,region),prompts=repairPrompts(scenePrompt);record.penetration=prompts.penetration;
      client=await connect(key);
      const guide=await call(client,REPAIR_STEPS.guide,{prompt:prompts.guide,contexts:[crop]},record);
      const final=await call(client,REPAIR_STEPS.final,{prompt:prompts.final,contexts:[crop,guide]},record);
      const {png,ring_mad}=await pasteBack(sharp,file,region,final);record.ring_mad=Math.round(ring_mad*100)/100;
      if(ring_mad>RING_LIMIT)return {...record,status:'abstained',reason:'MISALIGNED',finished_at:now()};
      const check=judgeAnatomy(await detect.detect(png),{men:characterIds.length});record.anatomy_after={verdict:check.verdict,penises:check.penises};
      if(check.verdict==='extra'&&before.verdict!=='extra'||limitedVisibility(check)&&before.verdict==='ok')return {...record,status:'abstained',reason:'ANATOMY_REGRESSION',finished_at:now()};
      const imported=await importImage(png,{runId,index,characterIds,prompt:prompts.final,record});
      return {...record,status:'repaired',media_id:imported.media_id,finished_at:now()};
    }catch(error){return {...record,status:error?.submitted?'uncertain':'failed',reason:error?.code||'REPAIR_FAILED',...(error?.detail?{detail:error.detail}:{}),finished_at:now()};}
    finally{client?.dispose?.();}
  }
  // Ready when the Sogni key is present and the local detector is installed.
  return {repair,available:()=>!!apiKey?.()&&anatomyCheckAvailable(dir)};
}
