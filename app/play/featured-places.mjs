import {featuredKey} from '../public/play-featured-cast.js';
import {ROOM} from '../public/play-dorm.js';
import {homeProject,observedRoutine} from './home-scenes.mjs';
import {sleepingActivity} from './sleep.mjs';

// Explicit interior bindings. A work or training room does not become a home
// just because it has an interactive object. Occupancy is checked separately.
const sharedRoom='39f0f8f5-4f3a-4d28-bdc0-de7cbec1699e',sharedLounge='2ae26b2c-d8c2-4151-aa89-00a47812738c';
const rooms={
  pakozdi:['bac1320a-1f35-439a-b096-07647eed02f4'],
  attila:['4332e020-e62f-4ff7-8c1a-3707c52cfe75'],
  dani:['b9e4f954-6d22-4106-b260-6c2e267db599','032018b4-18a4-498a-92bd-07c3bea93d02'],
  norbi:['69a3e922-7b55-47f4-9e67-1f2b9a757d68'],
  nicolas:[sharedRoom,sharedLounge],domi:[sharedRoom,sharedLounge],
  peter:['761cfa6a-def8-4ee7-9711-b1677f2e0af7','d72d29b8-3ea7-4546-9f2a-08db34b38697'],
  mark:['cb476961-6100-4d91-bf2d-dced5344afd7','d9642a53-e426-46d7-835e-9f241ee7591d'],
  jiwan:[ROOM],kornel:[ROOM],
  abel:['78e28961-f934-4f21-a3b2-b45cc1faeb64','891196fa-71f0-4df4-880f-7354b908ad42']
};
const park='2609fdc8-f9b6-4c5d-8073-00d59470eb51',cafe='a8557c2e-d414-4fb3-b9c5-dcf0978856d2';
const budaCafe='df540c0c-4278-4106-b87f-a03422e44d51',common='8f14bf3a-84f2-4dce-893b-fff5554b2715';
const out={
  pakozdi:['2ece4409-cc22-478a-ad99-6562b28427dc'],attila:['07563c95-c292-4da5-9811-6e887043371d'],
  dani:[cafe],dezso:[budaCafe],marko:['3598fe57-8e91-4e76-be13-b22bea334381'],
  mark:[park,cafe],jiwan:[common,budaCafe],kornel:[common,budaCafe],
  zoli:[park,cafe],barni:['035c4be3-13f1-4a9d-9090-e113eec65fc0','9f7d13d4-ea46-453f-9923-61be1575d96a',budaCafe],
  abel:['151f7742-6afc-4dd9-b1f2-ca4a1ba9fb9c',budaCafe],gabor:[park,cafe]
};
export function projectPlace(id,location){
  const key=featuredKey(id);
  if(!key||!location)return null;
  if(rooms[key]?.includes(location))return 'home';
  if(out[key]?.includes(location))return 'out';
  if(homeProject(id,location))return ['dezso','peter','domi'].includes(key)?'shared':'home';
  return null;
}

// The shift calendar uses the same timed override for errands and for an
// entire listening session on the sofa. Only the latter is free time. It
// stays a fixed stop for travel, detours and the next shift.
export function timedHomeHobby(id,r){
  return r?.kind==='schedule'&&r.short_visit&&r.timed&&r.privacy==='private'&&
    /fejhallgatóval zenét hallgat/iu.test(r.activity||'')&&
    observedRoutine(id,r,r.location_id)?.pose?.expression==='napi-zene-kanapen';
}

// Some flexible park slots describe an actual patrol even though the
// location is shared with off-duty walks.
export const onPatrol=r=>/járőr(?!séta)|szolgálatban/iu.test(r?.activity||'');

export function leisurePlace(id,location,r,detail,verifiedPlace){
  const place=projectPlace(id,location)||verifiedPlace;
  if(place==='out'&&r?.privacy==='private')return null;
  if(!place||!r||!['schedule','place','intent_visit'].includes(r.kind)||r.location_id&&r.location_id!==location||
    r.work||onPatrol(r)||r.role==='work'||r.fixed||r.hygiene||r.localPause||r.short_visit&&!timedHomeHobby(id,r)||r.cycle||r.street_walk||r.privacy==='secret')return null;
  if(detail&&!detail.leisure&&!['hobby','social','free','snack'].includes(detail.kind))return null;
  if(sleepingActivity(r.activity)||/zuhany|mosak|fürd|fogmos|fogat mos|vécé|vizsgá|tanul|dolgozik|szolgálatban|műszakban|elindul|indulásra készül|túlóráz|kimerült|lepihen|lefekszik/iu.test(r.activity||''))return null;
  return place;
}
