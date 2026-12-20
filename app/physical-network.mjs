import {district,districtDoors,districtMarkers} from './district-paths.mjs';
import {approaches,paths,reviewedMarks} from './door-evidence.mjs';
import {anchorOf,arrivalOf,isFlat,isPassage,isRegion,isSettlement,kindOf,localStepMinutes,originIndex,townOf} from './place-network.mjs';
import {directRoomExits} from './public/room-layout.js';

const placed=n=>n&&!n.archived&&n.placed!==false&&(!n.kind||n.kind==='place');
const positioned=m=>Number.isFinite(m?.x)&&Number.isFinite(m?.y);
const same=(a,b)=>['x','y','dir'].every(k=>a?.[k]===b?.[k]);

// Keep the full entrance chain for travel footage. The visible door list
// collapses an entry-only building to its foyer, as arrivalOf does on arrival.
export function physicalNetwork(nodes,{records=new Map(),images=new Map(),occupied=new Set()}={}){
  const by=new Map(nodes.map(n=>[n.id,n])),active=nodes.filter(n=>placed(n)&&!isPassage(n));
  const entries=originIndex(active),parent=n=>by.get(n?.parent_id),town=n=>townOf(by,n.id);
  const edges=new Map(active.map(n=>[n.id,new Map()]));
  const entry=n=>n?.id===district.house?null:entries.get(n?.id);
  const facade=n=>entry(n)&&kindOf(n)!=='nature';
  const vehicle=n=>kindOf(n)==='vehicle';
  const allowed=n=>!vehicle(n)||!!n.location_id&&occupied.has(n.location_id);
  const special=new Map(),relations=new Map(),raw=new Map();
  for(const n of active){
    const custom=districtDoors(nodes,n.id),direct=directRoomExits(n.location_id||n.id);
    if(custom){
      special.set(n.id,new Set(custom.map(d=>d.id)));
      relations.set(n.id,new Map(custom.map(d=>[d.id,d.relation])));
    }
    else if(direct)special.set(n.id,new Set(active.filter(x=>direct.includes(x.location_id||x.id)).map(x=>x.id)));
    raw.set(n.id,districtMarkers(nodes,n.id,records.get(n.id)||{}));
  }
  function connect(a,b,relation='inside'){
    if(!a||!b||a===b||!edges.has(a.id)||!edges.has(b.id))return;
    if(!vehicle(b)&&special.has(a.id)&&!special.get(a.id).has(b.id))return;
    if(!vehicle(a)&&special.has(b.id)&&!special.get(b.id).has(a.id))return;
    edges.get(a.id).set(b.id,relation);
    edges.get(b.id).set(a.id,relation==='next'?'next':'back');
  }
  // Each branch leads through its own entrance. An explicitly placed side
  // gate can additionally reach the street. An old direction arrow alone
  // carries no evidence of a direct opening.
  function gate(n){
    const p=parent(n),t=town(n);
    return !!(p&&t&&p.parent_id===t.id&&!special.has(n.id)&&!vehicle(n)&&entry(p)!==n);
  }
  function sibling(a,b){
    const p=parent(a);
    return !!(p?.location_id&&b&&a!==b&&p.id===b.parent_id&&!entry(p)&&!special.has(a.id)&&!special.has(b.id)
      &&!isSettlement(p)&&!isRegion(p)&&!vehicle(a)&&!vehicle(b)&&edges.has(b.id));
  }
  for(const n of active){
    const p=parent(n),hub=p?.id===district.house&&vehicle(n)?by.get(district.lounge):entry(p);
    const approach=by.get(approaches.get(n.id));
    const outer=approach&&approach.parent_id===n.parent_id?approach:hub&&hub!==n?hub:p;
    // At a lake the water is itself playable. The path from outside ends
    // on the shore and the water is a separate step from there.
    connect(outer,entry(n)&&!facade(n)?entry(n):n);
    if(gate(n)&&positioned(raw.get(n.id)[town(n).id]))connect(town(n),n);
    for(const [id,m] of Object.entries(raw.get(n.id))){
      if(positioned(m)&&sibling(n,by.get(id)))connect(n,by.get(id),'next');
    }
  }
  for(const [a,b] of paths){
    const left=by.get(a),right=by.get(b);
    if(parent(left)===parent(right)||parent(left)===right||parent(right)===left)connect(left,right,'next');
  }
  for(const [id,targets] of special)for(const to of targets)connect(by.get(id),by.get(to),'next');

  function exits(id,{editor=false}={}){
    const n=by.get(id),result=new Map();
    if(!edges.has(id))return [];
    function add(dest,relation){
      if(!dest||dest.id===id||(editor?vehicle(dest)||dest.street_section:!allowed(dest)))return;
      relation=relations.get(id)?.get(dest.id)||relation;
      if((dest.id===town(n)?.id&&(!dest.location_id||isSettlement(dest)))||isRegion(dest))relation='street';
      result.set(dest.id,{id:dest.id,name:dest.short_name||dest.name,relation});
    }
    // Entry-only shells are still valid old save positions, with a way in.
    if(entry(n)){add(entry(n),'inside');return [...result.values()];}
    for(const [to,relation] of edges.get(id)){
      const dest=by.get(to);
      if(entry(dest)===n&&facade(dest)){
        for(const outer of edges.get(to).keys())if(outer!==id)add(by.get(outer),'back');
      }else add(dest,relation);
    }
    const order={inside:0,next:1,back:2,street:3};
    return [...result.values()].sort((a,b)=>order[a.relation]-order[b.relation]);
  }
  function markers(id,photo=images.get(by.get(id)?.location_id)){
    const n=by.get(id),record=records.get(id)||{},saved={...raw.get(id)};
    if(!n)return {};
    if(!record.physicalLayout){
      for(const [image,to,mark,old] of reviewedMarks)if(photo===image&&same(saved[to],old))saved[to]=mark;
      // Old nested suites labelled their outward doorway as the town.
      // Reuse its position for the actual return to reception or region.
      const shell=parent(n),outer=parent(shell),street=town(n);
      if(entry(shell)===n&&placed(outer)&&outer!==street&&positioned(saved[street?.id])){
        const target=entry(outer)||outer;
        saved[target.id]??=saved[street.id];
      }
    }
    return Object.fromEntries(exits(id).filter(d=>saved[d.id]).map(d=>[d.id,saved[d.id]]));
  }
  function canMark(id,to){
    const n=by.get(id),dest=by.get(to);
    return !!(n&&dest&&(exits(id,{editor:true}).some(d=>d.id===to)||gate(n)&&town(n)?.id===to||sibling(n,dest)));
  }
  function route(from,to){
    if(!edges.has(from)||!edges.has(to))return [];
    const prev=new Map([[from,null]]),queue=[from];
    for(const id of queue){
      if(id===to){const path=[];for(let p=to;p;p=prev.get(p))path.unshift(by.get(p));return path;}
      for(const next of edges.get(id).keys())if(!prev.has(next)){prev.set(next,id);queue.push(next);}
    }
    return [];
  }
  // Only actual Play stops belong to a route. A facade can supply a picture
  // on the way to reception without becoming an additional playable step.
  // Build once per request so a batch of estimates sees one occupancy snapshot.
  function neighborhood(from,{mode='foot'}={}){
    const start=by.get(from),area=start&&town(start),links=[],adjacent=new Map();
    function destination(source,id){
      let n=by.get(id);
      if(isPassage(n))n=town(n);
      if(!n||n.id===source)return n;
      if(facade(n))return entry(n);
      return by.get(arrivalOf(nodes,by,source,n.id,entries));
    }
    for(const n of active){
      // Old saves may still be at the shell or inside a vehicle now empty.
      // Allow leaving it, without introducing a route back into it.
      if(town(n)!==area||n!==start&&(facade(n)||!allowed(n)))continue;
      const options=new Map();
      for(const door of exits(n.id)){
        const to=destination(n.id,door.id);
        if(!to||to===n||!allowed(to)||town(to)!==area||options.has(to.id))continue;
        const minutes=localStepMinutes(by,n.id,to.id,{mode});
        options.set(to.id,{from:n.id,to:to.id,minutes});
      }
      adjacent.set(n.id,options);
      links.push(...options.values());
    }
    // A frontage reaches only the same public entrance as the main street.
    // Keep these directions off room photographs and out of the door editor.
    for(const street of active.filter(n=>n.street_section&&n.parent_id===area?.id)){
      for(const {to} of adjacent.get(area.id)?.values()||[]){
        if(!street.street_sites.includes(anchorOf(by,to)?.id))continue;
        const connect=(from,to)=>{
          const edge={from,to,minutes:localStepMinutes(by,from,to,{mode})};
          adjacent.get(from).set(to,edge);links.push(edge);
        };
        connect(street.id,to);
        if(adjacent.get(to)?.has(area.id))connect(to,street.id);
      }
    }
    // Same first-door order as previewSteps, including side gates and paths
    // between siblings. Never fall back to a jump through the catalogue tree.
    const previous=new Map([[from,null]]),queue=[from];
    for(const id of queue)for(const edge of adjacent.get(id)?.values()||[]){
      if(previous.has(edge.to))continue;
      previous.set(edge.to,edge);queue.push(edge.to);
    }
    return function plan(id=from){
      const target=destination(from,id),cross=!!(area&&target&&town(target)!==area);
      const result={from_id:from,target_id:target?.id??null,steps:[],minutes:null,edges:links,cross_town:cross,reachable:false};
      if(!placed(by.get(id))||!target||!edges.has(target.id)||target!==start&&!allowed(target))return result;
      if(cross||!start)return {...result,reachable:true,minutes:cross?null:0};
      if(!previous.has(target.id))return result;
      let minutes=0;
      const steps=[];
      for(let n=target;n;){
        const edge=previous.get(n.id);
        steps.push({id:n.id,name:n.short_name||n.name,minutes:edge?.minutes||0});
        minutes+=edge?.minutes||0;
        n=edge&&by.get(edge.from);
      }
      return {...result,reachable:true,steps:steps.reverse(),minutes};
    };
  }
  const passage=(n,stairs)=>nodes.find(p=>p.parent_id===n.id&&placed(p)&&isPassage(p)&&(!stairs||/lépcsőház/i.test(p.name)))||
    (stairs?nodes.find(p=>placed(p)&&isPassage(p)&&/emeletes/i.test(p.name)):null);
  function frames(chain){
    const out=[];
    for(let i=0;i<chain.length;i++){
      const n=chain[i],end=i===0||i===chain.length-1;
      if(town(n)===n){const street=passage(n,false);if(street)out.push(street);continue;}
      const stair=isFlat(n)?passage(n,true):null;
      const leaving=stair&&chain[i-1]?.parent_id===n.id;
      if(leaving)out.push(stair);
      if(!end&&n.location_id)out.push(n);
      if(stair&&!leaving)out.push(stair);
    }
    return out;
  }
  function journey(from,to,steps=null){
    const a=by.get(from),b=by.get(to);
    if(!a||!b||from===to)return {path:[],departureCount:0};
    if(town(a)===town(b)){
      // Expand only the chosen steps for their hidden entrance/stairwell
      // pictures, keeping the planned order even when several paths tie.
      const chain=steps?.length?[a,...steps.slice(1).flatMap(({id},i)=>route(steps[i].id,id).slice(1))]:route(from,to);
      return {path:frames(chain),departureCount:0};
    }
    const out=frames(route(from,town(a)?.id)),into=frames(route(town(b)?.id,to));
    return {path:[...out,...into],departureCount:out.length};
  }
  // Retain hidden historical marker data on an ordinary merge. It remains
  // removable, and only the projected list is shown in Play.
  const editable=id=>({...records.get(id)?.exits,...markers(id)});
  return {exits,markers,editable,canMark,route,journey,neighborhood};
}
