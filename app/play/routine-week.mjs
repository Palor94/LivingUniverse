import {addDays} from '../world-common.mjs';
import {flexibleForVisit} from './intent-visits.mjs';
import {guestPeriod} from './guest-routine.mjs';

// Creator only. This classifies an authored time budget, not the current
// position or a promised route. A location link alone has no time component.
export function routineWeek({start,cast,autonomous,schedules,placesOf,venueAt,guestVenue,byLocation,scheduleWork}){
  const paid=new Set(autonomous.map(c=>c.id)),people=[];
  for(const person of cast){
    const {id,name}=person;
    if(paid.has(id))continue;
    const {cells,times,detailed}=schedules.week(id,start),programs=[];
    const venues=new Set(),roles=placesOf(id);
    let fixed=0,flexible=0,unknown=0,candidates=0;
    for(const [index,entry] of cells.entries()){
      const loc=entry?.location_id,node=byLocation.get(loc);
      if(!node||node.archived||node.placed===false||!entry.activity?.trim()){unknown++;continue;}
      const privacy=entry.privacy||'public',work=scheduleWork(id,entry);
      if(privacy==='public'&&!work){
        const venue=!detailed&&guestVenue(id,loc);
        const period=venue&&guestPeriod({actor:person,venue,at:times[index],entry});
        if(period)programs.push({...period,location:node.name});
        if(period||venueAt(loc))venues.add(node.name);
      }
      if(entry.flexible!==true||work||entry.cycle_state){fixed++;continue;}
      flexible++;
      if(flexibleForVisit({...entry,kind:'schedule',privacy})&&venueAt(loc)!=='shore')candidates++;
    }
    for(const r of roles)if(r.role==='routine'&&schedules.locationAllowed(id,r.location_id)&&venueAt(r.location_id))
      venues.add(byLocation.get(r.location_id).name);
    people.push({id,name,detailed,fixed,flexible,unknown,candidates,programs,links:roles.length,venues:[...venues].sort((a,b)=>a.localeCompare(b,'hu'))});
  }
  return {start,end:addDays(start,6),autonomous:paid.size,detailed:people.filter(p=>p.detailed).length,people};
}
