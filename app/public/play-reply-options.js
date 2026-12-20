// Local suggestions for Palor. Only the visible exchange and already offered lines
// are inputs. In particular, group asides, memories and scene notes stay private.
const fold=s=>s.toLocaleLowerCase('hu').normalize('NFD').replace(/\p{M}/gu,'');
const key=s=>fold(s).replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const spoken=s=>s.replace(/\*[^*]*\*/gu,' ').trim();

// A pace stop can come from Palor or from any reply in the current group turn.
// Keep question marks here. "Álljunk meg egy kávéra?" is not a stop command.
export function boundary(line){
  const text=fold(line.text);
  if(/^\*\s*(?:palor megall, es megkerdezi|(?:megallok|megallunk|leallok)[.!… ]*\*)/u.test(text))return true;
  return spoken(text).split(/(?<=[.!?…])/u).some(part=>{
    if(part.includes('?')&&!/,\s*(?:jo|rendben|oke)\?/u.test(part))return false;
    const s=key(part).replace(/\bne (?:hagyd|hagyjatok|hagyjuk) abba\b/gu,'')
      .replace(/\bnem (?:akarom|szeretnem) hogy (?:abbahagyd|megallj|leallj|vege legyen)\b/gu,'')
      .replace(/\bnem (?:akarok|szeretnek) (?:meg )?(?:elmenni|elindulni|bucsuzni|elkoszonni|hazamenni|megallni|leallni)\b/gu,'').trim();
    const short=s.replace(/^(?:(?:kerlek|varj|most mar|most|koszonom|koszi|bocs|inkabb|egyelore|en) )+/u,'');
    return /^(?:nem|ne|meg ne|allj(?:atok)?(?: meg)?|alljunk meg(?: itt)?|stop|eleg(?: volt)?|varj|hagyjuk|lassabban|lassits(?:atok|unk)?)(?: (?:most|kerlek|koszonom|kosz|azonnal|inkabb|jo|rendben|oke))*$/u.test(short)||
      /\b(?:hagyd abba|hagyjatok abba|hagyjuk abba|fejezzuk be|hagyj beken|ne folytasd|ne folytassatok|ne eroltesd|ne kerdezd ujra|megsem|meggondoltam magam|csak beszelgessunk|ez nekem sok|ne erj hozzam|ne gyere kozelebb|ne csokolj|ne fogj meg)\b/u.test(s)||
      /\b(?:ne most|inkabb ne|inkabb nem|most nem|meg ne|nem kerem|nem kerek|nem szeretnem|nem akarom|nem szeretnek|nem akarok|nem tetszel|nem kivanlak|nem jossz be|nincs kedvem|nincs itt az ideje)\b/u.test(s);
  });
}

function opening(group,phone){
  if(phone)return [
    'Szia! Jókor írok?', 'Hogy telik a napod?', 'Van pár perced beszélgetni?',
    'Próbáltam valami szellemes nyitást kitalálni. Szia!', 'Mi volt ma a legjobb része a napodnak?', 'Kíváncsi vagyok rád. Van kedved ismerkedni?'
  ];
  if(group)return [
    'Sziasztok, csatlakozhatok?', 'Miről megy a szó?', '*Intek.* Sziasztok!',
    'Ti honnan ismeritek egymást?', 'Lemaradtam valami jóról?', 'Van kedvetek egy közös programhoz?'
  ];
  return [
    '*Rád mosolygok.* Szia!', 'Van egy perced beszélgetni?', 'Hogy telik a napod?',
    'Most valami nagyon szellemeset kéne mondanom. Szia!', 'Mihez lenne ma kedved?', 'Megakadt rajtad a szemem. Bemutatkozhatok?'
  ];
}

function closeness(s,{group,phone}){
  const hug=/\b(?:olelj|olelhetlek|atolelsz|atolelnel|atolelhetlek|atolelnelek|atolelj|olelesre vagyom)\b/u.test(s);
  const near=/\b(?:gyere kozelebb|bujj hozzam|kozelebb johetek|kozelebb szeretnek|gyere ide hozzam)\b/u.test(s);
  const want=/\b(?:kivanlak|kivansz|vagyom rad|rad vagyom|akarlak|teged akarlak|szeretkeznek veled)\b/u.test(s);
  if(!(hug||near||want))return null;
  if(group||phone)return [
    hug?'Egy ölelés most jólesne.':near?'Jólesne most egy kis közelség.':group?'Én is vágyom a közelségre.':'Én is kívánlak.',
    group?'Szeretném ezt négyszemközt megbeszélni.':'Jólesik ezt olvasni.', 'Nekem ez most egy kicsit gyors.',
    'Szeretem, ha ilyen nyíltan lehet beszélni.', 'Most inkább csak beszélgetnék.'
  ];
  if(hug)return [
    /olelhetlek/u.test(s)?'Igen, ölelj át.':'*Átölellek.*', 'Most egy hosszú ölelésre vágyom.', 'Először csak a kezedet szeretném megfogni.',
    '*Kitárom a karom.*', 'Egy ölelésnél most nem mennék tovább.', 'Még egy kis időt kérek.'
  ];
  if(near)return [
    /johetek/u.test(s)?'Igen, gyere közelebb.':'*Közelebb húzódom.*', 'Szeretnélek átölelni.', 'Most még jó nekem így.',
    '*Rád nézek.* Most már érdekel, mire készülsz.', 'Én szeretném megtenni az első lépést.', 'Lassan, hadd élvezzem ezt a pillanatot.'
  ];
  return [
    'Igen, kívánlak.', 'Szeretnélek megcsókolni.', '*A szemedbe nézek.* Jólesik, hogy kimondtad.',
    'Most én szeretnék kezdeményezni.', 'Mi az, ami ennyire megfogott bennem?', 'Én még maradnék egy ölelésnél.'
  ];
}

function plans(s,{question,group,withYou}){
  if(question&&/\b(?:kavet?|kavez\w*)\b/u.test(s)&&/\bteat?\b/u.test(s)&&s.includes(' vagy '))return [
    'Egy teát kérek.', 'Én a kávéra szavazok.', 'Most egy pohár víz is jólesne.',
    'Attól függ, milyen tea van?', 'Köszönöm, most egyiket sem.'
  ];
  if(question&&/\btalalkoz\w*\b/u.test(s)){
    if(/\b(?:mikor|hanykor|melyik nap|milyen idopont\w*)\b/u.test(s))return [
      group?'Mit szóltok a délutánhoz?':'Mit szólsz a délutánhoz?', 'Én inkább estére gondoltam.', 'Nézzük meg, mikor érünk rá.',
      'Én egy reggeli találkozóra szavazok.', 'Még nem mondanék biztos időpontot.'
    ];
    if(/\b(?:hol|hova|melyik hely\w*)\b/u.test(s))return [
      'Én egy csendes helyet választanék.', group?'Mit szóltok egy sétához?':'Mit szólsz egy sétához?',
      'Egy kávézó jó lenne.', 'Nekem az a fontos, hogy könnyű legyen odajutni.'
    ];
  }
  // Distinguish an invitation from a mention ("Kávét ittam", "Sétáltam egyet").
  const offer=/\b(?:meghivlak|meghivhatlak|van kedved|lenne kedved|eljossz|eljonnel|menjunk|megyunk|jossz|benne vagy)\b/u.test(s);
  const suggest=offer||/\b(?:mit szolnal|mit szolsz|gyere|johet|raersz|raernel|szeretnel|ugorjunk be)\b/u.test(s);
  if(/\b(?:kave\w*|presszo\w*|kapucsino\w*)\b/u.test(s)){
    if(question&&/\b(?:hogy(?:an)? (?:iszod|szereted|kered)|milyen kavet|kedvenc kaved|mivel|tej\w*|cukor\w*)\b/u.test(s))return [
      'Feketén kérem, köszönöm.', 'Egy kis tejjel jólesne.', 'Most inkább valami koffeinmenteset innék.',
      'A cukrot kihagyom.', 'Olyan erőset, hogy a kanál is megálljon benne.', group?'Ti hogy isszátok?':'És te hogy szereted?'
    ];
    if(suggest||/\b(?:igyunk|innal|iszunk|megiszunk|meginnal|iszol|kersz|hozzak|fozzek|kavezzunk|kavezunk)\b/u.test(s)||
      question&&/^(?:egy |meg egy )?(?:kavet?|presszot?|kapucsinot?)(?: velem)?$/u.test(s))return [
      'Igen, egy kávé most jólesne.', 'Én hívlak meg '+(group?'titeket.':'téged.'), group?'Ti hova jártok kávézni?':'Van kedvenc kávézód?',
      'A kávé csak ürügy, ugye?', 'Én inkább teát innék.', 'A kávét kihagyom, de szívesen beszélgetek '+withYou+'.'
    ];
  }
  if(/\b(?:setaljunk|jarjunk egyet|jarunk egyet|megyunk egy kort|setalnal|setalunk|setalnek veled)\b/u.test(s)||
     suggest&&/\bseta\w*/u.test(s)||question&&/^(?:egy |kis |egy kis )?seta(?: velem)?$/u.test(s))return [
    'Szívesen sétálok '+withYou+'.', 'Merre induljunk?', 'Nekem most egy rövid kör férne bele.',
    'Egy sétára igen, túrára már alkudoznék.', 'Útközben mesélek, cserébe kérek egy jó sztorit.', 'Én most inkább kihagynám a sétát.'
  ];
  if(/\b(?:talalkozzunk|talalkoznek veled|raersz|raernel|randiznal|randizzunk|meghivnal)\b/u.test(s)||
     question&&/\b(?:talalkozunk|talalkozo|randi|jo neked)\b/u.test(s))return [
    'Igen, szívesen.', group?'Milyen időpontra gondoltatok?':'Milyen időpontra gondoltál?', 'Még nem ígérem biztosra.',
    'Egy rövid találkozóhoz lenne kedvem.', group?'Mi a tervetek?':'Ezt most randinak szánod?', 'Most inkább kihagynám.'
  ];
  if(offer)return [
    'Igen, benne vagyok.', group?'Meséljetek még a tervről!':'Hogy képzelted?', 'Kérek egy kis gondolkodási időt.',
    'Hadd tegyek egy ellenajánlatot.', 'Most ezt inkább kihagynám.'
  ];
  return null;
}

// When the exchange has no more specific invitation or question, vary the
// continuation with the current scene. Keep spoken words and actions separate
// and leave the other person's response and position for the next turn.
function sceneOptions(last,{group,phone,turnNumber}){
  if(phone)return null;
  const first=turnNumber%3;
  const mix=sets=>sets.flatMap((_,i)=>sets[(i+first)%sets.length]);
  if(last.beat==='after')return [
    'Jó lenne még egy kicsit így maradni.', '*Kifújom a levegőt.* Kérek egy percet.', 'Hozzak egy kis vizet?',
    group?'Jó volt veletek.':'Szeretném hallani, neked milyen volt.', 'Most jólesne egy kis csend.'
  ];
  if(last.beat==='sex'||last.sex_active===true)return mix([
    ['Pont így jó. Maradjunk ennél a tempónál.', '*Lehunyom a szemem egy pillanatra.*', 'Most én szeretném diktálni a tempót.'],
    ['Lassabban. Szeretném kiélvezni.', group?'Hadd szusszanjak egyet.':'*A szemedbe nézek.* Ne hagyd abba.', 'Most egy csókra vágyom.'],
    ['Ez az, így folytassuk.', 'Egy pillanatra álljunk meg.', group?'Most hadd vezessek én.':'Jó hallani a hangod. Beszélj még hozzám.']
  ]);
  if(last.beat==='undress')return [
    'Ezt a részt nem sietném el.', group?'Kicsit zavarban vagyok előttetek.':'Szeretem, ahogy rám nézel.', '*Veszek egy mély levegőt.*',
    'Most rajtam a sor.', 'Egy pillanatra maradjunk így.'
  ];
  if(last.beat==='kiss')return [
    group?'Egy csók nekem kevés.':'*Viszonzom a csókod.*', 'Ebből kérek még egyet.', 'Most csak ölelj át.',
    '*Elmosolyodom.* Na, hol is tartottunk?', 'Egy pillanatra hadd kapjak levegőt.'
  ];
  if(last.beat==='flirt')return mix([
    [group?'Kezdem élvezni ezt a társaságot.':'Jól áll neked ez a magabiztosság.', '*Elmosolyodom.* Ezt most bóknak veszem.', group?'Én is elárulok valamit. Kicsit izgulok.':'Én meg azon gondolkozom, milyen lenne veled kettesben egy egész este.'],
    [group?'Ti mindig így flörtöltök?':'Ha így folytatod, még a végén megcsókollak.', '*Felhúzom a szemöldököm.* Ez kihívás?', group?'Most komolyan, honnan ismeritek egymást?':'Mennyit gondoltál ebből komolyan?'],
    [group?'Jó veletek. Maradjunk még együtt.':'Bevallom, egyre jobban tetszel.', '*Elnevetem magam.* Na, erre nem számítottam.', group?'Játsszunk egy kört. Mindenki mondjon egy titkot.':'Mesélj valamit, amit elsőre nem néznék ki belőled.']
  ]);
  return null;
}

function alternatives(last,{group,phone,stopped,leaving,turnNumber}){
  if(stopped)return [
    'Rendben, ennyiben hagyom.', 'Tartsunk egy kis szünetet.', 'Beszéljünk inkább másról.',
    phone?'Akkor most elköszönök.':'*Egy kicsit csendben maradok.*', 'Köszönöm, hogy ezt tisztáztuk.'
  ];
  if(!last)return opening(group,phone);
  const words=spoken(last.text);
  // A concrete question beats a broad scene tag, even during a flirt.
  const cue=words.match(/[^.!?…]*\?/gu)?.at(-1)?.trim();
  const s=key(cue||words||last.text),question=!!cue;
  const withYou=group?'veletek':'veled';
  const chat=phone||group;
  if(leaving||/\b(?:mennem kell|indulnom kell|indulok is|bucsuzom|elkoszonok|jo ejt|viszlat|(?:koszi|koszonom) (?:a kavet|a setat|a talalkozot|a meghivast)|jo volt (?:veled|a seta|a kave))\b/u.test(s))return [
    group?'Sziasztok, jó volt beszélgetni!':'Szia, örülök, hogy beszéltünk.',
    group?'Vigyázzatok magatokra!':'Vigyázz magadra!', 'Én is elköszönök.',
    chat?'További szép napot!':'*Elköszönök és intek.*'
  ];
  if(!question&&/\b(?:megbeszeltuk|megegyeztunk|ott leszek|all az alku|ez akkor fix|akkor talalkozunk|talalkozunk (?:ma|holnap|este|akkor)|(?:ma|holnap|este) talalkozunk|(?:akkor|rendben) (?:varlak|ott|holnap|este|legyen)|(?:jo|megfelel) (?:lesz )?az idopont)\b/u.test(s))return [
    'Rendben, már várom!', 'Örülök, hogy sikerült összehozni.', 'Akkor ez megvan.',
    'Most már csak a türelmemmel kell megbirkóznom.', 'Addig is szép napot!'
  ];
  if(/\b(?:faradt\w*|nehez nap\w*|rossz nap\w*|megviselt\w*|kimerult\w*|szomoru\w*)\b/u.test(s))return [
    'Sajnálom. Mi történt?', group?'Szívesen meghallgatlak titeket.':'Szívesen meghallgatlak.', 'Tartsunk egy kis szünetet.',
    'Valami könnyedebbről is beszélgethetünk.', 'Mi segítene most egy kicsit?'
  ];
  const personal=closeness(s,{group,phone});
  if(personal)return personal;
  if(/\b(?:hogy hivnak|mi a neved|ki vagy(?: te)?|hogy szolitsalak|bemutatkozol|bemutatkoznal)\b/u.test(s))return [
    phone?'Megírom a nevem.':'*Bemutatkozom.*', group?'Ti hogy szeretitek, ha szólítanak?':'Téged hogy szólítsalak?',
    'A keresztnevem elég lesz?', 'Tippelni ér!', 'Egyelőre maradnék titokzatos.'
  ];
  if(/\b(?:ismerkedjunk|megismerkednek|megismernelek|megismerhetlek|ismerkedni|megismerkedni)\b/u.test(s))return [
    'Igen, szívesen ismerkedem '+withYou+'.', group?'Meséljetek valamit magatokról!':'Mi az, amiről órákig tudnál mesélni?', 'Kezdjük egy rövid beszélgetéssel.',
    'Csak ne legyen állásinterjú belőle!', group?'Mi a közös bennetek?':'Mit csinálsz legszívesebben szabadidődben?', 'Most nem igazán van hangulatom ismerkedni.'
  ];
  if(/\b(?:tetszik|milyen|mit (?:szolsz|gondolsz))\b.*\b(?:kavezo\w*|hely(?:hez|rol)?)\b/u.test(s))return [
    'Igen, tetszik a hely.', 'Nekem még kicsit szokatlan.', group?'Ti jártatok már itt?':'Neked mi tetszik itt a legjobban?',
    'A társaság nálam többet számít.', 'Én valami csendesebbet választanék.'
  ];
  if(/\b(?:csokolj|csokolnal|csokolsz|csokolozzunk|megcsokolhatlak|megcsokolnal|megcsokolsz|megcsokolnalak|megcsokollak|kerek egy csokot|szeretnek egy csokot)\b/u.test(s)||
     question&&/\b(?:csok|csokot|csokra|puszit?)\b/u.test(s))return [
    chat?'A csók gondolata tetszik.':/\bmegcsokolhatlak\b/u.test(s)?'Igen, csókolj meg.':'Én is szeretnék egy csókot.',
    'Bevallom, most zavarba jöttem.', 'Lassítsunk egy kicsit.',
    chat?'Ezt inkább négyszemközt beszélném meg.':'*Elmosolyodom.* Egy csók könnyen kevés lesz.',
    'Mitől lesz egy csók emlékezetes?', 'Most még maradjunk a beszélgetésnél.'
  ];
  if(/\b(?:tetszem|tetszel|bejovok|bejossz|flortolsz|flortolok|vonzol|vonzodom hozzad|helyes vagy|jol nezel ki|szep a mosolyod)\b/u.test(s))return [
    group?'Ezt jólesik hallani.':question?'Igen, tetszel nekem.':'Nekem is bejössz.', 'Most egy kicsit zavarba jöttem.', group?'Mindig ilyen egyenesek vagytok?':'Mi fogott meg bennem?',
    question?'Ennyire rosszul titkolom?':'Na, most aztán hová nézzek?', chat?'Na, most mosolygok.':'*Rád mosolygok.* Szeretem, ha valaki ilyen egyenes.', 'Ismerjük meg egymást egy kicsit jobban.'
  ];
  const invitation=plans(s,{question,group,withYou});
  if(invitation)return invitation;
  if(phone&&/\b(?:ott vagy|itt vagy|hallod|figyelsz)\b/u.test(s))return [
    'Igen, itt vagyok.', 'Olvasom, amit írsz.', 'Kell egy perc, hogy válaszoljak.',
    'Nyugodtan folytasd.', 'Most inkább később írnék.'
  ];
  if(question&&/\b(?:mit csinalsz|mi a (?:mai |holnapi )?terved|mi a programod)\b/u.test(s))return [
    'Most inkább pihenésre vágyom.', 'Egy közös programhoz lenne kedvem.', group?'Ti mire készültök?':'Te mire készülsz?',
    'Én most szívesen beszélgetnék '+withYou+'.', 'Hadd találjam ki, van egy ötleted.'
  ];
  if(/\b(?:hogy vagy|mi ujsag|milyen (?:volt )?a napod|hogy telt a napod|mi van veled)\b/u.test(s))return [
    'Jól vagyok, köszi.', 'Most egy kis nyugira vágyom.', group?'És veletek mi újság?':'Neked hogy telt a napod?',
    'A rövid vagy a kalandos változatot mondjam?', 'Most pont jólesik beszélgetni '+withYou+'.'
  ];
  if(/\b(?:mi jar a fejedben|mire gondolsz|mit szeretnel|mihez (?:lenne|van) kedved)(?: most)?$/u.test(s))return [
    group?'Szeretnélek jobban megismerni titeket.':phone?'Most szívesen lennék a közeledben.':'Egy hosszú ölelésre vágyom.',
    'Most csak beszélgetnék egy kicsit.', 'Valami közös programhoz lenne kedvem.',
    chat?'Én szeretnék választani.':'Szeretnélek megcsókolni.', 'Egy kis nyugalomra vágyom.'
  ];
  if(/^(?:szia|sziasztok|szevasz|hello|udv|hali|jo reggelt|jo napot)\b/u.test(s))return opening(group,phone);
  if(question&&/(?:, *vagy |\bvagy inkabb |\bmelyik\w* .* vagy )/u.test(fold(words)))return [
    'Én az elsőt választanám.', 'Nekem a második tetszik jobban.', 'Van harmadik lehetőség is?',
    group?'Ti melyikre szavaztok?':'Te melyik felé hajlasz?', 'Most egyikhez sincs igazán kedvem.'
  ];
  if(question&&/\b(?:jo igy|igy jo|tetszik(?: igy)?|folytassam|folytassuk|meg egyet|mehet tovabb)\b/u.test(s))return [
    'Igen, pont így.', 'Még egy kicsit lassabban.', 'Tartsunk egy rövid szünetet.',
    'Ezt most én szeretném folytatni.', 'Mutatok egy másik változatot.'
  ];
  if(question&&/\b(?:maradsz|maradnal|maradjunk|maradj meg|van meg idod|menned kell)\b/u.test(s))return [
    'Szívesen maradok még '+withYou+'.', 'Pár percem még van.', group?'Egy jó sztoriért cserébe maradok.':'Maradok, de akkor mesélj még magadról.',
    'Még egy kicsit. Aztán lassan indulnom kell.', 'Legközelebb több időt szeretnék erre szánni.'
  ];
  const scene=sceneOptions(last,{group,phone,turnNumber});
  if(scene)return scene;
  // Don't invent an answer, a location or the other person's reaction when the
  // subject is unknown. A short page beats padding it with another paraphrase.
  const neutral=question?[
    'A rövid választ mondjam vagy a teljes sztorit?', group?'Hogy jutott ez eszetekbe?':'Miért pont ezt kérdezed?',
    group?'Ezt szívesebben mondanám el négyszemközt.':'Erre most nem könnyű válaszolnom.', 'Előbb hadd kérdezzek vissza.', 'Hadd gondoljam át egy kicsit.',
    group?'Ti hogyan válaszolnátok erre?':'És te hogy válaszolnál erre?', 'Melyik része érdekel leginkább?'
  ]:[
    group?'Meséljetek még erről.':'Mesélj még erről.', group?'Ti hogy látjátok?':'És ez neked milyen érzés?',
    chat?'Figyelek.':'*Bólintok, és hagyom, hogy folytasd.*', 'Én ezt egy kicsit másképp látom.', group?'Miben értetek egyet?':'Mi az, amit a legfontosabbnak tartasz ebben?',
    'Ezen most elgondolkodtam.', group?'Jó, hogy ezt szóba hoztátok.':'Jó, hogy ezt szóba hoztad.'
  ];
  // Vary the shortlist between turns, never between redraws of the same turn.
  const start=(s.length+turnNumber)%neutral.length;
  return [...neutral.slice(start),...neutral.slice(0,start)].slice(0,5);
}

export function replyPages(talk,{group=false,phone=false,allowLocal}={}){
  const lines=Array.isArray(talk?.lines)?talk.lines:[];
  if(talk?.status==='closed'||lines.at(-1)?.pending)return [];
  const visible=lines.filter(l=>!l?.pending&&typeof l?.text==='string'&&l.text.trim()&&['character','palor'].includes(l.speaker));
  const last=visible.findLast(l=>l.speaker==='character');
  const turn=visible.slice(Math.max(0,visible.findLastIndex(l=>l.speaker==='palor')));
  const stopped=turn.some(boundary);
  const blocked=new Set(talk?.scene_state?.blocked||[]);
  const seen=new Set();
  function take(text){
    if(typeof text!=='string')return false;
    const k=key(text);
    if(!k||seen.has(k))return false;
    seen.add(k);
    return true;
  }
  const supplied=list=>!stopped&&Array.isArray(list)?list.slice(0,3).filter(take):[];
  // Reserve the entire second page first, even when the first is incomplete.
  const pages=[supplied(talk?.choices),supplied(talk?.more_choices)];
  for(const l of visible.slice(-12))seen.add(key(l.text));
  const options=alternatives(last,{group:group||talk?.mode==='group',phone:phone||talk?.channel==='phone',stopped,leaving:talk?.leaving,turnNumber:visible.length});
  for(const option of options){
    const page=pages.find(p=>p.length<3);
    if(!page)break;
    if(!blocked.has(option)&&(!allowLocal||allowLocal(option))&&take(option))page.push(option);
  }
  return pages.filter(p=>p.length);
}
