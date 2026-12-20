import {createRequire} from 'node:module';
import {randomUUID} from 'node:crypto';
import os from 'node:os';
import path from 'node:path';
import {safeDownload} from './safe-download.mjs';
import {GenerationError} from './image-providers.mjs';

export const seedreamModel='seedream-5-5-uncensored';

export function sdkClient(apiKey){
  const base=process.env.LOCALAPPDATA||path.join(os.homedir(),'.local','share');
  const require=createRequire(path.join(base,'LivingUniverse','sogni-sdk','package.json'));
  const {SogniClient}=require('@sogni-ai/sogni-client');
  return SogniClient.createInstance({appId:'living-universe-'+randomUUID(),appSource:'living-universe',network:'fast',apiKey,logLevel:'none'});
}

// Timing is optional. Invoke at the boundary, but never wait for telemetry or
// turn a failed observer into a failed (and possibly already billed) image.
async function markTime(observer){
  try{await observer?.();}catch{}
}

export async function seedreamImage({manifest,references,apiKey,onProviderJob,onProviderSubmit,onProviderReady,estimate=false,connect=sdkClient,download=safeDownload,timeoutMs=600000}){
  let client,timer,submitted=false;
  const [width,height]=manifest.size.split('x').map(Number), count=manifest.n||1;
  const work=async()=>{
    client=await connect(apiKey);
    if(expired){client.dispose();throw new Error('Connection timed out');}
    const cost=await client.projects.estimateCost({network:'fast',tokenType:'spark',billingMode:'tokens',model:seedreamModel,
      imageCount:count,stepCount:1,previewCount:0,contextImages:references.length,width,height,outputFormat:'png'});
    const spark=Number(cost.spark),usd=Number(cost.usd);
    if(!Number.isFinite(spark)||spark<=0||!Number.isFinite(usd)||usd<=0)throw new GenerationError('ESTIMATE_UNAVAILABLE','Seedream returned no confirmed price.',502);
    if(estimate)return {source:'sogni',capacity_units:spark,token_type:'spark',spark,usd,estimated_at:new Date().toISOString()};
    const approved=manifest.sogni_estimate;
    // Owner 2026-11-30: a price rise since the quote still starts; only the configured
    // capacity ceiling stops a run (an empty balance comes back as a provider error).
    if(!approved||!Number.isFinite(approved.spark)||!Number.isFinite(manifest.max_estimated_capacity_units)||
      spark>manifest.max_estimated_capacity_units)throw new GenerationError('COST_LIMIT','The Seedream quote exceeds the capacity ceiling.',409);
    if(expired)throw new GenerationError('ESTIMATE_UNAVAILABLE','Seedream timed out before submission.',502);
    submitted=true;
    const request={type:'image',network:'fast',tokenType:'spark',billingMode:'tokens',modelId:seedreamModel,
      positivePrompt:manifest.provider_prompt,numberOfMedia:count,contextImages:references.map(r=>new Uint8Array(r.bytes)),
      width,height,sizePreset:'custom',outputFormat:'png',seedreamBackground:manifest.background||'opaque',disableNSFWFilter:manifest.safe_content_filter===false};
    void markTime(onProviderSubmit);
    const project=await client.projects.create(request);
    onProviderJob?.(project.id);
    const urls=await project.waitForCompletion();
    if(urls.length!==count)throw new GenerationError('PROVIDER_RESULT_INVALID','Seedream returned an unexpected number of images.',502);
    void markTime(onProviderReady);
    const outputs=[];
    for(const url of urls){
      const response=await download(url,{maxBytes:20*1024*1024,deadline:Date.now()+60000});
      const chunks=[];for await(const chunk of response.stream)chunks.push(chunk);
      const bytes=Buffer.concat(chunks);
      if(bytes.length<33||!bytes.subarray(0,8).equals(Buffer.from('89504e470d0a1a0a','hex')))throw new GenerationError('PROVIDER_RESULT_INVALID','Seedream returned an invalid PNG.',502);
      outputs.push({bytes,request_id:project.id,usage:null,revised_prompt:null});
    }
    return {...outputs[0],...(count>1?{outputs}:{})};
  };
  let expired=false;
  try{
    return await Promise.race([work(),new Promise((_,reject)=>{timer=setTimeout(()=>{expired=true;reject(new Error('timeout'));},timeoutMs);})]);
  }catch(error){
    if(error instanceof GenerationError)throw error;
    // Keep the provider's own reason (bounded, single line) so the owner sees why it stopped.
    const reason=String(error?.message||error?.code||'').replace(/\s+/g,' ').trim().slice(0,200);
    // Sogni states it outright when a declined project cost nothing: that is a refusal, not an unknown bill.
    if(submitted&&(/\bnothing was charged\b/i.test(reason)||Number(error?.code)===4103||/\b4103\b/.test(reason)))throw new GenerationError('PROVIDER_REJECTED','Sogni declined the request; nothing was charged. No automatic resubmission or rewording. Sogni: '+reason,502);
    throw new GenerationError(submitted?'PROVIDER_OUTCOME_UNKNOWN':'ESTIMATE_UNAVAILABLE',
      (submitted?'Inspect the Seedream project before any further submission.':'Seedream could not verify the account or price. Check the key, model agreement and Premium Spark balance.')+(reason?' Sogni: '+reason:''),502);
  }finally{clearTimeout(timer);client?.dispose();}
}
