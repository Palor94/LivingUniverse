import {createHash} from 'node:crypto';
import {isDeepStrictEqual as same} from 'node:util';
import {sceneRequirements} from '../media-context.mjs';
import {RANK} from '../content-levels.mjs';
import {isIntimacyStop} from './intimacy-direction.mjs';

// A manual correction can replace the frame without adding a line. Keep only a
// fingerprint on the order, never a second copy of the visual description.
export const frameKey=frame=>createHash('sha256').update(JSON.stringify(frame)).digest('hex');
const sorted=values=>[...values].sort();
const ordered=l=>['picture_order','native_order'].includes(l.scene?.source);
const actions=body=>sorted((body?.acts||[]).map(a=>JSON.stringify([a.by,a.to,a.act,a.with,a.target])));
const clothing=frame=>sorted((frame.clothing?.people||[]).map(p=>JSON.stringify([p.id,p.coverage,
  !!p.undressing,!!p.sleeping,sorted((p.items||[]).filter(i=>i.state!=='removed').map(i=>JSON.stringify([i.slot,i.name,i.state])))])));
const conflicts=(a,b)=>a.length&&b.length&&!a.some(x=>b.includes(x));
const fold=s=>String(s||'').trim().toLocaleLowerCase('hu').replace(/[.!?]+$/u,'').replace(/\s+/gu,' ');

// Fixed posture, relative placement and directed contact are authoritative.
// A new wording of the summary, gaze or gestures can reduce the fit independently.
function poseFits(a,b,penalize){
  if((a?.owner?.text||'')!==(b?.owner?.text||'')||a?.template!==b?.template)return false;
  if(a?.phase!==b?.phase)penalize('mozdulat',7);
  const position=fold(a?.position),now=fold(b?.position);
  if(position!==now){
    const from=sceneRequirements(position),to=sceneRequirements(now);
    if(conflicts(from.poses,to.poses)||conflicts(from.supports,to.supports))return false;
    penalize('pózleírás',position&&now?5:7);
  }
  for(const person of a?.people||[]){
    const next=b?.people?.find(p=>p.id===person.id);
    for(const key of ['posture','relative']){
      if(person[key]&&next?.[key]&&person[key]!==next[key])return false;
      if(person[key]&&!next?.[key])penalize('hiányos testhelyzet',8);
    }
    for(const [key,reason,points] of [['hands','kéztartás',11],['legs','lábtartás',12],['facing','tekintet',9],['where','elhelyezkedés',10]]){
      if(!person[key]||fold(person[key])===fold(next?.[key]))continue;
      if(key==='where'&&next?.where&&conflicts(sceneRequirements('ül '+person.where).supports,sceneRequirements('ül '+next.where).supports))return false;
      penalize(reason,next?.[key]?points:4);
    }
  }
  return true;
}

function spatialFits(first,next,penalize){
  for(const [id,p] of Object.entries(first.spatial||{})){
    const now=next.spatial?.[id];
    if(!now)continue;
    for(const k of ['posture','relative','orientation','to','left_id','right_id'])
      if(p[k]&&now[k]&&p[k]!==now[k])return false;
    const changed=k=>p[k]&&now[k]&&p[k]!==now[k];
    if(['gaze','gaze_id'].some(changed))penalize('tekintet',9);
    if(['left','right','left_surface','right_surface','left_target','right_target'].some(changed))penalize('kéztartás',11);
    if(changed('distance'))penalize('elhelyezkedés',10);
  }
  return true;
}

// A common "talking" or "looking away" is insufficient when the main activity changes.
const gesture=new Set(['talking','gesturing','looking_back','looking_away','looking_at_each_other']);
const mainActions=activity=>activity.required.filter(a=>!gesture.has(a)&&!activity.poses.includes(a));

function exchange(lines,index){
  let start=index;
  while(start>0&&!lines[start].turn_start&&lines[start].speaker!=='palor'&&!lines[start-1].beat)start--;
  return lines.slice(start,index+1).map(l=>l.text).join('. ');
}

// These points measure scene continuity, not a probability of visual identity.
// Count each kind of drift once, even over long conversations. A contradiction
// at ANY intermediate turn invalidates the picture, even after returning.
function assess(lines,index,{locationId,palorId,members,guests,readFrame,committedAt,catalogueValid}){
  if(index<0)return null;
  const line=lines[index],s=line.scene,catalogue=!ordered(line),first=readFrame(line.id);
  if(!s.scene_match||s.ordered_current===false||s.output_review?.verdict==='conflict'||
    s.frame_key&&(!first||frameKey(first)!==s.frame_key))return null;
  if(catalogue&&(RANK[s.level]>RANK[s.moment_level]||catalogueValid&&!catalogueValid(s)))return null;
  const sameCast=f=>f.location_id===locationId&&f.palor_id===palorId&&
    same(sorted(f.members||[]),sorted(members))&&same(sorted(f.guests||[]),sorted(guests));
  if(first&&!sameCast(first))return null;
  const changes=new Map();
  const penalize=(reason,n)=>changes.set(reason,Math.max(changes.get(reason)||0,n));
  const result=()=>{
    const initial=catalogue?s.catalogue_grade??s.match_grade??90:100;
    let grade=Math.max(0,initial-[...changes.values()].reduce((a,b)=>a+b,0));
    const reasons=[...changes.keys()];
    if(s.output_review?.verdict==='partial'){
      grade=Math.min(grade,70);
      reasons.unshift('részleges képi egyezés');
    }
    return {line,grade,reason:reasons.length?'Eltérés · '+reasons.join(', '):catalogue?s.match_reason||'Illik a jelenethez':'A jelenet változatlan'};
  };
  if(index===lines.length-1)return s.history_only?null:result();
  if(!first||first.partial||!first.clothing||!line.beat)return null;
  const acts=actions(first.body),dress=clothing(first);
  const initial=sceneRequirements(exchange(lines,index));
  let verified=catalogue||s.ordered_current===true||s.source==='picture_order'&&!s.history_only;
  for(let i=index+1;i<lines.length;i++){
    const next=lines[i],frame=readFrame(next.id);
    if(!frame||!sameCast(frame)||isIntimacyStop(next.text)||/\*\s*(megállok|megállunk|abbahagyom|abbahagyjuk)\b/iu.test(next.text))return null;
    if(frame.partial){
      if(i===lines.length-1)return null;
      continue;
    }
    // Legacy orders lack the capture flag. Use the actual commit clock, since
    // story time can differ from the computer's clock by days.
    if(!verified){
      if(!(committedAt?.(next.id)>s.requested_at))return null;
      verified=true;
    }
    if(!next.beat||!frame.clothing||!same(dress,clothing(frame))||!poseFits(first.body,frame.body,penalize)||
      !spatialFits(first,frame,penalize)||!same(acts,actions(frame.body))||line.sex_active!==next.sex_active)return null;
    if(!acts.length){
      const current=sceneRequirements(exchange(lines,i));
      if(line.beat!==next.beat||conflicts(initial.poses,current.poses)||conflicts(initial.supports,current.supports))return null;
      const before=mainActions(initial),after=mainActions(current);
      if(after.length&&!after.some(a=>before.includes(a)))return null;
      if(!after.length&&before.length)penalize('a mozdulat nincs megismételve',9);
      if(!before.length&&current.poses.length&&!initial.poses.length&&
        !current.poses.some(p=>sceneRequirements(first.body?.position).poses.includes(p)))return null;
    }
    if(!same(first.expressions||{},frame.expressions||{}))penalize('arckifejezés',4);
  }
  return result();
}

// Retain the single-picture API for callers that only need automatic matches.
export function matchingSnapshot(lines,context){
  const candidate=assess(lines,lines.findLastIndex(ordered),context);
  return candidate?.grade>=75?candidate.line:null;
}

// Only the read model gets these fields. No history row or media link moves.
// A thumbnail can accompany the best automatic picture, but cannot take over.
export function projectSceneMatch(lines,context){
  const current=lines.at(-1)?.id;
  if(!current)return null;
  for(const {scene} of lines)if(scene){delete scene.current_for;delete scene.preview_for;}
  const entries=[lines.findLastIndex(l=>ordered(l)&&l.scene.ordered_current!==false),
    lines.findLastIndex(l=>l.scene?.moment_level&&!ordered(l))];
  const candidates=[];
  for(const index of entries){
    if(index<0)continue;
    const s=lines[index].scene;
    if(!ordered(lines[index]))s.catalogue_grade??=s.match_grade??90;
    const fit=assess(lines,index,context);
    s.match_grade=fit?.grade??0;
    s.match_band=s.match_grade>=90?'full':s.match_grade>=75?'near':s.match_grade>=60?'preview':'history';
    s.match_reason=fit?.reason||'A kép az eredeti pillanathoz tartozik';
    if(fit&&fit.grade>=60)candidates.push(fit);
  }
  candidates.sort((a,b)=>b.grade-a.grade);
  const preview=candidates.find(c=>c.grade<75);
  if(preview)preview.line.scene.preview_for=current;
  const best=candidates[0];
  if(!best||best.grade<75)return null;
  best.line.scene.current_for=current;
  return best.line.scene;
}
