import {groupMemoOf,listeningGroup} from './group-conversation.mjs';

const modes=['player','mutual','partner'];
export const steppedOut=(memo,id)=>memo?.scene_state?.individual?.[id]?.phase==='left';
export function controlView(c,ids,memo=groupMemoOf(c)){
  const saved=c?.status==='open'&&c.channel==='in_person'&&memo?.scene_control;
  const mode=modes.includes(saved?.mode)?saved.mode:'mutual';
  if(mode==='partner'&&saved.leader_id&&c.mode==='group'){
    if(ids?.includes(saved.leader_id)&&!steppedOut(memo,saved.leader_id))
      return {control_mode:mode,control_leader_id:saved.leader_id};
    // A departing partner never silently hands his invitation to someone else.
    return {control_mode:'mutual',control_leader_id:null};
  }
  return {control_mode:mode,control_leader_id:null};
}

// Intent only. Does not fabricate dialogue, consent, physical roles or a new turn.
export function setControl({one,run,inFlight,participantsOf,checkSilentScene,fail},id,body,here){
  if(!body||!modes.includes(body.mode)||Object.keys(body).some(k=>
    !['mode','leader_id','expected_mode','expected_line_id','expected_leader_id'].includes(k)))
    throw fail('Érvénytelen irányítás.',400);
  const c=one('SELECT * FROM play_conversations WHERE id=? AND rewound_at IS NULL',id);
  if(!c)throw fail('Conversation not found',404);
  if(c.channel!=='in_person'||c.status!=='open'||!here||c.location_id!==(here.location_id||null))
    throw fail('A jelenet már nem itt zajlik.',409);
  if([id,c.character_id,'group:'+id,'guest:'+id].some(key=>inFlight.has(key)))
    throw fail('Várd meg a folyamatban lévő választ.',409);
  const ids=c.mode==='group'?listeningGroup(c,participantsOf(c)):[c.character_id];
  checkSilentScene(here,ids);
  const memo=groupMemoOf(c),view=controlView(c,ids,memo);
  if(body.leader_id!=null&&(c.mode!=='group'||body.mode!=='partner'||!ids.includes(body.leader_id)||steppedOut(memo,body.leader_id)))
    throw fail('Csak a jelenetben részt vevő férfit választhatod.',409);
  const last=one('SELECT id FROM active_play_lines WHERE conversation_id=? ORDER BY rowid DESC LIMIT 1',id)?.id??null;
  if(body.expected_line_id!==last||body.expected_mode!==view.control_mode||
    (body.expected_leader_id??null)!==view.control_leader_id)
    throw fail('A jelenet közben megváltozott. Frissítsd a beszélgetést.',409);
  if(body.mode==='mutual')delete memo.scene_control;
  else memo.scene_control={mode:body.mode,leader_id:body.leader_id??null};
  run('UPDATE play_conversations SET memo_json=? WHERE id=?',JSON.stringify(memo),id);
  return controlView(c,ids,memo);
}
