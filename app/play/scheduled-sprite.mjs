// Exact, character-owned cutouts. Keep the schedule and private records on
// the server. Only a public action taking place in this room can select one.
import {placementFor,spriteCue} from '../public/sprite-plan.js';
export function scheduledSprite(person,task,location,bindings,others=[],photo={}){
  if(!location||task?.kind!=='schedule'||task.privacy!=='public'||task.location_id!==location||
    !task.activity||task.hygiene||person.street_walk||person.posture==='sleep')return null;
  for(const item of bindings||[]){
    if(item.character_id!==person.id||item.location_id!==location||item.activity!==task.activity||
      !['dressed','shirtless','swimwear'].includes(item.outfit))continue;
    const placement=placementFor(item.placement?.kind,item.placement);
    if((item.placement||item.image_id||item.image_sha256)&&(!placement||
      !photo.hash||item.image_sha256!==photo.hash||item.image_id!==photo.image))continue;
    const alone=item.partner&&!others.some(p=>p.id===item.partner&&!p.street_walk&&p.posture!=='sleep');
    if(alone&&!item.solo)continue;
    const sprite=person.room_poses?.find(s=>s.id===item.sprite_id&&s.character_id===person.id&&
      s.expression===item.expression&&s.outfit==='room_pose');
    if(!sprite)continue;
    return {sprite_id:sprite.id,character_id:person.id,location_id:location,outfit:item.outfit,
      cue:placement?spriteCue(item.activity):item.cue,scale:item.scale,
      ...(placement?{placement,image_id:item.image_id,image_sha256:item.image_sha256}:{}),...(alone?{solo:item.solo}:{})};
  }
  return null;
}
