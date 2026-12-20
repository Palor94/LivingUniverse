// Sleep is a temporary wardrobe default. Do not copy the private schedule into Play.
export const sleepActivity='Ruha nélkül alszik.';

export function sleepingActivity(activity){
  const text=String(activity||'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
  for(const clause of text.split(/[.,;!\n]/)){
    if(/\?|\b(?:nem|ebren|majd|fog|probal\w*|brigad|tobbiek|mialatt|amikor|ha|hogy|vagy|tegnap|miutan)\b/.test(clause))continue;
    if(/\b(?:(?:el|vissza|tovabb|at)?(?:alszik|aluszik)|(?:el|vissza)aludt|szundit|szundikal|szunyokal|szunnyad)\b/.test(clause)||
      /\b(?:alomba merul|melyen horkol)\b/.test(clause)||
      /^\s*(?:ejszakai |nappali |mely |rovid )?alvas\s*$/.test(clause))return true;
  }
  return false;
}

export function asleepAt(positions,id,location){
  if(!location||positions.get(id)!==location)return false;
  const detail=positions.details?.get(id);
  if(detail)return detail.kind==='sleep';
  const task=positions.why?.get(id);
  return ['schedule','intent_visit'].includes(task?.kind)&&task.location_id===location&&sleepingActivity(task.activity);
}
