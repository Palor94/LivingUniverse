// Pixel processing runs in a worker. Versioned derived WebP images stay in the
// browser cache outside OneDrive; originals and canonical references are unchanged.
const cache=new Map(),queue=[],STORE='lu-cutouts-v2-webp';
let active=0,seq=0;
const dataUrl=blob=>new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(reader.error);reader.readAsDataURL(blob);});
async function stored(url){try{const response=await(await caches.open(STORE)).match(url);return response?await response.blob():null;}catch{return null;}}
async function keep(url,blob){try{const store=await caches.open(STORE);await store.put(url,new Response(blob,{headers:{'Content-Type':blob.type,'Cache-Control':'private, max-age=31536000, immutable'}}));const keys=await store.keys();await Promise.all(keys.slice(0,Math.max(0,keys.length-128)).map(key=>store.delete(key)));}catch{}}
// Each active job owns its worker and timeout; queued jobs do not time out while
// another image is being processed. One corrupt image cannot poison the queue.
function drain(){while(active<2&&queue.length){
  const {url,resolve}=queue.shift(),id=++seq;let worker,timer,done=false;active++;
  const finish=blob=>{if(done)return;done=true;clearTimeout(timer);worker?.terminate();active--;resolve(blob);drain();};
  try{worker=new Worker(new URL('./sprite-cutout-worker.js',import.meta.url),{type:'module'});
    worker.onmessage=({data})=>{if(data.id===id)finish(data.blob||null);};worker.onerror=()=>finish(null);
    timer=setTimeout(()=>finish(null),30000);worker.postMessage({id,url});
  }catch{finish(null);}
}}
function process(url){return new Promise(resolve=>{queue.push({url,resolve});drain();});}
export function cutout(url){
  if(cache.has(url)){const hit=cache.get(url);cache.delete(url);cache.set(url,hit);return hit;}
  const result=(async()=>{const hit=await stored(url);if(hit)return dataUrl(hit);const blob=await process(url);if(!blob)return null;void keep(url,blob);return dataUrl(blob);})().catch(()=>null);
  cache.set(url,result);void result.then(src=>{if(!src&&cache.get(url)===result)cache.delete(url);});if(cache.size>64)cache.delete(cache.keys().next().value);
  return result;
}
