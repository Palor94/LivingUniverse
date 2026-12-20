import {addDays,SLOTS} from '../world-common.mjs';

// A ride, a shared walk or a request to come over may place someone in a
// room for this slot. Keep it out of the calendar, including old summons
// which also have a play_dates row in existing saves.
const travelKinds=new Set(['encounter','ride','together','summon']);
const isDate="COALESCE(s.source,'') NOT IN ("+[...travelKinds].map(k=>"'"+k+"'").join(',')+")";

// A character can propose a feasible action. Only Play can make it a booking.
export function createAppointments({one,all,run,schedules}){
  const booking=(cid,day,slot,except=null)=>one(`SELECT a.id,a.location_id,s.source FROM play_appointments a
    LEFT JOIN play_appointment_sources s ON s.appointment_id=a.id
    LEFT JOIN play_dates d ON d.appointment_id=a.id
    WHERE a.character_id=? AND a.world_day=? AND a.slot=? AND a.status='accepted' AND ${isDate}
      AND d.met_at IS NULL AND (? IS NULL OR a.id<>?) ORDER BY a.created_at DESC,a.rowid DESC LIMIT 1`,cid,day,slot,except,except);
  function calendar(cid,clock){
    const appointments=[],journeys=[];
    const rows=all(`SELECT a.id,a.location_id,a.world_day,a.slot,a.status,d.met_at,l.name place,s.source
      FROM play_appointments a JOIN locations l ON l.id=a.location_id
      LEFT JOIN play_dates d ON d.appointment_id=a.id LEFT JOIN play_appointment_sources s ON s.appointment_id=a.id
      WHERE a.character_id=? AND a.world_day>=? AND a.status NOT IN ('rewound','withdrawn') ORDER BY a.world_day,a.created_at,a.rowid`,cid,clock.day);
    for(const a of rows){
      const i=SLOTS.findIndex(s=>s.id===a.slot);
      if(i<0)continue;
      const slot=SLOTS[i].label;
      if(travelKinds.has(a.source)){
        journeys.push({id:a.id,kind:a.source,place:a.place,world_day:a.world_day,slot});
        continue;
      }
      const current=a.world_day>clock.day||i>=clock.slot_index;
      const upcoming=current&&!a.met_at&&['accepted','invited'].includes(a.status);
      appointments.push({...a,slot,slot_index:i,start_hour:SLOTS[i].hour,end_hour:SLOTS[i+1]?.hour??24+SLOTS[0].hour,
        upcoming,passed:!current,can_answer:upcoming&&a.status==='invited'&&['counteroffer','local_initiative'].includes(a.source)});
    }
    appointments.sort((a,b)=>a.world_day.localeCompare(b.world_day)||a.slot_index-b.slot_index);
    return {appointments,journeys};
  }
  function available(cid,day,slot,locationId,except=null){
    if(schedules.locationAllowed&&!schedules.locationAllowed(cid,locationId))return false;
    if(booking(cid,day,slot,except))return false;
    return schedules.entriesDuringSlot(cid,day,slot).every(routine=>routine.location_id===locationId||routine.timed&&routine.flexible===true);
  }
  function alternative(cid,day,index,locationId,{shared=false}={}){
    for(let offset=1;offset<=SLOTS.length;offset++){
      const step=index+offset,slot=SLOTS[step%SLOTS.length];
      if(slot.id==='ejszaka'&&SLOTS[index].id!=='ejszaka')continue;
      const date=addDays(day,Math.floor(step/SLOTS.length));
      if(shared&&!playerFree(date,slot.id))continue;
      if(available(cid,date,slot.id,locationId)&&!one(`SELECT 1 FROM play_appointments
        WHERE character_id=? AND world_day=? AND slot=? AND status='invited'`,cid,date,slot.id))return {day:date,slot};
    }
    return null;
  }
  function at(cid,day,slot,place){
    if(!place)return null;
    return one(`SELECT d.appointment_id,d.met_at,s.source FROM play_dates d
      JOIN play_appointments a ON a.id=d.appointment_id
      LEFT JOIN play_appointment_sources s ON s.appointment_id=a.id
      WHERE a.character_id=? AND a.world_day=? AND a.slot=? AND a.location_id=? AND a.status='accepted' AND ${isDate}
      ORDER BY a.created_at DESC,a.rowid DESC LIMIT 1`,cid,day,slot,place);
  }
  function pastUnconfirmed(cid,day,slotIndex){
    return all(`SELECT d.appointment_id,a.world_day,a.slot,l.name place FROM play_dates d
      JOIN play_appointments a ON a.id=d.appointment_id LEFT JOIN locations l ON l.id=a.location_id
      LEFT JOIN play_appointment_sources s ON s.appointment_id=a.id
      WHERE a.character_id=? AND a.status='accepted' AND ${isDate} AND d.met_at IS NULL AND d.missed_noted_at IS NULL
        AND a.world_day<=? ORDER BY a.world_day DESC,a.created_at DESC`,cid,day)
      .find(x=>x.world_day<day||SLOTS.some((s,index)=>s.id===x.slot&&index<slotIndex))||null;
  }
  function markMet(date,id,time){
    if(date&&!date.met_at)run('UPDATE play_dates SET met_at=?,conversation_id=? WHERE appointment_id=? AND met_at IS NULL',time,id,date.appointment_id);
  }
  function pending(cid,day,index){
    return all(`SELECT a.id,a.world_day,a.slot,a.location_id,s.source,l.name place FROM play_appointments a
      LEFT JOIN play_appointment_sources s ON s.appointment_id=a.id JOIN locations l ON l.id=a.location_id
      WHERE a.character_id=? AND a.status='invited' AND a.world_day>=? ORDER BY a.created_at DESC`,cid,day)
      .find(a=>a.world_day>day||SLOTS.some((slot,i)=>slot.id===a.slot&&i>=index))||null;
  }
  function playerFree(day,slot){
    return !one(`SELECT 1 FROM play_appointments a LEFT JOIN play_appointment_sources s ON s.appointment_id=a.id
      LEFT JOIN play_dates d ON d.appointment_id=a.id WHERE a.world_day=? AND a.slot=? AND a.status='accepted'
      AND d.met_at IS NULL AND ${isDate} LIMIT 1`,day,slot);
  }
  return {available,alternative,at,pastUnconfirmed,markMet,pending,calendar,booking,playerFree};
}
