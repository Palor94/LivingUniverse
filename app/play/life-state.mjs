// A projection on the game clock. No advancing a second clock on reads, no
// character writes, no call back into positions (which itself uses this).
import {SLOTS,addDays,slotIndexAt,weekdayOf,worldDayAt,parse} from '../world-common.mjs';
import {draw,scale01} from '../wants.mjs';
import {dailyRhythm} from './daily-rhythm.mjs';
import {lostSleep} from './daily-life.mjs';

const minute=60_000,hour=60*minute,dayMs=24*hour;
const score=n=>Math.max(0,Math.min(100,Math.round(n)));
const local=(day,h)=>{const d=new Date(day+'T12:00:00');d.setHours(h,0,0,0);return +d;};
const slot=id=>SLOTS.findIndex(s=>s.id===id);
const within=(a,b,start,end)=>Math.max(0,Math.min(b,end)-Math.max(a,start))/minute;
const fade=(elapsed,duration)=>Math.max(0,1-elapsed/duration);
const list=raw=>{const a=parse(raw,[]);return Array.isArray(a)?a:[];};

// Batch the history for the whole cast. SQL never selects dialogue, summaries,
// memories, free-text promises or profile text. Keep timestamps for lookbacks
// within the day and for previews of a time earlier than the current clock.
function history(all,day){
  const first=addDays(day,-3),from=new Date(local(first,6)).toISOString(),until=new Date(local(day,30)).toISOString();
  const people=new Map();
  function get(id){
    if(!people.has(id))people.set(id,{links:[],contacts:[],meetings:[],commitments:[],spending:[],late:new Map()});
    return people.get(id);
  }
  for(const p of all("SELECT character_id,location_id,role,created_at FROM world_places WHERE role IN ('home','work','routine') AND created_at<?",until))
    get(p.character_id).links.push({...p,since:Date.parse(p.created_at)});
  for(const r of all('SELECT source_id,updated_at FROM world_relationship_levels WHERE level>=3 AND updated_at<?',until))
    get(r.source_id).contacts.push(Date.parse(r.updated_at));
  // An invitation can be accepted much later than it was sent. The date
  // record supplies that timestamp and the moment they actually met.
  for(const r of all(`SELECT a.character_id,coalesce(d.created_at,a.created_at) accepted,d.met_at,a.slot
    FROM play_appointments a LEFT JOIN play_dates d ON d.appointment_id=a.id
    WHERE a.world_day=? AND a.status='accepted' AND a.created_at<?`,day,until))
    get(r.character_id).commitments.push({start:Date.parse(r.accepted),end:r.met_at?Date.parse(r.met_at):Infinity,slot:slot(r.slot)});
  for(const r of all(`SELECT character_id,created_at,updated_at,status FROM world_threads
    WHERE promised_by='character' AND rewound_at IS NULL AND (due_day=? OR due_day IS NULL)
    AND created_at<? AND (status='open' OR updated_at>=?)`,day,until,new Date(local(day,6)).toISOString()))
    get(r.character_id).commitments.push({start:Date.parse(r.created_at),end:r.status==='open'?Infinity:Date.parse(r.updated_at)});

  // An open chat is not evidence that he stayed up. Count his own actual
  // replies, including a named speaker in a group, never silent bystanders.
  // The date filter precedes the indexed lookup of each conversation's lines.
  for(const row of all(`SELECT c.id,c.channel,l.created_at,m.sex_active,
      CASE WHEN c.mode='group' THEN s.character_id ELSE c.character_id END actor
    FROM play_conversations c CROSS JOIN active_play_lines l ON l.conversation_id=c.id
    LEFT JOIN play_line_speaker s ON s.line_id=l.id LEFT JOIN play_line_meta m ON m.line_id=l.id
    WHERE c.rewound_at IS NULL AND c.created_at<? AND (c.closed_at IS NULL OR c.closed_at>=?)
      AND l.speaker='character' AND l.created_at>=? AND l.created_at<? AND l.created_at>=c.created_at
      AND (s.character_id IS NULL OR s.character_id NOT LIKE 'guest:%')`,until,from,from,until)){
    if(!row.actor)continue;
    const r=get(row.actor),time=Date.parse(row.created_at),at=new Date(time),inPerson=row.channel==='in_person';
    const night=inPerson&&slotIndexAt(at)===3?worldDayAt(at):null;
    if(night)r.late.set(night,Math.max(r.late.get(night)||0,(time-local(night,22))/minute));
    r.meetings.push({time,chat:row.id,inPerson,intimate:row.sex_active===1});
  }
  for(const r of all(`SELECT world_day,kind,created_at,decided_at,json_extract(payload_json,'$.slot') slot,
      json_extract(payload_json,'$.character_ids') ids,json_extract(payload_json,'$.intimate') intimate,
      json_extract(payload_json,'$.private_life.phase') phase
    FROM world_events WHERE rewound_at IS NULL AND status IN ('accepted','applied') AND world_day BETWEEN ? AND ?
      AND created_at<? AND json_valid(payload_json) AND json_extract(payload_json,'$.play_conversation_id') IS NULL`,first,day,until)){
    const ids=new Set(list(r.ids)),index=slot(r.slot);
    if(index<0&&r.slot!=='nap')continue;
    const known=Date.parse(r.decided_at||r.created_at),start=local(r.world_day,SLOTS[index]?.hour??6);
    const end=local(r.world_day,index<0?30:SLOTS[index+1]?.hour??30);
    // Compressed catch-up events may be written days later. The meeting
    // belongs to its own slot and cannot affect a time before it was known.
    const time=Math.max(start,Math.min(Date.parse(r.created_at),end-1));
    const occurred=ids.size>1&&(!r.phase||['interest','date','intimate','outing','street'].includes(r.phase));
    if(!occurred&&r.kind!=='serious')continue;
    for(const id of ids)get(id).meetings.push({time,known,social:occurred,serious:r.kind==='serious',intimate:!!r.intimate});
  }
  const prefix='play:hangouts:';
  for(const r of all("SELECT key,value FROM application_settings WHERE key GLOB 'play:hangouts:*'")){
    for(const visit of list(r.value))if(['cafe','pub'].includes(visit?.venue)&&Number.isFinite(visit.attendedAt))
      get(r.key.slice(prefix.length)).spending.push(visit.attendedAt);
  }
  return get;
}

const asleep=/alszik|alvás|szundít|szunyókál|éjszakai pihen/iu;
const eats=/reggeliz|^reggeli[. !]*$|ebéd|vacsor|étkez|falatozik|(?:^|\s)eszik/iu;
const duty=/dolgoz|műszak|ügyelet|munkaidő|szolgálat|munkában/iu;
const active=/utaz|vezet|buliz|táncol|edz|olvas|sétál|találkoz|beszélget|szórakoz|vendég|tévézik|zuhany|szex|szeretkez|ébren/iu;

// Local two-hour cells (including the midnight calendar change), clipped at
// short visits. Use the same meal and bedtime windows as the observation UI.
function routine(id,day,source,links,late){
  const intervals=[];
  function add(a,b,night,kind){intervals.push({a,b,night,kind});}
  const roles=new Map(links.map(p=>[p.location_id,p.role])),has=role=>links.some(p=>p.role===role);
  let dutyMinutes=0;
  for(let d=-2;d<=0;d++){
    const date=addDays(day,d),wd=weekdayOf(date),weekday=wd>=1&&wd<=5;
    // Only the preceding night can delay this morning. Use the same wake,
    // breakfast and nap windows as in Play, and only in free home cells.
    const morning={lateMinutes:Math.max(dutyMinutes,late.get(addDays(date,-1))||0)};
    dutyMinutes=0;
    for(let h=6;h<30;h+=2){
      const start=local(date,h),end=local(date,h+2),night=h>=22;
      const bounds=new Set([start,end]);
      for(const w of source?.windows||[])for(const m of [w.start,w.end]){
        if(m>h%24*60&&m<(h%24+2)*60)bounds.add(start+(m-h%24*60)*minute);
      }
      const cuts=[...bounds].sort((a,b)=>a-b);
      for(let i=1;i<cuts.length;i++){
        const a=cuts[i-1],b=cuts[i],entry=source?.resolve(new Date(a));
        const e=entry?.location_id&&!source.allowed(entry.location_id)?null:entry,activity=e?.activity||'';
        const fallback=weekday&&h<18&&has('work')?'work':!night&&has('routine')?'routine':'home';
        const role=duty.test(activity)?'work':e?roles.get(e.location_id)||(/otthon|pihen|szabadidő/iu.test(activity)?'home':null):fallback;
        if(asleep.test(activity)){add(a,b,night,'sleep');continue;}
        if(eats.test(activity)){add(a,b,night,'meal');continue;}
        if(role==='work'){
          add(a,b,night,'work');
          if(night)dutyMinutes+=(b-a)/minute;
        }
        const recover=role==='home'&&lostSleep(morning)&&[6,8,16].includes(h);
        if((!recover&&![6,12,18,22,24,26,28].includes(h))||e?.short_visit||(role==='work'&&night))continue;
        // A bare map pin (or an unknown room/role) says nothing about his
        // hours of sleep or food intake. Give it neutral rest/meal windows
        // without assigning a home, inventing a stored action or displacing
        // a known activity. A morning or evening shift still needs food.
        if(active.test(activity))continue;
        const basic=role==='work'&&h===12?'work':'home';
        let pos=a;
        while(pos<b){
          const r=dailyRhythm({id,at:new Date(pos),role:basic,...(recover?{state:morning,activity,privacy:e?.privacy}:{})});
          if(!r)break;
          const [hh,mm]=r.until.split(':').map(Number),next=new Date(pos);
          next.setHours(hh||24,mm,0,0);
          const stop=Math.min(b,+next);
          if(stop<=pos)break;
          if(r.kind==='sleep'&&role!=='work')add(pos,stop,night,'sleep');
          if(h===8||h===16)break;
          if(r.kind==='meal'||r.kind==='lunch'){add(pos,stop,night,'meal');break;}
          pos=stop;
        }
      }
    }
  }
  return intervals;
}

function recent(rows,now){
  const awake=[],late=[],chats=new Map();
  let social=0,intimacy=0,trouble=0;
  for(const r of rows){
    const elapsed=now-r.time;
    if(!(elapsed>=0&&elapsed<=dayMs*2)||r.known>now)continue;
    if(r.serious)trouble+=fade(elapsed,dayMs*2);
    if(r.intimate)intimacy=Math.max(intimacy,fade(elapsed,dayMs));
    if(!r.chat){if(r.social)social+=fade(elapsed,dayMs*2);continue;}
    const at=new Date(r.time),night=slotIndexAt(at)===3;
    // An in-person evening lasting until 02:00 delays bedtime. An isolated
    // phone reply causes a short interruption, not an entire lost night.
    const start=r.inPerson&&night?local(worldDayAt(at),22):r.time-5*minute;
    awake.push([start,r.time+10*minute]);
    if(night)late.push([Math.max(local(worldDayAt(at),22),start),r.time]);
    chats.set(r.chat,Math.max(chats.get(r.chat)||0,fade(elapsed,dayMs*2)*(r.inPerson?1:.5)));
  }
  for(const amount of chats.values())social+=amount;
  return {awake:merge(awake),late,social,intimacy,trouble};
}

function merge(spans){
  const merged=[];
  for(const span of spans.sort((a,b)=>a[0]-b[0])){
    const prior=merged.at(-1);
    if(prior&&span[0]<=prior[1])prior[1]=Math.max(prior[1],span[1]);
    else merged.push(span);
  }
  return merged;
}

function physical(plan,awake,late,now){
  const start=now-dayMs;
  let sleepMinutes=0,priorSleep=0,workMinutes=0,recentWork=0;
  let lastMeal=start,lastRest=start;
  const slept=[];
  for(const {a,b,kind,night} of plan){
    if(a>=now)continue;
    if(kind==='work'){
      workMinutes+=within(a,b,start,now);
      recentWork+=within(a,b,now-12*hour,now);
      if(night)late.push([a,b]);
    }else if(kind==='meal'){
      // A broad two-hour lunch entry represents a meal at its beginning.
      lastMeal=Math.max(lastMeal,Math.min(now,b,a+25*minute));
    }else{
      let left=a;
      for(const [x,y] of awake){
        if(y<=left||x>=b)continue;
        if(x>left)slept.push([left,x]);
        left=Math.min(y,b);
      }
      if(left<b)slept.push([left,b]);
    }
  }
  let fasting=(now-lastMeal)/minute;
  for(const [a,b] of slept){
    sleepMinutes+=within(a,b,start,now);
    priorSleep+=within(a,b,start-dayMs,start);
    fasting-=.9*within(a,b,lastMeal,now);
    if(Math.min(b,now)-a>=20*minute)lastRest=Math.max(lastRest,Math.min(b,now));
  }
  const lateMinutes=merge(late).reduce((sum,[a,b])=>sum+within(a,b,start,now),0);
  return {sleepMinutes,priorSleep,workMinutes,recentWork,lateMinutes,fasting,awakeHours:(now-lastRest)/hour};
}

function project(id,day,at,record,plan,traits,financial){
  const now=+at,part=slotIndexAt(at),seed=tag=>draw(id+'|'+day+'|life|'+tag)-.5;
  const closeContacts=record.contacts.filter(t=>t<=now).length;
  const obligations=record.commitments.filter(c=>c.start<=now&&now<c.end&&(c.slot==null||c.slot>=part)).length;
  const {awake,late,social,intimacy,trouble}=recent(record.meetings,now);
  const {sleepMinutes,priorSleep,workMinutes,recentWork,lateMinutes,fasting,awakeHours}=physical(plan,awake,late,now);
  const [outgoing,attachment,reward,stability,security]=traits;
  const need=435+60*draw(id+'|sleep');
  const sleepDebt=score((need-sleepMinutes+.35*(need-priorSleep))/5);
  const fatigue=score(7+3.1*awakeHours+.84*sleepDebt+recentWork/36+seed('pace')*6);
  const hunger=score(7+fasting/4.2+recentWork/80);
  const socialNeed=score(20+34*outgoing+20*attachment+Math.min(12,awakeHours)+Math.min(6,closeContacts*2)-19*social+seed('social')*12);
  // Desire describes intensity, never permission or willingness.
  const desire=score(42+31*reward+9*attachment+(part>=2?12:0)-19*intimacy+seed('desire')*16);
  const stress=score(6+17*(1-stability)+recentWork/12+10*obligations+sleepDebt*.32+20*trouble-Math.min(10,social*4)+seed('stress')*8);
  // Discretionary leeway in this simulation. No money, income or job
  // assumptions. A witnessed paid outing temporarily reduces room for more.
  const spent=record.spending.reduce((n,t)=>n+(t<=now?fade(now-t,2*dayMs):0),0);
  const base=({limited:23,regular:58,comfortable:86})[financial]??58;
  const budget=score(base-16*spent-6*security+seed('budget')*12);
  return Object.freeze({fatigue,hunger,sleepDebt,socialNeed,desire,stress,budget,obligations,closeContacts,
    sleepMinutes:Math.round(sleepMinutes),workMinutes:Math.round(workMinutes),lateMinutes:Math.round(lateMinutes)});
}

export function createLifeState({one,all,schedules,budgetOf}){
  const days=new Map(),plans=new Map();
  let stamp;
  // Capture once per cast pass. A fresh call sees edits, retractions, rewinds
  // and external SQLite commits even at the exact same game-clock instant.
  function snapshot(at){
    const day=worldDayAt(at),version=one('SELECT total_changes() n').n+'|'+one('PRAGMA data_version').data_version;
    if(stamp!==version){days.clear();stamp=version;}
    if(!days.has(day)){
      if(days.size>=3)days.delete(days.keys().next().value);
      days.set(day,history(all,day));
    }
    // Chat and clock writes invalidate evidence, but an unchanged routine
    // need not be expanded again. Bound both caches to three game days.
    if(!plans.has(day)){
      if(plans.size>=3)plans.delete(plans.keys().next().value);
      plans.set(day,new Map());
    }
    const routines=plans.get(day);
    const get=days.get(day);
    return ({id,profile})=>{
      const r=get(id);
      if(!r.source){
        const s=schedules.travelSource(id);
        r.source=s.load();
        r.raw=s.raw;
        r.updated=Date.parse(parse(s.raw,null)?.updated_at||'');
        r.financial=budgetOf?.(id)??r.source.preferences?.budget;
      }
      const traits=['extraversion','attachment','reward','emotional_stability','security'].map(k=>scale01(profile,k)??.5);
      const key=[+at,...traits].join('|');
      if(r.last?.key===key)return r.last.value;
      const links=r.links.filter(l=>l.since<=+at),valid=!(r.updated>+at);
      if(!r.plan||r.count!==links.length||r.valid!==valid){
        const roles=JSON.stringify([links.map(p=>[p.location_id,p.role]),[...r.late]]),raw=valid?r.raw:null;
        const cached=routines.get(id);
        r.plan=cached&&cached.raw===raw&&cached.roles===roles?cached.plan:routine(id,day,raw?r.source:null,links,r.late);
        routines.set(id,{raw,roles,plan:r.plan});r.valid=valid;r.count=links.length;
      }
      const value=project(id,day,at,r,r.plan,traits,valid?r.financial:null);
      r.last={key,value};
      return value;
    };
  }
  return {snapshot,at:(person,at)=>snapshot(at)(person),day:(person,day)=>snapshot(new Date(local(day,6)))(person)};
}
