// The scene lives in the same revision as the accepted lines, body and arc.
// Do not cache it outside the memo: undo, rewind and retries restore that memo.
// Cast names are resolved per view. A new listener may see the present pose,
// but does not inherit remembered requests from a different audience.
import {updateActions,syncActionBody,sceneConflict,actionsPrompt} from './scene-actions.mjs';
import {updateDynamics,dynamicsPrompt} from './scene-dynamics.mjs';
import {positiveAnswer} from './intimate-choices.mjs';
import {updateMotives,motivesPrompt,motivesView} from './scene-motives.mjs';
import {updateMotion,motionActions,motionPrompt,motionConflict,motionView,pruneMotion} from './scene-motion.mjs';

export const sceneCast=people=>people.filter(p=>p?.id&&p.name).map(({id,name})=>({id,name}));

export function readScene(memo,cast,legacyLines=[]){
  if(cast.length<2)return null;
  const ids=cast.map(p=>p.id),saved=memo?.scene_state;
  const exists=[1,2].includes(saved?.v)&&Array.isArray(saved.cast_ids)&&saved.cast_ids[0]===ids[0];
  const present=id=>ids.includes(id);
  const known=entry=>present(entry.by)&&present(entry.to);
  const sameAudience=exists&&ids.every(id=>saved.cast_ids.includes(id));
  const unchanged=sameAudience&&ids.length===saved.cast_ids.length;
  if(unchanged&&saved.v===2)return saved;
  // A read never invents actions from old suggestions or writes a migration.
  // Import the existing tracker and arc when opening a pre-registry save.
  const body=memo?.body,arc=memo?.intimacy_arc;
  let initial=updateDynamics(null,{cast,playerId:ids[0],lines:[],arc:exists||arc?.phase==='closed'?null:arc,actions:[],control:{}});
  let recovered=[],last=null,replay=null;
  if((saved===undefined||unchanged&&saved.v===1)&&ids.length===2&&arc?.phase!=='closed'&&legacyLines.length){
    // Reconstruct a bounded suffix of public dialogue in the old pair only.
    // A move, a guest, or a previous ending is a hard boundary. The last
    // confirmed pose always wins over a past move in this reconstruction.
    const tail=legacyLines.slice(-24);
    const boundary=tail.findLastIndex(l=>l.speaker_id&&l.speaker_id!==ids[1]||
      memo?.moved_at&&l.created_at<=memo.moved_at||l.sex_active===false||l.beat==='after');
    let lines=[];
    for(const l of tail.slice(boundary+1)){
      if(!['palor','character'].includes(l.speaker)||!l.text||l.media)continue;
      lines.push({id:l.speaker==='palor'?ids[0]:ids[1],text:l.text});
      if(l.speaker==='palor')continue;
      const actions=[],turnId=l.id;
      const facts=updateActions(replay,{cast,playerId:ids[0],lines,turnId,roles:memo?.scene_roles,onAction:a=>actions.push(a)});
      const state={...facts,...updateDynamics(replay,{cast,playerId:ids[0],lines,turnId,actions})};
      const input={cast,playerId:ids[0],lines,turnId,actions,state};
      replay={...state,...updateMotives(replay,input),...updateMotion(replay,input)};
      lines=[];
      last=turnId;
    }
    if(replay){
      recovered=replay.history;
      for(const id of ids)if(!initial.individual[id].phase)initial.individual[id]=replay.individual[id];
      initial={...initial,requests:replay.requests,leader_id:replay.leader_id,tempo_id:replay.tempo_id,pace:initial.pace||replay.pace};
    }
  }
  const actions=exists?saved.actions:body?.owner?.text?[]:body?.acts;
  const state={v:2,cast_ids:ids,turn_id:exists?saved.turn_id:last,...initial,
    ...(sameAudience?{
      leader_id:present(saved.leader_id)?saved.leader_id:null,
      tempo_id:present(saved.tempo_id)?saved.tempo_id:null,
      pace:saved.pace,individual:Object.fromEntries(ids.map(id=>[id,saved.individual[id]||{phase:null}])),
      requests:saved.requests.filter(known),history:saved.history.filter(known)
    }:{history:recovered}),
    actions:(actions||[]).filter(known)};
  const earlier=unchanged&&saved.v===1?replay:sameAudience?saved:replay;
  // A newcomer can see posture, not why a previous audience reacted.
  const keep=entries=>Object.fromEntries(Object.entries(entries||{}).filter(([id,m])=>present(id)&&(!m.to||present(m.to))));
  const prior={...state,...pruneMotion(earlier,cast)};
  const input={cast,playerId:ids[0],state,body,lines:[],actions:[],corrected:true,turnId:state.turn_id};
  return {...state,...updateMotion(prior,input),motives:keep(earlier?.motives),emotions:keep(earlier?.emotions),
    reactions:(earlier?.reactions||[]).filter(known)};
}

// A request through the closeness panel needs a positive answer from its
// actual addressee. A silent "lead" turn already delegates the initiative.
function leadership({control,cast,initiative,gesture,lines}){
  if(control)return control;
  if(initiative==='lead'&&cast.length===2)return {leader_id:cast[1].id};
  const kind=gesture?.action?.kind;
  if(!['me','you'].includes(kind))return {};
  const answers=lines.filter(l=>l.id===gesture.target_id);
  if(answers.length!==1||!positiveAnswer(answers[0].text,kind))return {};
  return {leader_id:kind==='me'?cast[0].id:gesture.target_id};
}

export function advanceScene(previous,options){
  const {cast,turnId,body,lines,arc,ended}=options;
  if(!previous||ended)return {body,state:null};
  const playerId=cast[0].id;
  // Correcting one control is not a new account of the owner's pose.
  // Preserve all unrelated facts and the identity of the accepted turn.
  if(options.corrected&&(Object.hasOwn(options.control||{},'leader_id')||Object.hasOwn(options.control||{},'tempo_id'))){
    const {leader_id,tempo_id,requests}=updateDynamics(previous,{cast,playerId,control:options.control,actions:[]});
    const state={...previous,leader_id,tempo_id,requests};
    Object.assign(state,updateMotives(previous,{cast,state,corrected:true}));
    return {state,body};
  }
  // A move may fulfil a request and end within a single turn. Keep the
  // ordered evidence for this reduction only, never as current contact.
  const actions=[];
  const physical=updateActions(previous,{...options,playerId,onAction:a=>actions.push(a)});
  const control=leadership(options);
  const dynamics=updateDynamics(previous,{cast,playerId,lines,arc,control,pace:options.pace,turnId,actions});
  const state={v:2,turn_id:turnId,cast_ids:cast.map(c=>c.id),...physical,...dynamics};
  const input={...options,playerId,state,actions};
  Object.assign(state,updateMotion(previous,input));
  state.actions=motionActions(state);
  Object.assign(state,updateMotives(previous,input));
  // In a pair the partner already had a turn after every earlier Palor
  // gesture. An unmatched soft reaction is not an outstanding request.
  // Keep the accepted record intact for attribution, feedback and undo.
  if(turnId==='preview'&&cast.length===2){
    state.reactions=state.reactions.filter(r=>r.status!=='pending'||r.by!==playerId||r.turn_id===turnId);
  }
  let current=syncActionBody(body,state,cast,options.at);
  // The legacy body snapshot still describes the end of the last turn.
  // Don't show an old stance beside a newly narrated one during preview.
  const pose=state.spatial[playerId]?.posture;
  if(turnId==='preview'&&pose&&previous.spatial?.[playerId]?.posture!==pose&&current?.people?.length){
    const people=current.people.map(p=>p.id===playerId?
      {id:p.id,name:p.name,posture:pose,condition:p.condition}:
      cast.length===2?{...p,relative:'',facing:'',distance:''}:p);
    current={...current,people,position:''};
  }
  return {state,body:current};
}

export function scenePrompt(state,cast){
  if(!state)return '';
  const sections=[dynamicsPrompt(state,cast),actionsPrompt(state,cast),motionPrompt(state,cast),motivesPrompt(state,cast)].filter(Boolean);
  if(!sections.length)return '';
  return ['JELENETÁLLAPOT · a válasz és a javaslatok ezt kövessék.',...sections].join('\n');
}

// Keep the constraint beside the task as well as in the longer scene
// description. The speaker may invite a change, never take it for granted.
export function playerPosePrompt(state,cast){
  const player=cast[0],posture=state?.spatial?.[player?.id]?.posture;
  if(!posture||!player)return '';
  const access=posture==='hanyatt fekszik'?' A háta alul van, elölről vagy oldalról éred el.':'';
  const above=cast.length===2&&state.spatial[player.id].relative==='alul'&&state.spatial[cast[1].id]?.relative==='felül';
  return 'MOST '+player.name+' '+posture+'.'+access+(above?' Te már fölötte vagy. A korábbi pozícióba ne ugorj vissza.':'')+
    ' Ehhez igazítsd a saját mozdulatodat a válaszban és a body mezőben is. Ha fordulást kérsz, várj, amíg ő megteszi.';
}

// Only public current facts go back to Play. History, evidence and internal
// tracker data are private to the reducer, not part of a picture or a choice.
export function sceneView(state,cast){
  if(!state)return null;
  return {cast,player_id:cast[0].id,can_correct:cast.length===2,
    ...motionView(state,cast),...motivesView(state,cast),
    leader_id:state.leader_id,tempo_id:state.tempo_id,pace:state.pace,
    individual:Object.fromEntries(cast.map(({id})=>[id,{phase:state.individual[id]?.phase||null}])),
    requests:state.requests.map(({by,to,text,status,act})=>({by,to,text,status,act})),
    actions:state.actions.map(({by,to,act,with:part,target})=>({by,to,act,with:part,target}))};
}

export function choiceGuard(state,cast,body){
  if(!state)return null;
  const context={cast,playerId:cast[0].id,body};
  return text=>{
    const f=text.toLocaleLowerCase('hu').normalize('NFD').replace(/\p{M}/gu,'');
    if(state.pace==='slower'&&/\b(?:felgyorsitok|gyorsitok|gyorsabban|gyorsits|szaporabban)\b/u.test(f)&&
       !/\b(?:ne|nem)\b/u.test(f))return 'pace';
    if(cast.length===2&&!f.includes('?')){
      const reversed=(id,first,second)=>id&&(id===context.playerId?second:first).test(f);
      if(reversed(state.leader_id,/\b(?:meg mindig|tovabbra is) en (?:vezetek|iranyitok)\b/,/\b(?:meg mindig|tovabbra is) te (?:vezetsz|iranyitasz)\b/))return 'lead';
      if(reversed(state.tempo_id,/\baz en tempom(?:at|ban)\b/,/\ba te tempod(?:at|ban)\b/))return 'tempo';
    }
    return sceneConflict(text,state,context)||motionConflict(text,state,context);
  };
}
