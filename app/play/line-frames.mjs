import {visibleSpatial} from './snapshot-staging.mjs';

// Visual evidence belongs to a particular utterance. Keep legacy descriptions
// readable, and never reconstruct a historical pose from a newer conversation.
export function installLineFrames(db){
  db.exec(`CREATE TABLE IF NOT EXISTS play_line_picture(line_id TEXT PRIMARY KEY,description TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS play_line_frames(line_id TEXT PRIMARY KEY,state_json TEXT NOT NULL)`);
}

export function readLineFrame(one,lineId){
  if(!lineId||!one("SELECT 1 FROM sqlite_master WHERE type='table' AND name='play_line_frames'"))return null;
  const row=one('SELECT state_json FROM play_line_frames WHERE line_id=?',lineId);
  if(!row)return null;
  return JSON.parse(row.state_json);
}

export function saveLineFrame(run,lineId,{members,guests,here,k,visual,body,scene_state,partial=false,palor_id,turn_start=false,initiative}){
  const ids=new Set([palor_id,...members,...guests]);
  // Store visible staging only, never raw evidence quotes or a later summary.
  const pose=body?{position:body.position,template:body.template,phase:body.phase,
    people:body.people?.filter(p=>ids.has(p.id)).map(({quote,...p})=>p),
    acts:body.acts?.filter(a=>ids.has(a.by)&&ids.has(a.to)).map(({quote,...a})=>a),
    ...(body.owner?.text?{owner:{text:body.owner.text}}:{})}:null;
  const expressions=Object.fromEntries(Object.entries(visual.expressions||{}).filter(([id,mood])=>ids.has(id)&&
    /^(alap|mosoly|figyel|flortol|nevet|ideges|meglepett|szomoru)$/.test(mood)));
  const spatial=body?.owner?.text?{}:visibleSpatial(scene_state,ids);
  const state={location_id:here?.location_id||null,place:here?.short_name||here?.name||'',path:here?.path||'',
    ...(Object.keys(spatial).length?{spatial}:{}),
    ...(Object.keys(expressions).length?{expressions}:{}),
    day:k.day,time:k.time,slot:k.slot,members,palor_id,guests,clothing:visual.clothing,body:pose,partial,...(turn_start?{turn_start:true}:{}),
    ...(turn_start&&['observe','lead'].includes(initiative)?{initiative}:{})};
  run('INSERT OR REPLACE INTO play_line_picture(line_id,description) VALUES(?,?)',lineId,visual.picture_description);
  run('INSERT OR REPLACE INTO play_line_frames(line_id,state_json) VALUES(?,?)',lineId,JSON.stringify(state));
}
