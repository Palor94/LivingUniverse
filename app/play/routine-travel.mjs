import {isPassage,isRegion,isSettlement,kindOf,townOf,travelMinutes} from '../place-network.mjs';

const minute=60_000;
const active=n=>n&&!n.archived&&n.placed!==false;

// Use the nearest playable map. Two rooms behind the same entrance are one
// stop, but the lake and the forest are different stops on the regional map.
function stop(location,{byId,byLocation,townStreet}){
  let node=byLocation.get(location);
  if(!active(node)||isPassage(node)||isRegion(node))return null;
  // A vehicle under a specific residence shares its entrance for routing.
  // Never infer a street for a standalone vehicle or change its occupancy.
  if(kindOf(node)==='vehicle'){
    const home=byId.get(node.parent_id);
    if(!active(home)||kindOf(home)!=='home')return null;
    node=home;
  }
  const town=townOf(byId,node.id);
  if(!active(town)||node.id===town.id)return null;
  let site=node,area;
  while(site&&site.id!==town.id){
    if(!active(site)||kindOf(site)==='vehicle')return null;
    area=byId.get(site.parent_id);
    if(area===town||isRegion(area))break;
    site=area;
  }
  if(!active(area))return null;
  const street=townStreet(area.id);
  if(!street&&!isRegion(area)&&!isSettlement(area))return null;
  // Some maps have no separately tagged street. The map node still identifies
  // the exact outdoor scene, just as for short walks and in-person chats.
  const road=/autópálya/iu.test(area.name)&&!street;
  const location_id=street?.location_id||(!road&&!isRegion(area)&&area.location_id)||null;
  return {node,site,town,outside:{street_node_id:road?null:area.id,location_id}};
}

// All inputs are instants (Date or epoch milliseconds). Keep one minute at
// even the shortest stop and leave space on its other side for the next trip.
export function routineTravelWindow({boundary,from,to,previous,next,policy},network){
  if(!from?.location_id||!to?.location_id||from.location_id===to.location_id||boundary==null||!Number.isFinite(+boundary))return null;
  const a=stop(from.location_id,network),b=stop(to.location_id,network);
  if(!a||!b||a.site.id===b.site.id)return null;
  const crossTown=a.town.id!==b.town.id;
  let mode=policy?.mode(a,b,boundary)||(crossTown?'bus':'foot');
  if(!crossTown&&(from.short_visit||to.short_visit||from.locked||to.locked))mode='foot';
  let minutes,firstShare=.5;
  if(!crossTown&&network.plan){
    const route=network.plan(a.node.id,b.node.id,mode==='bus'?'car':mode);
    if(!route?.reachable||route.cross_town)return null;
    minutes=route.minutes;
    // On a walk out of the village the long forest leg belongs to the
    // regional map. Keep that proportion even if a short stop caps the trip.
    if(a.outside.street_node_id!==b.outside.street_node_id&&route.steps){
      const index=route.steps.findIndex(s=>s.id===b.outside.street_node_id);
      if(index>0)firstShare=route.steps.slice(0,index+1).reduce((sum,s)=>sum+s.minutes,0)/minutes;
    }
    // Estimated walk to the stop and wait, independent of any real timetable.
    if(mode==='bus')minutes+=6+(new Date(boundary).getHours()%5);
  }else minutes=travelMinutes(network.byId,a.node.id,b.node.id,{mode});

  // Arrive for the start of a shift, leave at its end. Both legs of a
  // short excursion fit inside its own window, including a return to work.
  const before=!to.short_visit&&(from.short_visit||to.work&&!from.work);
  const limit=before?previous:next;
  if(limit!=null){
    const available=(before?boundary-limit:limit-boundary)/minute;
    minutes=Math.min(minutes,Math.floor((available-1)/2));
  }
  if(!Number.isFinite(minutes)||minutes<1)return null;
  const start=+boundary-(before?minutes*minute:0),end=start+minutes*minute;
  const changeAt=!crossTown&&a.outside.street_node_id!==b.outside.street_node_id?
    start+Math.max(1,Math.round(minutes*firstShare))*minute:null;
  return {start,end,origin:a.outside,destination:b.outside,crossTown,changeAt,mode,direction:a.site.id<b.site.id?1:-1};
}

// Accept an already resolved window so the weekly view and live positions
// can sample the same trip without another route search. Only the current
// scene leaves this function. Neither the destination nor its activity does.
export function routineTravel(at,change,network){
  const trip=network?routineTravelWindow(change,network):change;
  if(!trip||!(+at>=trip.start&&+at<trip.end))return null;
  const {start,end,origin,destination,crossTown,changeAt,direction}=trip;
  const journey={kind:'routine_travel',started_at:new Date(start).toISOString(),ends_at:new Date(end).toISOString()};
  let street=origin,first=start,last=end;
  const riding=trip.mode&&trip.mode!=='foot';
  if(crossTown||!origin.street_node_id||riding){
    // travelMinutes budgets 20 minutes for both local connections combined.
    // A motorway has no pedestrian street. Only show the urban end there.
    const approach=Math.min(crossTown?10:trip.mode==='bus'?5:2,Math.floor((end-start)/minute/3))*minute;
    const leave=start+(origin.street_node_id?approach:0);
    const arrive=end-(destination.street_node_id?approach:0);
    if(at<leave)last=leave;
    else if(at>=arrive){first=arrive;street=destination;}
    else return {...journey,location_id:null,street_node_id:null,street_walk:null,
      transit:{started_at:new Date(leave).toISOString(),ends_at:new Date(arrive).toISOString()},
      activity:!origin.street_node_id||!destination.street_node_id?'Az autópályán utazik.':
        trip.mode==='car'?'Autóval utazik.':trip.mode==='bike'?'Kerékpárral megy tovább.':
        crossTown?'Két település között utazik.':'Buszon utazik.'};
  }else if(changeAt!=null){
    if(at<changeAt)last=changeAt;
    else{first=changeAt;street=destination;}
  }
  const activity=trip.reason==='late'?'Sietve megy tovább, az órájára pillant.':
    trip.mode==='bus'&&last<end?'A buszmegállóhoz sétál.':'Úton van, épp gyalog megy tovább.';
  return {...journey,...street,activity,street_walk:{
    progress:(at-first)/(last-first),direction,partner_id:null,
    started_at:new Date(first).toISOString(),ends_at:new Date(last).toISOString()
  }};
}
