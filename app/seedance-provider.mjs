import {sdkClient} from './seedream-provider.mjs';
import {safeDownload} from './safe-download.mjs';
import {GenerationError} from './image-providers.mjs';

export const videoModel='seedance-2-5';
export const videoSettings={network:'fast',tokenType:'spark',billingMode:'tokens',width:1280,height:720,duration:5,fps:24,numberOfMedia:1};
export const motion='A natural five-second continuation of the pictured conversation. Preserve both adult men, their clothing, faces, positions and surroundings. Subtle conversational gestures, natural blinking and a small nod. Keep both fully dressed throughout. Fixed camera, no cuts, no text.';
const fail=(code,message)=>{throw new GenerationError(code,message,409)};
export async function seedance({apiKey,manifest,bytes,onProviderJob,connect=sdkClient,download=safeDownload,timeoutMs=900000}){
  let client,timer,expired=false;
  const work=async()=>{
    client=await connect(apiKey);
    if(expired){client.dispose();return}
    const cost=await client.projects.estimateVideoCost({...videoSettings,model:videoModel,referenceImageCount:1});
    const spark=Number(cost.spark),usd=Number(cost.usd);
    if(![spark,usd].every(x=>Number.isFinite(x)&&x>0))fail('ESTIMATE_UNAVAILABLE','A Seedance nem adott érvényes díjbecslést.');
    if(!manifest)return {spark,usd};
    if(expired||spark>manifest.video_quote.spark||usd>manifest.video_quote.usd)fail('COST_LIMIT','A videó ára megváltozott. Kérj új becslést.');
    const project=await client.projects.create({...videoSettings,type:'video',modelId:videoModel,positivePrompt:motion,
      referenceImage:new Uint8Array(bytes),generateAudio:false,disableNSFWFilter:false});
    onProviderJob(project.id);
    const urls=await project.waitForCompletion();
    if(urls.length!==1)fail('INVALID_OUTPUT','A szolgáltató nem egyetlen videót adott vissza.');
    const result=await download(urls[0],{maxBytes:64000000,deadline:Date.now()+120000});
    const chunks=[];for await(const chunk of result.stream)chunks.push(chunk);
    return {bytes:Buffer.concat(chunks),request_id:project.id};
  };
  try{
    return await Promise.race([work(),new Promise((_,reject)=>{timer=setTimeout(()=>{expired=true;reject(Error('timeout'))},timeoutMs)})]);
  }catch(e){
    if(e instanceof GenerationError)throw e;
    fail('VIDEO_UNAVAILABLE',manifest?'A Seedance eredménye bizonytalan. Új rendelés előtt ellenőrizd a Sogni előzményeit.':'A Seedance díja nem kérhető le. Ellenőrizd a Sogni-kapcsolatot és a modell hozzáférését.');
  }finally{clearTimeout(timer);client?.dispose()}
}
