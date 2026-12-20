import {SLOTS,slotIndexAt,weekdayOf,worldDayAt} from '../world-common.mjs';
import {kindOf} from '../place-network.mjs';

// Only evidence available to this speaker. Never put a place, a schedule
// description, another person's identity or the contents of an inbox in a cue.
const quiet=()=>({pressure:0,lines:[],minutes:null,company:false});
const visible=node=>node&&!node.archived&&node.placed!==false;
const publicActivity=r=>r&&(!r.privacy||r.privacy==='public')&&!r.hygiene;
const publicKinds=new Set(['schedule','place','intent_visit','occasional_visit','passerby','street_walk']);
const audible=/(?:hangosan (?:beszél|telefonál|énekel|zenél)|kiabál|hangos zene szól|zongorázik|felhangosítja a tévét)(?=$|[\s.,!])/iu;
const uncertain=/[?]|(?:^|[^\p{L}])(?:nem|ne|sem|ha|talán|majd|lehet|mintha|korábban|tegnap|holnap|csaknem)\s/iu;
const phoneSignal=/(?:meg)?(?:rezeg|rezzen|csörren|csipog) a telefon(?:om|ja|od)|a telefon(?:om|ja|od) (?:meg)?(?:rezeg|rezzen|csörren|csipog)|(?:épp|most) (?:jött|érkezett) (?:egy )?üzenet/iu;

function nearby(map,excluded,locationId,tree,exits){
  let company=false;
  const noise=new Set();
  for(const [id,loc] of map){
    if(!loc||excluded.has(id))continue;
    const r=map.why?.get(id),detail=map.details?.get(id);
    if(!publicActivity(r)||!publicKinds.has(r.kind)||detail?.personal)continue;
    const activity=detail?.text??r.activity;
    if(r.kind==='place'&&r.role==='home'&&!detail||detail?.kind==='sleep'||/alszik|szundít/iu.test(activity))continue;
    if(loc===locationId){company=true;break;}
    if((r.privacy==='public'||detail)&&audible.test(activity)&&!uncertain.test(activity))noise.add(loc);
  }
  // Neighbouring tree entries are not necessarily connected. Require a real
  // exit between indoor rooms and an explicitly audible public activity.
  if(company||!noise.size||!exits)return {company,sound:false};
  const here=tree.byLocation?.get(locationId);
  if(!visible(here)||!here.parent_id||kindOf(here)!=='room')return {company,sound:false};
  const next=[...noise].map(loc=>tree.byLocation.get(loc)).filter(n=>visible(n)&&
    n.parent_id===here.parent_id&&kindOf(n)==='room');
  const sound=next.length>0&&exits(here).some(door=>door.relation!=='street'&&next.some(n=>n.id===door.id));
  return {company,sound};
}

function sameSite(a,b){
  if(!a||!b)return false;
  if(a.id===b.id)return true;
  const room=n=>kindOf(n)==='room';
  return room(a)&&a.parent_id===b.id||room(b)&&b.parent_id===a.id||
    room(a)&&room(b)&&a.parent_id&&a.parent_id===b.parent_id;
}

export function createSceneSurroundings({now,positions,tree,schedules,appointmentRules,placesOf,scheduleWork,exits}){
  function constraint(cid,locationId,map,at,graph){
    const r=map.why?.get(cid);
    const until=map.stopBounds?.get(cid)?.until;
    const departure=until-at.getHours()*60-at.getMinutes();
    if(Number.isInteger(until)&&departure>0&&departure<=45&&publicActivity(r)&&['schedule','place'].includes(r.kind))
      return {minutes:departure,kind:'departure'};
    if(r?.kind==='occasional_visit'&&publicActivity(r)){
      const minutes=Math.ceil((Date.parse(r.ends_at)-at)/60000);
      if(minutes>0&&minutes<=45)return {minutes,kind:'visit'};
    }

    // The resolver indexes two-hour entries by calendar time but slots by
    // world day (06:00 rollover). A booking is a slot, never a precise ETA.
    const next=new Date(at);
    next.setHours(at.getHours()-at.getHours()%2+2,0,0,0);
    const minutes=Math.ceil((next-at)/60000);
    if(minutes<=0||minutes>45)return null;
    const day=worldDayAt(next),slot=SLOTS[slotIndexAt(next)].id;
    const differentSite=loc=>loc&&loc!==locationId&&schedules?.locationAllowed?.(cid,loc)!==false&&
      visible(graph.byLocation?.get(loc))&&!sameSite(graph.byLocation.get(locationId),graph.byLocation.get(loc));
    const booking=appointmentRules?.booking(cid,day,slot);
    if(booking)return slotIndexAt(at)!==slotIndexAt(next)&&differentSite(booking.location_id)?{kind:'booking'}:null;
    const entry=schedules?.entryAt(cid,day,slot,weekdayOf(day),Number(day.slice(5,7)),next,false);
    if(!publicActivity(entry)||entry.flexible||!differentSite(entry.location_id)||uncertain.test(entry.activity))return null;
    if(!entry.timed&&slotIndexAt(at)===slotIndexAt(next))return null;
    const links=placesOf?.(cid)||[];
    const work=scheduleWork?scheduleWork(cid,entry,links):links.some(p=>p.role==='work'&&p.location_id===entry.location_id);
    if(work&&!r?.work&&r?.role!=='work')return {minutes,kind:'work'};
    if(/vizsgázik|vizsga kezdődik|órája kezdődik/iu.test(entry.activity))
      return {minutes,kind:'study'};
    return null;
  }

  const plans={
    departure:'A terved szerint hamarosan indulnál.',
    visit:'A látogatásod tervezett vége közeleg.',
    work:'A napirended szerint hamarosan máshol dolgozol.',
    study:'Hamarosan tanulmányi elfoglaltságod lesz máshol.',
    booking:'A következő napszakra máshová beszéltél meg találkozót Palorral.'
  };
  return function surroundings({cid,locationId,audience=[],turn=0,recent=[],channel='in_person',positionMap}){
    if(channel!=='in_person'||!cid||cid.startsWith('guest:')||!locationId)return quiet();
    const map=positionMap??positions();
    if(map.get(cid)!==locationId)return quiet();
    const at=now(),graph=tree();
    if(!Number.isFinite(at?.getTime())||!visible(graph?.byLocation?.get(locationId)))return quiet();
    const {company,sound}=nearby(map,new Set([...audience,cid]),locationId,graph,exits);
    const plan=constraint(cid,locationId,map,at,graph);
    const minutes=plan?.minutes??null;
    const history=recent.slice(-4).filter(l=>l.speaker==='character'||l.speaker==='palor');
    const last=recent.at(-1),spoken=history.map(l=>l.text).join(' ');
    // world_messages is Palor's private inbox. Only respond to a signal
    // explicitly described in the current shared dialogue, once.
    const phone=last?.speaker==='palor'&&phoneSignal.test(last.text)&&!uncertain.test(last.text)&&
      !history.slice(0,-1).some(l=>phoneSignal.test(l.text));
    const urgency=plan?(plan.kind==='booking'?0.25:minutes<=5?0.85:minutes<=15?0.6:0.35):0;
    const pressure=Math.min(1,urgency+(company?0.35:sound?0.18:0)+(phone?0.15:0));
    const lines=[];
    // A group hears the same surroundings. Attribute the shared cue once,
    // while each person keeps his own pressure and his own plans.
    const lead=!audience.length||audience[0]===cid;
    if(phone&&lead)lines.push('A már említett telefonjelzésre elég egy röpke reakció. A feladót és a tartalmat ne találd ki.');
    else if(plan&&turn%(urgency>=0.6?5:9)===0&&!/óra|perc|siet|indul|műszak|találkoz|vizsg/iu.test(spoken)){
      lines.push(plans[plan.kind]+' Ez legfeljebb a tempódon érződjön, nem kell kimondanod.');
    }else if(lead&&turn%7===0&&!/halk|csend|hall|figyel|mások|ajtó/iu.test(spoken)){
      if(company)lines.push('Rajtatok kívül is van itt valaki. A saját stílusodban igazíthatsz a hangerődön, más reakcióját ne találd ki.');
      else if(sound)lines.push('A szomszéd helyiségből zaj szűrődhet át. Nem tudod, hogy odaát hallanak-e titeket.');
    }
    return {pressure,lines,minutes,company};
  };
}
