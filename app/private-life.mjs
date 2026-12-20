// Local world events. Rebuild the pair from accepted, non-rewound events.
// A meeting, an invitation and choosing intimacy are three separate decisions.
import {randomUUID} from 'node:crypto';
import {draw} from './offscreen-life.mjs';
import {scale,commonTastes} from './intimate-portrait.mjs';
import {npcPreferences,npcFit} from './world-intimacy.mjs';
import {pairKey,worldDayAt} from './world-common.mjs';
import {chooseAction,deriveWish} from './play/intentions.mjs';

const days=(a,b)=>Math.round((Date.parse(a)-Date.parse(b))/86400000);
const score=(c,k)=>Math.max(0,Math.min(10,Number(c.profile?.values?.[k]?.value??5)||0));
const names={interest:'Közeledés',invited:'Meghívás kettesben',accepted:'Közös terv',later:'Most elhalasztották',street:'Pár szó útközben',outing:'Közös program',
  date:'Négyszemközti találkozó',intimate:'Intim együttlét',again:'Újra keresik egymást',space:'Távolságot tartanak'};
const active="rewound_at IS NULL AND status IN ('applied','accepted')";
// Sending a message does not move anyone. A visit, however, needs free time
// for both, and a confirmed home that the visitor is allowed to enter.
const occupied=/alszik|alszom|alvás|éjszakai pihen|műszak|ügyelet|szolgálat|dolgozik|edzést tart|vizsgáz|utazik|zuhanyoz|tisztálkod|randevú|megbeszélés/iu;
const reachable=r=>r?.kind==='place'&&['home','routine','other'].includes(r.role)||
  ['schedule','intent_visit'].includes(r?.kind)&&!r.work&&!r.hygiene&&!r.localPause&&r.privacy!=='secret'&&!occupied.test(r.activity||'');
const available=(r,atHome)=>reachable(r)&&(r.kind==='place'||r.flexible||!r.timed&&
  (atHome||/szabadidő|szabad este|otthon pihen|ráér|kikapcsolódás|szabad program/iu.test(r.activity||'')));
function adult(person,at){
  const birth=person.profile?.values?.birth_date?.value;
  if(!/^\d{4}-\d{2}-\d{2}$/.test(birth||''))return true;
  const adultAt=new Date(birth+'T00:00:00');adultAt.setFullYear(adultAt.getFullYear()+18);
  return adultAt<=at;
}
function streetPosition(reason,at){
  if(!['street_walk','routine_travel','intent_transit'].includes(reason?.kind)||!reason.street_node_id)return null;
  const walk=reason.street_walk;
  if(!walk||!Number.isFinite(walk.progress)||!(Date.parse(walk.section_start||walk.started_at)<=+at&&+at<Date.parse(walk.section_end||walk.ends_at)))return null;
  return {street:reason.street_node_id,partner:walk.partner_id,x:walk.direction<0?1-walk.progress:walk.progress};
}

// Two men in the same town could be on different streets or walking far
// apart. Existing paired walks already have a rendezvous in the animation.
export function passingPair(positions,a,b,at){
  const left=streetPosition(positions.why.get(a),at),right=streetPosition(positions.why.get(b),at);
  if(!left||!right||left.street!==right.street)return null;
  const paired=left.partner===b&&right.partner===a;
  if(!paired&&(left.partner||right.partner||Math.abs(left.x-right.x)>.15))return null;
  return {street:left.street,paired};
}

// A local encounter never enrols a guest in a provider-backed world round.
// The ordinary roster is immutable and the extra membership lasts for one exact location only.
export function privateLifeCast({meetable,autonomous,positions,at,isShore,venue=loc=>isShore?.(loc)?'shore':null,canVisit=()=>true}){
  if(!(at instanceof Date)||!Number.isFinite(+at)||!positions?.why)return autonomous;
  const cast=new Map(autonomous.map(c=>[c.id,c]));
  for(const person of meetable){
    const loc=positions.get(person.id),reason=positions.why.get(person.id);
    const kind=loc&&venue(loc);
    if(!kind||!canVisit(person.id,loc)||!reachable(reason)||!reason.activity?.trim()||reason.privacy&&reason.privacy!=='public'||
      !['schedule','intent_visit'].includes(reason.kind)||reason.cycle||
      reason.timed&&!reason.flexible&&!/napoz|pihen|úsz|strand|szabadidő|sétál|üldögél/iu.test(reason.activity||''))continue;
    if(!adult(person,at))continue;
    cast.set(person.id,{...person,localVenue:kind,localLocation:loc,localOnly:!cast.has(person.id)});
  }
  return [...cast.values()];
}

function localDecisions({a,b,previous,day,slot,interest}){
  const age=previous?days(day,previous.day):Infinity;
  const committed=previous?.phase==='accepted'&&age>0&&age<=10;
  return [a,b].map((actor,index)=>{
    const targetId=index?a.id:b.id;
    const wish=deriveWish({id:actor.id,profile:actor.profile,day,slot});
    // Both have already accepted a time together. This gives precedence to the
    // agreed activity only. It never authorizes a different or intimate act.
    const options=committed?['activity']:['close','company','activity','game','lead','pleasure',...(previous?['again']:[])];
    const candidates=options.map(need=>({kind:committed?'attend':'invite',targetId,need,
      prior:committed?2:interest[index]>0?1:0,style:0,repeat:false}));
    const chosen=chooseAction({actorId:actor.id,day,slot,wish:committed?'activity':wish,candidates});
    return {actorId:actor.id,targetId:chosen.targetId||null,kind:chosen.kind,wish,score:chosen.score||0};
  });
}

export function nextPrivateStep({a,b,day,slot,previous,known,shared,home,sharedFreePlace=null,coordinated=false,decisions=null,interest=[0,0],roll=draw}){
  const key=pairKey(a.id,b.id),age=previous?days(day,previous.day):Infinity;
  if(age<=0)return null;
  const sample=(tag,id='')=>roll([key,day,slot,tag,id].join('|'));
  const people=[a,b],prior=previous?.phase,count=previous?.count||0;
  if(decisions?.some(d=>d.kind==='attend')&&(!sharedFreePlace||prior!=='accepted'||age>10))return null;
  // Affinity belongs to this pair and direction only. It decays across a long
  // absence and is never copied to the profile or treated as permission.
  const affinity=Object.fromEntries(people.map(c=>[c.id,(previous?.affinity?.[c.id]||0)*Math.pow(.5,age/45)]));
  const selected=decisions&&people.map((actor,i)=>decisions.find(d=>d.actorId===actor.id&&d.targetId===people[1-i].id&&['invite','attend'].includes(d.kind)));
  const wants=selected?selected.map(Boolean):people.map((c,i)=>sample('interest',c.id)<Math.min(.94,
    .16+.07*scale(c.profile,'libido')+.033*score(c,'reward')+.02*score(c,'openness')+.15*(interest[i]>0)+.05*Math.min(count,2)+affinity[c.id]*.035));
  const lead=selected?selected.map(d=>d?d.score:-1):people.map((c,i)=>sample('initiative',c.id)+.18*scale(c.profile,'sexual_initiative')+.04*score(c,'directness')+.02*score(c,'extraversion')+(wants[i] ? .4 : 0));
  const first=lead[0]>=lead[1]?a:b;
  let from=first,phase,location=null,observed=null,detail='',style=null;
  if(prior==='invited'&&age<=7){
    from=previous.from===a.id?b:a;
    phase=wants[people.indexOf(from)]?'accepted':'later';
  }else if(prior==='accepted'&&age<=10&&sharedFreePlace){
    if(sharedFreePlace!==shared||selected&&!selected.every(d=>d?.kind==='attend'))return null;
    observed=sharedFreePlace;phase='date';
  }else if(prior==='accepted'&&age<=10){
    if(!home)return null;
    location=home;
    // Each participant makes a fresh choice at the meeting.
    const prefs=people.map(c=>npcPreferences(c.profile));
    const compatible=npcFit(...prefs).rank>=0;
    phase=compatible&&wants.every(Boolean)?'intimate':'date';
    if(phase==='intimate'){
      const options=['lassan, sok közelséggel','játékosan, egymást ugratva','csendesen, egymásra figyelve','lendületesen, felváltva kezdeményezve'];
      const matches=commonTastes(...prefs).filter(x=>x.weight>=3);
      const styles=new Map([['lassú tempó',0],['ölelés',0],['játékosság',1],['gyengédség',2],['gyors tempó',3],['szerepcsere',3]]);
      const sharedStyle=matches.map(x=>styles.get(x.tag)).find(Number.isInteger);
      const preferred=score(from,'attachment')>=7?0:score(from,'sarcasm')>=7?1:score(from,'expressiveness')<=3?2:3;
      style=sharedStyle??(sample('familiar')<.45&&previous.style!=null?previous.style:sample('style')<.6?preferred:Math.floor(sample('variation')*options.length));
      detail=options[style];
    }
  }else if(coordinated&&sharedFreePlace&&sharedFreePlace===shared){
    observed=sharedFreePlace;phase='outing';
  }else if(['date','intimate'].includes(prior)&&age<=14){
    if(!wants[people.indexOf(from)]&&wants.some(Boolean))from=from===a?b:a;
    phase=wants.some(Boolean)?'again':'space';
  }else if(prior==='again'||prior==='interest'||known||previous){
    if((prior==='later'&&age<5)||(prior==='space'&&age<10))return null;
    if(!wants.some(Boolean)||!selected&&sample('contact')>(['again','interest'].includes(prior) ? .68 : .09))return null;
    if(!wants[people.indexOf(from)])from=from===a?b:a;
    phase='invited';
  }else{
    if(!shared||(selected?!wants.every(Boolean):!wants.some(Boolean)||sample('meet')>.035))return null;
    if(!wants[people.indexOf(from)])from=from===a?b:a;
    if(selected)observed=shared;else location=shared;
    phase='interest';
  }
  const to=from===a?b:a;
  const after=c=>score(c,'attachment')>=7?'Jólesett még közel maradni hozzá.':
    score(c,'autonomy')>=7?'Utána jólesett egy kis idő egyedül.':
    score(c,'expressiveness')>=7?'Utána elmondtam neki, mi esett jól.':
    sample('after',c.id)<.5?'Most jólesett a csend.':'Később még eszembe jutott ez az este.';
  const impressions={};
  for(const c of people){
    let delta=0;
    if(phase==='intimate'){
      const liked=sample('reflection',c.id)<.55+.025*score(c,'attachment')+.08*scale(c.profile,'intimate_attachment');
      delta=liked?2:0;
      impressions[c.id]=after(c)+' '+(liked?(count?'Megint jó volt vele. Szívesen visszatérnék ehhez.':'Szeretném máskor is látni.'):
        score(c,'openness')>=6?'Legközelebb valami mást próbálnék vele.':'Még nem tudom, szeretnék-e folytatást.');
    }else if(phase==='date')delta=wants[people.indexOf(c)]?1:0;
    else if(phase==='again'&&c===from)delta=1;
    else if(phase==='space'&&c===from)delta=-2;
    affinity[c.id]=Math.max(-4,Math.min(5,affinity[c.id]+delta));
  }
  const impression=c=>impressions[c.id]?' '+impressions[c.id]:'';
  const where={cafe:'a kávézóban',pub:'a pultnál',park:'a parkban',forest_parking:'az erdei parkolóban',shore:'a parton'}[a.localVenue]||'a parton';
  const lines={
    interest:['Megszólítottam, és bemutatkoztunk.','Megszólított, és bemutatkoztunk.'],
    outing:['Összefutottunk '+where+', váltottunk pár szót.','Beszélgettünk egyet '+where+'.'],
    invited:['Írtam neki, hogy szívesen találkoznék vele kettesben. Még várom a válaszát.','Kettesben szeretne találkozni velem. Még nem válaszoltam.'],
    accepted:['Elfogadtam a meghívását. Keresünk egy megfelelő időpontot.','Elfogadta a meghívásomat. Keresünk egy megfelelő időpontot.'],
    later:['Most elhalasztottam a találkozót.','Most elhalasztotta a találkozót. Hagyok neki időt.'],
    date:observed?[{reggel:'Délelőtt',delutan:'Délután',este:'Este',ejszaka:'Éjjel'}[slot]+' beszélgettünk '+where+'.','Találkoztunk '+where+', beszélgettünk egyet.']:
      ['Kettesben töltöttük az estét, beszélgettünk.','Kettesben beszélgettünk.'],
    intimate:['Én kezdeményeztem. Mindketten akartuk, és '+detail+' szeretkeztünk.','Ő kezdeményezett. Én is akartam, és '+detail+' szeretkeztünk.'],
    again:['A találkozónk után újra ráírtam.','A találkozónk után ismét írt nekem.'],
    space:['Most egy kis időt kértem magamnak.','Most időt kért magának.']
  }[phase];
  const summary={
    interest:'bemutatkoztak egymásnak',outing:'beszélgettek '+where,invited:'egyikük kettesben találkozna a másikkal',accepted:'megbeszélték, hogy találkoznak',
    later:'elhalasztották a találkozót',date:'kettesben beszélgettek',intimate:detail+' szeretkeztek',
    again:'a találkozó után újra felvették a kapcsolatot',space:'egyikük időt kért'
  }[phase];
  const directed={
    invited:from.name+' kettesben szeretne találkozni vele: '+to.name+'.',
    accepted:from.name+' elfogadta '+to.name+' meghívását.',
    later:from.name+' most elhalasztotta a találkozót. A meghívója '+to.name+'.',
    again:from.name+' újra írt neki: '+to.name+'.',
    space:from.name+' időt kért tőle: '+to.name+'.'
  };
  return {title:names[phase],summary:directed[phase]||from.name+' és '+to.name+' '+summary+'.',payload:{
    slot,character_ids:[from.id,to.id],location_id:location,...(observed?{observed_location_id:observed}:{}),private:true,intimate:phase==='intimate',offscreen:true,
    private_life:{version:1,key,day,phase,affinity,from:from.id,count:count+Number(phase==='intimate'),style:style??previous?.style??null,previous:previous?.id||null,
      ...(decisions?{decisions,window:[day,slot,shared].join('|')}:{})},
    memories:[{character_id:from.id,text:to.name+' — '+lines[0]+impression(from)},{character_id:to.id,text:from.name+' — '+lines[1]+impression(to)}],level_changes:[]}};
}

export function installPrivateLife({one,all,run,transaction,remember,iso,knownPairs,experiences,placesOf,setLevel,levelOf}){
  // An on-screen greeting may use the fact that the two men actually met.
  // Never send the event text, memories or either man's intentions to a witness.
  let observedCache;
  function publicMeetings(day){
    const version=[day,one('SELECT total_changes() n').n,one('PRAGMA data_version').data_version].join('|');
    if(observedCache?.version!==version){
      const byPair=new Map();
      for(const row of all(`SELECT id,payload_json,(SELECT value FROM application_settings WHERE key='play:event-positions:'||world_events.id) correction
        FROM world_events WHERE ${active} AND world_day<=?
        AND json_extract(payload_json,'$.private_life.phase') IN ('date','interest','outing','street') ORDER BY world_day,rowid`,day)){
        const p=JSON.parse(row.payload_json),ids=p.character_ids;
        if(ids?.length!==2)continue;
        if(p.private_life.phase==='street'&&p.private_life.street_node_id&&!row.correction){
          byPair.set(pairKey(...ids),row.id);
          continue;
        }
        if(!p.observed_location_id)continue;
        if(row.correction){
          const loc=JSON.parse(row.correction).character_locations;
          if(!ids.every(id=>loc?.[id]===p.observed_location_id))continue;
        }
        byPair.set(pairKey(...ids),row.id);
      }
      observedCache={version,byPair};
    }
    return observedCache.byPair;
  }
  function metAtShore(a,b,day){
    if(!a||!b||a===b)return null;
    return publicMeetings(day).get(pairKey(a,b))||null;
  }
  function histories(day,details=false){
    const pairs=new Map();
    const labels=table=>new Map(all('SELECT id,name FROM '+table).map(x=>[x.id,x.name]));
    const locations=details?labels('locations'):null,characters=details?labels('characters'):null;
    for(const row of all(`SELECT id,world_day,title,summary,payload_json FROM world_events WHERE ${active} AND world_day<=?
      AND (json_type(payload_json,'$.private_life')='object' OR json_type(payload_json,'$.invitation')='object'
        OR json_type(payload_json,'$.invitation_answer')='object') ORDER BY world_day,rowid`,day)){
      const p=JSON.parse(row.payload_json),ids=p.character_ids||[];
      if(ids.length!==2)continue;
      const key=pairKey(...ids),old=pairs.get(key);
      const state=p.private_life||{phase:p.invitation?'invited':p.invitation_answer.accepted?'accepted':'later',from:p.invitation?.from||old?.from,count:old?.count||0};
      pairs.set(key,{...state,id:row.id,day:row.world_day,ids,title:row.title,summary:row.summary,
        timeline:details?[{day:row.world_day,summary:row.summary,location:locations.get(p.observed_location_id||p.location_id),
          memories:(p.memories||[]).map(m=>({...m,name:characters.get(m.character_id)}))},...(old?.timeline||[])].slice(0,12):undefined});
    }
    return pairs;
  }
  // A shared hangout may follow a real introduction, a mutual relationship
  // or an accepted invitation. A negative decision in either direction wins.
  function outingContext(day){
    const history=histories(day),observed=publicMeetings(day);
    const levels=new Map(all('SELECT source_id,target_id,level FROM world_relationship_levels')
      .map(row=>[row.source_id+'|'+row.target_id,row.level]));
    return (a,b)=>{
      const previous=history.get(pairKey(a,b)),phase=previous?.phase,age=previous?days(day,previous.day):Infinity;
      const forward=levels.get(a+'|'+b),reverse=levels.get(b+'|'+a);
      if(forward<0||reverse<0||phase==='space'&&age<10||phase==='later'&&age<5||
        phase==='invited'&&age<=7||age===0&&phase!=='street')return null;
      if(phase==='accepted'&&age<=10)return {priority:4};
      if(phase==='street'&&age<=2&&observed.get(pairKey(a,b))===previous.id)return {priority:3};
      if(phase==='again'||phase==='intimate'||observed.has(pairKey(a,b)))return {priority:2};
      if(forward>=1&&reverse>=1)return {priority:1};
      return null;
    };
  }
  function record(e,day,a,b,introduced=false){
    const id=randomUUID(),p=e.payload;
    run("INSERT INTO world_events(id,world_day,kind,status,title,summary,payload_json,model,created_at) VALUES(?,?,?,'applied',?,?,?,'private-life-v1',?)",
      id,day,p.location_id||p.observed_location_id||p.private_life.phase==='street'?'meeting':'everyday',e.title,e.summary,JSON.stringify(p),iso());
    if(introduced)for(const [x,y] of [[a,b],[b,a]]){
      if(levelOf(x.id,y.id)==null)setLevel(x.id,y.id,0,{reason:'Személyesen bemutatkoztak.',actor:'world_engine',eventId:id});
    }
    for(const m of p.memories)remember(m.character_id,m.text,id,{importance:p.intimate?4:3});
  }
  // Called in the same transaction as the real clock step. A brief greeting
  // never holds the street for a slot, changes either route or reveals a stop.
  function meetStreets({day,slot,at,cast,positions,busy,palorId,avoidStreet,limit=4}){
    const walkers=cast.filter(c=>{
      const pos=streetPosition(positions.why.get(c.id),at);
      return pos&&pos.street!==avoidStreet&&c.id!==palorId&&!busy.has(c.id)&&adult(c,at);
    }).sort((a,b)=>a.id.localeCompare(b.id));
    if(walkers.length<2)return;
    const taken=new Set();
    let remaining=limit;
    for(const row of all(`SELECT payload_json FROM world_events WHERE ${active} AND world_day=?`,day)){
      const p=JSON.parse(row.payload_json);
      if(p.private_life||p.slot===slot||p.slot==='nap')for(const id of p.character_ids||[])taken.add(id);
      if(p.private_life&&p.slot===slot)remaining--;
    }
    if(remaining<=0)return;
    let history;
    for(let i=0;i<walkers.length;i++)for(let j=i+1;j<walkers.length;j++){
      const a=walkers[i],b=walkers[j];
      if(taken.has(a.id)||taken.has(b.id))continue;
      const crossing=passingPair(positions,a.id,b.id,at);
      if(!crossing)continue;
      history??=histories(day);
      const key=pairKey(a.id,b.id),previous=history.get(key);
      const age=previous?days(day,previous.day):Infinity;
      if(previous&&({invited:7,accepted:10,later:5,space:10,date:14,intimate:14,street:1}[previous.phase]??0)>=age)continue;
      const levels=[levelOf(a.id,b.id),levelOf(b.id,a.id)];
      if(levels.some(level=>level<0))continue;
      const familiar=!!previous||levels.every(level=>level>=1);
      if(!crossing.paired){
        if([a,b].some(c=>['finish','rest'].includes(deriveWish({...c,day,slot}))))continue;
        if(!familiar&&draw(key+'|'+day+'|street')>.2)continue;
      }
      const detail=familiar?'Útközben váltottunk pár szót.':'Útközben bemutatkoztunk egymásnak.';
      const payload={slot,character_ids:[a.id,b.id],location_id:null,private:true,offscreen:true,intimate:false,level_changes:[],
        private_life:{version:1,key,day,phase:'street',from:a.id,count:previous?.count||0,previous:previous?.id||null,
          affinity:previous?.affinity||{},style:previous?.style??null,street_node_id:crossing.street,at:+at},
        memories:[{character_id:a.id,text:b.name+' — '+detail},{character_id:b.id,text:a.name+' — '+detail}]};
      record({title:names.street,summary:a.name+' és '+b.name+' útközben váltottak pár szót.',payload},day,a,b,!familiar);
      taken.add(a.id);taken.add(b.id);
      if(!--remaining)return;
    }
  }
  // Late overlays may have removed one partner for a live conversation.
  // Only an actual, visible exchange receives a public activity label.
  function describeMeetings({at,positions,busy}){
    for(const [id,r] of positions.why){
      if(!r?.outingPartner)continue;
      const {outingPartner:other,...solo}=r;
      if(busy.has(id)||busy.has(other)||positions.get(id)!==positions.get(other)||positions.why.get(other)?.outingPartner!==id)
        positions.why.set(id,solo);
      else positions.why.set(id,{...r,activity:r.activity+' Beszélget a társával.'});
    }
    if(![...positions.why.values()].some(r=>r.street_walk))return;
    for(const row of all(`SELECT payload_json FROM world_events WHERE ${active} AND world_day=?
      AND json_extract(payload_json,'$.private_life.phase')='street'`,worldDayAt(at))){
      const {character_ids:[a,b],private_life:p}=JSON.parse(row.payload_json);
      if(+at<p.at||+at>=p.at+5*60_000||busy.has(a)||busy.has(b))continue;
      const pair=passingPair(positions,a,b,at);
      if(pair?.street!==p.street_node_id||pair.paired)continue;
      for(const [id,partner_id] of [[a,b],[b,a]]){
        const r=positions.why.get(id);
        positions.why.set(id,{...r,activity:'Útközben vált pár szót a másikkal.',street_walk:{...r.street_walk,partner_id}});
      }
    }
  }
  function advance({day,slot,cast,positions,palorId,avoidLocation=null,homeFor=null,canVisit=()=>true,limit=4}){
    if(!positions?.why||!palorId||!['reggel','delutan','este','ejszaka'].includes(slot))return 0;
    return transaction(()=>{
      const busy=new Set([palorId]),used=new Set([avoidLocation]);
      const at=positions.historical&&positions.asOf?.toISOString();
      const chats=at?all('SELECT character_id,participants_json FROM play_conversations WHERE created_at<=? AND (closed_at IS NULL OR closed_at>?) AND rewound_at IS NULL',at,at):
        all("SELECT character_id,participants_json FROM play_conversations WHERE status='open' AND rewound_at IS NULL");
      for(const c of chats){
        busy.add(c.character_id);for(const id of JSON.parse(c.participants_json||'[]')||[])busy.add(id);
      }
      let total=0;
      for(const row of all(`SELECT payload_json FROM world_events WHERE ${active} AND world_day=?`,day)){
        const p=JSON.parse(row.payload_json);
        if(p.private_life||p.slot===slot||p.slot==='nap')for(const id of p.character_ids||[])busy.add(id);
        if(p.slot===slot&&p.location_id)used.add(p.location_id);
        if(p.slot===slot&&p.private_life)total++;
      }
      if(total>=limit)return 0;
      const eligible=cast.filter(c=>!busy.has(c.id)&&positions.get(c.id)&&positions.get(c.id)!==avoidLocation&&reachable(positions.why.get(c.id))).sort((a,b)=>a.id.localeCompare(b.id));
      const history=histories(day),known=knownPairs(),candidates=[];
      const prefs=new Map(eligible.map(c=>[c.id,npcPreferences(c.profile)]));
      const atHome=new Map(eligible.map(c=>[c.id,homeFor?homeFor(c.id,positions.get(c.id)):placesOf(c.id).some(p=>p.role==='home'&&p.location_id===positions.get(c.id))]));
      for(let i=0;i<eligible.length;i++)for(let j=i+1;j<eligible.length;j++){
        const a=eligible[i],b=eligible[j],key=pairKey(a.id,b.id),previous=history.get(key);
        const shared=positions.get(a.id)===positions.get(b.id)&&[a,b].every(c=>positions.why.get(c.id)?.role!=='home'&&positions.why.get(c.id)?.privacy!=='private'&&!atHome.get(c.id))?positions.get(a.id):null;
        const sharedFreePlace=shared&&a.localLocation===shared&&b.localLocation===shared&&canVisit(a.id,shared)&&canVisit(b.id,shared)?shared:null;
        if(!sharedFreePlace&&(a.localOnly||b.localOnly))continue;
        if(!previous&&!known.has(key)&&!shared)continue;
        const first=positions.why.get(a.id).outingPartner,second=positions.why.get(b.id).outingPartner;
        const coordinated=sharedFreePlace&&first===b.id&&second===a.id;
        if((slot==='reggel'||first||second)&&!coordinated)continue;
        // Keep appointments and public activities ahead of ordinary invitations.
        // Compare private partners at equal priority before the seeded tie-break.
        const priority=coordinated?6:sharedFreePlace&&previous?.phase==='accepted'?4:previous&&['invited','accepted','intimate','date'].includes(previous.phase)?2:0;
        const fit=sharedFreePlace||!previous&&!known.has(key)?0:npcFit(prefs.get(a.id),prefs.get(b.id)).rank;
        candidates.push({a,b,key,previous,shared,sharedFreePlace,coordinated,priority,fit,rank:draw(day+slot+key)});
      }
      let written=0;
      for(const pair of candidates.sort((a,b)=>b.priority-a.priority||b.fit-a.fit||b.rank-a.rank)){
        const {a,b,previous}=pair;if(busy.has(a.id)||busy.has(b.id))continue;
        let home=null;
        if(previous?.phase==='accepted'&&slot!=='delutan'&&[a,b].every(c=>available(positions.why.get(c.id),atHome.get(c.id)))){
          for(const c of [a,b]){
            const loc=positions.get(c.id);
            if(!used.has(loc)&&atHome.get(c.id)&&
              canVisit(c===a?b.id:a.id,loc)&&
              ![...positions].some(([id,l])=>l===loc&&id!==a.id&&id!==b.id)){home=loc;break;}
          }
        }
        const interest=[experiences.state(a.id,b.id).scores.attraction,experiences.state(b.id,a.id).scores.attraction];
        const decisions=pair.sharedFreePlace?localDecisions({...pair,day,slot,interest}):null;
        const e=nextPrivateStep({...pair,day,slot,home,known:known.has(pair.key),interest,decisions});
        if(!e)continue;
        record(e,day,a,b,e.payload.private_life.phase==='interest');
        busy.add(a.id);busy.add(b.id);if(home)used.add(home);
        if(++written+total>=limit)break;
      }
      return written;
    });
  }
  return {advance,metAtShore,outingContext,meetStreets,describeMeetings,
    overview:day=>[...histories(day,true).values()].sort((a,b)=>b.day.localeCompare(a.day)).slice(0,80)};
}
