// The width selects the controls, never the rules used by the game clock.
export const physicalRoute=(state,studio=false)=>Boolean(state?.node_id&&!studio);

export function discoveryHTML(offer,esc,pending=false){
  if(!offer?.title||!offer.token)return '';
  const lock=pending?' disabled':'';
  return `<div class="vn-arrival-gesture vn-discovery"><strong>Útközben</strong>
    <div><button type="button" data-discovery="open"${lock}>${esc(offer.title)}</button>
    <button type="button" data-discovery="dismiss"${lock}>Kihagyom</button></div></div>`;
}

// Keep the visible gesture outside the folded arrival details.
function actorHere(place){
  return place.initiative&&place.people.find(p=>p.id===place.initiative.actor_id);
}
// A wave between two people is not an invitation to Palor. The shortcuts
// open normal conversation controls, never the invitation response endpoint.
export function observedPair(place){
  const event=place?.initiative;
  if(event?.kind!=='signal_partner'||!event.actor_id||!event.target_id||event.actor_id===event.target_id||
    event.actions?.length!==0||!Array.isArray(place.people))return null;
  const actor=place.people.filter(p=>p.id===event.actor_id),target=place.people.filter(p=>p.id===event.target_id);
  return actor.length===1&&target.length===1?[actor[0],target[0]]:null;
}
export function roomLifeHTML(place,esc,pending=false){
  const r=place.room_life;
  if(!r||!r.text)return '';
  const person=id=>place.people.find(p=>p.id===id);
  const pair=r.pair?.length===2&&r.pair.every(person);
  const seeker=r.seeker&&person(r.seeker);
  if(!pair&&!seeker)return '';
  const button=(key,label)=>'<button type="button" data-room-life="'+key+'"'+(pending?' disabled':'')+'>'+esc(label)+'</button>';
  return '<section class="vn-arrival-gesture" aria-label="Közben a társaságban"><p role="status">'+esc(r.text)+
    (r.result?' <strong>'+esc(r.result)+'</strong>':'')+'</p><div>'+
    (pair&&r.game?r.choices.map(([key,label])=>button(key,label)).join(''):'')+
    (pair?button('pair',r.result?'Folytatjuk a beszélgetést':'Odamegyek hozzájuk'):'')+
    (seeker?button('seek',seeker.name+' – Engem kerestél?'):'')+button('pass','Most kihagyom')+'</div></section>';
}
export function arrivalGestureHTML(place,esc,pending=false){
  const event=place.initiative;
  if(!actorHere(place)||!event.text)return '';
  const disabled=pending?' disabled':'';
  const pair=observedPair(place);
  if(event.kind==='signal_partner'&&!pair)return '';
  const actions=pair?
    `<button type="button" data-arrival-pair="group"${disabled}>Beszélgetek velük</button>
     <button type="button" data-arrival-pair="actor"${disabled}>Megszólítom, aki intett</button>`:
    event.actions.map(({action,label})=>
      `<button type="button" data-arrival-action="${esc(action)}"${disabled}>${esc(label)}</button>`).join('');
  return `<section class="vn-arrival-gesture" aria-label="${esc(event.actor_name)}">
    <p role="status"><strong>${esc(event.actor_name)}</strong> ${esc(event.text)}</p>
    ${actions?`<div>${actions}</div>`:''}</section>`;
}

export async function answerGesture(place,action,api,open){
  const actor=actorHere(place),event=place.initiative;
  if(!actor||event.kind==='signal_partner'||!event.actions.some(a=>a.action===action))return;
  if(action==='talk')return open(actor);
  return api('/api/play/initiatives/'+encodeURIComponent(event.id)+'/respond',{action,expectedRevision:event.revision});
}

// World days start at 06:00. An appointment names a whole slot, not a
// precise time. Show an estimate only for an accepted, unfinished meeting.
export function meetingArrival(clock,appointment,minutes){
  if(appointment.status!=='accepted'||appointment.met_at||!Number.isFinite(minutes)||minutes<0)return null;
  const {start_hour:start,end_hour:end}=appointment;
  const match=/^(\d{1,2}):(\d{2})$/.exec(clock?.time||'');
  if(!match||!Number.isFinite(start)||!Number.isFinite(end))return null;
  const days=(Date.parse(appointment.world_day)-Date.parse(clock.day))/86400000;
  if(!Number.isInteger(days)||days<0)return null;
  const hour=Number(match[1]),now=(hour+(hour<6?24:0))*60+Number(match[2]);
  const begin=days*1440+start*60,until=days*1440+end*60;
  if(now>=until)return null;
  const eta=now+minutes,time=[Math.floor(eta/60)%24,eta%60].map(n=>String(n).padStart(2,'0')).join(':');
  const late=eta>=until;
  return {time,late,caption:late?'Lekésheted a találkozót':eta<begin?'Korábban odaérsz':'Még odaérsz',
    draft:late?'Lehet, hogy kések. Várhatóan '+time+' körül érek oda. Jó még neked?':''};
}
