// One local, advisory comparison of a selected Play still. No external provider,
// catalogue writes, embeddings in reports or promotion of the result to canon.
import {fork} from 'node:child_process';
import {stat} from 'node:fs/promises';
import {cloudAvailabilityMany} from './duplicates.mjs';
import {qualityCrop} from './identity-quality.mjs';
import {MIN_DET,MIN_FACE_PX,SUGGEST,MARGIN,MISMATCH_OWN} from './identity-suggest.mjs';
import {sceneConcepts,sceneRequirements} from './media-context.mjs';
import {readLineFrame} from './play/line-frames.mjs';
import {frameKey} from './play/snapshot-match.mjs';
import {sameCrop} from './reference-crop.mjs';

export const METHOD='play-output-evidence-v2';
// In the short-lived local worker, keep at most one order's reference
// measurements. The caller re-reads and verifies the file before every lookup.
// Never cache a generated face or send a reference vector over IPC.
export function variantReferenceMemo(){
  let batch,entries;
  return id=>{
    if(!id||id!==batch){batch=id;entries=new Map();}
    const current=entries;
    return async (kind,ref,measure)=>{
      if(!id||!ref.sha256)return measure();
      const key=JSON.stringify([kind,ref.sha256,ref.crop]);
      if(current.has(key))return current.get(key);
      const value=await measure();
      if(current.size<16)current.set(key,value);
      return value;
    };
  };
}
export const clearFace=f=>f.score>=MIN_DET&&Math.min(f.box[2]-f.box[0],f.box[3]-f.box[1])>=MIN_FACE_PX;
export function faceAssignments(rows){
  // Require a margin in both directions. A single face can't stand for both men.
  return rows.map((row,i)=>{
    const best=Math.max(...row),j=row.indexOf(best);
    if(!(best>=SUGGEST)||row.some((v,k)=>k!==j&&v>best-MARGIN)||
        rows.some((other,k)=>k!==i&&other[j]>best-MARGIN))return null;
    return j;
  });
}
// These hints only explain uncertainty, never lower the identity threshold.
// In a strong profile the nose falls outside the two eye/mouth midpoints.
// Project onto their axis so tilting a head doesn't look like a side view.
function sideView(face){
  if(face?.kps?.length!==5)return false;
  const [le,re,n,lm,rm]=face.kps;
  const x=(le[0]+lm[0])/2,y=(le[1]+lm[1])/2;
  const dx=(re[0]+rm[0])/2-x,dy=(re[1]+rm[1])/2-y;
  const length=dx*dx+dy*dy;
  const along=(n[0]-x)*dx+(n[1]-y)*dy;
  return length>0&&(along<0||along>length);
}
export function sceneFaceEvidence(rows,faces,second=[]){
  const assigned=faceAssignments(rows);
  return rows.map((row,i)=>{
    const best=row.length?Math.max(...row):null;
    const j=row.indexOf(best),candidate=faces[j];
    const result={face:'unknown',index:null,face_similarity:Number.isFinite(best)?+best.toFixed(3):null};
    const unknown=face_reason=>({...result,face_reason});
    if(!faces.length)return unknown('obscured');
    if(!candidate)return unknown('no_reference');
    result.face_width_px=Math.round(candidate.box[2]-candidate.box[0]);
    // A second view is an independent cross-check. Never take the maximum
    // over portraits or promote a failed one-to-one assignment.
    const extra=second[i];
    if(extra?.length===row.length){
      const [k]=faceAssignments([extra]);
      if(k!=null&&k!==j)return unknown('conflicting_references');
      result.corroborated=k===j&&assigned[i]===j;
    }
    if(assigned[i]!=null)return {...result,face:'likely',index:j};
    if(best>=SUGGEST)return unknown('ambiguous');
    if(best<MISMATCH_OWN&&row.length===rows.length)return {...result,face:'unlikely'};
    if(sideView(candidate))return unknown('side_view');
    if(result.face_width_px<80)return unknown('small');
    return unknown('uncertain');
  });
}
export function uniquePerson(face,people){
  const [l,t,r,b]=face.box,x=(l+r)/2,y=(t+b)/2;
  const candidates=people.flatMap(({box:[a,c,d,e]},i)=>x>a&&x<d&&y>c&&y<c+(e-c)*.48?[i]:[]);
  return candidates.length===1?candidates[0]:null;
}
// Conservative geometry for a clear, nearly side-on seat or a straight body.
// Foreshortening, occluded legs and a leaning torso leave the pose unknown.
export function visiblePosture(points){
  if(![5,6,11,12,13,14,15,16].every(k=>points[k]?.[2]>=.65))return null;
  const centre=k=>[(points[k][0]+points[k+1][0])/2,(points[k][1]+points[k+1][1])/2];
  const s=centre(5),h=centre(11),k=centre(13),a=centre(15);
  const torso=Math.hypot(s[0]-h[0],s[1]-h[1]);
  if(torso<40)return null;
  const vertical=(x,y)=>y[1]-x[1]>.55*torso&&Math.abs(y[0]-x[0])<.35*torso;
  const horizontal=(x,y)=>Math.abs(y[0]-x[0])>.55*torso&&Math.abs(y[1]-x[1])<.3*torso;
  if(vertical(s,h)&&vertical(k,a)){
    if(vertical(h,k))return 'standing';
    if(horizontal(h,k))return 'sitting';
  }
  if(horizontal(s,h)&&horizontal(h,k)&&horizontal(k,a)&&Math.abs(s[0]-a[0])>2.2*torso)return 'lying';
  return null;
}
const tagMap={kiss:'kissing',hug:'hugging',embrace:'hugging',on_bed:'bed',fellatio:'oral_activity',
  handjob:'manual_activity',masturbation:'manual_activity',anal:'penetration',lying_on_back:'lying',lying_on_side:'lying',
  holding_book:'book',drinking_glass:'glass'};
const locations=new Set(['bedroom','bed','sofa','chair','kitchen','hospital','bathtub','train','car','pier','shower','outdoors','indoors','bathroom','beach','office']);
const outdoors=['beach','forest','park','street','outdoors'];
const clothes=['shirt','jacket','coat','suit','hoodie','t-shirt','sweater','sleeveless_shirt'];
const any=(set,values)=>values.some(s=>set.has(s));
export function compareScene(expected,seen){
  const {people,faces,tags=[]}=seen;
  const observed=new Set(tags.filter(t=>t.score>=.6).map(t=>tagMap[t.name]||t.name));
  const strong=new Set(tags.filter(t=>t.score>=.85).map(t=>tagMap[t.name]||t.name));
  const issues=[];
  const actors=seen.actors.map((a,i)=>{
    const wanted=expected.slots?.[i]?.posture;
    const pose_fit=!wanted||a.face!=='likely'||!a.posture?'unknown':a.posture===wanted?'supported':'check';
    if(pose_fit==='check'&&!issues.includes('pose'))issues.push('pose');
    return {...a,pose_fit};
  });
  const excess=people>expected.people&&faces>expected.people;
  if(people>expected.people||faces>expected.people)issues.push('extra_people');
  if(actors.some(a=>a.face==='unlikely'))issues.push('face');
  if(seen.anatomy==='extra')issues.push('anatomy');
  const primary=expected.activity.filter(a=>!['talking','gesturing','looking_at_each_other','looking_away','touching'].includes(a));
  const required=primary.length?primary:expected.activity;
  const activity=required.length&&required.every(a=>observed.has(a))?'supported':'unknown';
  const place=any(observed,expected.place)?'supported':'unknown';
  if(place==='unknown'&&(any(strong,outdoors)&&any(new Set(expected.place),['indoors','bedroom','kitchen','bathroom','office'])||
      strong.has('indoors')&&any(new Set(expected.place),outdoors)))issues.push('place');
  const bare=['nude','completely_nude','shirtless','bare_chest'];
  let clothing='unknown';
  if(expected.clothing==='covered'||expected.clothing==='bare'){
    const covered=expected.clothing==='covered';
    if(any(strong,covered?bare:clothes)){issues.push('clothing');clothing='check';}
    else if(any(observed,covered?clothes:bare))clothing='supported';
  }
  if(activity==='unknown'&&expected.activity.length&&
    (expected.activity.includes('sleeping')&&any(strong,['running','walking'])||
     expected.activity.includes('reading')&&any(strong,['running','swimming','sleeping'])||
     expected.activity.includes('swimming')&&any(strong,['reading','sleeping','running'])||
     expected.activity.includes('standing')&&strong.has('lying')||
     expected.activity.includes('lying')&&strong.has('standing')))issues.push('activity');
  const verdict=excess?'conflict':issues.length?'partial':activity==='supported'&&
    people===expected.people&&actors.length===expected.people&&actors.every(a=>a.face==='likely')?'match':'unknown';
  return {method:METHOD,verdict,reason:issues[0],issues,actors,people,faces,activity,place,clothing,anatomy:seen.anatomy,
    models:seen.models,source_sha256:seen.sha256,canon_changed:false,identity_verified:false};
}
function requirements(frame,brief){
  const actors=brief.character_ids,coverage=actors.map(id=>frame?.clothing?.people?.find(p=>p.id===id)?.coverage?.upper_body);
  const clothing=coverage.every(v=>v==='bare')?'bare':coverage.every(v=>v==='covered')?'covered':null;
  const location=frame?.place||'',words=String(brief.prompt||'').split('\n').find(l=>l.startsWith('Scene: '))||'';
  const place=[...sceneConcepts(location)].filter(l=>locations.has(l));
  for(const [key,re] of Object.entries({beach:/strand|part\b/i,bathroom:/fürdőszoba/i,office:/iroda/i,outdoors:/utca|szabadban|park\b/i}))
    if(re.test(location))place.push(key);
  const slots=actors.map(id=>{
    const p=!frame?.body?.owner?.text&&(frame?.spatial?.[id]?.posture||frame?.body?.people?.find(p=>p.id===id)?.posture);
    return {posture:p==='áll'?'standing':p==='ül'?'sitting':p&&/fekszik$/u.test(p)?'lying':null};
  });
  return {people:actors.length,slots,activity:sceneRequirements(words,frame?.body?.owner?.text?[]:frame?.body?.acts||[]).required,place,clothing};
}
function offlineRunner(){
  let child,timer,waiting;
  const close=()=>{clearTimeout(timer);const old=child;child=null;old?.kill();};
  function idle(delay){clearTimeout(timer);timer=setTimeout(close,delay);timer.unref?.();}
  function start(){
    if(child?.connected)return child;
    const proc=child=fork(new URL('./scene-output-worker.mjs',import.meta.url),[],{
      execArgv:[],stdio:['ignore','ignore','ignore','ipc'],windowsHide:true});
    proc.unref();proc.channel.unref();
    const failed=()=>{if(child===proc){close();waiting?.(null);}};
    proc.once('error',failed);proc.once('exit',failed);
    proc.on('message',value=>{if(child===proc)waiting?.(value);});
    return proc;
  }
  const analyze=input=>new Promise((resolve,reject)=>{
    const proc=start();
    clearTimeout(timer);
    timer=setTimeout(()=>{close();waiting?.(null);},25000);
    waiting=value=>{
      waiting=null;clearTimeout(timer);
      if(child)idle(30000);
      if(value?.ok)resolve(value.result);else reject(Error('LOCAL_CHECK_UNAVAILABLE'));
    };
    proc.send(input);
  });
  analyze.close=close;
  analyze.warm=()=>{if(!waiting){start().send({warm:true});idle(90000);}};
  return analyze;
}
export function createSceneReview({one,safeFile,analyze=offlineRunner()}){
  let queue=Promise.resolve();
  async function review({order,mediaId,sha256,manifest}){
    const target=one("SELECT * FROM active_media WHERE id=? AND kind='image'",mediaId);
    if(!target||!manifest.characters?.length)return {verdict:'unknown',reason:'unavailable'};
    const frame=readLineFrame(one,order.brief.line_id),stamp=order.brief.snapshot_origin?.frame_key;
    const expected=requirements(!frame||stamp&&frameKey(frame)!==stamp?null:frame,order.brief);
    const file=await safeFile(target);
    const actors=[];
    for(const c of manifest.characters){
      const actor={slot:c.slot};actors.push(actor);
      const canon=one('SELECT id,references_json FROM canon WHERE character_id=? ORDER BY rowid DESC LIMIT 1',c.character_id);
      if(!canon||canon.id!==c.revision_id)continue;
      const refs=JSON.parse(canon.references_json);
      // If the submitted reference is a group shot, the original revision's
      // explicit face crop may still be used locally. It never leaves this PC.
      const candidates=[...(c.references||[]),...refs.filter(r=>r.role==='face'&&r.crop)];
      for(const ref of candidates){
        if(!['face','body'].includes(ref.role)||ref.media_id===mediaId||!ref.sha256||ref.sha256===sha256)continue;
        // For a pair, allow one independent, current, approved face crop
        // per man as a local cross-check. Never upload it or use a sprite.
        const role=ref.role==='face'&&actor.face?'secondFace':ref.role;
        if(actor[role]||role==='secondFace'&&(!ref.crop||manifest.characters.length>2||actor.face.sha256===ref.sha256))continue;
        if(!refs.some(r=>r.media_id===ref.media_id&&r.sha256===ref.sha256&&r.role===ref.role&&sameCrop(r.crop,ref.crop)&&(!ref.reference_id||ref.reference_id===r.reference_id)))continue;
        const m=one("SELECT * FROM active_media WHERE id=? AND kind='image'",ref.media_id);
        if(!m||!ref.crop&&one('SELECT count(*) n FROM depictions WHERE media_id=?',ref.media_id)?.n!==1)continue;
        try{actor[role]={file:await safeFile(m),crop:qualityCrop(ref.crop),sha256:ref.sha256};}catch{}
      }
    }
    const paths=[...new Set([file,...actors.flatMap(a=>[a.face?.file,a.secondFace?.file,a.body?.file]).filter(Boolean)])];
    const availability=await cloudAvailabilityMany(paths);
    if(availability.get(file)!=='local'||(await stat(file)).size>20*1024*1024)throw Error('UNAVAILABLE');
    for(const a of actors)for(const k of ['face','secondFace','body'])if(a[k]&&availability.get(a[k].file)!=='local')delete a[k];
    const batch=manifest.n>1&&manifest.n<=4?order.run_id:null;
    const seen=await analyze({file,sha256,actors,batch,explicit:order.brief.content_expected==='sexual_activity'});
    return compareScene(expected,seen);
  }
  // Serialize bounded CPU work. Unload the models after a short idle period.
  const check=args=>{
    const result=queue.then(()=>review(args));queue=result.catch(()=>{});return result;
  };
  check.warm=()=>analyze.warm?.();
  check.close=()=>analyze.close?.();
  return check;
}
