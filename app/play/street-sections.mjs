import {anchorOf,isPassage,isRegion,isSettlement,kindOf,walkOnly} from '../place-network.mjs';
import {routineTravel} from './routine-travel.mjs';

// These are public directions on a Play map. Never put a resident's name,
// a street address or a made-up business into the catalogue or a scene.
const labels={
  hospital:'Kórház előtti utca', home:'Lakóutca', shop:'Üzletek előtti járda',
  transit:'Megálló környéke', bus:'Buszmegálló', square:'Tér', school:'Iskola előtti utca', public:'Intézmények környéke',
  work:'Munkahelyek környéke', park:'Park melletti sétány', shore:'Parti sétány'
};
function sectionKind(n){
  const name=n.short_name||n.name;
  if(kindOf(n)==='home')return 'home';
  if(/kórház/iu.test(name))return 'hospital';
  if(/buszmegálló/iu.test(name))return 'bus';
  if(/megálló|állomás|metró|metro|pályaudvar/iu.test(name))return 'transit';
  if(/(?:^|\s|fő)tér$/iu.test(name))return 'square';
  if(/iskola|gimnázium|egyetem/iu.test(name))return 'school';
  if(/strand|nudi|fürdés/iu.test(name))return 'shore';
  if(/\bpark\b|liget/iu.test(name))return 'park';
  const kind=kindOf(n);
  return ['work','shop','public'].includes(kind)?kind:null;
}

// Extend only the Play projection. Preserve object identity between reads
// so that neither positions nor the route graph are rebuilt on every hover.
const projections=new WeakMap();
export function withStreetSections(tree){
  if(projections.has(tree))return projections.get(tree);
  const nodes=[...tree.nodes],byId=new Map(tree.byId),children=new Map(tree.children),streets=new Map();
  for(const town of tree.nodes){
    if(!isSettlement(town)||town.archived||town.placed===false||/autópálya/iu.test(town.name))continue;
    const sites=tree.children.get(town.id)||[],groups=new Map();
    for(const n of sites){
      if(n.archived||n.placed===false||isRegion(n)||isPassage(n)||kindOf(n)==='vehicle')continue;
      const key=sectionKind(n);
      if(!key)continue;
      if(!groups.has(key))groups.set(key,[]);
      groups.get(key).push(n.id);
    }
    // The local bus policy supplies one common transfer point between
    // neighbourhoods. It has no claimed address, coordinates or timetable.
    if(groups.size>1&&!groups.has('bus')&&!walkOnly(town))groups.set('bus',[]);
    const sections=[];
    for(const [key,label] of Object.entries(labels)){
      const id='street:'+town.id+':'+key;
      if(!groups.has(key)||byId.has(id))continue;
      const name=key==='square'?tree.byId.get(groups.get(key)[0]).short_name+' környéke':label;
      const section=Object.freeze({id,name,short_name:name,path:town.path+' › '+name,kind:'place',
        parent_id:town.id,location_id:null,placed:true,order:sites.length+sections.length,
        street_section:key,street_town:town.short_name||town.name,street_sites:groups.get(key)});
      for(const site of section.street_sites)streets.set(site,section);
      nodes.push(section);byId.set(id,section);sections.push(section);
    }
    if(sections.length)children.set(town.id,[...sites,...sections]);
  }
  const result={...tree,nodes,byId,children,streets};
  projections.set(tree,result);
  return result;
}

const minute=60_000;
// Only subdivide the part already marked walkable. A train, car or intercity
// leg never becomes a pedestrian encounter. Progress is local to this scene.
export function atStreetSection(travel,trip,tree,at){
  const walk=travel?.street_walk,town=travel?.street_node_id;
  if(!walk||!town||trip.taggedStreetOnly)return travel;
  const adjacent=loc=>{
    const site=anchorOf(tree.byId,tree.byLocation.get(loc)?.id);
    return site?.parent_id===town?tree.streets.get(site.id):null;
  };
  const start=Date.parse(walk.started_at),end=Date.parse(walk.ends_at);
  const from=start===trip.start&&adjacent(trip.from),to=end===trip.end&&adjacent(trip.to);
  const sections=tree.children.get(town)?.filter(n=>n.street_section)||[];
  const bus=trip.mode==='bus'&&sections.find(n=>n.street_section==='bus');
  if(!from&&!to&&!bus)return travel;
  // A single frontage and its centre share a short local walk. An incoming
  // or outgoing connection still uses the frontage by its actual endpoint.
  const single=sections.length===1;
  if(start===trip.start&&end===trip.end&&single)return travel;
  const edge=single?end-start:Math.min(5,Math.round((end-start)/minute/3))*minute;
  if(!edge)return travel;
  const first=from?start+edge:start,last=to?end-edge:end;
  let a=first,b=last,section=bus||null;
  if(from&&from===to){a=start;b=end;section=from;}
  else if(at<first){a=start;b=first;section=from;}
  else if(at>=last){a=last;b=end;section=to;}
  return {...travel,...(section?{street_node_id:section.id,location_id:null}:{}),
    street_walk:{...walk,progress:(at-a)/(b-a),section_start:new Date(a).toISOString(),section_end:new Date(b).toISOString()}};
}

// Sample the same half-open phases as live Play, including the urban
// approaches to other towns, without walking a minute at a time.
export function streetSectionLabels(trip,tree){
  if(trip.taggedStreetOnly)return [];
  const areas=[];
  for(let at=trip.start;at<trip.end;){
    const leg=atStreetSection(routineTravel(at,trip),trip,tree,at);
    if(!leg)break;
    const phase=leg.street_walk||leg.transit||leg;
    const area=tree.byId.get(leg.street_node_id);
    if(area&&areas.at(-1)!==area)areas.push(area);
    const next=Date.parse(phase.section_end||phase.ends_at);
    if(!(next>at))break;
    at=next;
  }
  if(!areas.some(n=>n.street_section))return [];
  return areas.map(n=>n.short_name||n.name);
}
