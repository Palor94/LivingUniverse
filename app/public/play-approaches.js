import {boundary} from './play-reply-options.js';

const key=text=>text.toLocaleLowerCase('hu').normalize('NFD').replace(/\p{M}/gu,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const kinds=['humor','honest','gesture'];

// Each row answers one cue. The same texts identify an edited or typed choice
// without asking the UI to preserve an invisible marker in the draft.
const replies={
  coffee:['A kávé csak ürügy, ugye?', 'Igen, jó veled lenni.', '*Rád mosolygok.* Jöhet.'],
  drinks:['A kávé nyert, de a tea becsülettel küzdött.', 'Most a tea esne jobban.', '*Bólintok.* Kávét kérek, köszönöm.'],
  coffeeStyle:['Olyan erősen, hogy a kiskanál is vigyázzba álljon.', 'Most egy kis tejjel esne jól.', '*Elmosolyodom.* Feketén kérem.'],
  tea:['A tea jól hangzik. A társaság még jobban.', 'Szívesen teáznék veled.', '*Bólintok.* Köszönöm.'],
  walk:['Egy sétára igen. A maratonról még tárgyaljunk.', 'Szívesen sétálnék veled egyet.', '*Rád kacsintok.* Benne vagyok.'],
  meeting:['Egy pillanat, eljátszom, hogy gondolkodom.', 'Örülnék, ha újra látnálak.', '*Elmosolyodom.* Jól hangzik.'],
  greeting:['Szia! Eddig hibátlanul megy a társalgás.', 'Szia, örülök, hogy látlak.', '*Intek.* Szia!'],
  reunion:['Na, ezt most pont én akartam mondani.', 'Én is örülök neked.', '*Rád mosolygok.* De jó látni!'],
  day:['A rövid változatot mondjam, vagy jöhet a rendezői változat?', 'Most jólesik, hogy megkérdezted.', '*Veszek egy nagy levegőt.* Egész jól.'],
  gettingToKnow:['Csak ne legyen belőle állásinterjú!', 'Igen, kíváncsi vagyok rád.', '*Bólintok.* Szívesen.'],
  attraction:['Ennyire rosszul titkolom?', 'Igen, tetszel nekem.', '*A szemedbe nézek.* Igen.'],
  compliment:['Na, ennyit a szerénységemről.', 'Jólesik ezt pont tőled hallani.', '*Elmosolyodom.* Köszönöm.'],
  company:['Még a végén elbízom magam.', 'Én is jól érzem magam veled.', '*Rád nézek és elmosolyodom.* Én is.'],
  thoughts:['Épp azon gondolkodom, mennyit áruljak el.', 'Most éppen te jársz a fejemben.', '*Egy pillanatra lesütöm a szemem.* Te.'],
  smile:['Na, ez a mosoly ragadós.', 'Tetszik a mosolyod.', '*Visszamosolygok rád.*'],
  story:['A rövid változattal kezdem. Elvileg.', 'Szívesen mesélek magamról.', '*Elgondolkodom egy pillanatra.* Már tudom is, mivel kezdjem.'],
  tease:['Ezt gyakoroltad, vagy csak nekem jár?', 'Tetszik, hogy ilyen nyílt vagy velem.', '*Felhúzom a szemöldököm, és rád mosolygok.*'],
  spark:['Most próbáljak meg komoly képet vágni?', 'Jólesik, hogy ennyire figyelsz rám.', '*Egy kicsit tovább tartom a tekinteted.*'],
  flirt:['Mindig ilyen könnyen hozol zavarba másokat?', 'Bevallom, most elég nehéz másra figyelnem.', '*Rád kacsintok.* Most te jössz.'],
  interest:['Egy ilyen kérdésért cserébe én is kérdezhetek egy merészet?', 'Tetszik, hogy kíváncsi vagy rám.', '*Elmosolyodom, és egy pillanatra lesütöm a szemem.*'],
  grin:['Erről a mosolyról még beszélnünk kell.', 'Örülök, hogy látlak így mosolyogni.', '*Önkéntelenül én is elmosolyodom.*'],
  gaze:['Na, ki pislog előbb?', 'Most legszívesebben csak néznélek.', '*Állom a tekinteted.*'],
  listening:['Ezt a részt még vissza fogom idézni neked.', 'Kíváncsi vagyok, te hogyan látod ezt az egészet.', '*Bólintok, hogy figyelek.*'],
  shared:['Ha így folytatjuk, észre sem veszem, hogy elment az idő.', 'Jólesik, hogy erről tudunk beszélni.', '*Feléd fordulok.* Mesélj még.']
};

const tones=new Map();
for(const row of Object.values(replies))row.forEach((text,i)=>tones.set(key(text),kinds[i]));

export function choiceKind(text){
  if(typeof text!=='string'||!text.trim())return null;
  const s=key(text);
  if(boundary({text}))return 'pause';
  const exact=tones.get(s);
  if(exact&&(!text.includes('?')||exact==='humor'))return exact;
  // Read only first-person actions. A narrated reaction by the other person
  // or a quoted line must not turn into Palor making the same move.
  const acts=[...text.matchAll(/\*([^*]+)\*/gu)].map(m=>key(m[1]));
  if(acts.some(a=>/\b(?:viccelek|ugratlak|visszavagok|trefalkozom|poenkodom|evodom)\b/u.test(a)))return 'humor';
  if(acts.some(a=>!/\b(?:nem|o|palor|mondja|kerdezi)\b/u.test(a)&&/\b(?:mosolygok|elmosolyodom|elmosolyodok|visszamosolygok|kacsintok|bologatok|bolintok|elnevetem magam|intek|megolellek|atolellek|megszoritom a kezed|megfogom a kezed|rad nezek|szemedbe nezek|kozelebb (?:lepek|huzodom)|megcsokollak|viszonzom a csokod|feled fordulok)\b/u.test(a)))return 'gesture';
  if(/^(?:csak )?(?:viccelek|vicceltem|ugratlak|ugrattalak|poenkodtam|trefaltam)$|^(?:a |az )?\w+ csak urugy(?: ugye)?$/u.test(s))return 'humor';
  if(text.includes('?'))return null;
  const speech=key(text.replace(/\*[^*]*\*/gu,' '));
  if(!/\b(?:nem|de|mennem kell|azt mondta|szerinte)\b/u.test(speech)&&
    /\b(?:oszinten szolva|bevallom|jol erzem magam veled|jolesik hogy|hianyoztal|orulok hogy (?:itt vagy|latlak|talalkoztunk)|szeretek veled|jo veled (?:lenni|beszelgetni)|odavagyok erted|tetszel nekem|fontos vagy nekem|sokat jelentesz nekem)\b/u.test(speech))return 'honest';
  if(/^(?:lassitsunk|tartsunk|varjunk|alljunk meg|pihenjunk) (?:egy kicsit|egy percet|egy pillanatra|egy kis szunetet)$|^adj egy (?:percet|pillanatot)$|^maradjunk most ennyiben$/u.test(s))return 'pause';
  if(acts.some(a=>/^(?:felhuzom a szemoldokom|nezek rad)$/u.test(a)))return 'gesture';
  if(/^(?:(?:igen|en is|oszinten|bevallom|nagyon|tenyleg|nekem is) )*(?:jo veled(?: lenni| beszelgetni)?|jo itt veled|jol erzem magam veled|tetszel(?: nekem)?|kedvellek|bejossz(?: nekem)?|orulok hogy latlak|kivancsi vagyok rad|jo ezt hallani|zavarban vagyok)$/u.test(s))return 'honest';
  return null;
}

function responseTo(text){
  const words=text.replace(/\*[^*]*\*/gu,' ').trim();
  if(!words)return /^(?:rad mosolygok|elmosolyodom|visszamosolygok|mosolygok)$/u.test(key(text))?replies.smile:null;
  // A later sentence can change the subject. Don't turn a past coffee or
  // someone else's invitation into an active offer.
  const sentence=words.split(/(?<=[.!?…])\s+/u).at(-1);
  const s=key(sentence),question=sentence.includes('?');
  if(/\b(?:mondta|kerdezte|kerdezted|kerdeztem|idezem|szerinte|neki|tegnap|multkor|korabban|megbeszeltuk|ott leszek|ittam|setaltam|nem|sem)\b/u.test(s))return null;
  if(question&&/\bkavet?\b/u.test(s)&&/\bteat?\b/u.test(s)&&s.includes(' vagy '))return replies.drinks;
  if(s.includes(' vagy ')&&/\b(?:kave\w*|seta\w*|teat?)\b/u.test(s))return null;
  if(question&&/\b(?:kavet?|kaved\w*)\b/u.test(s)&&/\b(?:hogy(?:an)? (?:iszod|kered|szereted)|milyen kavet|tejjel|cukorral)\b/u.test(s))return replies.coffeeStyle;
  const invite=/\b(?:meghivhatlak|meghivlak|igyunk|innal|meginnal|megiszunk|iszunk|kersz|johet|hozzak|fozzek|lenne kedved|van kedved|szeretnel|raersz|mit szolnal|mit szolsz|gyere|menjunk|jossz|eljonnel|eljossz|ugorjunk be)\b/u.test(s);
  const coffee=/\b(?:kave|kavet|kavera|kavehoz|kavezni|presszot?)\b/u.test(s);
  if(coffee&&invite||question&&/^(?:na )?(?:egy |meg egy )?(?:kavet?|presszot?)(?: velem)?$/u.test(s)||
    /\b(?:kavezzunk|kavezunk)\b/u.test(s))return replies.coffee;
  if(invite&&/\b(?:teat?|teara|teazni)\b/u.test(s))return replies.tea;
  if(/\b(?:setaljunk|setalnal|setalnek veled|setalunk|jarjunk egyet|megyunk egy kort)\b/u.test(s)||
    invite&&/\b(?:setalni|setara|setahoz|setat)\b/u.test(s)||question&&/^(?:egy |egy kis )?seta$/u.test(s))return replies.walk;
  if(/\b(?:talalkozzunk|talalkoznal velem|randiznal velem|ujra latnalak)\b/u.test(s)||question&&/\b(?:talalkozunk meg|latlak meg|ujra talalkozunk)\b/u.test(s))return replies.meeting;
  if(/\b(?:megismerhetlek|megismernelek|ismerkedjunk|ismerkedni|megismerkedni)\b/u.test(s))return replies.gettingToKnow;
  if(question&&/\b(?:tetszem|bejovok|bejonnek|vonzalak)\b/u.test(s))return replies.attraction;
  if(!question&&/\b(?:tetszel|kedvellek|bejossz|jol nezel ki|helyes vagy|jokepu vagy|szep a mosolyod|szep a szemed|tetszik a mosolyod)\b/u.test(s))return replies.compliment;
  if(!question&&/\b(?:jo veled lenni|jo veled beszelgetni|jol erzem magam veled|szeretek veled lenni)\b/u.test(s))return replies.company;
  if(/\b(?:orulok hogy latlak|jo (?:ujra )?latni|de jo hogy itt vagy)\b/u.test(s))return replies.reunion;
  if(question&&/\b(?:hogy vagy|mi ujsag|mi van veled|milyen (?:volt )?a napod|hogy telt a napod)\b/u.test(s))return replies.day;
  if(question&&/\b(?:mi jar a fejedben|mire gondolsz)\b/u.test(s))return replies.thoughts;
  if(/\b(?:meselj|meselnel|meselsz) (?:valamit )?magadrol\b/u.test(s))return replies.story;
  if(/^(?:szia|szevasz|hello|hali|jo reggelt|jo napot)(?: palor)?$/u.test(s))return replies.greeting;
  return null;
}

const leaving=/\b(?:mennem kell|indulnom kell|indulok|bucsuzom|elkoszonok|viszlat|jo ejt|sietek|sietnem kell|nem erek ra|el kell mennem|rohanok)\b/u;
const sensitive=/\b(?:nem akarlak|ne viccelj|nem viccelek|ez komoly|bocsanat|sajnalom|rossz nap\w*|nehez nap\w*|faradt\w*|kimerult\w*|szomoru\w*|sir\w*|gyasz\w*|meghalt\w*|elvesztettem|megviselt\w*|beteg\w*|hianyolom|felek|megijedtem|faj\w*|nem vagyok jol|duhos\w*|haragszom|zaklatott\w*|egyedul szeretnek|ne haragudj|kivanlak|szeretkez\w*|szex\w*)\b/u;

export function replyApproaches(talk){
  if(!talk||talk.channel&&talk.channel!=='in_person'||talk.status&&talk.status!=='open'||talk.mode&&talk.mode!=='normal'||
    talk.guests?.length||talk.participants?.length>1||talk.leaving||talk.intimate_now||talk.encounter?.game||
    talk.side_game&&talk.side_game.stage!=='start'||!Array.isArray(talk.lines))return [];
  const last=talk.lines.at(-1);
  if(last?.speaker!=='character'||last.pending||last.sex_active||typeof last.text!=='string'||
    last.speaker_id?.startsWith('guest:')||last.speaker_id&&talk.character?.id&&last.speaker_id!==talk.character.id||
    ['kiss','undress','sex','after'].includes(last.beat))return [];
  const visible=talk.lines.filter(l=>typeof l?.text==='string'&&!l.pending&&['character','palor'].includes(l.speaker));
  if(visible.slice(-4).some(boundary)||visible.slice(-2).some(l=>{
    const s=key(l.text);
    return leaving.test(s)||sensitive.test(s);
  }))return [];
  const row=responseTo(last.text);
  const recent=new Set(visible.slice(-8).filter(l=>l.speaker==='palor').map(l=>key(l.text)));
  const candidates=row?[row]:[];
  // The actual turn carries a scene beat and the speaker's response to
  // Palor. Even a free-form line can give a reliable non-verbal cue.
  if(!row&&last.spark>=0){
    const action=key([...last.text.matchAll(/\*([^*]+)\*/gu)].map(m=>m[1]).join(' '));
    const question=last.text.replace(/\*[^*]*\*/gu,'').includes('?');
    if(/\b(?:mosolyog\w*|elmosolyod\w*|vigyorg\w*|visszamosolyog\w*)\b/u.test(action))candidates.push(replies.grin);
    if(/\b(?:szemedbe nez\w*|tartom a tekinteted|egymas szemebe nezunk)\b/u.test(action))candidates.push(replies.gaze);
    if(last.beat==='flirt'){
      const pool=[replies.tease,replies.spark,replies.flirt];
      if(question)candidates.push(replies.interest);
      const start=visible.length%pool.length;
      candidates.push(...pool.slice(start),...pool.slice(0,start));
    }else if(last.beat==='talk'&&last.spark>0&&!question&&last.text.length>30){
      candidates.push(replies.shared,replies.listening);
    }
  }
  const fresh=candidates.find(values=>values.every(text=>!recent.has(key(text))));
  return fresh?fresh.map((text,i)=>({kind:kinds[i],text})):[];
}
