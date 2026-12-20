/** A story can involve people in different places. A null assignment makes
 * no claim about that participant. Historical corrections live beside the
 * immutable narrative and are joined by stable event ID only.
 */
export function eventPositions(row){
  const p=JSON.parse(row.payload_json),ids=Array.isArray(p.character_ids)?p.character_ids:[];
  const corrected=row.correction?JSON.parse(row.correction).character_locations:null;
  const locations=corrected||p.character_locations;
  // An observation records a finished encounter, not a reservation. Even a
  // later correction of the observed place must not displace a new routine.
  if(p.private_life&&p.observed_location_id){
    return {slot:p.slot,positions:new Map(),separate:!!locations&&ids.some(id=>locations[id]!==p.observed_location_id),adjusted:!!locations};
  }
  const positions=new Map(ids.map(id=>[id,locations?(Object.hasOwn(locations,id)?locations[id]:null):p.location_id||null]));
  const distinct=new Set(positions.values());
  return {slot:p.slot,positions,separate:distinct.size>1||!!locations&&distinct.has(null),adjusted:!!locations};
}
