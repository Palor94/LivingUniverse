import {clip} from '../world-common.mjs';

// Play and NPC intentions share this projection. The catalogue, approvals and visual identity
// keep their original, independent records. Symbols stay out of JSON exports.
const direct=Symbol('current intimate profile');
export const hasDirectIntimacy=profile=>profile?.[direct]===true;
export function playIntimacyText(profile){
  const structured=Object.hasOwn(profile?.values||{},'sexuality');
  const value=structured&&!hasDirectIntimacy(profile)?profile.values.sexuality?.value:profile?.legacy?.sexuality;
  return typeof value==='string'?value.trim():'';
}

// The owner's December interviews have short self-descriptions followed by
// a body description, likes, pace and aftercare. Read only the current,
// attributed text. Never assign roles from acts, a partner, or an orientation.
const interviewRole=/^(?:(?:szexuális )?szerep(?:e)?\s*:\s*)?(?:(?:inkább|agresszív|domináns|kontrollált|általában|főleg|többnyire|tipikus)[, ]+)*(aktív|passzív|top|bottom|vers(?:atil(?:is)?)?|verzatil(?:is)?|váltós)(?=$|[, .(])/iu;
// In a qualified label, openness to another role softens the preference.
// Quoted modifiers and a negated speed qualify the style, not the role.
const alsoOpen=/,\s*(?:de )?(?:az? )?(?:(?:aktív|passzív|top|bottom)(?: szerep)?(?:ra|re)) is nyitott\.?$/iu;
export function interviewTraits(profile){
  if(!hasDirectIntimacy(profile))return {};
  const text=playIntimacyText(profile);
  const clauses=text.split(/(?<!\bkb\.)(?<=[.!?])\s+|[;\n]+/iu).map(s=>s.trim()).filter(Boolean);
  const traits={},roles=new Set();
  for(const s of clauses){
    if(/^(?:farka|pénisze|szereti|tempója|segge|utána)\b/iu.test(s))break;
    const label=s.replace(alsoOpen,'').replace(/,\s*nem \p{L}+ tempó(?:val|ban)\.?$/iu,'')
      .replace(/,\s*„\p{L}+” (?=(?:top|bottom)\.?$)/iu,', ');
    const m=interviewRole.exec(label);
    if(!m||/[?„”"]|partner|másik|Palor|szeret|sport|talán|bizonytalan|(?:^|\s)(?:nem|ha|vagy)(?!\p{L})/iu.test(label))continue;
    const role=m[1].toLowerCase();
    if(!/^(?:$|[.,(]|\s+(?:\(|szerep|top\b|bottom\b|inkább\b|de\b))/iu.test(label.slice(m[0].length)))continue;
    traits.roleText=s;
    if(/^(?:ver|vált)/u.test(role))roles.add('váltós');
    else if(/^(?:aktív|top)$/u.test(role)&&!/(?:passzív|bottom|vers|verz)/iu.test(label))roles.add('aktív');
    else if(/^(?:passzív|bottom)$/u.test(role)&&!/(?:aktív|\btop|vers|verz)/iu.test(label))roles.add('passzív');
    if(/inkább|általában|többnyire|főleg|néha/iu.test(s)||alsoOpen.test(s))traits.flexible=true;
  }
  if(roles.size===1)traits.sexual_role=[...roles][0];
  else delete traits.roleText;
  // Keep the actual wording and units. A hair description elsewhere on the
  // body says nothing about grooming here. A general taste is not a fetish.
  const size=clauses.filter(s=>s.length<=200&&/^(?:Farka|Pénisze|Mérete)\b/iu.test(s)&&ownMeasurement(s));
  if(size.length===1)traits.penis_size=size[0];
  const hair=clauses.filter(s=>s.length<=180&&/(?:fan|szemérem|ágyék)szőr/iu.test(s)&&!uncertain.test(s)&&!other.test(s)&&!/partner|Palor|másik|kedvel|szeret/iu.test(s));
  if(hair.length===1)traits.pubic_hair=hair[0];
  const fetish=clauses.find(s=>s.length<=300&&/^fétis(?:e|ei|ek)?\s*:/iu.test(s)&&
    !/[?„”"]|(?:^|\s)(?:nem|soha|talán|bizonytalan|ismeretlen)(?!\p{L})/iu.test(s)&&!other.test(s));
  if(fetish){
    traits.fetishText=fetish;
    traits.fetishes=fetish.replace(/^[^:]+:\s*/u,'').replace(/\.$/u,'');
  }
  traits.taste=clauses.find(s=>s.length<=240&&/^(?:szereti|élvezi|kedveli|izgatja|imádja)\b/iu.test(s)&&
    !/[?„”"]|szőr|\d|Palor|szobatárs|(?:^|\s)(?:nem|soha)(?!\p{L})/iu.test(s))||
    clauses.find(s=>/^tempója /iu.test(s)&&s.length<=110&&!uncertain.test(s)&&!measures.test(s));
  return traits;
}

// A long profile may put important details near the end. Preserve the wording,
// units and qualifiers of the relevant clauses instead of estimating numbers.
const measures=/\d\s*(?:cm|centiméter|centi)(?!\p{L})/iu;
const later=/^(?:utána|lecsengéskor|(?:az )?együttlét után)(?:\s|[:,])/iu;
const parts=text=>text.split(/(?<!\bkb\.)(?<=[.!?])\s+|[;\n]+|,\s*(?=utána )/iu).map(s=>s.trim()).filter(Boolean);
const uncertain=/[?„”"]|(?:^|\s)(?:nem|ne|sem|soha|ha|talán|vagy|néha|esetleg|esetenként|mintha|kerüli|utálja|ismeretlen|feltételez\p{L}*|szeretné\p{L}*|\p{L}+(?:ná|né|na|ne))(?!\p{L})/iu;
const other=/(?:^|\s)(?:partnere|másik(?: fél)?|Palor)\s+(?!mellett|felé|közelében)/iu;
function ownMeasurement(s){
  if(!measures.test(s)||uncertain.test(s)||/magasság|magas\b|testmagas|partner|másik|Palor|szeret|kedvel|vágy|becsült|bizonytalan|valószínű|műfarok|dildó|játékszer|szexjáték|alkar|cipő|combja|bicepsze|dereka|mellkasa/iu.test(s))return false;
  // The interview uses a standalone measurement or names the body part.
  return /^\d{1,2}(?:[.,]\d+)?(?:\s*[-–]\s*\d{1,2}(?:[.,]\d+)?)?\s*(?:cm|centi)/iu.test(s)||
    /(?:^|\s)(?:mérete|pénisz(?:e|ének)?|fark(?:a|ának)|farok|fasza|mereven|keményen|erekcióban)(?!\p{L})/iu.test(s);
}
export function intimacyExcerpt(text){
  if(text.length<=1400)return text;
  const clauses=parts(text);
  const style=/tempó|ritmus|szeret|kezdeményez/iu;
  const excerpt=[clip(text,560)];
  for(const [s,re] of [[clauses.find(ownMeasurement),measures],[clauses.find(s=>later.test(s)),later],[clauses.find(s=>style.test(s)),style]]){
    if(!s)continue;
    const start=Math.max(0,Math.min(s.length-270,s.search(re)-110));
    const fragment=clip(s.slice(start),270);
    if(!excerpt.some(v=>v.includes(fragment.replace(/…$/u,''))))excerpt.push(fragment);
  }
  return excerpt.join(' … ');
}

// A description of what he usually does afterwards is a preference, not
// evidence of what actually happened here. Never infer a place or a journey.
const endings={
  tender:/ölel|búj|simogat|hozzásimul|(?:át)?fogja (?:a )?(?:másikat|partnerét)|(?:magához|mellkasához|mellére|közel(?:ebb)?) húz/iu,
  reflect:/tükröt néz|tükörbe (?:néz|pillant)|nézi magát a tükörben/iu,
  quiet:/csend|csönd|szótlan|hallgat/iu,
  rest:/pihen|elalszik|szundít/iu,
  talk:/beszélget|mesél|társalog/iu,
  humour:/nevet|röhög|viccel|tréfál/iu,
  return:/továbbáll|felöltözik|visszatér|visszamegy|távozik|elindul/iu,
  space:/visszahúzódik|félrehúzódik|egyedül marad/iu
};
function endingOf(profile){
  const found=new Map();
  for(const clause of parts(playIntimacyText(profile))){
    if(!later.test(clause))continue;
    const action=clause.replace(later,'').trim();
    if(uncertain.test(action)||other.test(action))continue;
    const hits=Object.entries(endings).filter(([,re])=>re.test(action));
    for(const [key] of hits)found.set(key,action);
    if(!hits.length&&/(?:^|\s)marad(?:nak)?(?!\p{L})/iu.test(action))found.set('linger',action);
  }
  return found.size===1?[...found][0]:[];
}

export const preferredEnding=profile=>endingOf(profile)[0]??null;
export function endingCue(profile){
  const [kind,action]=endingOf(profile);
  if(!kind||!hasDirectIntimacy(profile))return '';
  if(kind==='reflect')return 'A figyelmed először a saját külsődre terelődik. Ha a jelenetben biztosan van tükör, nézz bele, különben a saját testeden időzzön el a tekinteted. Utána érződjön, mit vált ki belőled a másik pillantása.';
  if(['return','space'].includes(kind))return 'A saját térigényed vagy a visszatérés szándéka érződjön. Ne indíts utazást.';
  return 'Saját szokásod ilyenkor („'+clip(action.replace(/[.!]+$/u,''),140)+'”). A helyzethez illő részét játszd el most a saját nézőpontodból. A másik szándékát, tárgyat vagy helyszínt ne találj ki.';
}

// Only this speaker's current Play field is available here, never the visual
// measurements or creator notes. Bind each unit to its local label so a second
// number (especially a circumference in parentheses) cannot replace length.
const dimensions=/(?<![\d.,–—-])(\d{1,2}(?:[.,]\d+)?)(?:\s*[-–—]\s*(\d{1,2}(?:[.,]\d+)?))?\s*(?:cm|centiméter|centi)(?!\p{L})/giu;
const width=/körfogat|kerület|körméret|átmérő|vastagság/iu;
const resting=/ernyedt|nyugalmi|petyhüdt|lankadt/iu;
const erect=/merev|keményen|erekcióban|felállva/iu;
function ownShape(clauses){
  const lengths=new Map(),curves=new Set();
  let thick=false,widthKnown=false;
  for(const s of clauses.filter(ownMeasurement)){
    const matches=[...s.matchAll(dimensions)];
    let active=false;
    for(const [i,m] of matches.entries()){
      const prev=matches[i-1];
      const before=s.slice(prev?prev.index+prev[0].length:0,m.index);
      const after=s.slice(m.index+m[0].length,matches[i+1]?.index).split(/[,()]/u)[0];
      const label=before.split(/[,()]/u).at(-1)+' '+after;
      const low=Number(m[1].replace(',','.')),high=Number((m[2]||m[1]).replace(',','.'));
      if(!low||high<low||high>50||resting.test(label)||/makk|herezacskó|heréje/iu.test(label))continue;
      if(width.test(label)){
        widthKnown=true;
        if(/körfogat|kerület|körméret/iu.test(label)&&low>=14)thick=true;
        continue;
      }
      if(resting.test(s)&&!erect.test(label))continue;
      lengths.set(low+'-'+high,low);
      active=true;
    }
    if(!active)continue;
    if(/vastag(?!ság)|vaskos/iu.test(s))thick=true;
    if(/ível|görb|hajl/iu.test(s))curves.add(s.match(/felfelé|lefelé|balra|jobbra/iu)?.[0].toLowerCase()||'');
  }
  if(lengths.size!==1)return null;
  // Choreography choices based on the lower end of the stated range. These
  // never grade pleasure, predict the other man's reaction or change a role.
  const [min]=lengths.values();
  const reach=min>=20?'reserve':min>=18?'sweep':min>=16?'close':'short';
  return {reach,thick,widthKnown,curve:curves.size===1?[...curves][0]:null};
}

// A newer short size (including an intentional clear) always wins over a
// measurement from a long Play interview. Do not mix incompatible lengths.
function speakerShape(profile){
  if(Object.hasOwn(profile?.values||{},'penis_size')){
    const size=profile.values.penis_size?.value;
    return typeof size==='string'&&size.trim()?ownShape(parts('Mérete: '+size)):null;
  }
  return hasDirectIntimacy(profile)?ownShape(parts(playIntimacyText(profile))):null;
}

export function hasBodyDetail(profile){return !!speakerShape(profile);}

function motionHabit(clauses){
  const habits=new Set();
  for(const clause of clauses){
    const s=clause.replace(/(?:szereti|kedveli|élvezi),?\s+ha\s+/iu,'').replace(/,?\s+nem kapkod(?:,|\s|$).*/iu,'');
    if(uncertain.test(s)||later.test(s)||/(?:partnere|másik|Palor)\s+(?:szeret|irányít|diktál|dolgozik)/iu.test(s))continue;
    if(/(?:saját |test)?súlyával.{0,42}(?:dolgozik|ránehezedik)|súlyát.{0,24}(?:használja|ráengedi)/iu.test(s)&&!other.test(s))habits.add('weight');
    if(/(?:ritmus|tempó)\p{L}* .*?(?:reakció|jelzés)\p{L}* igazít|partner\p{L}* (?:jelzéseit|reakcióit) figyel/iu.test(s))habits.add('adapt');
    if(/(?:ő|maga) (?:diktálja|szabja meg|irányít)|domináns top/iu.test(s)&&!other.test(s))habits.add('lead');
  }
  if(habits.has('weight'))return 'weight';
  return habits.size===1?[...habits][0]:null;
}

// A scene-specific writing task, never text inserted into the character's reply.
export function motionFocus(profile,slow){
  const shape=speakerShape(profile);
  if(!shape)return '';
  const {reach,curve,thick}=shape;
  if(reach==='reserve')return slow?'A hosszú farkamból mennyit tartok továbbra is kint, hogyan fékezek a jelzésére?':
    'A hosszú farkamnak csak egy részét engedem be. Hol állítom meg és mennyi marad még kívül?';
  if(curve!=null)return slow?'Hogyan tartom meg az ívemhez bevált szöget, amikor a jelzésére rövidebbre váltok?':
    'Hogyan billentem a csípőm a '+(curve?curve+' ':'')+'ívelő'+(thick?', vastag':'')+' farkamhoz, mire figyelek nála?';
  if(thick)return slow?'Hogyan veszem le róla a súlyom és engedem a nyomást, miközben közel maradok?':
    'Hogyan adagolom a vastag farkam nyomását a saját testsúlyommal?';
  return '';
}

export function movementCue(profile,slowing,{faster=false,ongoing=false}={}){
  const shape=speakerShape(profile);
  if(!shape)return '';
  const {reach,thick,widthKnown,curve}=shape;
  const habit=hasDirectIntimacy(profile)?motionHabit(parts(playIntimacyText(profile))):'';
  const angle=curve==null?'':slowing?'Tartsd meg az ívedhez beállított szöget. ':
    'A '+(curve?curve+' ':'')+'ívelő formádat a csípőd szögének finom változásán éreztesd. ';
  const drive=habit==='weight'?(slowing?'Vedd vissza a testsúlyodat a támaszodra':'A saját súlyodat a csípőddel adagold'):
    habit==='adapt'?'A partner tényleges jelzésére reagálj':
    habit==='lead'?(slowing?'Te nyújtsd meg a kivárást':'Te időzítsd a fékezést'):
    thick?'Fokozatosan helyezd át a súlyodat':'Éreztesd, hol fékezed le a csípőd';
  const continuing=ongoing||faster;
  const path=slowing?{
    reserve:'ahogy a hossz miatt kisebb utat jársz be, a kint maradó részt ne told beljebb',
    sweep:'ahogy a hosszú siklást rövid billenésre váltod ugyanott',
    close:'ahogy közel maradva lassabb ringásra váltasz',
    short:'ahogy egészen közelről szinte mozdulatlanul tartod a csípőd'
  }[reach]:{
    reserve:'hogy a hossz érződjön azon, mennyi marad a farkadból kint tartalékban',
    sweep:continuing?'ahogy a hosszabb siklás végén finoman irányt váltasz':
      'ahogy a hosszabb siklást megkezdve finoman billented a csípőd',
    close:continuing?'ahogy közelről, a csípőd gördítésével tartod a mélységet':
      'ahogy közelről, a csípőd gördítésével adagolod a mélységet',
    short:'ahogy egészen közelről röviden billentesz'
  }[reach];
  const pressure=thick||widthKnown?' A '+(thick?'vastagságod':'szélességed')+
    (slowing?' miatt a nyomásnak is adj szünetet.':continuing?' az egyenletes nyomáson érződjön.':
      ' az apránként növekvő nyomáson érződjön.'):'';
  const pace=slowing?'':faster?' Csak az ütemet sűrítsd, a mélységet ne növeld.':
    ongoing?' A már elért mélységen belül maradj.':' Csak addig menj, ameddig most mindketten akarjátok.';
  return angle+drive+', '+path+'.'+pressure+pace;
}

// History contains the snapshot BEFORE each decision. Changes to other fields
// don't invalidate a later text edit. An explicit re-acceptance counts even if
// the accepted text happened to stay identical.
function decidedSince(p,at){
  if(p.proposals?.some(r=>r.status==='accepted'&&r.decided_at>=at&&Object.hasOwn(r.accepted_values||{},'sexuality')))return true;
  let next=p.values?.sexuality;
  for(let i=(p.history?.length||0)-1;i>=0;i--){
    const h=p.history[i],prior=h.values?.sexuality;
    if(h.at>=at&&h.actor!=='profile-growth'&&
       (JSON.stringify(prior)!==JSON.stringify(next)||h.manual&&p.manual?.sexuality===h.version+1))return true;
    next=prior;
  }
  return false;
}

// The owner designated the edits starting with the 19 December 2026 batch.
// The MCP ledger records the authorization, not a verified provider name.
const batchStart='2026-12-18T23:00:00.000Z'; // local midnight in Budapest
export function playProfileReader(db,ghostProfiles){
  if(!db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='mcp_changes'").get())
    return cid=>ghostProfiles.get(cid);
  const revision=db.prepare('SELECT total_changes() AS writes, data_version AS external FROM pragma_data_version');
  const edits=db.prepare(`SELECT applied_at, json_extract(payload_json,'$.character_id') AS cid,
      json_extract(payload_json,'$.after.sexuality') AS text
    FROM mcp_changes
    WHERE operation='character_update' AND status='applied' AND applied_at>=?
      AND json_valid(payload_json) AND json_valid(result_json)
      AND json_extract(result_json,'$.authorization')='trusted_local_configuration'
      AND json_type(payload_json,'$.after.sexuality')='text'
      AND json_extract(payload_json,'$.before.sexuality') IS NOT json_extract(payload_json,'$.after.sexuality')
    ORDER BY applied_at, rowid`);
  let last,latest;
  return cid=>{
    const profile=ghostProfiles.get(cid);
    if(!profile||typeof profile.legacy?.sexuality!=='string')return profile;
    // One ledger read for the whole cast, including writes from another connection.
    const version=revision.get();
    if(!last||last.writes!==version.writes||last.external!==version.external){
      latest=new Map(edits.all(batchStart).map(row=>[row.cid,row]));
      last=version;
    }
    const row=latest.get(cid);
    if(!row||row.text!==profile.legacy.sexuality||!Number.isFinite(Date.parse(row.applied_at))||
       decidedSince(profile,row.applied_at))return profile;
    return {...profile,[direct]:true};
  };
}
