import {draw,scale01} from '../wants.mjs';
import {scale,tastes} from '../intimate-portrait.mjs';
import {playIntimacyText} from './intimacy-profile.mjs';

// A cue can change the relative weight of a gesture. A hobby is not a prop,
// a conditional is not an event and an absent trait is not a preference.
const patterns={
  play:/játék|tréf|humor|csipkel|vicc|ugrat|nevet|verseng|kihív|mosoly/iu,
  slow:/kivár|csend|halk|lass|türel|óvatos|szótlan|hallgat|ráér|nyugodt/iu,
  hold:/ölel|búj|gyengéd|simogat|melegség|biztonság|bizalom|gondoskod/iu,
  follow:/figyel|meghallgat|végighallgat|észrevesz|visszaad|válaszol|kíváncsi|együtt/iu,
  lead:/határozott|vezet|irányít|kezdeményez|egyenes|kimond|nyílt|elsőként|vállal/iu,
  touch:/érint|tenyer|tenyér|vállá|kezé|kézfej|ujj|közel|hozzáér/iu,
  kiss:/csók|megcsókol|ajká/iu
};
const traits={play:'sarcasm',slow:'security',hold:'attachment',follow:'attentiveness',lead:'autonomy',touch:'expressiveness',kiss:'reward'};

// Keep independent dimensions. Offering or receiving a gesture says nothing
// about who leads. Physical role, body measurements and aftercare are not
// evidence for the current pace. The original text stays with the actor.
const preference=/ (?:szeret|szereti|szeretek|szeretem|élvezi|kedveli|kedvel|imádja|imád|szívesen|kedvence|inkább|preferálja|előnyben részesíti) /u;
const negated=/ (?:nem|ne|sem|se|soha|nincs|ellene|kerül\p{L}*|utál\p{L}*|tilt\p{L}*|tilos|elutasít\p{L}*) /u;
const uncertain=/ (?:ha|csak akkor|esetleg|talán|néha|lehet|lenne|szeretne|szeretné|szeretnék|majd|feltételes|valószínűleg|bizonytalan|ismeretlen|fantázi\p{L}*|elképzel\p{L}*|álmod\p{L}*|kipróbál\p{L}*) /u;
const otherSubject=/ (?:partnere|másik|másik fél|palor) (?:szeret\p{L}*|kedvel\p{L}*|élvezi|választja|szívesen) /u;
const otherLeads=/ (?:másik|partner|partnere|palor) (?:fél )?(?:vezet|vezeti|irányít|irányítja|kezdeményez|diktálja) /u;
const handsOver=/ (?:átengedi az irányítást|bízza az irányítást|hagyja magát vezetni|átadja a vezetést) /u;
const takesLead=/ (?:ő|maga|általában|gyakran|rendszerint) (?:irányít|vezet|kezdeményez|diktálja a tempót) /u;
const tempo=/ (?:\p{L}*tempó\p{L}*|ritmus\p{L}*|ütem\p{L}*) /u;
const slow=/ (?:lass\p{L}*|komótos\p{L}*|ráérős\p{L}*|(?:nyugodt|kényelmes) tempó\p{L}*|tempó(?:ja)? (?:nyugodt|kényelmes)) /u;
const brisk=/ (?:gyors\p{L}*|lendületes\p{L}*|pörgős\p{L}*|feszes tempó\p{L}*) /u;
const styleLabel=/^(?:stílus|kezdeményezés|irányítás|hogyan szereti|preferenciák)\s*:/u;
// An alternative elsewhere in a list need not make a separate pace label
// ambiguous. Never extract a single option from a list of possible speeds.
function separatePace(raw){
  const sections=raw.split(',').map(t=>t.replace(/:/gu,' ').replace(/\s+/gu,' ').trim());
  const part=sections.find(t=>/^(?:a )?(?:tempó(?:ja)? \p{L}+|\p{L}+ tempóban)$/u.test(t));
  if(!part||sections.some(t=>t!==part&&/tempó|ritmus|lass|gyors|közepes|nyugodt|kényelmes|komótos|lendületes|pörgős|ráérős/u.test(t)))return '';
  return ' '+part+' ';
}

export function personalPreferences(text){
  const signals=new Set();
  for(const part of text.normalize('NFC').toLowerCase().split(/[;.!\n\r]|(?<=\?)|,\s*(?=utána )/u)){
    const raw=part.trim();
    if(!raw||/[?"„“”«»]/u.test(raw))continue;
    let s=' '+raw.replace(/[^\p{L}]+/gu,' ').trim()+' ';
    // “Szereti, ha …” expresses a preference. A standalone condition does not.
    if(negated.test(s)||otherSubject.test(s)||uncertain.test(s.replace(/ (?:szereti|kedveli|élvezi|imádja) ha /gu,' '))||
      / (?:utána|lecsengés\p{L}*|együttlét után|méret\p{L}*|cm|centi\p{L}*|merevedés\p{L}*|kerület\p{L}*) /u.test(s))continue;
    if(s.includes(' vagy '))s=separatePace(raw);
    if(!s)continue;
    const yields=handsOver.test(s);
    const likes=preference.test(s)||styleLabel.test(raw)||yields||takesLead.test(s);
    if(!likes&&!tempo.test(s))continue;
    if(slow.test(s))signals.add('slow');
    if(brisk.test(s))signals.add('brisk');
    if(/ (?:gyengéd\p{L}*|gyöngéd\p{L}*|lágy\p{L}*|finoman|kíméletes\p{L}*) /u.test(s))signals.add('gentle');
    if(/ (?:határozott\p{L}*|erőteljes\p{L}*|keményen|keményebb\p{L}*|kemény) /u.test(s))signals.add('firm');
    if(!likes)continue;
    if(yields||otherLeads.test(s))signals.add('follow');
    else{
      if(/ (?:követni|követi|irányítják|vezetik|átengedni az irányítást) /u.test(s))signals.add('follow');
      if(/ (?:vezet|vezetni|vezeti|irányít|irányítani|irányítja|kezdeményez|kezdeményezni|dominálni|diktálja a tempót) /u.test(s))signals.add('lead');
    }
    if(/ (?:adni|kényeztetni) /u.test(s))signals.add('give');
    if(/ (?:kapni|fogadni|kényeztetik) /u.test(s))signals.add('receive');
    if(/ (?:játékos\p{L}*|csipkelő\p{L}*|tréfál\p{L}*) /u.test(s))signals.add('play');
    if(/ (?:érint\p{L}*|simogat\p{L}*) /u.test(s))signals.add('touch');
    if(/ (?:meg)?csók\p{L}* /u.test(s))signals.add('kiss');
    if(/ (?:ölel\p{L}*|összebúj\p{L}*) /u.test(s))signals.add('hold');
  }
  const preferences={},boost={};
  for(const [key,a,b] of [['pace','slow','brisk'],['manner','gentle','firm'],['direction','lead','follow'],['exchange','give','receive']]){
    if(signals.has(a)!==signals.has(b))preferences[key]=signals.has(a)?a:b;
    else if(key==='exchange'&&signals.has(a))preferences[key]='both';
  }
  // A repeated word has the same influence as a single clear statement.
  for(const key of ['play','touch','kiss','hold'])if(signals.has(key))boost[key]=.32;
  if(preferences.pace)boost.slow=preferences.pace==='slow' ? .38 : -.22;
  if(preferences.manner==='gentle')boost.hold=.32;
  if(preferences.direction)boost[preferences.direction]=.38;
  return {preferences,boost};
}

export function intimateStyle(profile){
  const read=k=>String(profile?.values?.[k]?.value||'').trim();
  const spark=read('desire_spark');
  const material=[spark,read('intimacy'),read('palor_attachment'),read('play_voice')].map(t=>t.split(/[.!?;\n]/u)
    .filter(s=>!/(?:^|\s)(?:nem|ne|soha|kerüli|tilos|utálja)(?:\s|$)/iu.test(s)).join(' '));
  const {preferences,boost}=personalPreferences(playIntimacyText(profile));
  const weight={};
  const interest=tastes(profile);
  const shape={lead:scale(profile,'dominance')*.24+scale(profile,'sexual_initiative')*.14,
    follow:-scale(profile,'dominance')*.2,hold:scale(profile,'intimate_attachment')*.18,
    play:scale(profile,'experimentation')*.2,slow:-scale(profile,'arousal_speed')*.15};
  const gestures={kiss:'csók',hold:'ölelés',touch:'simogatás',slow:'lassú tempó',play:'játékosság'};
  for(const [key,re] of Object.entries(patterns)){
    const evidence=material.reduce((n,t,i)=>n+(re.test(t)?[.42,.38,.23,.17][i]:0),0);
    const taste=interest.preferred.find(t=>t.tag===gestures[key]&&t.source==='manual');
    const extra=taste&&taste.direction!=='látni'?(taste.weight-2)*.13:0;
    weight[key]=interest.limits.has(gestures[key])?0:Math.max(0,Math.min(1,evidence+.55*(scale01(profile,traits[key])??.5)+(boost[key]||0)+(shape[key]||0)+extra));
  }
  const ranked=Object.keys(weight).filter(key=>weight[key]>.41)
    .sort((a,b)=>weight[b]-weight[a]||draw(spark+a)-draw(spark+b));
  return {weight,ranked,authored:!!spark,preferences};
}

// Only shape an already eligible, private invitation. Timing, ownership,
// deferred requests and prior shared preferences stay with desireExchange.
export function personalStep(profile,previous,returning=false){
  if(previous==='privacy')return previous;
  const {authored,ranked}=intimateStyle(profile);
  if(!authored||!ranked.length)return previous;
  return ranked[returning&&ranked.length>1?1:0];
}

// Explore the emotional meaning of a gesture without deciding what either
// man feels. These are habits, never a current role or a new boundary.
export function responseStyle(profile,{slow,opening}){
  const clauses=playIntimacyText(profile).toLowerCase().split(/[.!\n;]/u)
    .map(s=>' '+s.trim().replace(/,\s*/gu,' ')+' ').filter(s=>!/[?„”"]|^\s*utána /u.test(s)&&!negated.test(s)&&!otherSubject.test(s));
  if(clauses.some(s=>/ritmus\p{L}* .*reakciójához igazít|partner\p{L}* (?:jelzéseit|reakcióit) figyel/u.test(s)))
    return slow?'A jelzésére azonnal hangolódj rá. A saját arcodon vagy lélegzeteden is látsszon a változás.':
      'A másik egy mostani, látható jelzésére hangolódsz. Éreztesd, téged mi vonz ebben a kölcsönös figyelemben.';
  if(clauses.some(s=>/\b(?:akarja|szereti|kedveli) .*?(?:ő diktálja|kézben tartani)|ő szabja meg a (?:ritmust|tempót)/u.test(s)&&!otherLeads.test(s)))
    return slow?'A kért lassítást betartva mutasd meg, mennyi önuralmat vagy játékot találsz a kivárásban.':
      'Éreztesd, mit élvezel abban, ha te szabhatod meg a ritmust. A vezetést csak akkor vedd át, ha rád bízták.';
  if(clauses.some(s=>/ha megbízik .*átadja|bizalommal .*átengedi/u.test(s)))
    return opening?'A bizalom számodra kérdés. A közelségben mennyit engedsz most látszani magadból?':
      'Egy apró gesztusból érződjön, mennyire engedsz közel magadhoz valakit ebben a pillanatban.';
  return '';
}
