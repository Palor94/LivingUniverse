import {localDay} from '../world-common.mjs';
import {weatherAt} from './daily-life.mjs';

const MINUTE=60_000;
const atMinute=(day,minute)=>{const d=new Date(day);d.setHours(0,minute,0,0);return d;};
const minuteOf=at=>at.getHours()*60+at.getMinutes();

export function outdoorShowerWeather(at){
  // A deterministic fair-weather rule in game time, independent of the real forecast.
  const month=at.getMonth()+1;
  return month>=5&&month<=9&&!weatherAt(at).rain;
}

export function hygieneShiftEnds(plan,at,baseAt){
  if(!plan?.sites?.length)return [];
  const working=entry=>plan.sites.includes(entry?.location_id);
  return Array.from({length:12},(_,i)=>i*120).filter(minute=>{
    const boundary=atMinute(at,minute);
    const before=baseAt(new Date(boundary.getTime()-MINUTE)),after=baseAt(boundary);
    // A night duty can end immediately before another daytime work entry.
    const nightEnds=minute===360&&/éjszak|ejszak|night/i.test(before?.activity||'')&&!/éjszak|ejszak|night/i.test(after?.activity||'');
    return working(before)&&(!working(after)||nightEnds);
  });
}

// The same phases determine both the occupied room and when he can leave work.
export const shiftPhases=shift=>shift.phases?.length?shift.phases:[
  {minutes:5,room:'locker',activity:'Leváltja a munkaruháját, és előkészíti a törölközőjét.'},
  {minutes:shift.duration,room:'shower',activity:shift.activity||'Műszak után lezuhanyozik, megtörölközik és készül hazafelé.'}];

export function hygieneAt(plan,at,baseAt,awayFromHome=()=>false){
  if(!plan)return null;
  const shift=plan.shift||(plan.emergency?.enabled?plan.emergency:null);
  const shiftEnds=hygieneShiftEnds(shift,at,baseAt);
  const minute=minuteOf(at),day=at.getDay();
  const entry=(location,activity,offMap)=>({location_id:location||null,activity,privacy:'private',hygiene:true,
    ...(location?{}:{proposed_place:offMap,suggest:false})});
  // Include yesterday: a late shift's changing/shower can cross midnight.
  for(const previous of [0,1]){
    const dayAt=new Date(at);dayAt.setDate(dayAt.getDate()-previous);
    for(const boundary of (previous?hygieneShiftEnds(shift,dayAt,baseAt):shiftEnds)){
      const elapsed=(at-atMinute(dayAt,boundary))/MINUTE-(shift.offset||0);
      let end=0;
      for(const phase of shiftPhases(shift)){const start=end;end+=phase.minutes;if(elapsed>=start&&elapsed<end)return entry(shift[phase.room+'_id'],phase.activity);}
    }
  }
  const bath=plan.bath,candidates=bath?.days?.[day];
  const homeTime=(Array.isArray(candidates)?candidates:[candidates]).find(candidate=>{
    if(!Number.isFinite(candidate))return false;
    const schedule=baseAt(atMinute(at,candidate));
    // A home bath must not pull the entire company out of a public venue
    // at once. Check each authored alternative against its own time slot.
    return !plan.work_sites?.includes(schedule?.location_id)&&!awayFromHome(schedule?.location_id);
  });
  if(bath&&!shiftEnds.length&&Number.isFinite(homeTime)&&minute>=homeTime&&minute<homeTime+bath.duration){
    const outdoors=bath.warm_location_id&&outdoorShowerWeather(at);
    return entry(outdoors?bath.warm_location_id:bath.location_id,outdoors?'Jó idő van, a kerti zuhany alatt mosakszik meg.':bath.activity,'Térképen kívüli tisztálkodóhely');
  }
  const wc=plan.toilet,wcTime=wc?.days?.[day];
  if(wc&&Number.isFinite(wcTime)&&minute>=wcTime&&minute<wcTime+5)
    return entry(wc.location_id,'Kimegy a mosdóba, utána kezet mos.','Térképen kívüli mosdó');
  return null;
}

export const hygieneAnchor=at=>localDay(at)+'|'+at.getHours()+'|'+Math.floor(at.getMinutes()/5);
