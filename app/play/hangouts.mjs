import {addDays,pairKey,weekdayOf} from '../world-common.mjs';
import {draw} from '../wants.mjs';
import {chooseAction} from './intentions.mjs';

// Activity on two different game days in the same part of the day is
// evidence of a habit. A plan alone, or five waits in one visit, is not.
export function recentStops(rows,day,at){
  const first=addDays(day,-27);
  return rows.filter(v=>v.day>=first&&v.day<=day&&v.attendedAt<=+at);
}

export function regularPlaces(stops){
  const byPlace=new Map();
  for(const stop of stops){
    const key=[stop.destination,stop.venue,stop.slot].join('|');
    if(!byPlace.has(key))byPlace.set(key,new Set());
    byPlace.get(key).add(stop.day);
  }
  const results=[];
  for(const [key,days] of byPlace){
    if(days.size<2)continue;
    const [location_id,venue,slot]=key.split('|'),weekdays=new Map();
    for(const day of days){
      const weekday=weekdayOf(day);
      weekdays.set(weekday,(weekdays.get(weekday)||0)+1);
    }
    const [weekday,count]=[...weekdays].sort((a,b)=>b[1]-a[1]||a[0]-b[0])[0];
    results.push({location_id,venue,slot,visits:days.size,weekday:count>=2?weekday:null,last_day:[...days].sort().at(-1)});
  }
  return results.sort((a,b)=>b.visits-a.visits||b.last_day.localeCompare(a.last_day)||a.location_id.localeCompare(b.location_id));
}

// Without explicit opening hours these are preferences for when to go out.
// The whole stay has to fit. Never spend a real currency or update a profile.
export function outingOption(candidate,window,state,habit,day){
  const {venue}=candidate,indoor=venue==='pub'||venue==='cafe';
  if(state.blocked||state.open===false||state.affordable===false||state.fatigue>=90||state.sleepDebt>=95)return null;
  if(indoor){
    if(state.budget<(venue==='pub'?25:15))return null;
    const hours=[new Date(window.arriveAt).getHours(),new Date(window.leaveBy-1).getHours()];
    if(state.open!==true&&hours.some(h=>venue==='pub'?h>=2&&h<12:h<6||h>=22))return null;
  }
  const rain=state.weather?.rain,cold=state.weather?.temperature<6;
  const indoors=rain||cold||state.weather?.temperature>=34||state.fatigue>=70;
  const weekly=habit?.weekday===weekdayOf(day);
  const fit=indoor&&indoors||venue==='cafe'&&state.hunger>=65||venue==='park'&&!indoors&&state.stress>=65;
  const prior=candidate.prior+Number(!!habit)+Number(weekly)+Number(fit);
  return {...candidate,window,prior,freshness:Number(weekly)+2*Number(fit),regular:!!habit,
    rain:!!rain&&!indoor,snow:!!rain&&state.weather?.temperature<=0,socialNeed:state.socialNeed};
}

// Match two independent choices only. Each person must be willing to take
// this particular route, and must have time to arrive and leave on his own.
export function coordinateOutings(options,day,slot,relationship){
  const pairs=[],chosen=new Map();
  const people=options.slice().sort((a,b)=>a.id.localeCompare(b.id));
  for(let i=0;i<people.length;i++)for(let j=i+1;j<people.length;j++){
    const a=people[i],b=people[j],link=relationship(a.id,b.id);
    if(!link)continue;
    for(const first of a.candidates){
      const second=b.candidates.find(c=>c.targetId===first.targetId);
      if(!second)continue;
      const start=Math.max(first.window.arriveAt,second.window.arriveAt);
      const end=Math.min(first.window.leaveBy,second.window.leaveBy);
      if(end-start<20*60_000)continue;
      const picks=[a,b].map(({id,wish,best},index)=>{
        const c=index?second:first;
        const social=link.priority>=3||c.socialNeed>=65||['company','again','close','activity'].includes(wish);
        if(!social)return null;
        const pick=chooseAction({actorId:id,day,slot,wish,candidates:[{...c,prior:c.prior+1}]});
        return pick.window&&pick.score>=best.score?pick:null;
      });
      if(picks.some(p=>!p))continue;
      const rank=10*link.priority+picks.reduce((n,p)=>n+p.score+p.freshness,0)+
        draw([day,slot,pairKey(a.id,b.id),first.targetId].join('|'));
      pairs.push({ids:[a.id,b.id],picks,rank});
    }
  }
  for(const {ids,picks} of pairs.sort((a,b)=>b.rank-a.rank)){
    if(ids.some(id=>chosen.has(id)))continue;
    ids.forEach((id,i)=>chosen.set(id,{...picks[i],partner:ids[1-i]}));
  }
  return chosen;
}
