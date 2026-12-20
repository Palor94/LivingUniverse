import {randomUUID} from 'node:crypto';
import {isPassage,isRegion,isSettlement,kindOf} from '../place-network.mjs';

const MINUTE=60_000;
const PARK=/(?:^|[^\p{L}])(?:park|liget|futópálya|gesztenyés sétány)(?=$|[^\p{L}])/iu;
const GYM=/(?:edzőterem|konditerem|fitnesz|fitness)/iu;
const CLINIC=/(?:kórház|klinika|rendelő)/iu;
const HOSPITAL=/(?:kórház|klinika)/iu;
const RESTRICTED=/(?:öltöző|mosdó|fürdő|zuhany|parkoló|szertár|raktár|orvosi szoba|vizsgáló|ügyelet|szolgálati)/iu;
const OPEN_ROOM=/(?:folyosó|váró|recepció|előtér|udvar|közösségi tér)/iu;
const nameOf=node=>node.short_name||node.name||'';
const playable=node=>!!node?.location_id&&node.placed!==false&&!node.archived&&(node.kind||'place')==='place'
  &&!isSettlement(node)&&!isRegion(node);

export function placeChain(node,byId){
  const chain=[];
  for(let entry=node;entry&&(entry.kind||'place')==='place'&&chain.length<40;entry=byId.get(entry.parent_id))chain.push(entry);
  return chain;
}

// The Creator assigns a style to individual catalogue location IDs. Adjacent rooms
// and other places with similar names never inherit their visitor pool.
export const MEETING_VENUES=new Map([
  ['shore',{
    label:'Kiterítem a törölközőm, és társaságot keresek',
    opener:'Van még hely a törölközőmön. Ideülsz, vagy menjünk egyet a nád felé?',
    cue:'A parton egy visszamosolygás vagy egy odébb húzott törölköző nyithat beszélgetést.'
  }],
  ['reeds',{
    terrain:'A nád között keskeny, kitaposott földösvények ágaznak el. A belső zugokba is ezeken lehet eljutni. Járda vagy burkolt út nincs.',
    visitorIntent:'Aki a Nádasba jön, szexelni szeretne.',
    intentGuidance:'A szereplő napozhat is, miközben szexpartnert keres. Ha szóba kerül, miért jött, a válaszból derüljön ki ez a szándéka. Ha korábban azt mondta, hogy csak napozni jött, ilyenkor a saját hangján pontosítson. Mindenki maga választ partnert. Egy konkrét ajánlatra már kimondott nemet tarts tiszteletben.',
    label:'Szexpartnert keresek az ösvényeken',
    opener:'Tetszel. Van kedved félrevonulni velem?',
    groupOpeners:['Én szexpartnert keresek. Van köztetek, akinek bejövök?'],
    cue:'A hely híre közismert. A félénkebb férfi egy pillantással is jelezheti, ki tetszik neki, a szókimondó egyenes ajánlatot tehet. Mindenki maga választ partnert, és maga dönt az ajánlatról. Palor szavait és döntéseit a játékos adja.'
  }],
  ['hideout',{
    label:'Beköszönök a rejtekhelyre',
    opener:'Játsszunk egyet? Megsúgod, mi tetszett meg rajtam, vagy megmutatod? Utána te kérdezel.',
    cue:'A „mondd vagy mutasd” játékban aki elfogadta a kihívást, válaszol vagy a saját tempójában mutat valamit, aztán ő kérdezhet. Passzolni, más tétet ajánlani és abbahagyni is lehet.'
  }],
  ['forest_parking',{
    label:'Megállok az erdőszélen, és társat keresek',
    opener:'Én társaságért álltam meg. Itt maradjunk, vagy sétáljunk be ketten a fák közé?',
    cue:'Az erdőszéli megállónál egy biccentés, nyers tréfa vagy egyenes meghívás indíthatja el az ismerkedést.'
  }],
  ['truck_stop',{
    label:'Megállok a kamionparkolónál, és körülnézek',icon:'🚛',
    opener:'Megálltál pihenni? Én is most tartok egy kis szünetet.',
    cue:'A kamionparkoló a fák mögött van. A sofőrök szünetet tartanak, a fülkéjükben pihennek vagy a mosdóhoz mennek. Beszélgetés és kölcsönös érdeklődés nyithat találkozást.'
  }],
  ['truck_urinals',{
    label:'Bemegyek a mosdóba',icon:'🚻',
    opener:'Szia. Te is itt álltál meg pihenni?',
    cue:'A mosdóban piszoárok vannak. A szereplő a saját dolgával foglalkozik, és ha akar, beszélgetést kezdeményezhet.'
  }],
  ['sauna_corridor',{
    label:'Megállok a folyosón egy kör Mondd vagy mutasdra',icon:'♨️',ambient:'shirtless',
    opener:'Mondd vagy mutasd? Mondj két dolgot, amihez kedved lenne. Kitalálom, melyiket választanád. Utána te tippelsz.',
    otherOpeners:['Én most szívesen kettesben lennék veled. Van kedved átjönni a kabinba?','Inkább visszaülnék a vízbe. Velem tartasz?'],
    groupOpeners:['Ki játszik velem egy kör Mondd vagy mutasdot? Két lehetőséget mondasz, én tippelek, aztán cserélünk.',
      'Nekem tetszene együtt folytatni a kabinban. Nektek mihez volna kedvetek?','Én a jacuzziban folytatnám az estét. Ki jön velem?'],
    cue:'A folyosón játszott Mondd vagy mutasd két rövid körből áll. Ha beszállsz, ajánlj két különböző, számodra vonzó lehetőséget. Hallgasd meg Palor tippjét, mondd meg, eltalálta-e, aztán ő ad két lehetőséget és te tippelsz. A nyertes ajánlhat tétet. A kabinhoz és a társasághoz külön meghívás kell.'
  }],
  ['sauna_jacuzzi',{
    label:'Beülök a vízbe, és társaságot keresek',icon:'♨️',ambient:'shirtless',
    opener:'Ideülhetek melléd? Maradhatunk a vízben, vagy átmehetünk a folyosóra játszani.',
    cue:'A medence szélén lehet kettesben beszélgetni, helyet csinálni egy harmadik férfinak, vagy meghívni valakit a folyosóra. Egy meghívástól még senki sem hagyta el a vizet.'
  }],
  ['sauna_lockers',{
    visitors:false,
    opener:'Én a jacuzzihoz indulok. Van kedved velem jönni?',
    cue:'A férfiak a saját szekrényüknél készülődnek. Ruhát csak az vesz le, aki valóban leveti. A közös fürdőzést szóban lehet felajánlani.'
  }],
  ['sauna_cabin',{
    visitors:false,ambient:'shirtless',
    opener:'Jó, hogy kettesben vagyunk. Elmondod, mit szeretnél, vagy kérdezzek én?',
    cue:'A privát kabinban a jelenlévők maguk döntik el, hogyan folytatják. Egy kinti fogadás tétje itt is csak ajánlat. A kint maradók nem hallják ezt a beszélgetést.'
  }],
]);
export const OUTDOOR_MEETINGS=MEETING_VENUES;

export function soloActivitiesAt(chain,slot,palorPlaces,outdoorMeeting=null){
  const here=chain[0];
  if(!playable(here)||isPassage(here)||kindOf(here)==='vehicle')return [];
  const name=nameOf(here),kind=kindOf(here);
  const names=chain.map(nameOf);
  const hospital=names.some(n=>HOSPITAL.test(n));
  const hospitalWork=hospital&&kind!=='shop'&&!/(?:lépcsőház|öltöző|mosdó|fürdő|zuhany|parkoló|klinikai pihenő)/iu.test(name);
  const activities=[];
  const add=(id,label,minutes,icon)=>activities.push({id,label,minutes,icon});
  if(outdoorMeeting?.label)add('ismerkedes',outdoorMeeting.label,40,outdoorMeeting.icon||'🌿');
  const locations=new Set(chain.map(n=>n.location_id).filter(Boolean));
  const worksHere=palorPlaces.some(p=>p.role==='work'&&locations.has(p.location_id));
  const homeHere=palorPlaces.some(p=>p.role==='home'&&locations.has(p.location_id))||names.some(n=>/^palor lakása$/iu.test(n));
  if(hospitalWork){
    const town=names.at(-1);
    const label=/^székesfehérvár$/iu.test(town)?'Főállás · Műszak':/^budapest$/iu.test(town)?'Másodállás · Műszak':'Kórházi műszak';
    add('munka',label,90,'🏥');
  }else if(!RESTRICTED.test(name)&&kind!=='transit'){
    if(worksHere)add('munka','Dolgozom',90,'💼');
    else if(homeHere&&(/nappali|dolgozószoba|íróasztal/iu.test(name)||kind==='home'))
      add('munka','Otthon dolgozom',60,'💻');
  }
  const hall=hospital&&(HOSPITAL.test(name)||OPEN_ROOM.test(name));
  if(RESTRICTED.test(name)||(kind==='transit'&&!hall))return activities;
  const park=names.some(n=>PARK.test(n)),outdoors=park||kind==='nature';
  const gym=names.some(n=>GYM.test(n))&&(!OPEN_ROOM.test(name)||GYM.test(name));
  const café=/(?:kávézó|presszó|büfé|cukrászda|lánc & kávé)/iu.test(name);
  const food=/(?:étterem|csárda|pizzéria|lángosozó|büfé)/iu.test(name);
  if((park||gym)&&slot!=='ejszaka'){
    if(park)add('futas','Futok egy kört',40,'🏃');
    if(gym){add('edzes','Súlyzózom',60,'🏋️');add('kardio','Kardiózom',30,'🚴');}
    add('nyujtas','Nyújtok',15,'🤸');
  }
  if(outdoors){
    add('seta','Sétálok',30,'🚶');
    add('fotozas','Tájfotókat készítek',25,'📷');
    if(park){add('pad','Leülök egy padra',15,'🪑');add('rajz','Vázlatot rajzolok',30,'✏️');}
  }
  if(/(?:erdő|hegy|kirándulóhely|kiránduló hely)/iu.test(name)&&slot!=='ejszaka')add('turazas','Túrázom',60,'🥾');
  if(/(?:uszoda|strand|medence|^tó$)/iu.test(name)&&slot!=='ejszaka')add('uszas','Úszom',45,'🏊');
  if(/szauna/iu.test(name))add('szauna','Szaunázom',20,'♨️');
  if(café||hall)add('kave','Iszom egy kávét',15,'☕');
  if(café)add('sutemeny','Eszem egy sütit',20,'🍰');
  if(food)add('eves','Rendelek valamit',40,'🍽️');
  if(/könyvtár|olvasóterem/iu.test(name)){add('olvasas','Olvasok',30,'📖');add('kolcsonzes','Könyvet kölcsönzök',15,'📚');}
  if(kind==='shop')add('bevasarlas','Bevásárolok',30,'🛒');
  if(/campus$/iu.test(name))add('olvasas','Átnézem a jegyzeteimet',30,'📖');
  if(/községháza előtti tér$/iu.test(name)){
    add('hirdetotabla','Megnézem a helyi hirdetéseket',10,'📌');
    add('seta','Körbesétálok a faluközpontban',20,'🚶');
  }
  if(/sportpálya széle$/iu.test(name)){
    add('futas','Futok néhány kört a pálya körül',25,'🏃');
    add('nyujtas','Nyújtok a korlátnál',10,'🤸');
  }
  if(/mozi/iu.test(name))add('mozi','Beülök egy filmre',120,'🎬');
  if(/múzeum|galéria|kiállítás/iu.test(name))add('kiallitas','Megnézem a kiállítást',45,'🖼️');
  if(/templom/iu.test(name))add('csend','Leülök egy kis csendre',15,'🕯️');
  if(/kocsma|\bbár\b|pub/iu.test(name))add('ital','Iszom egy italt',25,'🥤');
  if(homeHere&&/konyha/iu.test(name))add('fozes','Főzök valamit',45,'🍳');
  if(homeHere&&/nappali/iu.test(name)){
    add('film','Filmet nézek',100,'📺');
    add('zene','Zenét hallgatok',20,'🎧');
    add('rejtveny','Rejtvényt fejtek',25,'🧩');
  }
  return activities;
}

export function publicVisitPlace(chain){
  const here=chain[0];
  if(!playable(here)||chain.some(n=>kindOf(n)==='home'||kindOf(n)==='vehicle')||RESTRICTED.test(nameOf(here)))return false;
  if(isPassage(here))return /^(utca|street)$/iu.test(nameOf(here));
  if(['nature','leisure','shop','public'].includes(kindOf(here)))return true;
  if(CLINIC.test(nameOf(here))&&kindOf(here)==='work'&&!chain.slice(1).some(n=>CLINIC.test(nameOf(n))))return true;
  return chain.slice(1).some(n=>PARK.test(nameOf(n))||
    (OPEN_ROOM.test(nameOf(here))&&(['work','nature','leisure','shop','public'].includes(kindOf(n))||CLINIC.test(nameOf(n)))));
}

// The Creator form uses local wall time. Reject dates the system normalizes,
// including invalid calendar dates and missing wall times during a clock change.
function localInstant(value){
  if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value))return NaN;
  const [y,m,d,h,i]=value.split(/[-T:]/).map(Number),at=new Date(value);
  return at.getFullYear()===y&&at.getMonth()+1===m&&at.getDate()===d&&at.getHours()===h&&at.getMinutes()===i?at.getTime():NaN;
}

export function encounterBeat(previous,random){
  // Familiarity increases the chance of an opening. This records an observation, never attraction.
  if(previous===0)return random()<0.2?'stop':'glimpse';
  if(previous===1)return random()<0.4?'stop':'recognition';
  return random()<0.72?'stop':'recognition';
}

export function installSoloActivities({one,all,run,transaction,fail}){
  const visits=()=>all('SELECT id,character_id,location_id,starts_at,ends_at,reason FROM play_occasional_visits ORDER BY starts_at,id')
    .map(v=>({...v,starts_at:localValue(new Date(v.starts_at)),ends_at:localValue(new Date(v.ends_at))}));
  function saveVisit(body,{characters,places}){
    return transaction(()=>{
      if(body&&Object.hasOwn(body,'remove_id')){
        if(typeof body.remove_id!=='string'||!run('DELETE FROM play_occasional_visits WHERE id=?',body.remove_id).changes)
          throw fail('Az alkalmi látogatás már nem található.',404);
      }else{
        if(!characters.some(c=>c.id===body?.character_id)||!places.some(p=>p.id===body?.location_id))
          throw fail('Válassz szereplőt és nyilvános helyszínt.',400);
        const start=localInstant(body.starts_at),end=localInstant(body.ends_at);
        if(!Number.isFinite(start)||!Number.isFinite(end)||end<=start||end-start>24*60*MINUTE)
          throw fail('Adj meg érvényes kezdést és befejezést, legfeljebb 24 órás időtartammal.',400);
        if(typeof (body.reason??'')!=='string'||(body.reason??'').length>200)
          throw fail('Az indoklás legfeljebb 200 karakterből állhat.',400);
        const startsAt=new Date(start).toISOString(),endsAt=new Date(end).toISOString();
        if(one('SELECT 1 FROM play_occasional_visits WHERE character_id=? AND starts_at<? AND ends_at>?',body.character_id,endsAt,startsAt))
          throw fail('A szereplőnek már van alkalmi látogatása ebben az időszakban.',409);
        run('INSERT INTO play_occasional_visits VALUES(?,?,?,?,?,?)',randomUUID(),body.character_id,body.location_id,startsAt,endsAt,(body.reason||'').trim());
      }
      return {visits:visits(),characters,places};
    });
  }
  const planned=(from,to=from)=>all(
    'SELECT * FROM play_occasional_visits WHERE starts_at<=? AND ends_at>? ORDER BY starts_at,id',to.toISOString(),from.toISOString())
    .map(v=>({...v,kind:'occasional_visit',start:Date.parse(v.starts_at),end:Date.parse(v.ends_at)}));
  function active(at){
    const plannedHere=planned(at);
    const generated=all(`SELECT id,encounter_character_id character_id,location_id,activity_id,minutes FROM play_solo_actions
      WHERE rewound_at IS NULL AND finished_at<=? AND passerby_until>? ORDER BY finished_at,id`,at.toISOString(),at.toISOString())
      .map(v=>({...v,kind:'passerby'}));
    return new Map([...generated,...plannedHere].map(v=>[v.character_id,v]));
  }
  const receipt=id=>one('SELECT * FROM play_solo_actions WHERE id=?',id);
  const recentEncounters=since=>all(`SELECT finished_at,encounter_character_id,location_id,activity_id,roll_day,encounter_kind
    FROM play_solo_actions WHERE finished_at>=? AND rewound_at IS NULL AND encounter_character_id IS NOT NULL ORDER BY finished_at DESC`,since);
  const recentRolls=(town,since)=>all(`SELECT encounter_character_id FROM play_solo_actions
    WHERE random_town_id=? AND finished_at>=? AND rewound_at IS NULL ORDER BY finished_at DESC LIMIT 3`,town,since);
  const hasRolled=(town,day,slot)=>!!one(`SELECT 1 FROM play_solo_actions
    WHERE random_town_id=? AND roll_day=? AND roll_slot=? AND rewound_at IS NULL LIMIT 1`,town,day,slot);
  function record(row){
    run(`INSERT INTO play_solo_actions(id,location_id,activity_id,activity_label,minutes,completed_minutes,
      finished_at,encounter_character_id,passerby_until,random_town_id,roll_day,roll_slot,encounter_kind)
      VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)`,row.id,row.location_id,row.activity_id,row.activity_label,row.minutes,row.completed_minutes,
    row.finished_at,row.encounter_character_id,row.passerby_until,row.random_town_id,row.roll_day,row.roll_slot,row.encounter_kind);
    return row;
  }
  return {visits,saveVisit,planned,active,receipt,hasRolled,recentEncounters,recentRolls,record};
}

function localValue(at){
  const two=n=>String(n).padStart(2,'0');
  return `${at.getFullYear()}-${two(at.getMonth()+1)}-${two(at.getDate())}T${two(at.getHours())}:${two(at.getMinutes())}`;
}
