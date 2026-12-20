// Match arrivalOf in place-network. Returning from inside a site (e.g. shore
// to lake) reaches the site itself. Entering from outside reaches its entry.
export function doorArrival(from,to,node){
  if(!to?.origin_id)return to;
  const seen=new Set();
  for(let p=from;p&&!seen.has(p.id);p=node(p.parent_id)){
    if(p.id===to.id)return to;
    seen.add(p.id);
  }
  return node(to.origin_id)||to;
}

// The camera can be several maps away from Palor. Resolve a button against
// his actual position and the physical network supplied with the roster.
export function previewArrival({id,fromId,lookup,entry,isMap,steps={},open}){
  const live=n=>n&&!n.archived&&n.placed!==false&&(!n.kind||n.kind==='place');
  const street=n=>n?.passage&&/^(utca|street)$/iu.test((n.short_name||n.name||'').trim());
  const physical=n=>street(n)?lookup(n.parent_id):n;
  const from=physical(lookup(fromId)),to=physical(lookup(id));
  const label=n=>n?.short_name||n?.name||'';
  const none={here:false,exact:false,direct:false,current:label(from),target:'',go:null};
  if(!live(to)||to.passage||!live(lookup(id))||!to.location_id&&!to.origin_id&&!isMap(to))return none;
  const exact=from?.id===to.id;
  // From the shore the lake itself is reachable. A building with an
  // entry-only shell always opens its real room, even from inside.
  const resolve=n=>n?.origin_id&&n.place_kind!=='nature'?lookup(n.origin_id):doorArrival(from,n,lookup);
  const desired=exact?from:resolve(to);
  if(!live(desired))return none;
  const step=steps[desired.id],direct=!exact&&step?.target===desired.id;
  let via=desired,target=desired;
  if(direct)via=lookup(step.via);
  else if(!exact&&desired.id!==from?.id&&!isMap(to)){
    const gate=entry(to);
    if(gate&&gate.id!==to.id){
      if(from&&entry(from)?.id===gate.id){
        // Already inside this branch. Follow the next real door instead of
        // starting the journey again at its outside entrance.
        if(!step)return none;
        via=lookup(step.via);target=lookup(step.target);
      }else{
        // A map-only grouping can have a real courtyard immediately below
        // it. Enter that branch at the first playable threshold.
        let threshold=to;
        for(let n=to;n;n=lookup(n.parent_id)){
          if(n.location_id||n.origin_id)threshold=n;
          if(n.id===gate.id)break;
        }
        via=target=resolve(threshold);
      }
    }
  }
  if(!live(target)||!live(via))return none;
  const here=target.id===from?.id;
  return {here,exact,direct,current:label(from),target:label(target),
    go:here&&isMap(target)?null:()=>open(here?target.id:via.id,!here)};
}

// The audit uses the same pin list as the playable town and regional maps.
export function mappedPlaces(town,kids){
  const visible=n=>n.placed!==false&&!n.passage&&!n.street_section&&n.place_kind!=='vehicle';
  const deep=id=>kids(id).filter(visible).flatMap(n=>[...(n.origin?[]:[n]),...deep(n.id)]);
  return town.region?deep(town.id):kids(town.id).filter(visible);
}

// A map can show both a site and several of its rooms as separate pins.
// Count each person at the deepest visible pin on his own path. A room
// hidden at this zoom still contributes to its nearest visible entrance.
export function mapRoster(nodes,people,pins=[]){
  const byId=new Map(nodes.map(n=>[n.id,n])),locations=new Map(),visible=new Set(pins);
  for(const n of nodes){
    if(!n.location_id||n.archived||n.placed===false)continue;
    // Two sibling aliases cannot establish which door a person is behind.
    locations.set(n.location_id,locations.has(n.location_id)?null:n);
  }
  const exact=p=>{
    const street=p.street_section_id||p.street_node_id;
    const n=street?byId.get(street):locations.get(p.location_id);
    // A direct appointment can carry only the actual street's location ID.
    // Give it the same destination as a timed walk through that street.
    if(n?.passage&&/^(utca|street)$/iu.test((n.short_name||n.name||'').trim())&&byId.get(n.parent_id)?.street_stop)
      return byId.get(n.parent_id);
    return n;
  };
  const ancestors=id=>{
    const path=new Set();
    for(let n=byId.get(id);n&&!path.has(n.id);n=byId.get(n.parent_id))path.add(n.id);
    return path;
  };
  const pinFor=id=>[...ancestors(id)].find(x=>visible.has(x));
  const exactRows=new Map(),totals=new Map(),assigned=new Map();
  const add=(map,id,p)=>{if(!map.has(id))map.set(id,[]);map.get(id).push(p);};
  for(const p of new Map(people.map(p=>[p.id,p])).values()){
    const n=exact(p);if(!n)continue;
    add(exactRows,n.id,p);
    const path=ancestors(n.id);
    for(const id of path)add(totals,id,p);
    const pin=[...path].find(id=>visible.has(id));
    if(pin)add(assigned,pin,p);
  }
  return {exact,pinFor,at:id=>exactRows.get(id)||[],within:id=>totals.get(id)||[],onPin:id=>assigned.get(id)||[]};
}
