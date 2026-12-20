// The caller supplies only the reachable rooms of this venue. Speech can
// single out one of those rooms, never supply a location ID of its own.
const fold=s=>String(s??'').toLocaleLowerCase('hu').normalize('NFD').replace(/\p{M}/gu,'')
  .replace(/[^a-z0-9]+/g,' ').trim();
const spoken=s=>String(s??'').replace(/\*[^*]*(?:\*|$)/gu,' ').trim();
const indirect=/["„“”«»‹›‘’'()[\]{}]/u;
const rooms={
  medical:/\b(?:orvosi|(?:orvosi|doki) ?szoba|orvosok szobaja)\b/,
  briefing:/\breferalo(?: ?szoba| ?terem)?\b/,
  shower:/\b(?:zuhany(?:zo(?:k|helyiseg)?|fulke|kabin|ok)?|tusolo)\b/,
  bath:/\bfurdo(?:szoba|helyiseg)?\b/,
  bedroom:/\bhalo(?:szoba|fulke)?\b/,
  living:/\bnappali(?:szoba)?\b/,
  kitchen:/\bkonyha\b/,
  sauna:/\b(?:infra)?szauna(?:kabin)?\b/,
  locker:/\b(?:ferfi)?oltozo\b/,
  terrace:/\bterasz\b/,
  pool:/\b(?:uszo|merulo|elmeny)?medence\b/
};
export function roomKind(label){
  const name=fold(String(label??'').split(/\s+[-–—/>]\s+/u).at(-1));
  const noun=name.replace(/ \d+$/,'').match(/(?:(?:orvosi|doki|referalo|orvosok) )?[a-z]+$/)?.[0]||'';
  return Object.keys(rooms).find(kind=>rooms[kind].test(noun))||'other';
}

// Require a destination (e.g. "a zuhanyzóba"). Being near the door,
// describing a room or naming an object in it is not an invitation.
const destination=/\b((?:(?:orvosi|doki|referalo|orvosok) )?[a-z]+?)(?:ba|be|ra|re)\b|\b(zuhany) ala\b/g;
const showering=/\b(?:(?:le)?(?:zuhanyozni|zuhanyozzunk|zuhanyozunk|tusolni|tusoljunk|tusolunk)|zuhany(?:zas)?ra|kozos zuhany(?:t|hoz|zashoz)|vegyunk (?:egy )?(?:\w+ ){0,2}zuhanyt)\b/;
const request=/\b(?:menjunk|gyere|gyerunk|jojj|induljunk|setaljunk|ugorjunk|lepjunk|folytassuk|irany|vegyunk (?:egy )?(?:\w+ ){0,2}zuhanyt|(?:le)?(?:zuhanyozzunk|tusoljunk))\b/;
const question=/\b(?:(?:be|at|ki|fel|le|oda|vissza)?(?:jossz|megyunk|mehetunk|johetunk)|van kedved|mit szolnal|(?:le)?(?:zuhanyozunk|tusolunk))\b/;
const uncertain=/\b(?:nem|ne|sem|megsem|soha|talan|barcsak|mintha|ha|hogy|vagy|egyedul|nelkulem|nelkuled|maradjunk|maradj|varj|mondt\w*|kerdez\w*|javasolt\w*|tegnap|holnap\w*|este|reggel|majd|utana|kesobb|maskor|valamikor|elobb|mulva|jovo|szokt\w*|mindig|\d+)\b/;
const followup=/^(?:jo|oke|rendben|benne vagy|jossz(?: velem)?|mit szolsz(?: hozza)?|mehet)$/;
const refresh=/^(?:hogy (?:egyutt )?(?:lehuljunk|felfrissuljunk|lemossuk az izzadtsagot)|(?:ott )?(?:egyutt )?(?:lehulunk|felfrissulunk)(?: ott)?)$/;
const echo=/\b(?:(?:jol ?esne|jo lenne) (?:egy kis |egyutt )?(?:felfrissulni|lehulni|lehuteni magad|lezuhanyozni)|(?:tenyleg )?meleged (?:van|lett)|te is leizzadtal)(?: mi| ugye)?$/;
// A privacy reason can follow the invitation, including a negated verb.
// Only strip a complete, recognised explanation, never a new question.
const privacy=/^(?:hogy kettesben lehessunk|(?:ott|ahol) (?:vegre |legalabb )?(?:kettesben (?:lehetunk|maradhatunk)|nyugodtabban beszelhetunk|nem fog senki zavarni|senki (?:sem|nem) (?:fog zavarni|zavar|lat|nyit rank)(?: minket)?|nem (?:zavar|lat|nyit rank) (?:minket )?senki))$/;

function choose(words,targets){
  const shower=showering.test(words);
  const kinds=new Set();
  for(const [,stem,under] of words.matchAll(destination)){
    if(stem==='zuhany')continue; // "a fürdőbe egy zuhanyra" names one room
    const kind=roomKind(stem||under);
    if(kind!=='other')kinds.add(kind);
  }
  if(/\birany\b/.test(words))for(const [kind,re] of Object.entries(rooms))if(re.test(words))kinds.add(kind);
  const named=targets.filter(t=>{
    const label=fold(t.label);
    return label.length>=3&&new RegExp('\\b'+label+'(?:ba|be|ra|re)\\b').test(words);
  });
  for(const target of named)kinds.add(target.kind);
  if(!kinds.size&&shower)kinds.add('shower');
  if(kinds.size!==1)return null;
  const [kind]=kinds;
  if(shower&&kind!=='shower'&&kind!=='bath')return null;
  let matches=named.length?named:targets.filter(t=>t.kind===kind);
  // In a home without a separate shower node the bathroom is the only
  // fallback. Never guess which of two bathrooms the speaker meant.
  if(!matches.length&&kind==='shower')matches=targets.filter(t=>t.kind==='bath');
  if(matches.length!==1)return null;
  return shower||kind==='shower'?{...matches[0],shower:true}:matches[0];
}

// A direct answer to "hol lehetnénk kettesben?" can also name a place
// without an imperative. A passing reference to the same room does not.
function privateSuggestion(words,targets,player){
  if(!/\b(?:hol|hova|merre|hova menjunk)\b/.test(fold(spoken(player)))||!spoken(player).includes('?'))return null;
  const place=words.match(/^(?:az? )?((?:[a-z]+ ){0,2}[a-z]+?)((?:ba|be)n)? (?:ott )?(?:vegre )?(?:kettesben (?:jobb|lehetnenk|lennenk|lehetunk)|nyugodtabb(?:an lennenk)?|jobb lenne kettesben)(?: ott nem zavar senki(?: es [a-z ]+)?)?$/);
  if(!place||uncertain.test(place[1]))return null;
  const label=place[1];
  const matches=targets.filter(t=>fold(t.label)===label||t.kind!=='other'&&roomKind(label)===t.kind);
  return matches.length===1?matches[0]:null;
}

// "Az orvosiban szeretnélek ... Jössz velem?" specifies a room in the
// locative. Only a joint proposal or an actual invitation supplies intent.
function namedIntention(words,targets,invited){
  if(uncertain.test(words)||!/\b(?:akar(?:lak|ok)|szeretnelek|folytassuk|legyunk|csinaljuk)\b/.test(words))return null;
  if(!invited&&!/\b(?:folytassuk|legyunk|csinaljuk)\b/.test(words))return null;
  const places=[...words.matchAll(/\b((?:(?:orvosi|doki|referalo|orvosok) )?[a-z]+?)ban\b|\b([a-z]+?)ben\b/g)];
  const matches=places.flatMap(m=>{
    const name=m[1]||m[2],kind=roomKind(name);
    if(kind==='other')return [];
    return targets.filter(t=>t.kind===kind);
  });
  return matches.length===1?matches[0]:null;
}

export function roomOffer(reply,targets=[],player=''){
  const speech=spoken(reply);
  if(!speech||indirect.test(speech))return null;
  const lines=speech.match(/[^.?!;…]+[.?!;…]*/gu)?.filter(s=>fold(s))||[];
  const invited=followup.test(fold(lines.at(-1)));
  if(invited)lines.pop();
  if(lines.length&&!lines.at(-1).includes('?')&&privacy.test(fold(lines.at(-1))))lines.pop();
  let line=lines.pop()||'';
  const reason=line.lastIndexOf(',');
  if(reason>=0&&[privacy,refresh].some(re=>re.test(fold(line.slice(reason+1)))))line=line.slice(0,reason)+(line.includes('?')?'?':'');
  const words=fold(line).replace(/ benne vagy$/,'');
  // A rhetorical echo about cooling down can precede a concrete shower
  // invitation. A separate question about anything else still blocks it.
  if(choose(words,targets)?.shower){
    const index=lines.findLastIndex(s=>s.includes('?'));
    if(index>=0&&echo.test(fold(lines[index])))lines.splice(index,1);
  }
  // Only the last, unambiguous spoken proposal can bind the next "yes".
  if(lines.some(s=>s.includes('?')||request.test(fold(s))&&choose(fold(s),targets)))return null;
  const intent=namedIntention(words,targets,invited);
  if(intent&&!line.includes('?'))return intent;
  if(!line.includes('?')&&!request.test(words))return privateSuggestion(words,targets,player);
  if(uncertain.test(words)||!request.test(words)&&!(line.includes('?')&&question.test(words)))return null;
  if(line.includes('?')){
    if(/\b(?:es|aztan|kersz|tudod|latod|szereted|miert|mikor|kivel|melyik)\b/.test(words))return null;
    const tail=fold(line.split(/[,–—:]/u).at(-1));
    if(!followup.test(tail)&&!request.test(tail)&&!question.test(tail))return null;
  }
  return choose(words,targets);
}

const agreement=/^(?:(?:igen|persze|rendben|oke|ok|jo|jo otlet|benne vagyok|mehet|szivesen|megyek(?: veled)?|(?:na |akkor )?(?:menjunk(?: be| ki| at| fel| le| oda)?|induljunk|gyerunk)|vezess|kovetlek|mutasd az utat|legyen)(?: |$))+$/;
export function roomAccepted(text,offer){
  const speech=spoken(text);
  if(!offer||!speech||speech.includes('?')||indirect.test(speech)||uncertain.test(fold(text))||
     /\b(?:maradok|maradunk|maradjunk|maradj|meggondolom|megallok|hatralepek|elutasitom|megrazom a fejem)\b/.test(fold(text)))return false;
  const words=fold(speech);
  if(agreement.test(words))return true;
  // An answer may repeat the invitation's destination, but never silently
  // substitute another room or change a visit to a shower.
  const repeat=words.match(/^((?:.+ )?menjunk)(?: be| ki| at| fel| le)? (?:az? )?((?:[a-z]+ ){0,2}[a-z]+(?:ba|be|ra|re)|zuhany ala|zuhanyozni)$/);
  if(!repeat||!agreement.test(repeat[1]))return false;
  const target=choose(repeat[2],[offer]);
  return !!target&&!!target.shower===!!offer.shower;
}
