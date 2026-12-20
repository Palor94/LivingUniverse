import {SLOTS,addDays,slotIndexAt,worldDayAt} from '../world-common.mjs';
import {draw,scale01,shortWant} from '../wants.mjs';

// Only rank offers already allowed by the actual place, time and relationship.
// The ranking is private. A player sees just the invitation the man voiced.
const themes={
  seta:[/sét|nyugalom|közelség|levegő/iu,'attachment'],
  uszas:[/úsz|strand|fürd|víz|izgalom/iu,'reward'],
  futas:[/fut|sport|kondíc/iu,'autonomy'],
  edzes:[/edz|erős|izom/iu,'recognition'],
  kavezas:[/káv|ital|figyeljen|társaság/iu,'attachment'],
  eves:[/falat|étel|reggeli|vacsora|ebéd/iu,'reward'],
  fozes:[/főz|süt|konyh/iu,'attachment'],
  hazimunka:[/rend|takarít/iu,'security'],
  munka:[/munk|feladat|befejez/iu,'recognition'],
  filmnezes:[/film|mozi/iu,'attachment'],
  bevasarlas:[/vásárol|bevásárl/iu,'autonomy'],
  meccs:[/meccs|koncert/iu,'reward']
};
// A motive can help rank suggestions. Only the actual activity, named in
// direct speech, can turn one of them into a playable invitation.
const activitiesNamed={
  seta:/sét/iu, uszas:/úsz|ússz|csobban/iu, futas:/fut|fuss/iu, edzes:/edz/iu,
  kavezas:/káv|ital|igyunk|innál/iu, eves:/együnk|enni|ennél|ebéd|vacsor/iu, fozes:/főz|süss/iu,
  hazimunka:/házimunk|takarít|rendet/iu, munka:/munk|dolgoz/iu, filmnezes:/film/iu,
  bevasarlas:/vásárol|bevásárl/iu, meccs:/meccs|koncert/iu
};
export const spoken=reply=>String(reply||'').replace(/\*[^*]*(?:\*|$)|„[^”]*(?:”|$)|"[^"]*(?:"|$)|«[^»]*(?:»|$)/gu,' ');
function asked(quote,reply,action){
  if(typeof quote!=='string'||quote.length>250||!quote.endsWith('?')||!action.test(quote))return false;
  return spoken(reply).split(/(?<=[.!?])\s+/u).some(s=>s.trim()===quote)&&
    !/(?:^|\s)(?:nem|ne|mégsem|soha)(?:$|[\s,.!?])/iu.test(quote);
}
export const walkOffer=(quote,reply)=>asked(quote,reply,/sét|mutat\p{L}* (?:nekem )?(?:egy |valami )?hely|menjünk (?:át|el|együtt)/iu);
export function preferredActivity(activities,{id,profile,day,slot,goal='',morning=false}){
  const want=shortWant({id,profile,day,slot});
  const ranked=activities.map(item=>{
    const [theme,trait]=themes[item.id]||[];
    const breakfast=morning&&['kavezas','fozes','eves'].includes(item.id);
    const score=(breakfast?12:0)+(theme?.test(goal)?5:0)+(theme?.test(want)?2:0)+
      (scale01(profile,trait)??.5)+draw([day,slot,id,item.id].join('|'))*.15;
    return {item,score,breakfast};
  }).sort((a,b)=>b.score-a.score);
  return ranked[0]&&{...ranked[0].item,breakfast:ranked[0].breakfast};
}

export function activityPrompt(pick){
  if(!pick)return '';
  return 'SAJÁT MEGHÍVÁS. Ha ez most illik hozzád, a saját hangodon ajánld fel neki ezt a helyben elérhető programot: '+
    pick.label+(pick.breakfast?' (közös reggeli)':'')+'. A személyes indokaidból csak annyit mondj el, amennyit te szeretnél. '+
    'Csak ha a válaszodban tényleg meghívtad, a JSON-ba írd az activity_invitation mezőbe az ajánlatod pontos, teljes kérdőmondatát. Palor még nem döntött.';
}
export function invitationFor(pick,quote,reply,location,day,slot){
  if(!pick)return null;
  const action=activitiesNamed[pick.id];
  if(!action||!asked(quote,reply,action)&&!(pick.breakfast&&asked(quote,reply,/reggeliz/iu)))return null;
  return {id:pick.id,location,day,slot};
}

export function installEncounters({one,all,w,clock,agreements,appointmentRules}){
  const again=cid=>agreements.view(cid).active.find(a=>a.topic==='meet_again');
  const pairYesterday=`SELECT c.character_id,c.location_id,c.id,c.closed_at,f.intimate_at
    FROM play_conversations c LEFT JOIN play_conversation_flags f ON f.conversation_id=c.id
    WHERE c.world_day=? AND c.channel='in_person' AND c.mode<>'group' AND c.status='closed'
    AND c.rewound_at IS NULL AND (c.slot IN ('este','éjszaka') OR f.intimate_at IS NOT NULL)
    AND NOT EXISTS (SELECT 1 FROM play_guests g WHERE g.conversation_id=c.id)
    AND EXISTS (SELECT 1 FROM active_play_lines l WHERE l.conversation_id=c.id AND l.speaker='palor')`;
  function morning(cid,k=clock()){
    if(k.slot_index!==0)return null;
    const last=one(pairYesterday+' AND c.character_id=? ORDER BY c.rowid DESC LIMIT 1',addDays(k.day,-1),cid);
    if(!last)return null;
    const plan=again(cid);
    if(plan?.value==='one_time'||!last.intimate_at&&plan?.value!=='again')return null;
    if(one(`SELECT 1 FROM active_play_lines l JOIN play_conversations c ON c.id=l.conversation_id
      WHERE c.rewound_at IS NULL AND c.character_id=? AND c.mode<>'group' AND l.speaker='palor' AND l.created_at>? LIMIT 1`,
      cid,last.closed_at))return null;
    const confirmed=plan?.value==='again';
    const current=appointmentRules.calendar(cid,k).appointments.some(a=>a.upcoming);
    const later=confirmed&&!current&&last.location_id?appointmentRules.alternative(cid,k.day,0,last.location_id):null;
    return {confirmed,message:confirmed?'Jó reggelt! Mikor láthatlak újra?':'Jó reggelt! Hogy indult a napod?',
      ...(later&&later.day===k.day?{later:{location_id:last.location_id,slot_index:SLOTS.indexOf(later.slot),slot:later.slot.label}}:{})};
  }
  function contacts(list){
    const k=clock();
    if(k.slot_index!==0)return list;
    const available=new Map(w.meetable().map(c=>[c.id,c]));
    const seen=new Set(list.map(c=>c.id)),extra=[];
    for(const row of all(pairYesterday+' ORDER BY c.rowid DESC',addDays(k.day,-1))){
      const person=available.get(row.character_id);
      if(person&&!seen.has(person.id)&&morning(person.id,k)){
        extra.push({id:person.id,name:person.name,cover_id:person.cover_id,can_talk:true,last_at:row.closed_at,unread:0});
        seen.add(person.id);
      }
    }
    return [...list,...extra];
  }
  // Suggest a time both could make. The player still has to ask and neither
  // participant is booked by a proposal made in a private conversation.
  function nextSharedTime(ids,location,k){
    for(let offset=1;offset<=SLOTS.length;offset++){
      const step=k.slot_index+offset,slot=SLOTS[step%SLOTS.length];
      if(slot.id==='ejszaka')continue;
      const day=addDays(k.day,Math.floor(step/SLOTS.length));
      if(ids.every(id=>appointmentRules.available(id,day,slot.id,location)&&
        !one("SELECT 1 FROM play_appointments WHERE character_id=? AND world_day=? AND slot=? AND status='invited'",id,day,slot.id))){
        return (day===k.day?'ma ':'holnap ')+slot.label;
      }
    }
    return null;
  }
  function joint(cid,location,episode,people){
    const k=clock();
    // Both must explicitly opt in, in this very room and time slot. No
    // private-life event or confidential locker story goes to a third man.
    const willing=id=>{
      const last=one(`SELECT l.created_at,v.kind FROM play_venue_lines v JOIN active_play_lines l ON l.id=v.line_id
        JOIN play_conversations c ON c.id=l.conversation_id
        WHERE v.audience_json=? AND v.location_id=? AND v.kind IN ('joint_yes','joint_no') AND v.rewound_at IS NULL
          AND c.mode<>'group' AND c.rewound_at IS NULL ORDER BY l.rowid DESC LIMIT 1`,JSON.stringify([id]),location);
      const when=last&&new Date(last.created_at);
      return last&&Number.isFinite(+when)&&worldDayAt(when)===k.day&&slotIndexAt(when)===k.slot_index?last.kind:null;
    };
    const state=willing(cid);
    if(!state)return {ask:episode.jointQuestion};
    if(state!=='joint_yes')return null;
    const other=people.find(id=>id!==cid&&willing(id)==='joint_yes');
    if(!other)return {waiting:true,stay:episode.stayPair,later:episode.later};
    const person=one('SELECT id,name FROM characters WHERE id=?',other);
    if(!person)return null;
    const when=nextSharedTime([cid,other],location,k);
    return {person,rematch:episode.hasKey()||episode.hasKey(other),stay:episode.stayPair,
      later:when?episode.laterAt(when):episode.later,...(when?{when}:{})};
  }
  return {morning,contacts,joint,again};
}
