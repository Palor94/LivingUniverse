import {SLOTS,slotIndexAt,worldDayAt} from '../world-common.mjs';
import {draw} from '../wants.mjs';
import {deriveWish} from './intentions.mjs';
import {stoolSetup,afterStoolSetup,stoolMinutes} from './stool-activity.mjs';

// Each row is an exact, public, on-site activity. The three developments are
// a quiet interval, taking in the surroundings and a small change of pace.
// Unsupported text, including a task appended by the owner, stays untouched.
const routines={
  truck_stop:[
    [/^A vezetőfülkében pihen\.$/u,
      'Hátradől, és egy kicsit lehunyja a szemét.','A fülkéből figyeli a parkolót.','Ülve kinyújtóztatja a lábát.'],
    [/^A kamionja mellett pihen\.$/u,
      'Leengedi a vállát, kifújja magát.','Körülnéz a kamionok között.','A kocsi mellett megmozgatja a derekát.']
  ],
  reeds:[
    [/^A nádas ösvényén sétál\.$/u,
      'Lassít, hallgatja a nád zizegését.','Néha visszapillant az ösvényen.','Egy szakaszon szaporábbra veszi a lépteit.'],
    [/^(?:Pihenőt tart a nád szélén|Az ösvény mellett üldögél|A pihenőhelyen mosolyogva várakozik|A tisztáson időzik)\.$/u,
      'Egy ideig a nád mozgását figyeli.','Az ösvény felé fordul.','Nyújtózik egyet, aztán megint körülnéz.']
  ],
  shore:[
    [/^(?:A törölközőjén napozik|A parton napozik|Úszás után a törölközőjén üldögél)\.$/u,
      'Egy időre becsukja a szemét.','A víz felé fordítja a fejét.','Megmozgatja a vállát, aztán megint elhelyezkedik.'],
    [/^(?:A parton sétál|Úszás után törölközőjével a partra sétál)\.$/u,
      'Lassít a víz szélén.','Menet közben végignéz a parton.','A víz mellett kicsit gyorsabban lépked.'],
    [/^A sekély vízben hűsöl\.$/u,
      'Egy helyben marad, hagyja elcsendesedni a vizet.','A part felé fordul.','Pár lépést tesz a sekély vízben.']
  ],
  forest_parking:[
    [/^(?:A platón üldögél|Leül a padra|A hokedlin ül a parkoló szélén)\.$/u,
      'Lazán a térdére támasztja a kezét.','Ültében a bekötőút felé fordul.','Kicsit előredől, megmozgatja a bokáját.'],
    [/^Pihenőt tart az erdőszélen\.$/u,
      'Csendben hallgatja a fák neszét.','A parkoló felé pillant.','Kinyújtóztatja a karját az erdő szélén.'],
    [/^A bekötőutat járja\.$/u,
      'Az út szélén lelassít.','Menet közben visszanéz a parkoló felé.','Megfordul, és visszafelé indul ugyanazon az úton.']
  ],
  hideout:[
    [/^(?:Beszélgetni nézett be|Társaságot keres|Elidőzik a rejtekhelyen)\.$/u,
      'Egyelőre csendben figyel.','Az ajtó felé néz, hátha érkezik valaki.','Odébb lép, hogy jobban körüllásson.'],
    [/^(?:A hűvösben üldögél|A bejáratnál pihen)\.$/u,
      'Egy darabig lehunyt szemmel pihen.','A bejárat felé figyel.','Nyújtózik, aztán körülnéz.']
  ]
};

export function guestPeriod({actor,entry,venue,at}){
  if(!actor?.id||!entry?.location_id||!entry.activity||entry.timed||entry.cycle_state||entry.cycle||
    entry.hygiene||entry.work||entry.flexible||entry.privacy&&entry.privacy!=='public'||!routines[venue])return null;
  const requiresSetup=!!entry.stoolSeated||stoolSetup(entry.activity);
  const base=requiresSetup?afterStoolSetup(entry.activity,stoolMinutes):entry.activity;
  const row=routines[venue].find(([pattern])=>pattern.test(base));
  if(!row)return null;
  const day=worldDayAt(at),slot=SLOTS[slotIndexAt(at)],hour=at.getHours()-at.getHours()%2;
  const index=((hour+24-slot.hour)%24)/2;
  const wish=deriveWish({id:actor.id,profile:actor.profile,day,slot:slot.id});
  // Start with his current wish. Rotate the actions across the same long
  // occupation instead of deciding again when the screen is refreshed.
  const preferred=['rest','finish'].includes(wish)?0:['company','close','again'].includes(wish)?1:2;
  const phase=(index+preferred)%3;
  const rhythm=[actor.id,entry.location_id,base,slot.id].join('|');
  const occurrence=[rhythm,day,hour].join('|');
  const pace=Math.floor(draw(rhythm+'|pace')*4);
  const offset=[25,35,53,63][pace]+Math.floor(draw(occurrence+'|offset')*8);
  const duration=25+Math.floor(draw(occurrence+'|length')*16);
  const start=new Date(at);start.setHours(hour,offset,0,0);
  const from=+start,until=from+duration*60000;
  if(worldDayAt(start)!==day||start.getHours()-start.getHours()%2!==hour)return null;
  return {day,from,until,venue,location_id:entry.location_id,activity:base+' '+row[1+phase],pause:phase===0,requiresSetup};
}

export function applyGuestPeriods({map,cast,at,busy}){
  for(const person of cast){
    const id=person.id,r=map.why.get(id);
    if(r?.kind!=='schedule'||r.timed||r.cycle||r.work||r.hygiene||r.privacy!=='public'||
      busy.has(id)||r.location_id!==map.get(id)||map.details?.has(id))continue;
    const period=guestPeriod({actor:person,entry:r,venue:r.fixedVenue,at});
    if(!period||period.requiresSetup&&!r.stoolSeated||+at<period.from||+at>=period.until)continue;
    map.why.set(id,{...r,activity:period.activity,localPause:period.pause,guestPeriod:period});
  }
}
