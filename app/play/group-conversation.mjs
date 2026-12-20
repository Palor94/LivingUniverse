import {partialJsonString} from '../world-ai.mjs';

// Keep the original participants_json for history. Once somebody leaves this
// conversation, he can join a new group but cannot silently inherit its recent
// turns, summary, clothing notes, etc. on returning to the same room.
export function groupMemoOf(conversation){
  try{return JSON.parse(conversation?.memo_json||'{}')||{};}catch{return {};}
}
export function listeningGroup(conversation,original){
  const audience=groupMemoOf(conversation).listeners;
  return Array.isArray(audience)?original.filter(id=>audience.includes(id)):original;
}
export function groupIsIntimate(memo,beat){
  if(memo?.intimacy_arc?.phase==='closed')return false;
  return ['undress','sex','after'].includes(beat)||!!memo?.intimacy_arc?.phase;
}

// A direct invitation to kiss needs a reply, even at a first meeting.
// It supplies context only, never evidence of a completed act or a new phase.
export function groupKissInvitation(text){
  const s=String(text||'').replace(/„[^”]*”|“[^”]*”|"[^"]*"|«[^»]*»/gu,' ').trim();
  if(/(?:^|[^\p{L}])(?:ne|nem|soha|tilos|stop|tegnap|korábban|idézem|mondta|mesélte|emlékszem)(?!\p{L})/iu.test(s))return false;
  return /(?:^|[^\p{L}])(?:(?:mit szólná(?:l|tok)|volna kedve(?:d|tek)|lenne kedve(?:d|tek))\s+(?:egy\s+)?csókhoz|megcsókol(?:lak|hatlak|nálak)(?:\s+(?:téged|titeket|benneteket))?|csókolj(?:atok)? meg|csókolózzunk|kérek egy csókot|adj(?:atok)? egy csókot)(?!\p{L})/iu.test(s);
}

// A missing, contradictory or duplicated answer must not move anybody.
// In particular, a stray "accepted" flag cannot override an explicit refusal.
export function groupTravelAnswers(invitees,replies){
  return invitees.map(({id,name,blocked})=>{
    const personal=replies.filter(r=>r.id===id);
    const no=/(?:^|[^\p{L}])(?:nem(?:[,.!?]|$)|nem (?:megyek|jövök|indulok|tartok veled|érek rá)|maradok|most nem)(?!\p{L})/iu;
    const accepted=!blocked&&personal.length===1&&personal[0].move==='accepted'&&!no.test(personal[0].text.trim());
    return {id,name,status:accepted?'accepted':personal.length?'declined':'unanswered'};
  });
}

// An audience applies to all lines in one turn, including silent witnesses.
// The mapping uses immutable line IDs, so retracting a line needs no reindexing.
export function groupWitnesses(memo,ids,lineIds){
  const heard={...memo?.heard};
  for(const id of lineIds)heard[id]=ids;
  return {listeners:ids,heard};
}

// Split-audience save points must never expose one common model summary built
// from private turns. Retain verbatim, attributed excerpts for each listener
// instead. Only the common portion is eligible for the shared event.
export function witnessedSummary(memo,lines,original){
  const excerpt=(list,limit=850)=>list.slice(-4).map(l=>{
    const text=String(l.text).trim();
    return (l.speaker==='palor'?'Palor':l.speaker_name||'Valaki')+' mondta: „'+text.slice(0,160)+(text.length>160?'…':'')+'”';
  }).join(' ').slice(0,limit);
  const heard=(line,id)=>!memo.heard?.[line.id]||memo.heard[line.id].includes(id);
  const common=lines.filter(l=>original.every(id=>heard(l,id)));
  return {title:'Beszélgetés társaságban',group:true,private:true,
    summary:excerpt(common,580)||'A társaság összegyűlt Palorral.',
    palor_memory:excerpt(lines),
    participant_memories:original.map(character_id=>({character_id,
      text:excerpt(lines.filter(l=>heard(l,character_id)))})).filter(m=>m.text)};
}

// The provider emits the growing JSON prefix. Walk the top-level replies
// array without interpreting braces or escaped quotes inside speech as syntax.
// An index identifies each speaking turn even when the same man speaks twice.
export function groupReplyStream(people,matchPerson,clean,onReply){
  if(!onReply)return undefined;
  const seen=new Map();
  return raw=>{
    const list=/"replies"\s*:\s*\[/u.exec(raw);
    if(!list)return;
    let start=null,depth=0,quoted=false,index=0;
    function show(part){
      const name=/"name"\s*:\s*("(?:[^"\\]|\\.)*")/u.exec(part);
      if(!name)return;
      let value;try{value=JSON.parse(name[1]);}catch{return;}
      const id=matchPerson(people,value),person=people.find(p=>p.id===id);
      if(!person)return;
      const text=clean(partialJsonString(part,'text')||'').slice(0,800);
      if(text.length<=(seen.get(index)||0))return;
      seen.set(index,text.length);
      onReply(text,person.name,index,id);
    }
    for(let i=list.index+list[0].length;i<raw.length&&index<3;i++){
      const ch=raw[i];
      if(quoted&&ch==='\\'){i++;continue;}
      if(ch==='"'){quoted=!quoted;continue;}
      if(quoted)continue;
      if(ch===']'&&!depth)return;
      if(ch==='{'&&depth++===0)start=i;
      if(ch==='}'&&depth&&--depth===0){
        show(raw.slice(start,i+1));start=null;index++;
      }
    }
    if(start!==null)show(raw.slice(start));
  };
}
