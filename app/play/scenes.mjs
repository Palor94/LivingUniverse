// Scene pictures, photo lists, the album and phone pictures for play mode, all chosen by the
// media director (split from play-mode.mjs, 2026-11-11).
import {clip} from '../world-common.mjs';
import {LEVELS as LV} from '../content-levels.mjs';
import {sceneRequirements} from '../media-context.mjs';
import {STAGE_ALLOW,BEATS,BEAT_WANT,PHONE_MOODS,anchorOf} from './rules.mjs';

export function createPlayScenes({one,all,fail,w,director,intimacyStage,clock,tree,currentNode,photoMoment}){
  const daypart=()=>clock().slot_index>=2?'night':'day';
  // Both entry points search the same library. Only the current situation limits the selection.
  function sceneOptions({cid,here,beat,company=[],body,clothing,context='',currentTurn=''}){
    const characters=[...new Set([cid,...(company||[]),w.palor()?.id].filter(Boolean))];
    const acts=body?.owner?.text?[]:body?.acts||[];
    const coverage=(clothing?.people||[]).filter(p=>characters.includes(p.id)).map(p=>p.coverage);
    const visible=coverage.some(c=>c?.whole_body==='bare'||c?.lower_body==='bare')?2:coverage.some(c=>c?.upper_body==='bare')?1:0;
    const want=Math.max(BEAT_WANT[beat]??0,visible);
    return {panel:'scene',characters,location_id:here?.location_id||null,mood:want?'intimate':'everyday',want,
      allow:LV[want],visibleLevel:visible,context,currentTurn,acts,requireSceneMatch:true,availableOnly:true,daypart:daypart(),onlyCast:true,samePlace:true};
  }
  async function sceneFor(moment){
    const {cid,conv,beat,currentTurn}=moment,pid=w.palor()?.id;
    const options=sceneOptions(moment);
    const prev=conv?one('SELECT sc.media_id,sc.start_at,sc.beat,l.created_at FROM play_line_scene sc JOIN active_play_lines l ON l.id=sc.line_id WHERE l.conversation_id=? ORDER BY l.rowid DESC LIMIT 1',conv.id):null;
    // They went somewhere together since that picture (2026-11-23): a new one for the new place.
    let movedAt=null;try{movedAt=JSON.parse(conv?.memo_json||'{}')?.moved_at||null;}catch{}
    const continuing=prev&&!(movedAt&&prev.created_at<=movedAt)&&
      (!moment.previousScene||moment.previousScene()?.media_id===prev.media_id);
    const improveOnCurrent=!!(continuing&&prev.beat===beat);
    if(improveOnCurrent&&!sceneRequirements(currentTurn,options.acts).hasContext)return null;
    // A book or walk can return after another activity. Only avoid repeating
    // the immediately preceding shot when opening a different beat.
    const r=await director.pick({...options,improveOnCurrent,after:continuing?prev.media_id:null,
      previousStart:prev?.start_at,exclude:continuing&&!improveOnCurrent?[prev.media_id]:[],limit:1});
    const i=r.items[0];if(!i)return null;
    let doc=null;try{doc=JSON.parse(one('SELECT d.document_json FROM world_review_sources s JOIN world_review_documents d ON d.source_id=s.id WHERE s.media_id=? ORDER BY s.rowid DESC LIMIT 1',i.media_id)?.document_json||'null');}catch{}
    return {media_id:i.media_id,kind:i.kind,level:i.level,start_at:i.start_at,cast:options.characters,
      display:{at_place:i.at_place,scene_match:true,moment_level:options.allow,fit:i.fit,
        match_grade:i.match_grade,match_reason:i.match_reason,scene_evidence:director.sceneEvidence(i.media_id,options.characters),
        with_palor:!!(pid&&one('SELECT 1 FROM depictions WHERE media_id=? AND character_id=?',i.media_id,pid)),
        description:i.description?clip(i.description,300):null,participant_roles:i.participant_roles||[],anchor:anchorOf(doc?.participants,cid),palor_anchor:pid?anchorOf(doc?.participants,pid):null}};
  }
  async function photos(cid,nodeId,{conversationId=null,lineId=null,context='',intimateWanted=false,after=null,beat=null}={}){
    if(!one('SELECT 1 FROM characters WHERE id=?',cid))throw fail('Character not found',404);
    const nodes=await tree(),byId=new Map(nodes.map(n=>[n.id,n])),here=byId.get(nodeId)||currentNode(nodes);
    const pid=w.palor()?.id,stage=intimacyStage(cid);
    const moment=conversationId!==null?photoMoment(conversationId,cid,here,lineId):
      {beat:BEATS.includes(beat)?beat:intimateWanted?'sex':'talk',currentTurn:context};
    if(!moment)return {place:here?.short_name||null,stage,hidden:0,want_level:null,photos:[]};
    const options=sceneOptions({cid,here,...moment});
    // A location-only catalogue lookup has no conversation to illustrate.
    const browse=conversationId===null&&!beat&&!intimateWanted&&(!context||context.trim().localeCompare(here?.short_name||here?.name,'hu',{sensitivity:'base'})===0);
    const r=await director.pick({...options,...(browse?{requireSceneMatch:false,allow:LV.at(-1),onlyAtPlace:true}:{}),after,limit:30});
    const list=r.items.map(i=>{let doc=null;try{doc=JSON.parse(one('SELECT d.document_json FROM world_review_sources s JOIN world_review_documents d ON d.source_id=s.id WHERE s.media_id=? ORDER BY s.rowid DESC LIMIT 1',i.media_id)?.document_json||'null');}catch{}
      return {media_id:i.media_id,kind:i.kind,at_place:i.at_place,with_palor:!!(pid&&one('SELECT 1 FROM depictions WHERE media_id=? AND character_id=?',i.media_id,pid)),intimate:i.level!=='non_intimate',level:i.level,match_grade:i.match_grade,match_reason:i.match_reason,
        seen:!!one('SELECT 1 FROM play_seen WHERE media_id=? AND character_id=?',i.media_id,cid),description:i.description?clip(i.description,300):null,participant_roles:i.participant_roles||[],reasons:i.reasons,confidence:i.confidence,start_at:i.start_at,fit:i.fit,
        anchor:anchorOf(doc?.participants,cid),palor_anchor:pid?anchorOf(doc?.participants,pid):null};});
    // A placed shot has direct evidence from this conversation even before it
    // acquires any catalogue tags. Keep other choices and their navigation.
    const shot=moment.snapshot;
    if(shot){
      const duplicate=list.findIndex(i=>i.media_id===shot.media_id);
      if(duplicate>=0)list.splice(duplicate,1);
      list.unshift({...shot,at_place:shot.at_place??true,with_palor:shot.with_palor??true,intimate:shot.level!=='non_intimate',
        seen:!!one('SELECT 1 FROM play_seen WHERE media_id=? AND character_id=?',shot.media_id,cid)});
    }
    return {place:here?.short_name||null,stage,hidden:r.hidden,want_level:r.want_level,photos:list.slice(0,30)};
  }
  // The album records what was actually displayed. Availability is independent of that history.
  async function album(cid){
    if(!one('SELECT 1 FROM characters WHERE id=?',cid))throw fail('Character not found',404);
    const pid=w.palor()?.id,stage=intimacyStage(cid);
    const r=await director.pick({panel:'scene',characters:pid&&pid!==cid?[cid,pid]:[cid],mood:'intimate',allow:LV.at(-1),limit:Infinity,diverse:false,forAlbum:true});
    const seen=new Map(all('SELECT media_id,seen_at FROM play_seen WHERE character_id=?',cid).map(x=>[x.media_id,x.seen_at]));
    const unlocked=r.items.filter(i=>seen.has(i.media_id)).map(i=>({media_id:i.media_id,kind:i.kind,level:i.level,seen_at:seen.get(i.media_id),blur:false})).sort((a,b)=>b.seen_at.localeCompare(a.seen_at));
    const locked=Object.fromEntries(LV.map(l=>[l,0]));for(const i of r.items)if(!seen.has(i.media_id))locked[i.level]++;
    return {character_id:cid,stage,unlocked,total:r.items.length,locked,hidden_by_stage:r.hidden};
  }
  async function sharedPhotos(cid,limit=24){
    const pid=w.palor()?.id;if(!pid||pid===cid||!one('SELECT 1 FROM characters WHERE id=?',cid))return [];
    const r=await director.pick({panel:'memory',characters:[cid,pid],mood:'everyday',allow:LV.at(-1),limit});
    return r.items.map(i=>({media_id:i.media_id,description:i.description?clip(i.description,400):null,intimate:i.level!=='non_intimate',level:i.level}));
  }
  async function phonePhoto(cid,wish,context,conversationId){
    if(!PHONE_MOODS[intimacyStage(cid)].includes(wish))return null;
    const sent=all('SELECT pm.media_id FROM play_line_media pm JOIN active_play_lines l ON l.id=pm.line_id JOIN play_conversations p ON p.id=l.conversation_id WHERE p.character_id=?',cid).map(r=>r.media_id);
    const last=conversationId?one('SELECT pm.media_id FROM play_line_media pm JOIN active_play_lines l ON l.id=pm.line_id WHERE l.conversation_id=? ORDER BY l.rowid DESC LIMIT 1',conversationId)?.media_id:null;
    const r=await director.pick({panel:'phone',characters:[cid],mood:wish,allow:STAGE_ALLOW[intimacyStage(cid)],progress:wish==='intimate'?1:null,context,daypart:daypart(),after:last,exclude:sent,limit:1});
    return r.items.find(i=>i.complete)||null;
  }
  return {sceneFor,photos,album,sharedPhotos,phonePhoto};
}
