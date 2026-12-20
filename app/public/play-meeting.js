// The server owns the destination, the appointment and both characters'
// answers. A place mentioned in dialogue is only a suggestion.
import {t} from './i18n.js';
import {icon} from './play-icons.js';
import {meetingArrival} from './play-arrival.js';

const slots=['reggel','délután','este','éjszaka'];
const periods=[[6,12],[12,18],[18,22],[22,30]];
const slotIds=['reggel','delutan','este','ejszaka'];
const states=new Set(['offered','booked','declined','blocked','cancelled','pending']);

export function meetingOptions(clock){
  const index=Number.isInteger(clock?.slot_index)?clock.slot_index:0;
  const options=[['together',t('play.meeting.now')]];
  // Calendar slots here follow the game day, which changes at 06:00.
  for(const day of ['ma','holnap'])for(const [i,slot] of slots.entries()){
    if(day==='ma'&&i<index)continue;
    const when=day+' '+slot;
    options.push([when,t('play.meeting.when',{when})]);
  }
  return options;
}

export function meetingLine(when,place,extra=''){
  return [t('play.meeting.ask',{when,place}),extra.trim()].filter(Boolean).join(' ');
}

export function meetingPlan(talk,here){
  if(!talk?.id||talk.status!=='open'||!['in_person','phone'].includes(talk.channel)||
     talk.mode!=='normal'||talk.guests?.length||talk.together?.status==='accepted')return null;
  const meeting=talk.meeting;
  const plan=meeting||talk.suggested_destination;
  if(!plan||(meeting&&!states.has(meeting.state)))return null;
  const state=meeting?.state||'suggested',away=plan.node_id&&plan.node_id!==here;
  const actions=[];
  if(away&&talk.channel==='in_person'&&(state==='suggested'||state==='offered'))actions.push('together');
  if(state==='suggested')actions.push('plan');
  if(state==='booked'){
    if(away)actions.push('travel');
    actions.push('later');
  }
  for(const action of ['accept','decline','cancel']){
    if(plan.line_id&&meeting?.actions?.includes(action))actions.push(action);
  }
  if(['declined','blocked','cancelled'].includes(state))actions.push('change');
  return {...plan,state,actions};
}

export function meetingTime(plan){
  return [plan.world_day,plan.slot_label,plan.time_label].filter(Boolean).join(' · ');
}

export function arrivalCaption(clock,plan,minutes){
  const period=periods[slotIds.indexOf(plan.slot)];
  if(plan.state!=='booked'||!period)return '';
  const info=meetingArrival(clock,{...plan,status:'accepted',start_hour:period[0],end_hour:period[1]},minutes);
  return info?t('play.meeting.eta',{caption:info.caption,minutes,time:info.time}):'';
}

export function meetingHTML(plan,esc){
  if(!plan)return '';
  const label=t('play.meeting.'+plan.state),when=meetingTime(plan);
  const actions=plan.actions.map(action=>{
    const text=t('play.meeting.'+action);
    const hint=t('play.meeting.'+action+'Hint');
    return `<button type="button" data-meeting-action="${action}" title="${esc(hint)}">${esc(text)}</button>`;
  }).join('');
  return `<aside class="vn-meeting" data-meeting-state="${plan.state}" aria-label="${esc(label)}">
    <div class="vn-meeting-info" role="status">${icon('pin')}<div>
      <div class="vn-meeting-place"><span>${esc(label)}</span> <strong>${esc(plan.place||'')}</strong></div>
      ${when?`<div class="vn-meeting-time">${esc(when)}<span data-meeting-eta></span></div>`:''}
      ${plan.reason?`<div class="vn-meeting-reason">${esc(plan.reason)}</div>`:''}
    </div></div>
    ${actions?`<div class="vn-meeting-actions">${actions}</div>`:''}
  </aside>`;
}
