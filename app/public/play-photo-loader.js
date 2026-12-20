// Joint photos with a named role in the opposite direction must not substitute
// for the current action. Unlabelled media get no role bonus. A reciprocal
// action remains valid if each visible role has a matching direction.
const rolePairs={
  behatol:['penetrating','receiving_penetration'],
  szop:['giving_oral','receiving_oral'],
  maszturbál:['giving_manual','receiving_manual']
};
export function photoRoleFit(acts,roles){
  if(!Array.isArray(acts)||!Array.isArray(roles))return 0;
  let matches=0;
  for(const {character_id:id,role,activity_id} of roles){
    if(!id)continue;
    const applicable=acts.filter(a=>rolePairs[a.act]?.includes(role)&&a.by!==a.to);
    if(!applicable.length)continue;
    const valid=applicable.filter(a=>a[rolePairs[a.act][0]===role?'by':'to']===id);
    if(!valid.length)return -1;
    const other=activity_id&&roles.find(r=>r.activity_id===activity_id&&r.role!==role&&rolePairs[valid[0].act].includes(r.role));
    if(other?.character_id&&!valid.some(a=>a.by===other.character_id||a.to===other.character_id))return -1;
    matches++;
  }
  return matches;
}

// Load off-stage. A late success or failure must not change a newer scene.
export async function preparePhoto(item,url,create=tag=>document.createElement(tag)){
  if(item.kind!=='video'){
    const image=create('img');
    image.src=url;
    await image.decode();
    return image;
  }
  const video=create('video');
  video.muted=true;video.loop=true;video.playsInline=true;video.preload='auto';
  return new Promise((resolve,reject)=>{
    const finish=fn=>{video.onerror=video.onloadedmetadata=video.onloadeddata=video.onseeked=null;fn();};
    video.onerror=()=>finish(()=>reject(Error('Video unavailable')));
    video.onloadedmetadata=()=>{if(item.start_at>0&&item.start_at<video.duration)video.currentTime=item.start_at;};
    video.onloadeddata=video.onseeked=()=>{if(!video.seeking)finish(()=>resolve(video));};
    video.src=url;
  });
}
