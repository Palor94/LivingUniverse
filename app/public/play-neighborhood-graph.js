// A small, directed walking tree. Only real outgoing links can produce a
// button. Keep the route intact, then fill the first six seats breadth first.
function nearby(fromId,goalId,previousId,edges,steps,lookup,layout){
  const outgoing=new Map(),names=new Map();
  for(const {from,to,minutes} of edges){
    const n=lookup(to);
    if(from===to||!n)continue;
    if(!outgoing.has(from))outgoing.set(from,new Map());
    outgoing.get(from).set(to,{id:to,from,minutes});
    names.set(to,n.short_name||n.name||'');
  }
  const byName=(a,b)=>Number(b.id===previousId)-Number(a.id===previousId)||
    Number(layout.has(b.id))-Number(layout.has(a.id))||
    names.get(a.id).localeCompare(names.get(b.id),'hu')||String(a.id).localeCompare(String(b.id));
  const links=id=>[...(outgoing.get(id)?.values()||[])].sort(byName);
  const path=steps.slice(1).map(({id},i)=>outgoing.get(steps[i].id)?.get(id));
  if(steps[0]?.id!==fromId||steps.at(-1)?.id!==goalId||!path.every(Boolean)||
     new Set(steps.map(s=>s.id)).size!==steps.length)path.length=0;
  const root={id:fromId},chosen=new Map([[fromId,root]]);
  for(const link of path)chosen.set(link.id,{...link,route:true});
  const direct=links(fromId);
  // Fill adjacent exits first. A branch with many rooms gets one turn
  // apiece before it can crowd out the next branch.
  let frontier=[root];
  while(chosen.size<6&&frontier.length){
    const next=[],branches=frontier.map(n=>links(n.id));
    for(let i=0;chosen.size<6&&branches.some(b=>i<b.length);i++){
      for(const branch of branches){
        const link=branch[i];
        if(!link||chosen.size===6)continue;
        if(!chosen.has(link.id))chosen.set(link.id,link);
        const child=chosen.get(link.id);
        if(child!==root&&child.from===link.from)next.push(child);
      }
    }
    frontier=next;
  }
  // Keep the seat order independent of which path is highlighted, including
  // while a person arrives or leaves. Parents precede children.
  const nodes=[root];
  for(const parent of nodes)nodes.push(...[...chosen.values()].filter(n=>n.from===parent.id).sort(byName));
  return {nodes,overflow:direct.filter(n=>!chosen.has(n.id))};
}

// Two columns, up to three rows. Start in the middle on the left, then let
// Palor move around the same diagram. At most 6! assignments. No line can
// span an occupied row or cross another diagonal in the same gap.
const row=i=>Math.floor(i/2);
const trimTop=seats=>{
  const first=Math.min(...seats.map(row));
  return seats.map(i=>i-2*first);
};
function arrange(nodes,previousId,layout){
  if(nodes.length===1)return [0];
  const previous=nodes.map(n=>layout.get(n.id));
  if(nodes.length>6){
    // Walking along an extended path only removes the traversed end. Keep
    // its bends while the remaining stops still form an unbroken chain.
    if(new Set(previous).size===nodes.length&&previous.every((seat,i)=>
      Number.isSafeInteger(seat)&&seat>=0&&(!i||
        Math.abs(row(seat)-row(previous[i-1]))+Math.abs(seat%2-previous[i-1]%2)===1)))
      return trimTop(previous);
    // The route alone exceeds the board. Continue in pairs, joined at the
    // same side, so even a long chain has no implied shortcuts.
    return nodes.map((_,i)=>i<6?[2,0,1,3,5,4][i]:i+[1,-1,0,0][i%4]);
  }
  const parents=nodes.map(n=>nodes.findIndex(p=>p.id===n.from));
  const shared=previous.some(Number.isInteger);
  const slots=nodes.length===2?[0,1]:[2,3,0,1,4,5];
  let best,score=Infinity;
  function seat(order,cost,diagonals){
    if(cost>=score)return;
    const i=order.length;
    if(i===nodes.length){
      if(shared&&!order.some(b=>row(b)===0))return;
      score=cost;best=order;return;
    }
    const a=order[parents[i]];
    for(const b of slots){
      if(order.includes(b)||i&&Math.abs(row(a)-row(b))>1)continue;
      const diagonal=i&&row(a)!==row(b)&&a%2!==b%2;
      const gap=diagonal?1<<(row(a)+row(b)):0;
      if(diagonals&gap)continue;
      // Prefer keeping every shared stop in place. If one must move, keep
      // it close and favour a vertical shift over changing columns.
      const was=previous[i];
      const shift=was==null||was===b?0:100+(was%2!==b%2?4:0)+Math.abs(row(was)-row(b));
      const penalty=shift+(diagonal?8:0)+(nodes[i].id===previousId&&b!==0?2:0);
      seat([...order,b],cost+penalty,diagonals|gap);
    }
  }
  seat(shared?[]:[slots[0]],0,0);
  return trimTop(best);
}

function routeLines(nodes,seats,height){
  const cells=new Map(nodes.map((n,i)=>[n.id,seats[i]]));
  const x=i=>i%2?75:25,y=i=>Math.floor(i/2)*100+50;
  const lines=nodes.slice(1).map(({id,from,route})=>{
    const a=cells.get(from),b=cells.get(id);
    const bend=x(a)!==x(b)&&y(a)!==y(b)?`C50 ${y(a)} 50 ${y(b)}`:'L';
    return `<path class="${route?'ng-trail':'ng-path'}" d="M${x(a)} ${y(a)} ${bend} ${x(b)} ${y(b)}"/>`;
  });
  return `<svg class="ng-lines" aria-hidden="true" viewBox="0 0 100 ${height*100}" preserveAspectRatio="none">${lines.join('')}</svg>`;
}

const duration=m=>!Number.isFinite(m)||m<0?'':m<60?`${m} perc`:`${Math.floor(m/60)} ó${m%60?' '+m%60+' p':''}`;
export function neighborhoodGraph({fromId,goalId,previousId,edges=[],steps=[],lookup,peopleAt,esc,layout=new Map()}){
  if(!lookup(fromId))return '';
  const {nodes,overflow}=nearby(fromId,goalId,previousId,edges,steps,lookup,layout);
  const seats=arrange(nodes,previousId,layout),height=row(Math.max(...seats))+1;
  // Only the caller's last visible positions survive. Never reuse a route,
  // presence, previous location, or title from a prior render.
  layout.clear();
  nodes.forEach(({id},i)=>layout.set(id,seats[i]));
  const name=n=>n.short_name||n.name||n.path||'';
  function stop({id,from,route,minutes}){
    const n=lookup(id),here=id===fromId,goal=!here&&id===goalId,prev=!here&&id===previousId;
    const state=here?'Itt vagy':goal?'Úti cél':prev?'Előző':route?'Útközben':'';
    const people=(peopleAt(id)||[]).map(p=>p.name).filter(Boolean);
    const time=duration(minutes);
    const title=[state,prev&&goal?'Előző hely':'',n.path||name(n),
      time&&`${name(lookup(from))} → ${name(n)} · ${time}`,...people].filter(Boolean).join(' · ');
    const tone=here?'ng-here':goal?'ng-goal':route?'ng-via':'';
    return `<button type="button" class="ng-stop ${tone}" data-neighbor-id="${esc(id)}" title="${esc(title)}" aria-label="${esc(title)}"${here?' aria-current="location"':''}>
      ${state||time?`<span class="ng-meta"><span>${prev?'↩ ':''}${state}</span><span>${time&&from!==fromId?'+':''}${time}</span></span>`:''}
      <strong>${esc(name(n))}</strong>
      ${people.length?`<span class="ng-people"><span>${esc(people[0])}</span>${people.length>1?' +'+(people.length-1):''}</span>`:''}
    </button>`;
  }
  const cells=Array.from({length:height*2},(_,seat)=>{
    const n=nodes[seats.indexOf(seat)];
    return n?stop(n):'<span aria-hidden="true"></span>';
  });
  return `<div class="ng-board" role="group" aria-label="A környék útjai">${routeLines(nodes,seats,height)}${cells.join('')}</div>
    ${overflow.length?`<details class="ng-extra"><summary>További közvetlen kijáratok (${overflow.length})</summary><div>${overflow.map(stop).join('')}</div></details>`:''}`;
}
