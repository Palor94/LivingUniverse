// S2 (2026-11-22): weekly schedules. The owner edits a week × day-part grid per character; the
// optional proposal reads only his own Szellemprofil (weekly routine, habits, occupation) and only
// his known places, and is applied only when the owner accepts it. The previous schedule is kept,
// so one step back is always possible. After Generative Agents daily planning (Apache-2.0), cut down
// to "where is he usually" – the world never invents a routine on its own.
import {SLOTS,slotIndexAt,worldDayAt,addDays,weekdayOf} from '../world-common.mjs';
import {readFileSync} from 'node:fs';
import {randomUUID,createHash} from 'node:crypto';
import {hygieneAt} from './hygiene.mjs';
// Routine batches written outside the app (2026-11-22) live in <project>/30_IMPORTS/rutin-*/.
const IMPORTS=new URL('../../30_IMPORTS/',import.meta.url);
const KEY='world:schedule:',PREV='world:schedule-prev:',PROP='world:schedule-proposal:';
// Owner 2026-11-22: a cell may also say what he does there (activity) and who may know about it
// (privacy): public – anyone; private – only those close to him (level ≥ 2 with Palor); secret –
// only he knows. Palor can catch him at a private or secret one (see play-mode discoveries).
export const PRIVACY=['public','private','secret'];
const LIFE_OPTIONS={pace:['auto','early','punctual','late'],overtime:['auto','never','often'],
  transport:['auto','foot','bike','bus','car'],budget:['auto','limited','regular','comfortable']};
export const SCHEDULE_HOURS=Array.from({length:12},(_,i)=>{
  const hour=i*2,label=n=>String(n).padStart(2,'0')+':00';
  return {id:'h'+hour,label:label(hour)+'–'+label(hour+2),hour};
});
export const scheduleHour=at=>'h'+(Math.floor(at.getHours()/2)*2);
const cleanText=(v,max)=>String(v||'').replace(/[\u0000-\u001f\u007f]/g,' ').replace(/<[^>]{1,200}>/g,'').replace(/\s+/g,' ').trim().slice(0,max);
export function cellOf(v){
  if(!v)return null;
  if(typeof v==='string')return {location_id:v,activity:'',privacy:'public'};
  if(typeof v!=='object')return null;
  const proposed=cleanText(v.proposed_place,120);
  const location=typeof v.location_id==='string'&&v.location_id?v.location_id:null;
  if(!location&&!proposed)return null;
  return {location_id:location,activity:cleanText(v.activity,200),privacy:PRIVACY.includes(v.privacy)?v.privacy:'public',
    ...(location?{}:{proposed_place:proposed,...(v.suggest===false?{suggest:false}:{})}),...(v.flexible===true?{flexible:true}:{})};
}

export function createSchedules({one,run,fail,w,transaction=fn=>fn(),iso=()=>new Date().toISOString(),awayFromHome}){
  const read=key=>{try{return JSON.parse(one('SELECT value FROM application_settings WHERE key=?',key)?.value||'null');}catch{return null;}};
  const write=(key,value)=>run('INSERT INTO application_settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value',key,JSON.stringify(value));
  const drop=key=>run('DELETE FROM application_settings WHERE key=?',key);
  const fingerprint=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
  const version=cid=>fingerprint(read(KEY+cid));
  const sparse=cid=>{
    const s=read(KEY+cid);
    return !!s?.entries?.length&&!s.advisory&&!s.cycle&&!Object.keys(s.hours||{}).length;
  };
  const validAsOf=(cid,at)=>{
    const s=read(KEY+cid);
    return !!s&&(!s.updated_at||Date.parse(s.updated_at)<=+at);
  };
  // An explicit owner scope limits every physical appearance, independently of routine priority.
  const locationAllowed=(cid,locationId)=>{const ids=read(KEY+cid)?.allowed_location_ids;return !Array.isArray(ids)||ids.includes(locationId);};
  // A break lasts minutes, never a whole two-hour work cell. Days refer to
  // local calendar days. Cycle indices refer to the shift that started at 06:00.
  function readWindows(rows,cycle){
    if(!Array.isArray(rows)||rows.length>128)throw fail('Hibás rövid programlista.',400);
    const seen=[];
    return rows.map(raw=>{
      const cell=cellOf(raw),{start,end,from,days,states}=raw||{};
      const axis=days?'days':'states',keys=days||states;
      if(!cell?.location_id||!cell.activity||cell.flexible||!PRIVACY.includes(raw?.privacy)||
        ![start,end].every(x=>Number.isInteger(x)&&x%5===0)||start<0||end>1440||start>=end||end-start>120||
        !!days===!!states||!Array.isArray(keys)||!keys.length||keys.length!==new Set(keys).size||
        keys.some(i=>!Number.isInteger(i)||i<0||i>=(days?7:cycle?.states?.length||0))||
        ![cell.location_id,from].every(id=>typeof id==='string'&&one('SELECT 1 FROM locations WHERE id=?',id)))
        throw fail('A rövid program időpontja, napja vagy helyszíne hibás.',400);
      if(seen.some(row=>row.from===from&&row.start<end&&row.end>start&&
        (!row[axis]||keys.some(i=>row[axis].includes(i)))))throw fail('Két rövid program ugyanarra az időre esik.',400);
      const window={...cell,start,end,from,[axis]:keys};
      seen.push(window);
      return window;
    });
  }
  const person=cid=>{const c=one('SELECT id,name FROM characters WHERE id=?',cid);if(!c)throw fail('A szereplő nem található.',404);
    if(c.id===w.palor()?.id&&!read(KEY+cid)?.advisory)throw fail('Palort a játékos viszi, neki nincs heti rutinja.',400);return c;};
  const ghostValue=(cid,field)=>{const g=read('ghost:character:'+cid);const v=g?.values?.[field];return String((v&&typeof v==='object'?v.value:v)||'').trim();};
  const places=cid=>{const ids=new Set((w.knownPlaces?.known(cid)||[]).map(p=>p.id));for(const p of w.placesOf(cid))ids.add(p.location_id);
    return [...ids].filter(id=>locationAllowed(cid,id)).map(id=>one('SELECT id,name FROM locations WHERE id=?',id)).filter(Boolean).sort((a,b)=>a.name.localeCompare(b.name,'hu'));};
  const basis=cid=>fingerprint({profile:read('ghost:character:'+cid)?.values||{},schedule:read(KEY+cid),places:places(cid).map(p=>({id:p.id,name:p.name})).sort((a,b)=>a.id.localeCompare(b.id))});
  // grid: {"<day 0-6>|<slot id>": location_id}; entries with months stay as they are, ahead of the grid.
  function toEntries(grid,keep=[]){
    const groups=new Map();
    for(const [cell,raw] of Object.entries(grid||{})){const c=cellOf(raw);if(!c)continue;const loc=c.location_id;const [d,slot]=cell.split('|');const day=Number(d);
      if(!/^[0-6]\|[^|]+$/.test(cell)||!SLOTS.some(s=>s.id===slot))throw fail('Hibás napirend-cella: '+cell,400);
      if(!one('SELECT 1 FROM locations WHERE id=?',loc))throw fail('A napirend nem létező helyre mutat.',400);
      const k=[slot,loc,c.activity,c.privacy,!!c.flexible].join('|');if(!groups.has(k))groups.set(k,{days:[],slot,location_id:loc,...(c.activity?{activity:c.activity}:{}),...(c.privacy!=='public'?{privacy:c.privacy}:{}),...(c.flexible?{flexible:true}:{})});groups.get(k).days.push(day);}
    return [...keep,...[...groups.values()].map(g=>({...g,days:g.days.sort()}))];
  }
  function toGrid(entries){const grid={};for(const e of (entries||[]).filter(e=>!Array.isArray(e.months)))for(const d of e.days||[]){const k=d+'|'+e.slot;if(!(k in grid))grid[k]=cellOf(e);}return grid;}
  // Shift cycle (2026-11-23, owner: Márk's nappal–éjszaka–alvó–szabad rotation): an optional
  // {start:'YYYY-MM-DD', states:[{name, cells:{<slot>:{location_id,activity,privacy}}}]} that repeats
  // every states.length days from start. Where the day's state has a cell it wins over the weekly
  // grid; an empty day part falls back to the weekly grid.
  const DAY_RE=/^\d{4}-\d{2}-\d{2}$/,dayNo=d=>Math.round(Date.parse(d+'T12:00:00Z')/864e5);
  function cycleState(s,day){const cy=s?.cycle;if(!cy||!DAY_RE.test(String(day))||!Array.isArray(cy.states)||!cy.states.length)return null;
    const n=cy.states.length,i=(((dayNo(day)-dayNo(cy.start))%n)+n)%n;return {index:i,...cy.states[i]};}
  function cycleAt(cid,day){return cycleState(read(KEY+cid),day);}
  function setCycle(cid,body,{actor='owner'}={}){return transaction(()=>{person(cid);
    const cur=read(KEY+cid)||{entries:[]};
    if(body?.expected_version!==undefined&&body.expected_version!==version(cid))throw fail('A napirend közben megváltozott. Töltsd újra.',409);
    let cycle=null;
    if(body?.cycle!==null){const c=body?.cycle;
      if(!c||!DAY_RE.test(String(c.start))||!Number.isFinite(Date.parse(c.start))||new Date(c.start).toISOString().slice(0,10)!==c.start||!Array.isArray(c.states)||c.states.length<2||c.states.length>14)throw fail('A ciklushoz kezdőnap (ÉÉÉÉ-HH-NN) és 2–14 állapot kell.',400);
      cycle={start:c.start,states:c.states.map((st,i)=>{const cells={};
        for(const [slot,raw] of Object.entries(st?.cells||{})){if(!SLOTS.some(x=>x.id===slot))throw fail('Hibás napszak a ciklusban: '+slot,400);const cell=cellOf(raw);if(!cell)continue;
          if(!one('SELECT 1 FROM locations WHERE id=?',cell.location_id))throw fail('A ciklus nem létező helyre mutat.',400);
          if(!locationAllowed(cid,cell.location_id))throw fail('A ciklus nem engedélyezett helyre mutat.',400);cells[slot]=cell;}
        return {name:cleanText(st?.name,30)||String(i+1),cells};})};}
    write(PREV+cid,cur);
    const next={...cur,updated_at:iso(),actor};if(cycle)next.cycle=cycle;else delete next.cycle;
    if(cur.windows&&JSON.stringify(cur.cycle?.states.map(x=>x.name))!==JSON.stringify(cycle?.states.map(x=>x.name)))
      next.windows=cur.windows.filter(x=>!x.states);
    write(KEY+cid,next);return get(cid);});}
  function baseEntry(s,day,slotId,weekday,month,at){
    const st=cycleState(s,day),cc=st?.cells?.[slotId];if(cc)return {...cc,slot:slotId,cycle_state:st.name};
    const matches=e=>e.slot===slotId&&Array.isArray(e.days)&&e.days.includes(weekday)&&(!Array.isArray(e.months)||e.months.includes(month));
    const seasonal=(s?.entries||[]).find(e=>Array.isArray(e.months)&&matches(e));if(seasonal)return seasonal;
    if(at){const cell=s?.hours?.[at.getDay()+'|'+scheduleHour(at)];if(cell)return {...cell,slot:slotId,timed:true};}
    if(!Array.isArray(s?.entries))return null;
    return s.entries.find(matches)||null;}
  function entryAt(cid,day,slotId,weekday,month,at=null,includeHygiene=true){
    const s=read(KEY+cid);
    return scheduledEntry(s,day,slotId,weekday,month,at,includeHygiene);
  }
  // Resolve a whole itinerary from one snapshot. Grid/cycle days change at
  // 06:00, whereas two-hour cells and short windows follow the calendar.
  function travelSource(cid){
    const raw=one('SELECT value FROM application_settings WHERE key=?',KEY+cid)?.value;
    let s;
    const resolve=(instant,base=false)=>{
      const day=worldDayAt(instant);
      const args=[s,day,SLOTS[slotIndexAt(instant)].id,weekdayOf(day),Number(day.slice(5,7)),instant];
      return base?baseEntry(...args):scheduledEntry(...args,false);
    };
    return {raw,load(){
      try{s=JSON.parse(raw||'null');}catch{s=null;}
      return {resolve,windows:s?.windows||[],hygiene:s?.hygiene,preferences:s?.preferences||{},
        allowed:id=>!Array.isArray(s?.allowed_location_ids)||s.allowed_location_ids.includes(id)};
    }};
  }
  // The Creator view counts 12 two-hour cells per game day, 06:00 to
  // 06:00. Reuse the resolver, including seasonal and overnight overrides.
  function week(cid,start){
    const s=read(KEY+cid),cells=[],times=[];
    for(let d=0;d<7;d++){
      const day=addDays(start,d);
      for(let h=6;h<30;h+=2){
        const at=new Date(day+'T12:00:00');at.setHours(h,0,0,0);
        const e=scheduledEntry(s,day,SLOTS[slotIndexAt(at)].id,weekdayOf(day),Number(day.slice(5,7)),at,false);
        times.push(at);
        cells.push(e&&(!Array.isArray(s.allowed_location_ids)||s.allowed_location_ids.includes(e.location_id))?e:null);
      }
    }
    return {cells,times,detailed:Object.keys(s?.hours||{}).length===84};
  }
  function scheduledEntry(s,day,slotId,weekday,month,at,includeHygiene){
    if(at&&includeHygiene&&s?.hygiene){
      const entry=hygieneAt(s.hygiene,at,instant=>{
        const date=worldDayAt(instant);
        return baseEntry(s,date,SLOTS[slotIndexAt(instant)].id,new Date(date+'T12:00:00').getDay(),Number(date.slice(5,7)),instant);
      },awayFromHome);
      if(entry)return {...entry,slot:slotId,timed:true};
    }
    const base=baseEntry(s,day,slotId,weekday,month,at);
    // Keep hygiene and shift-end detection based on the uninterrupted shift.
    // A changed place, a secret, or a seasonal exception cancels the detour.
    if(at&&s?.windows?.length&&base?.location_id&&base.privacy!=='secret'&&!base.months){
      const minute=at.getHours()*60+at.getMinutes();
      const hit=s.windows.find(w=>w.from===base.location_id&&minute>=w.start&&minute<w.end&&
        (w.days?w.days.includes(at.getDay()):w.states.includes(cycleState(s,day)?.index)));
      if(hit)return {...cellOf(hit),slot:slotId,timed:true,short_visit:true};
    }
    return base;
  }
  // A detour can consume at most this flexible cell. Use a single read-only
  // snapshot. Even a five-minute hygiene appointment inside the cell wins.
  function detourContext(cid,at){
    const s=read(KEY+cid);if(!s)return null;
    const locations=new Set([...(s.entries||[]),...Object.values(s.hours||{}),...(s.cycle?.states||[]).flatMap(state=>Object.values(state.cells||{}))]
      .filter(e=>e?.location_id&&(!e.privacy||e.privacy==='public')&&(!Array.isArray(e.months)||e.months.includes(at.getMonth()+1)))
      .map(e=>e.location_id));
    const end=new Date(at);end.setHours(at.getHours()-at.getHours()%2+2,0,0,0);
    const sample=instant=>{
      const day=worldDayAt(instant);
      return scheduledEntry(s,day,SLOTS[slotIndexAt(instant)].id,new Date(day+'T12:00:00').getDay(),Number(day.slice(5,7)),instant,true);
    };
    const next=sample(end);
    if(!next?.location_id)return null;
    // Probe the interior only for routes that could otherwise be taken.
    const hygieneConflict=()=>{
      if(s.hygiene||s.windows?.length)for(let ms=+at;ms<+end;ms+=60_000){
        const row=sample(new Date(ms));if(row?.hygiene||row?.short_visit)return true;
      }
      return false;
    };
    return {locations,nextFixed:{at:end,location_id:next.location_id},hygieneConflict,version:fingerprint(s)};
  }
  function get(cid){const c=person(cid),s=read(KEY+cid),entries=Array.isArray(s?.entries)?s.entries:[];
    const available=places(cid),known=new Set(available.map(p=>p.id));
    for(const id of new Set([...entries,...Object.values(s?.hours||{}),...(s?.windows||[]),...(s?.cycle?.states||[]).flatMap(st=>Object.values(st.cells||{}))].map(c=>c.location_id).filter(Boolean)))if(!known.has(id)){
      const loc=one('SELECT id,name FROM locations WHERE id=?',id);if(loc)available.push(loc);
    }
    available.sort((a,b)=>a.name.localeCompare(b.name,'hu'));
    const hygiene=s?.hygiene;
    const locationName=id=>id?one('SELECT name FROM locations WHERE id=?',id)?.name||null:null;
    return {character:c,allowed_location_ids:s?.allowed_location_ids??null,advisory:s?.advisory===true,slots:SLOTS.map(s=>({id:s.id,label:s.label})),grid:toGrid(entries),hour_slots:SCHEDULE_HOURS,hours:s?.hours||{},seasonal:entries.filter(e=>Array.isArray(e.months)),places:available.filter(p=>locationAllowed(cid,p.id)),
      ...(s?.windows?{windows:s.windows}:{}),preferences:s?.preferences||{},
      ...(hygiene?{hygiene:{...hygiene,bath_place:locationName(hygiene.bath?.location_id),outdoor_place:locationName(hygiene.bath?.warm_location_id),toilet_place:locationName(hygiene.toilet?.location_id),shift_place:locationName(hygiene.shift?.shower_id),emergency_place:locationName(hygiene.emergency?.shower_id)}}:{}),
      routine:ghostValue(cid,'weekly_routine'),flexible:s?.flexible===true,...(s?.cycle?{cycle:s.cycle}:{}),version:version(cid),has_previous:!!read(PREV+cid),proposal:read(PROP+cid)?{...read(PROP+cid),version:fingerprint(read(PROP+cid)),stale:read(PROP+cid).basis!==basis(cid)}:null};}
  function save(cid,body,{actor='owner'}={}){return transaction(()=>{person(cid);
    if(!body?.grid||typeof body.grid!=='object'||Array.isArray(body.grid))throw fail('A napirendrács hiányzik vagy hibás.',400);
    if(body.expected_version!==undefined&&body.expected_version!==version(cid))throw fail('A napirend közben megváltozott. Töltsd újra.',409);
    const cur=read(KEY+cid),keep=(cur?.entries||[]).filter(e=>Array.isArray(e.months));
    let allowed=cur?.allowed_location_ids;
    if(body.allowed_location_ids!==undefined){
      const ids=body.allowed_location_ids;
      if(ids!==null&&(!Array.isArray(ids)||!ids.length||ids.length>100||ids.some(id=>typeof id!=='string'||!one('SELECT 1 FROM locations WHERE id=?',id))))throw fail('Hibás kizárólagos helyszínlista.',400);
      allowed=ids===null?null:[...new Set(ids)];
    }
    const entries=toEntries(body.grid,keep);
    let hours=cur?.hours;
    if(body.hours!==undefined){
      if(!body.hours||typeof body.hours!=='object'||Array.isArray(body.hours)||Object.keys(body.hours).length>84)throw fail('A kétórás rács hibás.',400);
      hours={};
      for(const [key,raw] of Object.entries(body.hours)){
        if(!/^[0-6]\|h(?:0|2|4|6|8|10|12|14|16|18|20|22)$/.test(key))throw fail('A kétórás rács egyik időpontja hibás.',400);
        const cell=cellOf(raw);
        if(!cell||(cell.location_id&&!one('SELECT 1 FROM locations WHERE id=?',cell.location_id)))throw fail('A kétórás rács egyik helyszíne érvénytelen.',400);
        hours[key]=cell;
      }
    }
    let hygiene=cur?.hygiene;
    if(body.shift_hygiene!==undefined){
      const shift=body.shift_hygiene;
      if(shift===null){hygiene={...hygiene};delete hygiene.shift;}
      else{
        if(!shift||!Array.isArray(shift.sites)||!shift.sites.length||shift.sites.length>30||
          ![...shift.sites,shift.locker_id,shift.shower_id].every(id=>typeof id==='string'&&one('SELECT 1 FROM locations WHERE id=?',id))||
          !Number.isFinite(shift.offset)||shift.offset<0||shift.offset>120||!Array.isArray(shift.phases)||!shift.phases.length||shift.phases.length>8||
          shift.phases.some(p=>!['locker','shower'].includes(p.room)||!Number.isInteger(p.minutes)||p.minutes<1||p.minutes>30||!cleanText(p.activity,200))||
          shift.phases.reduce((n,p)=>n+p.minutes,0)>90)throw fail('Hibás műszak utáni tisztálkodási rend.',400);
        hygiene={...hygiene,shift:{sites:[...new Set(shift.sites)],locker_id:shift.locker_id,shower_id:shift.shower_id,offset:shift.offset,
          phases:shift.phases.map(p=>({room:p.room,minutes:p.minutes,activity:cleanText(p.activity,200)}))}};
      }
    }
    if(body.emergency_shower!==undefined){
      if(typeof body.emergency_shower!=='boolean'||!hygiene?.emergency)throw fail('Ehhez a szereplőhöz nincs beállítva tartalék zuhanyzó.',400);
      hygiene={...hygiene,emergency:{...hygiene.emergency,enabled:body.emergency_shower}};
    }
    const windows=body.windows===undefined?cur?.windows:readWindows(body.windows,cur?.cycle);
    const preferences={...cur?.preferences};
    if(body.preferences!==undefined){
      if(!body.preferences||typeof body.preferences!=='object'||Array.isArray(body.preferences)||
        Object.entries(body.preferences).some(([key,value])=>!Object.hasOwn(LIFE_OPTIONS,key)||!LIFE_OPTIONS[key].includes(value)))
        throw fail('Hibás napirendi beállítás.',400);
      Object.assign(preferences,body.preferences);
    }
    if(Array.isArray(allowed)&&[...entries,...Object.values(hours||{}),...(windows||[]),...(cur?.cycle?.states||[]).flatMap(st=>Object.values(st.cells||{}))].some(cell=>cell.location_id&&!allowed.includes(cell.location_id)))throw fail('A napirend a kizárólagos helyszínlistán kívülre mutat.',400);
    write(PREV+cid,cur??{absent:true});write(KEY+cid,{...cur,entries,allowed_location_ids:allowed??null,updated_at:iso(),actor,flexible:body.flexible===true||body.flexible===undefined&&cur?.flexible===true,...(Object.keys(preferences).length?{preferences}:{}),...(hours?{hours}:{}),...(hygiene?{hygiene}:{}),...(windows?{windows}:{})});return get(cid);});}
  function undo(cid){person(cid);const prev=read(PREV+cid);if(!prev)throw fail('Nincs korábbi napirend.',409);return transaction(()=>{if(prev.absent)drop(KEY+cid);else write(KEY+cid,prev);drop(PREV+cid);return get(cid);});}
  async function propose(cid){
    const c=person(cid),routine=ghostValue(cid,'weekly_routine'),habits=ghostValue(cid,'habits'),job=ghostValue(cid,'occupation'),list=places(cid);
    const intimate=['sexuality','intimacy','attraction','presented_sexuality','secrets'].map(f=>[f,ghostValue(cid,f)]).filter(x=>x[1]);
    if(!routine&&!habits&&!job)throw fail('A Szellemprofiljában nincs heti rutin, szokás vagy foglalkozás, amiből javasolni lehetne.',409);
    if(!list.length)throw fail('Nincs ismert helye; előbb kapcsolj hozzá helyeket.',409);
    const sys='Egy szereplő szokásos heti napirendjét javasolod. Csak a megadott szövegekből dolgozz, semmit ne találj ki; ahol a szöveg nem mond semmit, hagyd üresen a cellát. '
      +'Napok: 0 = vasárnap … 6 = szombat. Napszakok: '+SLOTS.map(s=>s.id).join(', ')+'. Csak a felsorolt helyek nevét használhatod. '
      +'Felnőtt játék, mindenki felnőtt férfi: a szexualitásból, intimitásból és titkokból fakadó szokások (ismerkedés, alkalmi kalandok, rejtett viszony, szauna, klub) is a rutin részei lehetnek, ha a szöveg alátámasztja. '
      +'Minden cellához: activity = mit csinál ott, egy rövid mondat; privacy = public (bárki tudhatja), private (csak a hozzá közel állók tudják), secret (csak ő tudja). '
      +'Csak JSON: {"cells":[{"day":1,"slot":"delutan","place":"pontos helynév","activity":"","privacy":"public","why":"melyik mondatból"}]}';
    const LABEL={sexuality:'SZEXUALITÁS ÉS INTIMITÁS',intimacy:'INTIMITÁSHOZ VALÓ HOZZÁÁLLÁS',attraction:'MEGÉLT VONZALMAK',presented_sexuality:'MÁSOK FELÉ MUTATOTT ÖNKÉP',secrets:'TITKAI'};
    const user=[`SZEREPLŐ: ${c.name}`,routine&&'HETI RUTIN:\n'+routine,habits&&'SZOKÁSOK:\n'+habits,job&&'FOGLALKOZÁS:\n'+job,...intimate.map(([f,v])=>LABEL[f]+':\n'+v.slice(0,2500)),'ISMERT HELYEI: '+list.map(p=>p.name).join(', ')].filter(Boolean).join('\n\n');
    const sourceBasis=basis(cid),out=await w.ask(sys,user,1200,{purpose:'world'}),byName=new Map(list.map(p=>[p.name.toLocaleLowerCase('hu').trim(),p.id])),grid={},why={};
    for(const x of Array.isArray(out?.cells)?out.cells.slice(0,28):[]){const d=Number(x?.day),loc=byName.get(String(x?.place||'').toLocaleLowerCase('hu').trim());
      if(!Number.isInteger(d)||d<0||d>6||!SLOTS.some(s=>s.id===x?.slot)||!loc)continue;grid[d+'|'+x.slot]=cellOf({location_id:loc,activity:x.activity,privacy:x.privacy});why[d+'|'+x.slot]=String(x.why||'').slice(0,200);}
    if(!Object.keys(grid).length)throw fail('A javaslatból nem maradt használható cella.',502);
    write(PROP+cid,{grid,why,basis:sourceBasis,created_at:iso()});return get(cid);
  }
  // Profile growth (2026-11-23, owner): when a talk added to his routine, work or home, the empty
  // day parts of his week are filled from his profile – varied over the week, only at his known
  // places. Existing cells, seasonal entries and a "flexible" week are never touched; the previous
  // week stays restorable (undo), and an owner edit made meanwhile wins (version check).
  async function grow(cid){
    const c=person(cid),cur=read(KEY+cid);if(cur?.flexible===true||cur?.cycle)return null;
    const routine=ghostValue(cid,'weekly_routine'),habits=ghostValue(cid,'habits'),job=ghostValue(cid,'occupation'),home=ghostValue(cid,'residence'),who=ghostValue(cid,'identity');
    if(!routine&&!habits&&!job)return null;
    const list=places(cid);if(!list.length)return null;
    const have=toGrid(cur?.entries),startVersion=version(cid),empty=[];
    for(let d=0;d<7;d++)for(const sl of SLOTS)if(!have[d+'|'+sl.id])empty.push(d+'|'+sl.id);
    if(!empty.length)return null;
    const sys='Egy szereplő heti napirendjének ÜRES napszakait töltöd ki. Csak a megadott profilszövegekből és helyekből dolgozz; új munkahelyet, rokont, tényt ne találj ki. '
      +'A hét legyen változatos és hihető: ne legyen minden nap ugyanaz, legyen benne egy-két kivétel (egy este máshol, egy lustább nap), a hétvége más, mint a hétköznap; ahol semmi nem támasztja alá, hagyd üresen. '
      +'Napok: 0 = vasárnap … 6 = szombat. Napszakok: '+SLOTS.map(s=>s.id).join(', ')+'. Csak a felsorolt helyek nevét használhatod, és csak a felsorolt üres cellákat. '
      +'Felnőtt játék, mindenki felnőtt férfi. activity = egy rövid, élő mondat jelen időben arról, mit csinál ott; privacy = public, private (csak a hozzá közel állók tudják) vagy secret (csak ő tudja). '
      +'Csak JSON: {"cells":[{"day":1,"slot":"este","place":"pontos helynév","activity":"","privacy":"public"}]}';
    const known=Object.entries(have).map(([k,v])=>{const [d,sl]=k.split('|');return `${d}|${sl}: ${list.find(p=>p.id===v.location_id)?.name||'?'} – ${v.activity||''}`;});
    const user=[`SZEREPLŐ: ${c.name}`,who&&'ÉLETE:\n'+who.slice(0,1200),routine&&'HETI RUTIN:\n'+routine,habits&&'SZOKÁSOK:\n'+habits,job&&'FOGLALKOZÁS:\n'+job,home&&'LAKÓHELY:\n'+home,
      'ISMERT HELYEI: '+list.map(p=>p.name).join(', '),known.length&&'MÁR MEGLÉVŐ CELLÁK (ezekhez igazodj, ne írd felül):\n'+known.join('\n'),'ÜRES CELLÁK: '+empty.join(', ')].filter(Boolean).join('\n\n');
    const out=await w.ask(sys,user,1400,{purpose:'world'}),byName=new Map(list.map(p=>[p.name.toLocaleLowerCase('hu').trim(),p.id])),add={};
    for(const x of Array.isArray(out?.cells)?out.cells.slice(0,28):[]){const k=Number(x?.day)+'|'+x?.slot,loc=byName.get(String(x?.place||'').toLocaleLowerCase('hu').trim());
      if(!empty.includes(k)||!loc||add[k])continue;add[k]=cellOf({location_id:loc,activity:x.activity,privacy:x.privacy});}
    if(!Object.keys(add).length)return null;
    try{return save(cid,{grid:{...have,...add},expected_version:startVersion},{actor:'profile-growth'});}
    catch(e){if(e.status===409)return null;throw e;}
  }
  // A proposal from outside the app (owner-run assistant): only his known places, never applied here.
  function storeProposal(cid,body,{source='external'}={}){
    person(cid);const known=new Set(places(cid).map(p=>p.id)),grid={},why={};
    for(const [k,raw] of Object.entries(body?.grid||{})){const c=cellOf(raw);const [d,slot]=k.split('|');
      if(!c||!known.has(c.location_id)||!/^[0-6]$/.test(d)||!SLOTS.some(s=>s.id===slot))continue;grid[k]=c;if(body.why?.[k])why[k]=cleanText(body.why[k],200);}
    if(!Object.keys(grid).length)throw fail('A javaslatból nem maradt használható cella.',400);
    write(PROP+cid,{grid,why,basis:basis(cid),source:cleanText(source,60),created_at:iso()});return get(cid);
  }
  // A batch file: {links:[{character_id,location_id,role,note}], people:[{character_id,grid,why}]}.
  // Links are added as suggested place links first (so the places become his), then every grid is
  // stored as a proposal for the owner – nothing goes live here.
  function importFile(file){
    if(typeof file!=='string'||!/^rutin-[\w-]+\/javaslat-[\w-]+\.json$/.test(file))throw fail('Csak 30_IMPORTS/rutin-…/javaslat-….json tölthető be.',400);
    let data;try{data=JSON.parse(readFileSync(new URL(file,IMPORTS),'utf8'));}catch(e){throw fail('A fájl nem olvasható vagy nem érvényes JSON: '+e.message,400);}
    const result={links:0,stored:[],failed:[]};
    for(const l of Array.isArray(data?.links)?data.links:[]){
      if(!one('SELECT 1 FROM characters WHERE id=?',l?.character_id)||!one('SELECT 1 FROM locations WHERE id=?',l?.location_id)||!['routine','other','work','home'].includes(l?.role)){result.failed.push({link:l,error:'hibás helykapcsolat'});continue;}
      result.links+=Number(run('INSERT OR IGNORE INTO world_places VALUES(?,?,?,?,?,?,?)',randomUUID(),l.character_id,l.location_id,l.role,cleanText(l.note,300),'suggested',iso()).changes);}
    for(const p of Array.isArray(data?.people)?data.people:[]){
      try{const r=storeProposal(p.character_id,p,{source:'rutin-import '+file});result.stored.push({id:p.character_id,name:r.character.name,cells:Object.keys(r.proposal.grid).length,given:Object.keys(p.grid||{}).length});}
      catch(e){result.failed.push({id:p?.character_id,name:p?.name,error:e.message});}}
    return result;
  }
  function decide(cid,accept,expectedProposal){return transaction(()=>{person(cid);const p=read(PROP+cid);if(!p)throw fail('Nincs függő javaslat.',409);
    if((accept||expectedProposal!==undefined)&&expectedProposal!==fingerprint(p))throw fail('A javaslat megváltozott. Töltsd újra.',409);
    if(accept){if(p.basis!==basis(cid))throw fail('A javaslat forrása, helyei vagy napirendje megváltozott. Készíts új javaslatot.',409);save(cid,{grid:p.grid},{actor:'proposal-accepted'});}
    drop(PROP+cid);return get(cid);});}
  function entriesDuringSlot(cid,day,slot){
    const start=SLOTS.find(s=>s.id===slot)?.hour;
    if(start===undefined)return [];
    const end=SLOTS.find(s=>s.hour>start)?.hour??(24+SLOTS[0].hour);
    return Array.from({length:(end-start)/2},(_,i)=>{
      const at=new Date(day+'T12:00:00');at.setHours(start+i*2,0,0,0);
      const worldDay=worldDayAt(at);
      return entryAt(cid,worldDay,SLOTS[slotIndexAt(at)].id,new Date(day+'T12:00:00').getDay(),Number(day.slice(5,7)),at,false);
    }).filter(Boolean);
  }
  return {get,save,undo,propose,grow,setCycle,cycleAt,storeProposal,importFile,decide,toEntries,toGrid,entryAt,entriesDuringSlot,locationAllowed,detourContext,version,validAsOf,week,sparse,travelSource};
}
