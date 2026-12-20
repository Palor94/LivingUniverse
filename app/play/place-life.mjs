import {district} from '../district-paths.mjs';
import {townOf} from '../place-network.mjs';

// Local calendar, including Sunday at index zero. A null day means closed.
// Only the public description and today's hours leave the server.
export function placeLife(profile,instant){
  if(!profile)return null;
  const at=new Date(instant),range=profile.hours?.[at.getDay()];
  const minute=at.getHours()*60+at.getMinutes();
  const time=n=>String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');
  const open=!!range&&range[0]<=minute&&minute<range[1];
  return {description:profile.description,category:profile.category,open,
    hours:range?time(range[0])+'–'+time(range[1]):null};
}

export function dropInAllowed(profile,at,end){
  if(!profile)return true;
  if(profile.access!=='public'||!placeLife(profile,at).open)return false;
  if(end==null)return true;
  const last=new Date(+end-1);
  return +end>+at&&last.toDateString()===new Date(at).toDateString()&&placeLife(profile,last).open;
}

// A train, a town and a neighbourhood are distinct kinds of evidence.
// A walk in the forest does not give a visitor a connection to a private yard.
export function detourConflict({tree,node,usual,links,hideout=false,planned=false,reason,nearbyMeeting=false}){
  if(!node||reason?.trim())return null;
  const {byId,byLocation}=tree;
  const inDistrict=n=>{
    for(let p=n;p;p=byId.get(p.parent_id))if(p.id===district.junction)return true;
    return false;
  };
  const origin=byLocation.get(usual);
  if(inDistrict(node)&&!inDistrict(origin)&&!links().some(p=>inDistrict(byLocation.get(p.location_id))))
    return 'district_without_local_link';
  const town=townOf(byId,node.id)?.id,from=townOf(byId,origin?.id)?.id;
  if(town&&town===from)return null;
  if(nearbyMeeting&&!hideout)return null;
  if(!hideout&&!(from&&town&&from!==town))return null;
  if((planned||hideout)&&links().some(p=>town&&townOf(byId,byLocation.get(p.location_id)?.id)?.id===town))return null;
  return hideout?'hideout_without_local_link':'other_town_without_local_link';
}
