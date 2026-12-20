// The catalogue groups the neighbourhood for discovery. Walking follows
// the photographed entrances instead. IDs survive name and provider changes.
export const district={
  junction:'217ea40d-38ad-40df-b7a0-1b42988b1190',
  ruin:'54352463-0496-4400-83aa-59ec54092fbf',
  hide:'1f9e35ef-3167-48ea-b442-28826062e525',
  wash:'ca0dcdbf-02db-4d1e-ac3c-6fa5e37f470d',
  yard:'c167b8ce-1c4a-4888-b5bb-65c2b14f3c8e',
  house:'95a06ad5-59ba-4865-8e44-0656f7eb1398',
  lounge:'3d66998d-8e9b-49bf-8480-af81ef879af5'
};
const {junction,ruin,hide,wash,yard,house,lounge}=district;
const links=new Map([
  [junction,[ruin,house,yard]],[ruin,[hide,yard,junction]],[hide,[wash,ruin]],
  [wash,[hide]],[yard,[ruin,junction]],[house,[lounge,junction]],[lounge,[house]]
]);
const live=n=>n&&!n.archived&&n.placed!==false;
export function districtDoors(nodes,id){
  if(!links.has(id)){
    // The rooms inside the house still return through the living room.
    if(!nodes.some(n=>n.id===id&&n.parent_id===house))return null;
    const entry=nodes.find(n=>n.id===lounge&&live(n));
    return entry?[{id:entry.id,name:entry.short_name||entry.name,relation:'back'}]:null;
  }
  const byId=new Map(nodes.map(n=>[n.id,n])),street=byId.get(junction)?.parent_id;
  const ids=[...links.get(id)];
  if(id===junction)ids.push(street);
  // Preserve additional rooms and future additions to the neighbourhood.
  for(const n of nodes)if(live(n)&&!links.has(n.id)&&n.kind!=='collection'&&
    n.parent_id===(id===lounge?house:id)&&id!==house&&!/autója|kocsija|furgon|kamion/i.test(n.short_name||n.name))ids.push(n.id);
  return ids.map(k=>byId.get(k)).filter(live).map(n=>({
    id:n.id,name:n.short_name||n.name,
    relation:n.id===street?'street':n.id===junction||id===lounge&&n.id===house||id===hide&&n.id===ruin||id===wash?'back':'next'
  }));
}

// Project old marker sets onto the corrected doors without rewriting a save
// on read. Once the editor saves this layout its choices (including removals) win.
export function districtMarkers(nodes,id,record){
  const doors=districtDoors(nodes,id),saved=record.exits||{};
  if(!doors)return saved;
  const out=Object.fromEntries(doors.filter(d=>saved[d.id]).map(d=>[d.id,saved[d.id]]));
  if(record.districtLayout===1)return out;
  const street=nodes.find(n=>n.id===junction)?.parent_id;
  if(id===junction)out[ruin]??={dir:'left'};
  if(id===hide){
    // The right opening shows a bed. Leave through the near edge instead.
    const old=out[ruin];
    if(!old||old.x===.67&&old.y===.5)out[ruin]={dir:'back'};
  }
  if(id===lounge)out[house]=saved[street]?.x!=null?saved[street]:out[house]||{dir:'back'};
  if(id===house)out[junction]??={dir:'back'};
  if(id===yard)out[junction]??={dir:'back'};
  return out;
}
