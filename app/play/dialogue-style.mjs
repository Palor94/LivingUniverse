// Local cues and draft review. Never rewrite a saved line or decide what
// the man wants. An edit must also preserve evidence used by the game.
export const spoken=text=>String(text??'').normalize('NFC').toLocaleLowerCase('hu')
  .replace(/\*[^*]*\*|„[^”]*”|“[^”]*”|"[^"]*"|«[^»]*»|»[^«]*«/gu,' ')
  .replace(/\s+/gu,' ').trim();
const detail=/(?:részletes|bővebben|mesélj|meséld|magyaráz|fejtsd ki|bontsd ki|hosszabban|az egész történet|in detail|tell me the story)/u;
const multiple=/(?:kérdezz|tegyél fel|jöhet|kérhetek|ask me)[^.!?]{0,34}(?:több(?:et)?|sok(?:at)?|pár(?:at)?|néhány(?:at)?|kettőt|két|hárm(?:at)?|három|négy|öt|[2-9]|several|two|three)(?!\p{L})|(?:két|három|több|néhány|pár|[2-9]) kérdés(?:t|ed|sel|re)|kérdezz ki|faggass|interjúvolj/u;
const asksFor=(input,pattern)=>input.split(/[.?!…]/u).some(part=>pattern.test(part)&&!/(?:^|\s)(?:ne|nem kell|hagyd|felesleges) /u.test(part));
const emphatic=/(?:^|[^\p{L}])(?:ne|állj|elég|lassabban|lassíts|várj|vigyázz|álljunk|hagyd|kérlek|stop|don't|wait|please)(?!\p{L})|^(?:nem|no)(?=[,.!?…]|$)/u;

function questions(s){
  // Repeated punctuation is a single question. Short reactions, tag
  // questions and a choice split in two are often one conversational beat.
  const parts=(s.match(/[^.!?？…]+[.!?？…]*/gu)||[]).filter(p=>/[?？]/u.test(p)).map(p=>p.replace(/[.!?？…]+$/u,'').trim()).filter(Boolean);
  if(parts.length<2)return false;
  if(parts.length===2&&(/^(?:mi|hogy|tényleg|komolyan|én|te|micsoda|what|really)$/u.test(parts[0])||
    /^(?:jó|oké|rendben|ugye|nem|mi|okay|right)$/u.test(parts[1])||
    /^(?:vagy|or) /u.test(parts[1])&&parts[1].split(' ').length<=5))return false;
  return true;
}

function explainsTwice(s){
  // Length on its own says nothing about whether a story is worth telling.
  const restatements=s.match(/(?:^|[^\p{L}])(?:más szóval|úgy értem|azt akarom mondani|ezzel azt mondom|vagyis|arról van szó|ez azt jelenti|hogy értsd|azért mondom ezt|in other words|what i mean is)(?!\p{L})/gu)||[];
  if(restatements.length>=2)return true;
  const reasons=s.match(/(?:^|[^\p{L}])(?:mert|ugyanis|ezért|emiatt|azért is|because|that's why)(?!\p{L})/gu)||[];
  if(reasons.length<2)return false;
  if(s.split(' ').length>=32&&restatements.length)return true;
  // Three consecutive explanations revolving around the same word, even
  // when the usual "in other words" marker is missing.
  const lines=s.split(/[.!?…]+/u).map(line=>line.match(/\p{L}+/gu)||[]).filter(words=>words.length>=4);
  return lines.some((words,i)=>i>=2&&words.some(w=>w.length>=6&&lines[i-1].includes(w)&&lines[i-2].includes(w)));
}

// Each marker counts at most once per turn, at its actual place in speech.
// In particular “a tesó is jön” is not addressing someone as “tesó”.
function habits(s){
  const marks=new Map();
  const launch=/^(hát|na|basszus|figyelj|szóval|tudod|nézd|hé|hú|hű(?:ha)?|well|look)(?!\p{L})/u.exec(s);
  if(launch)marks.set(launch[1],'felütés');
  for(const [,word] of s.matchAll(/(?:^|[,!?.…]\s*|^(?:na|hát|hé|figyelj|szia|szervusz) )(palor|tesó|tesóm|öreg|öcsi|öcsém|bátyám|doki|dokikám|fiam|haver|barátom|komám|pajtás|szívem|drágám|kedvesem|édesem|kicsim|szépfiú|bébi|boss|bro|mate|honey|darling)(?=$|[,!?.…])/gu)){
    marks.set(word,'megszólítás');
  }
  if(/(?:^|[^\p{L}])ba(?:sz|z)d? ?meg(?!\p{L})/u.test(s))marks.set('baszd meg','fordulat');
  if(/(?:^|[^\p{L}])basszus(?!\p{L})/u.test(s)&&!marks.has('basszus'))marks.set('basszus','fordulat');
  for(const [,phrase] of s.matchAll(/(?:^|[^\p{L}])(az a helyzet|megmondom őszintén|őszintén szólva|ha érted mire gondolok|mit is mondjak|ha engem kérdezel|tudod mit|nem is tudom|azt hiszem|azt kell mondjam|hogy úgy mondjam|hogy is mondjam|mit mondjak|hogy a fenébe|you know|to be honest)(?!\p{L})/gu)){
    marks.set(phrase,'fordulat');
  }
  // Learn the speaker's own set-off expressions, including nicknames that
  // do not appear in a shared dictionary. Never send these words back as examples.
  const start=/^(\p{L}+(?: \p{L}+){0,3})[,!] +\p{L}/u.exec(s)?.[1];
  const end=/,\s*(\p{L}+(?: \p{L}+){0,3})[.!?…]*$/u.exec(s)?.[1];
  for(const edge of [start,end]){
    if(!edge||marks.has(edge)||edge.length<7||/^(?:köszönöm|köszönjük|rendben|persze|sajnálom|szívesen|bocsánat|nem tudom|azt hiszem|most nem|jó reggelt|szép estét)$/u.test(edge))continue;
    if(edge.includes(' ')&&edge.split(' ').length<3)continue;
    marks.set(edge,'fordulat');
  }
  return marks;
}

function repeated(own,candidate){
  const recent=own.slice(-5).map(line=>habits(spoken(line)));
  const found=new Set();
  if(recent.length<2)return found;
  for(const [key,kind] of candidate??recent.at(-1)){
    if(recent.slice(-2).every(m=>m.has(key))||recent.filter(m=>m.has(key)).length>=3)found.add(kind);
  }
  return found;
}

// Only an unambiguous single addressee or a comma-separated interjection.
// Do not edit dialogue carrying quoted evidence, or remove a name that
// identifies someone in a group. Keep the inflected words around it intact.
export function lightenAside(draft,own){
  const line=draft?.reply;
  if(own.length<2||typeof line!=='string'||/["„”«»“]/u.test(line)||draft.__truncated)return draft;
  if(Object.values(draft).some(v=>v&&typeof v==='object'&&(!Array.isArray(v)||v.length&&v.some(x=>x&&typeof x==='object'))))return draft;
  const words=spoken(line);
  // In a refusal, warning or plea the name is often what gives the words
  // their force. Keep those replies verbatim even in a long turn.
  if(emphatic.test(words)||/(?:^|[^\p{L}])nem(?!\p{L})/u.test(words))return draft;
  const marks=habits(words);
  if(!marks.size)return draft;
  for(const match of line.matchAll(/\*[^*]*\*|(^|, +)(\p{L}+)(?=, |[?!.…]|$)/gu)){
    if(!match[2])continue;
    const word=match[2].toLocaleLowerCase('hu').replace(/^ba(?:sz|z)d?meg$/u,'baszd meg');
    const kind=marks.get(word);
    if(kind!=='megszólítás'&&word!=='baszd meg')continue;
    if(!repeated(own,[[word,kind]]).size)continue;
    const tail=line.slice(match.index+match[0].length);
    if(!match[1]&&!/^, \p{Ll}/u.test(tail))continue;
    const head=line.slice(0,match.index);
    const clause=spoken(head).split(/[.!?…]/u).at(-1)+' '+spoken(tail).split(/[.!?…]/u)[0];
    if((clause.match(/\p{L}+/gu)||[]).length<2)continue;
    const edited=match[1]?head+tail:tail.slice(2).replace(/^\p{Ll}/u,c=>c.toLocaleUpperCase('hu'));
    return {...draft,reply:edited};
  }
  return draft;
}

export function speechHint(own,who=''){
  if(own.length<2)return '';
  const hints=[],kinds=repeated(own);
  if(kinds.has('megszólítás'))hints.push('Most hagyd el a megszólítást.');
  if(kinds.has('felütés')||kinds.has('fordulat'))hints.push('A visszatérő szófordulat nélkül is felismerhető a hangod.');
  if(own.slice(-2).every(line=>/[?？]/u.test(spoken(line))))hints.push('Két kérdéses kör után most adj valamit magadból, vagy cselekedj.');
  return hints.length?(who?who+' – ':'')+hints.join(' '):'';
}

// Keep the reply distinct from the third-person scene record and from the
// player's suggested lines. Use the actual speaker's recent language only.
export function turnDelivery({own=[],lead=false,group=false,silent=false,slower=false,step,delegated=false}={}){
  if(group)return 'A replies minden sorában a névhez tartozó férfi írja a saját *mozdulatát* én-formában. A címzett legyen világos. A többiek csak akkor kapcsolódjanak be, ha van saját reakciójuk.';
  const last=spoken(own.at(-1)),marks=habits(last);
  const cues=['A reply mezőben végig közvetlenül Palorhoz fordulsz. A *mozdulatban* is én cselekszem, te vagy a társam. A saját igém egyes szám első személyű, a társ testi részletei második személyűek (kezed, vállad). Külső nézőpont csak a scene mezőben lehet.'];
  const motion=own.at(-1)?.match(/\*([^*]+)\*/u)?.[1]?.trim()||'';
  if(delegated){
    cues.push('Most csak te és Palor vagytok a párbeszédben. A profilban említett ismerőst ne szólítsd meg, ne fordulj hozzá segítségért. Ha nem érted a szavait, a látható helyzetből indulj ki.');
    if(lead&&last&&!motion)cues.push('Most a két ember között történjen valami látható. Te döntesz, mennyi távolságot tartasz. A környezet leírása önmagában kevés.');
    if(lead&&motion)cues.push('Az előző mozdulat már megtörtént. A reply rögtön a következő változással induljon, a korábbi mozdulat felvezetése nélkül.');
  }
  if(lead&&step?.goal==='continue'&&step.number<step.total)
    cues.push('A közös pillanat folytatódik. Mutasd meg, mit teszel most a társaddal kapcsolatban. A háttér és a tárgyak maradjanak mellékesek. A folytatás kiválasztását ne bízd vissza rá. Ha valódi döntése kell, várj rá.');
  if(/^(?:lassan|óvatosan|finoman|halkan|közelebb|mélyen|gyengéden)(?!\p{L})/iu.test(motion))
    cues.push('A következő mozdulatot igével kezdd. A tempót tartsd meg, a leírt változásból érződjön.');
  if(silent&&motion&&/(?:hangot|moraj|morg|doromb|sóhaj|szusszan)/iu.test(motion))
    cues.push('Most a testtartásod vagy egy mozdulat beszéljen, az előző hangot ne ismételd meg.');
  if(slower)cues.push('A lassítást a saját mozdulatodon lehessen látni. Ne a partneredet utasítsd lassításra.');
  if(silent)return cues.join(' ');
  if(lead&&/[?？]/u.test(last))cues.push('A legutóbbi kérdésedre nem jött válasz. Hagyd nyitva. Most kérdés és felszólítás nélkül folytasd. Ne válts témát és ne kérd, hogy meséljen.');
  if(/^h?m{2,}(?!\p{L})/iu.test(last))cues.push('Most hagyd el a hangutánzó felütést. A mozdulat önmagában is elég.');
  if([...marks.values()].includes('felütés'))cues.push('Most hagyd el a bevezető szócskát.');
  if(lead&&last&&!motion)cues.push('Az előző sorod már elhangzott. Most ténylegesen cselekedj, közvetlenül a partnereddel történtekből indulj ki.');
  if(lead&&last&&own.length>=2&&own.slice(-2).every(t=>spoken(t)))
    cues.push(repeated(own).size?'Most a reply egyetlen *saját mozdulat*. A visszatérő felkiáltást, becenevet és a szöveges kommentárt hagyd ki.':
      'Az előző két körben beszéltél. Most inkább csak a saját látható tetted legyen a reply, ha nincs új mondanivalód.');
  if([...marks.values()].includes('megszólítás')||/\bpalor\b/u.test(last))cues.push('Most a nevét és a megszólítást is hagyd ki.');
  if(own.length)cues.push('Hagyd pihenni a korábbi poént és a szakmai hasonlatokat. A hangodat a szavaid ritmusa is elárulja. Ne ismételd el a társad mozdulatát, és ne találj ki kelléket.');
  return cues.join(' ');
}

// Only an unmistakable, repeated vocative in a private conversation.
// The action, any direct quote, and any phrase the game relies on for
// evidence must survive exactly. Never remove an entire spoken sentence.
const address=/^(?:(na|hát|hé|basszus),?\s+)?palor,\s+(?=\p{Ll})/iu;
const vocative=/(?:^(?:(?:na|hát|hé|basszus),?\s+)?palor,|,\s*palor[.!?…])/iu;
export const recentAddress=own=>!!own.length&&vocative.test(spoken(own.at(-1)));

export function preserveEvidence(draft,reply){
  if(reply===draft.reply)return draft;
  const affected=v=>typeof v==='string'?v.length>2&&draft.reply.includes(v)&&!reply.includes(v):
    v&&typeof v==='object'&&Object.values(v).some(affected);
  if(Object.entries(draft).some(([k,v])=>k!=='reply'&&affected(v)))return draft;
  return {...draft,reply};
}

// A habitual aside can recur even when he alternates speech and gesture.
// Only drop the same detachable prefix on the third use in five lines.
const filler=/^(?:(?:(?:na|hát) )?bassza meg|basszus|hát|na|hú|hű|hűha|hé|figyelj)(?:,?\s+(?:öregem|tesó|főnök|haver|öcsi|öcsém|barátom))?,\s+(?=\p{Ll})/iu;
const starter=line=>filler.exec(spoken(line))?.[0]?.trim();
const leadingTempo=/^\*(lassan|finoman|óvatosan|gyengéden) /iu;
const tempo=line=>leadingTempo.exec(line)?.[1]?.toLocaleLowerCase('hu');
export function repeatedStarts(own){
  if(own.length<2)return null;
  const recent=own.slice(-5).map(starter).filter(Boolean);
  const words=new Set(recent.filter((s,i)=>recent.indexOf(s)!==i));
  const last=tempo(own.at(-1)),motion=last&&last===tempo(own.at(-2))?last:null;
  return words.size||motion?{words,motion}:null;
}

export function varyStart(draft,starts){
  const line=draft?.reply;
  if(!starts||!line||typeof line!=='string'||draft.__truncated||/["„”«»“]/u.test(line)||
     emphatic.test(spoken(line))||/(?:^|\s)nem(?!\p{L})/iu.test(line))return draft;
  let reply=line;
  const first=starter(line);
  if(first&&starts.words.has(first)){
    const actions=/^(?:\s*\*[^*]+\*\s*)*/u.exec(line)[0],text=line.slice(actions.length);
    const prefix=filler.exec(text);
    if(prefix){
      const rest=text.slice(prefix[0].length);
      if(/^\p{Ll}/u.test(rest)&&(rest.split(/[*?!.…]/u)[0].match(/\p{L}+/gu)||[]).length>=3)
        reply=actions+rest.replace(/^\p{Ll}/u,c=>c.toLocaleUpperCase('hu'));
    }
  }
  // Keep the pace in the sentence. Move an overused adverb behind an
  // intact first-person verb, never behind a negation or a split prefix.
  if(starts.motion&&tempo(reply)===starts.motion)
    reply=reply.replace(/^\*(?:Lassan|Finoman|Óvatosan|Gyengéden) ((?:előre|hátra|fel|le|meg|végig|át|oda|vissza|ki|be)\p{Ll}+(?:om|em|öm|ok|ek|ök|lak|lek)) (?=\p{Ll}[^*]+\*)/u,
      (_,verb)=>'*'+verb[0].toLocaleUpperCase('hu')+verb.slice(1)+' '+starts.motion+' ');
  return preserveEvidence(draft,reply);
}

// Only an extra filler in a complete solo action. Keep the first use, all
// spoken words, and any explicit change of pace. Never trim a quoted gesture.
const hum=/^h?m{2,}(?:\.{2,}|…)\s+(?=\*)|(?<=\*)\s+h?m{2,}(?:\.{2,}|…)$/iu;
export const recentHum=own=>own.length>=2&&own.slice(-2).every(t=>/^h?m{2,}(?!\p{L})/iu.test(spoken(t)));
export function varyAction(draft,own,{silent=false,slower=false}={}){
  const line=draft?.reply;
  if(!own.length||draft?.__truncated||typeof line!=='string'||/["„”«»“]/u.test(line))return draft;
  if(!silent){
    if(!recentHum(own)||!hum.test(line)||!/^\*[^*]+\*$/u.test(line.replace(hum,'')))return draft;
    return preserveEvidence(draft,line.replace(hum,''));
  }
  // Only an intact verb prefix or direction can naturally take first place.
  if(slower||!/^\*lassan\s/iu.test(own.at(-1))||
     !/^\*Lassan (?:közelebb |előre|hátra|fel|le|meg|végig|át|oda|vissza)\p{Ll}+ [^*]+\*$/u.test(line)||
     !/\s(?:óvatosan|gyengéden|finoman)(?!\p{L})/iu.test(line))return draft;
  return preserveEvidence(draft,line.replace(/^\*Lassan (\p{Ll})/u,(_,c)=>'*'+c.toLocaleUpperCase('hu')));
}

export function easeAddress(draft,own){
  const line=draft?.reply;
  if(!recentAddress(own)||typeof line!=='string'||draft.__truncated||
     /["„”«»“]|(?:^|[^\p{L}])(?:ne|nem|no|please|stop|lassíts|elég|állj|várj|kérlek)(?!\p{L})/iu.test(line))return draft;
  const m=/^((?:\s*\*[^*]+\*\s*)*)([^*]+)([\s\S]*)$/u.exec(line);
  if(!m)return draft;
  const [,actions,words,tail]=m;
  if((words.match(/\p{L}+/gu)||[]).length<4)return draft;
  const head=address.exec(words);
  let edited=words;
  if(head){
    const rest=words.slice(head[0].length);
    if(!/^\p{Ll}/u.test(rest))return draft;
    const first=head[1],same=first&&spoken(own.at(-1)).startsWith(first.toLocaleLowerCase('hu')+' ');
    edited=first&&!same?first+', '+rest:rest.replace(/^\p{Ll}/u,l=>l.toLocaleUpperCase('hu'));
  }else edited=words.replace(/,\s*Palor(?=[.?!…]+\s*$)/iu,'');
  return preserveEvidence(draft,actions+edited+tail);
}

export function speechIssues(reply,own=[],{playerText=''}={}){
  const s=spoken(reply),input=spoken(playerText),issues=[];
  if(!s)return issues;
  if(questions(s)&&!asksFor(input,multiple))issues.push('Több kérdés torlódik. Legfeljebb egyetlen kérdés maradjon, amelyikre tényleg választ vársz.');
  if(explainsTwice(s)&&!asksFor(input,detail))issues.push('Túlmagyarázod. Tartsd meg a konkrét választ, a második magyarázatot hagyd el.');
  const kinds=repeated(own,habits(s));
  if(emphatic.test(s))kinds.delete('megszólítás');
  if(kinds.size)issues.push('Visszatérő '+[...kinds].join(' és ')+'. Hagyd el, a saját hangodat őrizd meg.');
  return issues;
}

// Keep style separate from state/continuity errors. A shorter second draft
// cannot win by losing the speaker or introducing a new scene error.
export function reviewSpeech(spoken,voices,playerText){
  return spoken.flatMap(({id,text})=>{
    const speaker=voices.get(id);
    if(!speaker)return [];
    return speechIssues(text,speaker.own,{playerText}).map(issue=>speaker.name?speaker.name+' – '+issue:issue);
  });
}
export function improvedDraft(first,next,semantic){
  if(first.style.length&&first.spoken.some(a=>!next.spoken.some(b=>a.id===b.id&&b.text.trim())))return false;
  if(next.issues.length>first.issues.length)return false;
  const before=first.issues.length+first.style.length,after=next.issues.length+next.style.length;
  return after<before||semantic&&before===after;
}
