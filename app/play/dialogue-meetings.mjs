import {randomUUID} from 'node:crypto';
import {addDays,SLOTS,slotIndexAt,weekdayOf,worldDayAt} from '../world-common.mjs';
import {isPassage,isRegion,isSettlement,kindOf,townOf} from '../place-network.mjs';

// Only direct, spoken invitations and replies belong here. The language
// model never selects an ID, commits an appointment or changes the clock.
const fold=s=>String(s||'').toLocaleLowerCase('hu').normalize('NFD').replace(/\p{M}/gu,'')
  .replace(/[^a-z0-9]+/g,' ').trim();
const spoken=s=>String(s||'').replace(/\*[^*]*\*/gu,' ').trim();
const meeting=/\b(?:talalkozzunk|talalkozhatnank|talalkozhatunk|talalkozunk|varlak|randizzunk|fussunk ossze|ossze(futhatnank|futhatunk))\b/;
const moving=/\b(?:menjunk|mehetnenk|atmehetnenk|elmehetnenk|beulhetnenk|uljunk be|ugorjunk be|nezzunk be|igyunk meg|gyere|setaljunk|setalhatnank|kavezzunk|folytathatnank|folytassuk|folytatnank)\b/;
const invitationQuestion=/\b(?:beulunk|atmegyunk|eljossz velem|mit szolnal egy setahoz|meghivhatlak egy kavera|(?:nincs |van )?kedved eljonni velem)\b/;
const uncertain=/\b(?:nem|ne|sem|megsem|semmikepp|talan|majd egyszer|esetleg maskor|lehet hogy|sajnos|barcsak|tegnap|mult heten|mondta|mondtad|kerdezte|kerdezted|igerte|igerte[dm]|vagy inkabb|ha raerek|ha raersz|ha tudok|ha sikerul|ha nem|mindig|szoktunk|regen|evek ota)\b/;
const uncertainReply=text=>uncertain.test(fold(spoken(text)).replace(/\b(?:ne kess|nem fogok kesni)\b/g,''));
const cancel=/^(?:(?:sajnos|bocs|bocsanat|megsem|inkabb) )*(?:lemondom|mondjuk le|toroljuk|halasszuk el) (?:a |az )?(?:mai |holnapi |megbeszelt )?(?:talalkozot|talalkozonkat|randit|randinkat)$|^(?:megsem megyek el|nem tudok elmenni) a (?:mai |holnapi |megbeszelt )?(?:talalkozora|randira)$/;
const weekdays=['vasarnap','hetfon','kedden','szerdan','csutortokon','penteken','szombaton'];
const parts={reggel:0,delelott:0,delben:1,delutan:1,este:2,ejszaka:3,ejjel:3};
const pad=n=>String(n).padStart(2,'0');
const slotView=(day,index)=>{
  const slot=SLOTS[index],end=SLOTS[(index+1)%SLOTS.length].hour;
  return {world_day:day,slot:slot.id,slot_label:slot.label,time_label:pad(slot.hour)+':00–'+pad(end)+':00'};
};
const indexOf=slot=>SLOTS.findIndex(s=>s.id===slot);
const expired=(date,at)=>date.world_day<worldDayAt(at)||
  date.world_day===worldDayAt(at)&&indexOf(date.slot)<slotIndexAt(at);

// Use the proposal's own timestamp. Tomorrow must not change on reload.
// The calendar reserves whole day parts and shows the actual window.
export function meetingTime(text,at,fallback=null,estimate=null){
  if(!Number.isFinite(at.getTime()))return null;
  const words=fold(text),day=worldDayAt(at),current=slotIndexAt(at);
  if(/\b(?:majd egyszer|hetvegen|jovo honapban|par nap|valamikor|kesobb|holnaputan utan)\b/.test(words))return null;
  const days=new Set(),slots=new Set();
  for(const word of words.split(' ')){
    if(['ma','holnap','holnaputan'].includes(word))days.add(addDays(day,['ma','holnap','holnaputan'].indexOf(word)));
    if(Object.hasOwn(parts,word))slots.add(parts[word]);
    if(weekdays.includes(word)){
      const wd=weekdayOf(day),target=weekdays.indexOf(word);
      const distance=/\bjovo\b/.test(words)?7+(target+6)%7-(wd+6)%7:(target-wd+7)%7;
      days.add(addDays(day,distance));
    }
  }
  if(/\bjovo\b/.test(words)&&!days.size)return null;
  const date=/\b(\d{4})[.-](\d{2})[.-](\d{2})\b/.exec(text);
  if(date){
    const iso=date.slice(1).join('-'),d=new Date(iso+'T12:00:00Z');
    if(!Number.isFinite(d.getTime())||d.toISOString().slice(0,10)!==iso)return null;
    days.add(iso);
  }
  const hours=[...text.matchAll(/\b(\d{1,2})(?::(\d\d)(?:-?kor)?|(?:-?kor|\s+órakor))\b/giu)];
  if(hours.length>1)return null;
  if(hours.length){
    let h=Number(hours[0][1]);
    if(h>23||Number(hours[0][2]||0)>59)return null;
    if(h>=1&&h<=11&&(slots.has(1)||slots.has(2)||slots.has(3)&&h>=10))h+=12;
    slots.add(slotIndexAt({getHours:()=>h}));
  }
  if(days.size>1||slots.size>1)return null;
  const now=/\b(?:most|mindjart|azonnal)\b/.test(words);
  if(!slots.size&&!now&&!fallback&&(!days.size||days.has(day))){
    // Include time to finish talking and leave. At the same place there is
    // no trip. Never turn an explicit "ma" into a different game day.
    const minutes=estimate?.();
    const lead=minutes===0?0:Number.isFinite(minutes)&&minutes>0?minutes+20:75;
    const arrival=new Date(at.getTime()+lead*60000);
    if(days.size&&worldDayAt(arrival)!==day)return slotView(day,current);
    return slotView(worldDayAt(arrival),slotIndexAt(arrival));
  }
  const requested=[...days][0]||fallback?.world_day||day;
  if(requested<day||requested>addDays(day,14))return null;
  const index=[...slots][0]??(fallback?indexOf(fallback.slot):current);
  if(now&&(requested!==day||index!==current))return null;
  return slotView(requested,index);
}

const publicNames=['kavezo','kavehaz','park','liget','etterem','presszo','sorozo','mozi','uszoda','strand','edzoterem','konyvtar','cukraszda','bufe','piac','plaza','ter','pub','kocsma','bar','klub','allomas','palyaudvar','to','topart','bolt'];
const endings='(?:ban|ben|ba|be|ra|re|nal|nel|hoz|hez|on|en|n|ot|at|t)?';
const named=(words,name)=>name.length>=2&&new RegExp('(?:^| )'+name+endings+'(?= |$)').test(words);
export const publicPlace=n=>n?.location_id&&!n.archived&&n.placed!==false&&!n.street_section&&
  !isRegion(n)&&!isSettlement(n)&&!isPassage(n)&&!['area','home','room','work','vehicle'].includes(kindOf(n));
const viewPlace=node=>({node_id:node.id,location_id:node.location_id,place:node.path||node.name||node.short_name});

// Prefer a fully named branch. For "the café", use a single café in this
// town only. Multiple equally plausible destinations require a choice.
export function dialogueDestination(text,tree,here){
  const raw=spoken(text),words=fold(raw);
  if(!(meeting.test(words)||moving.test(words)||raw.includes('?')&&invitationQuestion.test(words))||uncertain.test(words)||
     /\bvagy (?:a |az |esetleg )/.test(words)||/\b(?:egyedul|helyetted|nelkuled)\b/.test(words))return null;
  const town=townOf(tree.byId,here?.id),mentions=publicNames.filter(name=>named(words,name));
  const found=[];
  for(const n of tree.nodes){
    if(!publicPlace(n))continue;
    const short=fold(n.short_name||n.name),full=fold(n.name);
    const label=[full,short].find(x=>named(words,x));
    if(!label&&!mentions.some(m=>(' '+short+' ').includes(' '+m+' ')))continue;
    const branch=townOf(tree.byId,n.id);
    const same=branch?.id===town?.id,explicit=branch?.id!==n.id&&named(words,fold(branch?.short_name||branch?.name));
    const exact=label&&!publicNames.includes(label);
    if(!explicit&&!same&&!exact&&town&&(town.id!==here?.id||isSettlement(town))&&branch?.id!==n.id)continue;
    found.push({n,score:(explicit?8:0)+(exact?4:0)+(same?2:0)+(label?1:0)});
  }
  found.sort((a,b)=>b.score-a.score);
  if(!found.length||found[1]?.score===found[0].score)return null;
  if(found[0].n.id===here?.id&&!meeting.test(words))return null;
  return found[0].n;
}

// The speaker only gets ordinary public venue labels. Use the same resolver
// as the dialogue so every suggestion leads back to exactly one local place.
export function outingHint(tree,here,allowed){
  const town=here?.id&&townOf(tree.byId,here.id);
  if(!town)return [];
  // Prefer places for conversation to everyday errands, independent of
  // canvas order. Limit lookups against the actor's current restrictions.
  const rank=node=>publicNames.indexOf(fold(node.short_name||node.name));
  const candidates=tree.nodes.filter(n=>n.id!==here.id&&rank(n)>=0&&publicPlace(n)&&townOf(tree.byId,n.id)?.id===town.id);
  const labels=[];
  for(const node of candidates.sort((a,b)=>rank(a)-rank(b))){
    const label=node.short_name||node.name;
    if(!allowed(node))continue;
    if(dialogueDestination('Találkozzunk itt '+label+'?',tree,here)?.id!==node.id)continue;
    labels.push(label);
    if(labels.length===4)break;
  }
  return labels.length?['Ha magadtól is szívesen elhívnád Palort, ezek közül választhatsz helyet a közelben: '+labels.join(', ')+'. A saját szavaiddal nevezd meg a helyet és a napszakot. Palor dönti el, hogy együtt vagy külön indulnátok. Csak helyszínváltás után írd le az érkezést.']:[];
}

function agreement(text,direct){
  const raw=spoken(text),s=fold(raw);
  if(!s||raw.includes('?')||uncertainReply(text)||/\b(?:de|ha|inkabb|vagy|csak|viszont|majd meglatjuk|masik|maskor|kesobb)\b/.test(s))return false;
  // An agreement to walk together belongs to goTogether, never to the calendar.
  const explicit=/\b(?:ott talalkozunk|akkor talalkozunk|ott leszek|ott varlak|varlak ott|talalkozzunk ott|talalkozunk ott|elmegyek oda|oda megyek|odamegyek)\b/.test(s);
  if(explicit||/^(?:rendben|oke|ok|persze|igen|jo)\b.*\b(?:varlak|talalkozunk|talalkozzunk)\b/.test(s))return true;
  return direct&&/^(?:(?:igen|oke|ok|rendben|persze|jo|jo nekem|nekem jo|benne vagyok|megfelel|szuper|all az alku|megbeszeltuk|legyen igy|ugy lesz|raerek|elmegyek|szivesen|akkor|talalkozunk)(?: |$))+$/.test(s);
}

export function installDialogueMeetings({db,one,all,run,now,tree,here,eta,allowed,appointments,fail}){
  db.exec('CREATE TABLE IF NOT EXISTS play_dialogue_dates(line_id TEXT PRIMARY KEY,conversation_id TEXT NOT NULL,appointment_id TEXT,answer_line_id TEXT,location_id TEXT NOT NULL,decision TEXT NOT NULL,cancel_line_id TEXT,created_at TEXT NOT NULL);'+
    'CREATE INDEX IF NOT EXISTS play_dialogue_dates_conversation ON play_dialogue_dates(conversation_id);');
  const alone=c=>c?.status==='open'&&!c.rewound_at&&c.mode==='normal'&&['phone','in_person'].includes(c.channel)&&
    !one('SELECT 1 FROM play_guests WHERE conversation_id=? LIMIT 1',c.id);
  const tail=c=>all('SELECT l.id,l.text,l.speaker,l.created_at FROM active_play_lines l WHERE l.conversation_id=? ORDER BY l.rowid DESC LIMIT 3',c.id);
  const recorded=id=>one('SELECT 1 FROM play_dialogue_dates WHERE line_id=?',id);
  const movementReply=(c,line)=>!!line&&JSON.parse(c.memo_json||'{}')?.move_reply===line.id;
  function offer(c,line){
    if(!line||movementReply(c,line)||recorded(line.id))return null;
    const text=spoken(line.text),node=dialogueDestination(text,tree(),here(c));
    if(!node||!allowed(c.character_id,node))return null;
    const place={...viewPlace(node),line_id:line.id};
    const time=meetingTime(text,new Date(line.created_at),null,()=>eta(here(c)?.id,node.id));
    return {place,time,direct:meeting.test(fold(text)),line};
  }
  function conflict(c,date){
    if(expired(date,now()))return 'Ez az időpont már elmúlt.';
    const node=tree().byLocation.get(date.location_id);
    if(!publicPlace(node)||!allowed(c.character_id,node))return 'A találkozó helye már nem elérhető.';
    if(!appointments.playerFree(date.world_day,date.slot)||appointments.booking(c.character_id,date.world_day,date.slot))
      return 'Erre az időre már van megbeszélt találkozó.';
    return null;
  }
  function booked(c){
    const row=one("SELECT d.line_id,d.location_id,d.appointment_id,a.slot,a.world_day,a.status,p.met_at FROM play_dialogue_dates d "+
      "JOIN play_appointments a ON a.id=d.appointment_id JOIN play_dates p ON p.appointment_id=a.id "+
      "WHERE d.conversation_id=? AND a.location_id=d.location_id AND a.status IN ('accepted','withdrawn') "+
      "ORDER BY a.status='accepted' DESC,d.rowid DESC LIMIT 1",c.id);
    if(!row||row.met_at||expired(row,now()))return null;
    const node=tree().byLocation.get(row.location_id);
    if(!node||!publicPlace(node))return null;
    const active=row.status==='accepted';
    return {...viewPlace(node),...slotView(row.world_day,indexOf(row.slot)),line_id:row.line_id,
      appointment_id:row.appointment_id,state:active?'booked':'cancelled',actions:active?['cancel']:[]};
  }
  function view(c){
    if(!alone(c))return {};
    const [last,prior]=tail(c);
    const request=last?.speaker==='character'?offer(c,last):null;
    const proposal=request||(!movementReply(c,last)&&!uncertainReply(last?.text)&&prior?.speaker==='palor'?offer(c,prior):null);
    const out=request?{suggested_destination:request.place}:{};
    const existing=booked(c);
    if(proposal?.time){
      const date={...proposal.place,...proposal.time},reason=conflict(c,date);
      if(existing?.state==='booked'&&existing.world_day===date.world_day&&existing.slot===date.slot&&
        existing.location_id===date.location_id)return {meeting:existing};
      const state=reason?'blocked':request?'offered':'pending';
      out.meeting={...date,state,actions:state==='offered'?['accept','decline']:[],...(reason?{reason}:{})};
    }else if(existing)out.meeting=existing;
    return out;
  }
  function decide(c,proposal,answer,accept){
    const date={...proposal.place,...proposal.time},at=now().toISOString();
    if(accept&&conflict(c,date))return false;
    const id=accept?randomUUID():null;
    if(id){
      run("INSERT INTO play_appointments(id,character_id,location_id,world_day,slot,status,created_at) VALUES(?,?,?,?,?,'accepted',?)",
        id,c.character_id,date.location_id,date.world_day,date.slot,at);
      run("INSERT INTO play_appointment_sources VALUES(?,'dialogue',?)",id,at);
      run("INSERT INTO play_dates(appointment_id,created_at) VALUES(?,?)",id,at);
    }
    run('INSERT INTO play_dialogue_dates VALUES(?,?,?,?,?,?,NULL,?)',date.line_id,c.id,id,answer?.id||null,date.location_id,accept?'accepted':'declined',at);
    return true;
  }
  function withdraw(date,line=null){
    if(!run("UPDATE play_appointments SET status='withdrawn' WHERE id=? AND status='accepted' AND location_id=? AND EXISTS "+
      "(SELECT 1 FROM play_dates WHERE appointment_id=? AND met_at IS NULL)",date.appointment_id,date.location_id,date.appointment_id).changes)return false;
    run("UPDATE play_dialogue_dates SET decision='cancelled',cancel_line_id=? WHERE line_id=?",line,date.line_id);
    return true;
  }
  function record(id){
    const c=one('SELECT * FROM play_conversations WHERE id=?',id);
    if(!alone(c))return;
    const [reply,player,before]=tail(c);
    if(reply?.speaker!=='character'||player?.speaker!=='palor')return;
    const cancelled=[player,reply].find(x=>cancel.test(fold(spoken(x.text)))&&!x.text.includes('?'));
    if(cancelled){
      const date=booked(c);
      if(date?.state==='booked')withdraw(date,cancelled.id);
      return;
    }
    // Both directions use adjacent turns. A counterproposal, a refusal, or
    // a different date never silently becomes an accepted reservation.
    for(const [line,answer] of [[player,reply],[before,player]]){
      if(!line||line.speaker===answer.speaker)continue;
      const proposal=offer(c,line);
      if(!proposal?.time)continue;
      if(uncertainReply(answer.text)||uncertainReply(reply.text)){
        decide(c,proposal,answer,false);
        return;
      }
      if(!agreement(answer.text,proposal.direct&&spoken(line.text).split('?').length<=2))continue;
      const changed=[answer,...(answer===player?[reply]:[])].some(x=>{
        const other=dialogueDestination(x.text,tree(),here(c));
        if(other&&other.id!==proposal.place.node_id)return true;
        const words=fold(x.text);
        if(!/\b(?:ma|holnap|holnaputan|reggel|delelott|delutan|este|ejszaka|ejjel|hetfon|kedden|szerdan|csutortokon|penteken|szombaton|vasarnap|\d+)\b/.test(words))return false;
        const time=meetingTime(x.text,new Date(x.created_at),proposal.time);
        return !time||time.world_day!==proposal.time.world_day||time.slot!==proposal.time.slot;
      });
      if(!changed)decide(c,proposal,answer,true);
      return;
    }
  }
  function respond(c,body){
    const current=view(c).meeting;
    if(!current||current.line_id!==body.line_id||!current.actions.includes(body.action))throw fail('Ez a meghívás már nem aktuális.',409);
    const success=body.action==='cancel'?withdraw(current):decide(c,offer(c,tail(c)[0]),null,body.action==='accept');
    if(!success)throw fail('A találkozó közben megváltozott.',409);
    return {meeting:{...current,state:body.action==='cancel'?'cancelled':body.action==='decline'?'declined':'booked',actions:[]}};
  }
  function undo(id,lines){
    for(const d of all('SELECT * FROM play_dialogue_dates WHERE conversation_id=?',id)){
      if(lines.includes(d.line_id)||lines.includes(d.answer_line_id)){
        if(d.decision==='accepted'&&!withdraw(d))continue;
        run('DELETE FROM play_dialogue_dates WHERE line_id=?',d.line_id);
      }else if(lines.includes(d.cancel_line_id)){
        const a=one("SELECT * FROM play_appointments WHERE id=? AND status='withdrawn' AND location_id=?",d.appointment_id,d.location_id);
        if(a&&!conflict(a,a)){
          run("UPDATE play_appointments SET status='accepted' WHERE id=?",a.id);
          run("UPDATE play_dialogue_dates SET decision='accepted',cancel_line_id=NULL WHERE line_id=?",d.line_id);
        }
      }
    }
  }
  function reminder(c){
    if(!alone(c))return '';
    const date=booked(c);
    if(!date)return '';
    return date.state==='booked'?
      'MEGBESZÉLT TALÁLKOZÓ: '+date.place+', '+date.world_day+' '+date.slot_label+' ('+date.time_label+'). Mindketten elfogadtátok. Ez még nem közös indulás és nem megtörtént találkozó.':
      'A korábban megbeszélt találkozót lemondtátok. Ne várd ott Palort.';
  }
  const nearby=(cid,node)=>outingHint(tree(),node,n=>allowed(cid,n));
  return {view,record,respond,undo,reminder,nearby};
}
