import {SLOTS,worldDayAt,slotIndexAt,addDays,clip,parse} from '../world-common.mjs';

// A greeting alone has no follow-up content, even with recent history.
export function greetingOnly(text){
  const words=text.toLocaleLowerCase('hu').replace(/[^\p{L}]+/gu,' ').trim();
  return !words||/^(?:(?:szia|helló|hali|hé|szevasz|jó reggelt|jó estét|szép napot|na) )?(?:(?:palor|doki) )?(?:szia|helló|hali|szevasz|jó reggelt|jó estét|szép napot|mizu|mi újság|mi a helyzet|hogy vagy|mi van veled)(?: veled)?(?: palor| doki)?$/u.test(words);
}

// One unsolicited SMS can follow one piece of shared history. Never use a
// profile, a relationship score, an outgoing message or a generated memory
// as evidence. Read again inside the round transaction to respect rewinds.
export function messageContext(one,cid,day,now){
  if(!cid||worldDayAt(now)!==day)return null;
  const at=now.toISOString(),tomorrow=addDays(day,1);
  const last=one('SELECT id,world_day,created_at FROM world_messages WHERE from_character_id=? AND rewound_at IS NULL ORDER BY created_at DESC,rowid DESC LIMIT 1',cid);
  if(last?.world_day>=day||last?.created_at>=at)return null;
  const since=last?.created_at||'';
  // An accepted appointment is a real reply even when the invitation
  // itself is the last message. It can justify a reminder, never a new date.
  const date=one("SELECT a.id,a.world_day,a.slot,l.name FROM play_appointments a JOIN locations l ON l.id=a.location_id "+
    "LEFT JOIN play_invitations i ON i.appointment_id=a.id WHERE a.character_id=? AND a.status='accepted' "+
    "AND a.created_at<=? AND (a.created_at>? OR i.message_id=?) AND a.world_day IN (?,?) "+
    "AND (a.world_day>? OR a.slot IN (SELECT value FROM json_each(?))) ORDER BY a.world_day,a.rowid LIMIT 1",
    cid,at,since,last?.id??null,day,tomorrow,day,JSON.stringify(SLOTS.slice(slotIndexAt(now)).map(s=>s.id)));
  if(date)return {key:'appointment:'+date.id,invite:false,
    reason:'Csak az elfogadott találkozóhoz kapcsolódó egyeztetést küldhetsz. '+date.world_day+' '+date.slot+', '+clip(date.name,90)+'.'};
  // No leaked group/guest speech. The actor himself must have taken part,
  // and a retracted Palor line cannot give him permission to write.
  const talk=one("SELECT c.id,c.summary_json,c.closed_at,max(p.created_at) AS answered FROM play_conversations c "+
    "JOIN active_play_lines p ON p.conversation_id=c.id AND p.speaker='palor' AND trim(p.text)<>'' "+
    "WHERE c.character_id=? AND c.rewound_at IS NULL AND c.status='closed' AND c.mode<>'group' AND c.closed_at<=? "+
    "AND p.created_at>? AND p.created_at<=c.closed_at AND NOT EXISTS(SELECT 1 FROM play_guests g WHERE g.conversation_id=c.id) "+
    "AND EXISTS(SELECT 1 FROM active_play_lines l WHERE l.conversation_id=c.id AND l.speaker='character' AND trim(l.text)<>'' "+
    "AND NOT EXISTS(SELECT 1 FROM play_line_speaker s WHERE s.line_id=l.id AND s.character_id<>c.character_id)) "+
    "GROUP BY c.id ORDER BY answered DESC,c.rowid DESC LIMIT 1",cid,at,since);
  const cutoff=addDays(day,-3);
  if(talk&&Number.isFinite(Date.parse(talk.answered))&&worldDayAt(new Date(talk.answered))>=cutoff){
    const summary=parse(talk.summary_json);
    return {key:'talk:'+talk.id+':'+talk.answered,invite:true,
      reason:'A legutóbbi kétoldalú beszélgetésetek konkrét folytatására írhatsz. '+clip(summary?.summary||summary?.title,240)};
  }
  // A dated promise can outlive the short follow-up window. Its source
  // conversation and the promise itself both have to survive a rewind.
  const promise=one("SELECT t.id,t.text FROM world_threads t JOIN play_conversations c ON c.id=t.conversation_id AND c.character_id=t.character_id "+
    "WHERE t.character_id=? AND t.status='open' AND t.rewound_at IS NULL AND t.due_day IN (?,?) AND t.created_at<=? AND t.created_at>? "+
    "AND c.rewound_at IS NULL AND c.status='closed' AND c.mode<>'group' AND c.closed_at<=? "+
    "AND EXISTS(SELECT 1 FROM active_play_lines l WHERE l.conversation_id=c.id AND l.speaker='palor' AND trim(l.text)<>'') "+
    "AND EXISTS(SELECT 1 FROM active_play_lines l WHERE l.conversation_id=c.id AND l.speaker='character' AND trim(l.text)<>'' "+
    "AND NOT EXISTS(SELECT 1 FROM play_line_speaker s WHERE s.line_id=l.id AND s.character_id<>c.character_id)) "+
    "AND NOT EXISTS(SELECT 1 FROM play_guests g WHERE g.conversation_id=c.id) ORDER BY t.due_day,t.rowid LIMIT 1",cid,day,tomorrow,at,since,at);
  return promise?{key:'thread:'+promise.id,invite:false,reason:'Csak az esedékes közös ígéret ügyében írhatsz. '+clip(promise.text,200)}:null;
}
