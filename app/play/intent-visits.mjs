import {randomUUID} from 'node:crypto';
import {SLOTS,slotIndexAt,worldDayAt,weekdayOf,addDays} from '../world-common.mjs';
import {scale01} from '../wants.mjs';
import {deriveWish,chooseAction} from './intentions.mjs';
import {afterStoolSetup,stoolSetup} from './stool-activity.mjs';
import {recentStops,regularPlaces,outingOption,coordinateOutings} from './hangouts.mjs';
import {adultCastMember} from './desire.mjs';

const minute=60_000;
const prefix='play:intent-visit:';
const unavailable=/alszik|alvás|éjszakai pihen|műszak|ügyelet|szolgálat|dolgozik|edzést tart|vizsgáz|utazik|zuhany|mosakszik|tisztálkod|randevú|megbeszélés/iu;
const free=r=>r?.kind==='schedule'&&r.flexible===true&&!r.work&&!r.hygiene&&!r.cycle&&
  r.privacy==='public'&&!unavailable.test(r.activity||'');
export {free as flexibleForVisit};

// Exact public venue names are a fallback for cafés, pubs and parks without an
// outdoor style. An adjoining room or another sort of parking area is not one.
export function visitVenue(name,style){
  if(style)return ['shore','forest_parking'].includes(style)?style:null;
  if(/(?:^|\s)(?:kávézó|kávéház|presszó)$/iu.test(name))return 'cafe';
  if(/(?:^|\s)(?:kocsma|bár|pub|söröző)$/iu.test(name))return 'pub';
  if(/(?:^|\s)(?:park|városliget)$/iu.test(name))return 'park';
  return null;
}

const venues={
  shore:{motive:'reward',activity:'A parton pihen.',wishes:['company','close','activity','game','lead','pleasure']},
  cafe:{motive:'attachment',activity:'Leül egy italra a kávézóban.',wishes:['activity','company','close','pleasure']},
  pub:{motive:'extraversion',activity:'Leül egy italra a pultnál.',wishes:['activity','company','close','pleasure','game']},
  park:{motive:'autonomy',activity:'Sétál egyet a parkban.',wishes:['activity','company','game','lead','close']},
  forest_parking:{motive:'security',activity:'Pihenőt tart az erdő szélén.',wishes:['activity','company','game','lead']}
};

// Only a previously witnessed arrival counts towards repetition or returning.
// Neither a planned destination nor a wish to meet someone puts anyone there.
export function visitCandidate({actor,venue,wish,destination,source,previous,day}){
  const option=venues[venue],recent=!!previous?.attendedAt&&previous.day<day&&previous.day>=addDays(day,-7)&&previous.destination===destination;
  if(!option||!(wish==='again'?recent:option.wishes.includes(wish)))return null;
  const style=Number(scale01(actor.profile,option.motive)>=.8);
  return {kind:'visit_'+venue,venue,targetId:destination,source,need:wish,style,
    prior:Number(source==='routine')+Number(wish==='again'&&recent),repeat:recent&&previous.day===addDays(day,-1)&&wish!=='again'};
}

// Milliseconds on the game clock. Half-open legs leave no instant where a
// traveller is at both ends. Unknown travel time must never become zero.
export function findVisitWindow({origin,destination,at,nextFixed,route,schedule}){
  if(!origin||!destination||origin===destination||!nextFixed?.location_id||!free(schedule))return null;
  const leaveAt=+at,endAt=+nextFixed.at;
  if(!Number.isFinite(leaveAt)||!Number.isFinite(endAt)||endAt<=leaveAt)return null;
  const out=route(origin,destination),back=nextFixed.location_id===destination?0:route(destination,nextFixed.location_id);
  if(!Number.isFinite(out)||!Number.isFinite(back)||out<=0||back<0||(!back&&destination!==nextFixed.location_id))return null;
  const arriveAt=leaveAt+out*minute,leaveBy=endAt-back*minute;
  return leaveBy-arriveAt>=20*minute?{leaveAt,arriveAt,leaveBy,endAt}:null;
}

export function visitPhase(visit,at){
  if(!visit||+at<visit.leaveAt||+at>=visit.endAt)return null;
  return +at<visit.arriveAt||+at>=visit.leaveBy?'in_transit':'visiting';
}

export function installIntentVisits({one,all,run,transaction,schedules,solo,placesOf,venueAt,nextStop,createRoutes,
  visitContext=()=>({}),socialContext,palorId=()=>null,avoidStreet=()=>null,meetStreets}){
  const read=id=>JSON.parse(one('SELECT value FROM application_settings WHERE key=?',prefix+id)?.value||'null');
  const write=(id,data)=>run('INSERT INTO application_settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value',prefix+id,JSON.stringify(data));
  const manual=(id,from,to)=>solo.planned(new Date(from),new Date(to-1)).some(v=>v.character_id===id);
  const historyKey=id=>'play:hangouts:'+id;
  const history=(id,day,at)=>recentStops(JSON.parse(one('SELECT value FROM application_settings WHERE key=?',historyKey(id))?.value||'[]'),day,at);
  function habits(id,at){
    return regularPlaces(history(id,worldDayAt(at),at))
      .filter(h=>venueAt(h.location_id)===h.venue&&schedules.locationAllowed(id,h.location_id)).slice(0,3);
  }
  function witnessed(id,at,day,slot,destination,reason){
    if(!['schedule','intent_visit'].includes(reason?.kind)||reason.location_id!==destination||
      reason.privacy!=='public'||reason.work||reason.hygiene||!reason.activity?.trim()||unavailable.test(reason.activity))return;
    const venue=venueAt(destination);
    if(!venue||!venues[venue]||placesOf(id).some(p=>p.location_id===destination&&['work','home'].includes(p.role)))return;
    const rows=history(id,day,at);
    if(rows.some(v=>v.day===day&&v.destination===destination))return;
    rows.push({destination,venue,day,slot,attendedAt:+at});
    run('INSERT INTO application_settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value',historyKey(id),JSON.stringify(rows));
  }
  // A scheduled setup is evidence of preparation only. A real time step must
  // first establish presence. A different place or commitment ends that setup.
  const setupKey='play:stool-setups';
  const setups=()=>JSON.parse(one('SELECT value FROM application_settings WHERE key=?',setupKey)?.value||'{}');
  function setupAt(id,reason,at){
    if(reason?.kind!=='schedule'||reason.work||reason.hygiene||reason.privacy!=='public'||
      !reason.stoolSeated&&!stoolSetup(reason.activity)||
      venueAt(reason.location_id)!=='forest_parking')return null;
    return [reason.location_id,worldDayAt(at),slotIndexAt(at),reason.timed?Math.floor(at.getHours()/2):'-',schedules.version(id)].join('|');
  }
  function trackSetups({at,positions,busy}){
    const old=setups(),current={};
    for(const [id,r] of positions.why){
      const state=setupAt(id,r,at);
      if(!state||positions.get(id)!==r.location_id)continue;
      const prior=old[id];
      if(prior?.state===state&&prior.at<=+at&&(!busy.has(id)||r.stoolSeated))current[id]=prior;
      else if(!busy.has(id))current[id]={state,at:+at};
    }
    if(JSON.stringify(old)!==JSON.stringify(current))run('INSERT INTO application_settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value',setupKey,JSON.stringify(current));
  }
  function sources(id,context,at){
    const result=new Map([...context.locations].map(loc=>[loc,'schedule']));
    for(const row of all("SELECT location_id FROM known_places_learned WHERE character_id=? AND rewound_at IS NULL AND created_at<=?",id,at.toISOString())){
      if(!result.has(row.location_id))result.set(row.location_id,'learned');
    }
    const places=placesOf(id);
    for(const p of places)if(p.role==='routine')result.set(p.location_id,'routine');
    for(const p of places)if(['home','work'].includes(p.role))result.delete(p.location_id);
    return result;
  }
  function plan({at,cast,positions,busy}){
    const day=worldDayAt(at),slot=SLOTS[slotIndexAt(at)].id;
    const pid=palorId(),options=[];
    let routeFor;
    return transaction(()=>{
      trackSetups({at,positions,busy});
      if(pid&&meetStreets){
        const engaged=new Set(busy);
        for(const [id,r] of positions.why)if(r?.kind==='intent_transit'&&read(id)?.partner)engaged.add(id);
        meetStreets({day,slot,at,cast,positions,busy:engaged,palorId:pid,avoidStreet:avoidStreet()});
      }
      const occupied=new Set(all(`SELECT DISTINCT j.value id FROM world_events e JOIN json_each(e.payload_json,'$.character_ids') j
        WHERE e.rewound_at IS NULL AND e.status IN ('accepted','applied') AND e.world_day=?
        AND json_extract(e.payload_json,'$.observed_location_id') IS NOT NULL AND json_extract(e.payload_json,'$.slot')=?`,day,slot).map(r=>r.id));
      // Finalize arrivals first. Every decision then reads the same snapshot
      // of today's spending and social contacts, regardless of roster order.
      for(const {id} of cast){
        if(id===pid)continue;
        const origin=positions.get(id),schedule=positions.why.get(id);
        if(origin)witnessed(id,at,day,slot,origin,schedule);
        if(schedule?.kind==='intent_visit'){
          const visit=read(id);
          if(visit&&!visit.attendedAt&&origin===visit.destination&&visitPhase(visit,at)==='visiting')write(id,{...visit,attendedAt:+at});
        }
      }
      for(const actor of cast){
        const id=actor.id,origin=positions.get(id),schedule=positions.why.get(id);
        if(id===pid||!origin||busy.has(id)||occupied.has(id)||!free(schedule)||!schedule.activity?.trim()||venueAt(origin)==='shore')continue;
        const previous=read(id);
        if(previous?.day===day)continue;
        const wish=deriveWish({id,profile:actor.profile,day,slot});
        if(['finish','rest'].includes(wish))continue;
        const context=schedules.detourContext(id,at);
        if(!context||manual(id,at,context.nextFixed.at))continue;
        const stops=history(id,day,at).filter(v=>v.day<day),regular=regularPlaces(stops),candidates=[];
        if(regular.some(h=>h.location_id===origin&&h.slot===slot&&h.weekday===weekdayOf(day)))continue;
        // A familiar spot comes from actual stops. It still needs an active
        // place link, permission, and a feasible route in both directions.
        for(const [destination,source] of sources(id,context,at)){
          if(destination===origin||!schedules.locationAllowed(id,destination))continue;
          const venue=venueAt(destination);
          // A scheduled breakfast yesterday is not a repeated afternoon
          // detour. The wish to return can use any actual earlier visit.
          const last=stops.findLast(v=>v.destination===destination&&v.venue===venue&&(v.slot===slot||wish==='again'))||previous;
          const candidate=visitCandidate({actor,venue,wish,destination,source,previous:last,day});
          if(!candidate)continue;
          routeFor??=createRoutes(positions);
          const window=findVisitWindow({origin,destination,at,schedule,nextFixed:context.nextFixed,route:routeFor(actor)});
          if(!window)continue;
          const habit=regular.find(h=>h.location_id===destination&&h.venue===venue&&h.slot===slot);
          const option=outingOption(candidate,window,visitContext(actor,at,destination,window,origin)||{},habit,day);
          if(option)candidates.push(option);
        }
        const best=chooseAction({actorId:id,day,slot,wish,candidates});
        if(!best.window||context.hygieneConflict()||nextStop(actor,context.nextFixed.at)!==context.nextFixed.location_id)continue;
        options.push({id,origin,wish,context,candidates,best,adult:adultCastMember(id,actor.profile,day)});
      }
      const available=options.filter(p=>p.adult);
      const joint=available.length>=2&&socialContext&&pid?coordinateOutings(available,day,slot,socialContext(day)):new Map();
      for(const {id,origin,wish,context,best} of options){
        const chosen=joint.get(id)||best;
        const data={id:randomUUID(),actorId:id,day,slot,origin,destination:chosen.targetId,
          venue:chosen.venue,source:chosen.source,wish,
          ...(chosen.rain?{rain:true,snow:chosen.snow}:{}),...(chosen.regular?{regular:true}:{}),...(chosen.partner?{partner:chosen.partner}:{}),
          next:context.nextFixed.location_id,scheduleVersion:context.version,...chosen.window};
        write(id,data);
      }
      return options.length;
    });
  }

  // Read-only, including all route previews and Creator observations. Re-check
  // the current schedule and doors, even if a trip was planned before an edit.
  const active=at=>all("SELECT value FROM application_settings WHERE key GLOB 'play:intent-visit:*' AND json_extract(value,'$.leaveAt')<=? AND json_extract(value,'$.endAt')>?",+at,+at)
    .map(row=>JSON.parse(row.value));
  function apply({at,positions,cast,pending=active(at)}){
    for(const [id,s] of Object.entries(setups())){
      const r=positions.why.get(id);
      const activity=r&&afterStoolSetup(r.activity,(+at-s.at)/minute);
      if(!r||activity===r.activity||s.state!==setupAt(id,r,at)||manual(id,s.at,+at+1))continue;
      positions.why.set(id,{...r,activity,stoolSeated:true});
    }
    let routeFor;
    const together=new Map();
    for(const visit of pending){
      const id=visit.actorId,venue=visit.venue||'shore';
      if(positions.get(id)!==visit.origin||!free(positions.why.get(id))||
        schedules.version(id)!==visit.scheduleVersion||venueAt(visit.destination)!==venue||manual(id,at,visit.endAt))continue;
      const context=schedules.detourContext(id,new Date(visit.leaveAt));
      if(!context||!sources(id,context,at).has(visit.destination))continue;
      const actor=cast.find(c=>c.id===id);
      if(!actor||nextStop(actor,new Date(visit.endAt))!==visit.next)continue;
      routeFor??=createRoutes(positions);
      const route=routeFor(actor);
      const valid=findVisitWindow({at:visit.leaveAt,origin:visit.origin,destination:visit.destination,
        schedule:positions.why.get(id),nextFixed:{at:visit.endAt,location_id:visit.next},route});
      if(!valid||valid.arriveAt!==visit.arriveAt||valid.leaveBy!==visit.leaveBy)continue;
      const here=visitPhase(visit,at)==='visiting';
      positions.set(id,here?visit.destination:null);
      if(here){
        const where={shore:'A parton',park:'A parkban',forest_parking:'Az erdő szélén'}[venue];
        const activity=visit.rain&&where?where+' várja, hogy elálljon '+(visit.snow?'a havazás.':'az eső.'):venues[venue].activity;
        positions.why.set(id,{kind:'intent_visit',location_id:visit.destination,privacy:'public',flexible:true,activity});
        if(visit.partner)together.set(id,visit);
      }
      else{
        const leg=+at<visit.arriveAt?
          {from:visit.origin,to:visit.destination,start:visit.leaveAt,end:visit.arriveAt}:
          {from:visit.destination,to:visit.next,start:visit.leaveBy,end:visit.endAt};
        positions.why.set(id,{kind:'intent_transit',activity:'Úton van.',leg});
      }
    }
    for(const [id,v] of together){
      const other=together.get(v.partner);
      if(other?.partner!==id||other.destination!==v.destination||other.leaveAt!==v.leaveAt)continue;
      const reason=positions.why.get(id);
      positions.why.set(id,{...reason,outingPartner:v.partner});
    }
  }
  // The return leg already took him to the next cell's location. Do not
  // send him there again from the place he left before this detour.
  function returned(id,boundary,to){
    const visit=read(id);
    return visit?.endAt===boundary&&visit.next===to&&visit.scheduleVersion===schedules.version(id);
  }
  return {plan,apply,active,returned,habits};
}
