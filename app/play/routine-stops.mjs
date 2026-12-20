import {hygieneAt,hygieneShiftEnds,shiftPhases} from './hygiene.mjs';
import {routineTravelWindow} from './routine-travel.mjs';

const minute=60_000;

// Project one game day without writing the derived minutes back into the
// owner's weekly grid. Include both neighbours of 06:00, even across a
// calendar, month or shift change. Use local clock boundaries through DST.
export function routineStops(day,{resolve,windows,hygiene,allowed},{fallback,isWork,network,policy}){
  const midnight=new Date(day+'T00:00:00');
  const instant=(minutes)=>{const d=new Date(midnight);d.setMinutes(minutes);return +d;};
  const start=instant(360),end=instant(1800);
  const points=new Set(),holds=[],trips=[],reserved=[];
  const shift=hygiene?.shift||(hygiene?.emergency?.enabled?hygiene.emergency:null);
  const baseAt=at=>resolve(at,true);
  for(let d=-1;d<=1;d++){
    const offset=d*1440;
    for(let n=0;n<1440;n+=120)points.add(instant(offset+n));
    for(const w of windows){
      points.add(instant(offset+w.start));
      points.add(instant(offset+w.end));
    }
    const date=new Date(instant(offset)),weekday=date.getDay();
    // A fixed bathroom visit must not split an otherwise continuous walk.
    // Only reserve a candidate selected by the normal hygiene resolver.
    for(const [item,duration] of [[hygiene?.bath,hygiene?.bath?.duration],[hygiene?.toilet,5]]){
      for(const value of [item?.days?.[weekday]].flat()){
        if(!Number.isFinite(value)||!duration)continue;
        const time=instant(offset+value);
        const actual=hygieneAt(hygiene,new Date(time),baseAt);
        if(actual&&(actual.location_id===item.location_id||actual.location_id===item.warm_location_id))
          reserved.push({start:time,end:time+duration*minute});
      }
    }
    if(!shift)continue;
    for(const min of hygieneShiftEnds(shift,date,baseAt)){
      const boundary=instant(offset+min),before=resolve(new Date(boundary-minute),true);
      if(!allowed(before.location_id))continue;
      const change=boundary+(shift.offset||0)*minute;
      const until=change+shiftPhases(shift).reduce((sum,p)=>sum+p.minutes,0)*minute;
      if(!Number.isFinite(until)||until<=boundary)continue;
      // Keep the worker at the site until the locker opens. During the
      // actual phases hygieneAt still places him in the specified rooms.
      holds.push({start:boundary,change,end:until,location_id:before.location_id});
      points.add(until);
    }
  }
  const stops=[],changes=[];
  for(const time of [...points].sort((a,b)=>a-b)){
    const at=new Date(time);
    const hold=holds.find(h=>h.start<=time&&time<h.end);
    const planned=hold||resolve(at),entry=planned||fallback(at);
    const location_id=entry?.location_id&&allowed(entry.location_id)?entry.location_id:null;
    const work=!!(location_id&&(hold||isWork(entry)));
    const last=stops.at(-1),activity=entry?.activity||'';
    const locked=!!(hold||entry?.privacy==='secret'||entry?.months);
    const optional=!!entry?.flexible&&!entry.cycle_state&&(!entry.privacy||entry.privacy==='public')&&
      !/találkoz|időpont|randevú|vendég|vizsg|ügyelet|szolgálat/iu.test(activity);
    if(last&&last.location_id===location_id){
      last.hold||=!!hold;
      last.locked||=locked;
      last.inferred=!planned;
      last.optional&&=optional;
      continue;
    }
    stops.push({time,location_id,work,short_visit:!!entry?.short_visit,locked,hold:!!hold,optional,inferred:!planned,
      outside:/sétá|kirándul|futni|kocog|strand|szabadban/iu.test(activity),
      expense:/bolt|vásárol|mozi|kocsma|kávézó|étterem/iu.test(activity)});
  }
  // Replace only genuinely free stops, before computing the two surrounding
  // legs. An omitted gym visit must not leave a trip to the gym in the plan.
  if(policy)for(let i=1;i<stops.length-1;i++){
    const prev=stops[i-1],s=stops[i],next=stops[i+1];
    if(!s.location_id||s.time<start||s.time>=end||!s.optional||prev.short_visit||next.short_visit)continue;
    const extra=policy.timing(prev,s);
    const skip=policy.cancel(s,extra);
    if(!skip||!allowed(skip.location_id)||![prev.location_id,next.location_id].includes(skip.location_id)||
      reserved.some(b=>s.time<b.end&&next.time>b.start))continue;
    s.location_id=skip.location_id;
    changes.push({start:s.time,end:next.time,location_id:s.location_id,reason:skip.reason==='overtime'?'afterWork':skip.reason});
    if(next.location_id===s.location_id)stops.splice(i+1,1);
    if(prev.location_id===s.location_id)stops.splice(i--,1);
  }
  for(let i=1;i<stops.length;i++){
    const from=stops[i-1],to=stops[i],boundary=to.time;
    const next=stops[i+1]?.time;
    const trip=routineTravelWindow({boundary,from,to,previous:from.time,next,policy},network);
    if(!trip)continue;
    if(!allowed(trip.origin.location_id)||!allowed(trip.destination.location_id))continue;
    const requested=policy?.timing(from,to)||0;
    // Both sides of a stop can be occupied by an approach. Never use the
    // other leg's half, cut through a fixed room visit or move a short stop.
    if(requested){
      const gap=requested<0?trip.start-(from.time+boundary)/2:
        next==null?Infinity:(next+boundary)/2-trip.end;
      const offset=Math.sign(requested)*Math.max(0,Math.min(Math.abs(requested),Math.floor(gap/minute)-1))*minute;
      if(offset&&!reserved.some(b=>Math.min(boundary,trip.start+offset)<b.end&&Math.max(boundary,trip.end+offset)>b.start)){
        trip.start+=offset;trip.end+=offset;
        if(trip.changeAt)trip.changeAt+=offset;
        trip.offset=offset/minute;
        trip.reason=from.work?'overtime':offset<0?'early':'late';
        if(from.work)changes.push({start:boundary,end:trip.start,location_id:from.location_id,work:true,reason:'overtime'});
        else if(offset<0)changes.push({start:trip.end,end:boundary,location_id:to.location_id,work:true,reason:'early'});
        else if(trip.start>boundary)changes.push({start:boundary,end:trip.start,location_id:from.location_id,reason:'late'});
      }
    }
    if(trip.start>=end||trip.end<=start)continue;
    for(const block of reserved){
      if(trip.end<=block.start||trip.start>=block.end)continue;
      if(trip.end===boundary)trip.start=block.end;
      else trip.end=block.start;
    }
    if(trip.end<=trip.start)continue;
    if(trip.changeAt)trip.changeAt=Math.min(trip.end,Math.max(trip.start,trip.changeAt));
    trips.push({...trip,boundary,from:from.location_id,to:to.location_id});
  }
  // The replacement is only the actual time at home. In particular it must
  // end at departure even if the next shift starts later than arrival.
  for(const change of changes){
    if(change.work||change.reason==='late')continue;
    for(const trip of trips){
      if(trip.boundary===change.start&&trip.to===change.location_id)change.start=trip.end;
      if(trip.boundary===change.end&&trip.from===change.location_id)change.end=trip.start;
    }
  }
  return {start,end,trips,holds,changes:changes.filter(c=>c.start<end&&c.end>start&&c.start<c.end).sort((a,b)=>a.start-b.start||a.end-b.end)};
}

// Bound the small activities in the current two-hour cell. For example a
// 16:22 arrival cannot be accompanied by “at home from 16:00”.
export function stopBounds(at,trips){
  const cell=new Date(at);cell.setHours(at.getHours()-at.getHours()%2,0,0,0);
  const end=new Date(cell);end.setHours(cell.getHours()+2);
  const minutes=ms=>{const d=new Date(ms);return d.getHours()*60+d.getMinutes();};
  const bounds={};
  for(const trip of trips){
    if(trip.end>cell&&trip.end<=at)bounds.from=minutes(trip.end);
    if(trip.start>at&&trip.start<end){bounds.until=minutes(trip.start);break;}
  }
  return bounds;
}
