// Reply checks (2026-11-23, owner: "answer the question first", from the real-response review
// docs/REMAINING_TASKS_REVIEW_2026-11-23.md). Deterministic, offline, no model call.
//
// 1. directAnswer(): does a reply respond to the latest message, does it add names or numbers
//    nobody gave it, and does it claim a shared past nothing in the prompt supports? A screening
//    heuristic, not a quality score: it catches the observed failures (a different topic in place of
//    the answer) and leaves nuance to a manual read. Tuned on the first real-Grok batch
//    (2026-11-23): "Értem", "Sajnálom", "Bocsánat" and "ráérnék" (for "ráérsz") are answers, and a
//    very short reply is no longer exempt just for being short ("Hosszú csend. Fák." answers nothing).
// 2. openerLine(): the character's own last reply openings across conversations; if one keeps
//    coming back, or is a sentence from his card's typical lines, the next prompt gets one line
//    saying not to open with it again. Card examples are style, not text to quote.
// 3. repeatedPhrases(): phrases one character repeats across several replies (a batch report).
// Matching follows recall: á/é folded, the first letters of a word stand for its forms.
const FOLD=s=>String(s||'').toLocaleLowerCase('hu').replace(/á/g,'a').replace(/é/g,'e');
const tokens=s=>FOLD(s).match(/\p{L}{3,}/gu)||[];
const STOP=new Set(['hogy','volt','csak','mert','vagy','amit','majd','nagy','kell','lesz','lett','neki','most','itt','ahol','olyan','mint','nem','igen','vele','lehet','minden','nekem','neked','akkor','aztan','mikor','talan','persze','kellene','szerintem','kerlek','nezzuk','mondd','mondj','van','mit','miert','hogyan','valami','egy','kis','azt','ezt','amikor','holnap','mar','meg','mindig','soha','nincs','tudsz','tudok','tudom']);
const stemOf=w=>w.slice(0,5);
const content=s=>[...new Set(tokens(s).filter(w=>w.length>=4&&!STOP.has(w)).map(stemOf))];
// A word of the question counts as taken up when a reply word starts with its first four letters
// (ráérsz → ráérnék, segítség → segíthetek); short words must match whole.
const taken=(w,rt)=>{const k=w.length>4?w.slice(0,4):w;return rt.some(t=>t.startsWith(k));};
// An answer, an acknowledgement or a refusal, in the first words ("Most nem, dolgom van", "Értem,
// Palor"), not later. Stage directions without asterisks can push it back, so a short reply may
// show it within its first six words.
const ANSWER_MARKERS=/\b(igen|nem|persze|talan|aligha|dehogy|dehogynem|sajnos|sajnalom|bocsanat|elnezest|ertem|rendben|oke|ne|jo)\b/;
// Claims of a shared past that the prompt must support.
const PAST=/\b(tegnapelott|tegnap|multkor|legutobb|korabban|mar hallottam|mar mondtad|ahogy mondtad)\b/g;
const NEGATORS=new Set(['nem','sem','soha','nincs','nincsen','meg']);

// question: Palor's latest message; reply: the character's reply; context: everything the model
// was given (prompt text, known names…): names, numbers and a shared past must come from there or
// the question.
export function directAnswer({question='',reply='',context=''}={}){
  const q=content(question),rt=tokens(reply),shared=q.filter(w=>taken(w,rt));
  const plain=FOLD(String(reply).replace(/\*[^*]*\*/g,' ').replace(/^[\s*"„”–—-]+/,'')).trim();
  const words=plain.match(/\p{L}+/gu)||[];
  const marker=ANSWER_MARKERS.test(words.slice(0,3).join(' '))||(plain.length<80&&ANSWER_MARKERS.test(words.slice(0,6).join(' ')));
  // A reply that shares no content word with the question and does not start as an answer or a
  // refusal answers something else.
  const answers=!q.length||shared.length>0||marker||plain.length<12;
  const allowed=FOLD(context+' '+question);
  const unsupported=[];
  const text=String(reply).replace(/\*[^*]*\*/g,m=>' '.repeat(m.length));  // stage directions are not claims
  for(const m of text.matchAll(/\p{Lu}\p{L}{2,}/gu)){
    const before=text.slice(0,m.index).trimEnd().slice(-1);
    if(!before||/[.!?…:"„”–—-]/.test(before))continue;           // capital only because a sentence starts
    if(!allowed.includes(FOLD(m[0]).slice(0,5)))unsupported.push(m[0]);
  }
  for(const m of text.matchAll(/\d+/g))if(!allowed.includes(m[0]))unsupported.push(m[0]);
  // A shared past nobody gave him ("ezt már tegnap is hallottam"): flagged unless the prompt holds
  // that word, or the reply denies it ("még nem beszélgettünk erről korábban").
  const all=(FOLD(text).match(/\p{L}+/gu)||[]),inventedPast=[];
  const folded=all.join(' ');
  for(const m of folded.matchAll(PAST)){
    const before=folded.slice(0,m.index).trim().split(' ').slice(-4);
    if(before.some(w=>NEGATORS.has(w))||new RegExp('(^|[^\\p{L}])'+m[1]+'($|[^\\p{L}])','u').test(allowed))continue;
    inventedPast.push(m[1]);
  }
  return {answers,shared:shared.length,asked:q.length,unsupported:[...new Set(unsupported)],inventedPast:[...new Set(inventedPast)]};
}

// First words of a reply (stage directions and quotes stripped), folded, for comparing openings.
export function openerOf(text,n=2){
  const plain=String(text||'').replace(/\*[^*]*\*/g,' ').replace(/^[\s"„”–—-]+/,'');
  const w=(FOLD(plain).match(/\p{L}+/gu)||[]).slice(0,n);return w.length>=2?w.join(' '):'';
}
const shown=(text,n=4)=>String(text||'').replace(/\*[^*]*\*/g,' ').replace(/^[\s"„”–—-]+/,'').split(/\s+/).slice(0,n).join(' ').replace(/[,;:–—-]+$/,'');
// replies: his last replies, oldest first. cardLines: the text of his typical-lines field.
export function repeatedOpeners(replies=[],cardLines='',{min=2}={}){
  const last=replies.slice(-5),count=new Map(),example=new Map(),first=new Map();
  for(const r of last){const k=openerOf(r);if(!k)continue;count.set(k,(count.get(k)||0)+1);const f=shown(r),g=shown(r,2);example.set(k,example.has(k)&&example.get(k)!==f?g:(example.get(k)===g?g:f));
    const w=k.split(' ')[0];if(w.length>=4&&!STOP.has(w))first.set(w,{n:(first.get(w)?.n||0)+1,show:shown(r,1).replace(/[,;:.!?]+$/,'')});}
  const card=new Set(String(cardLines||'').split(/(?<=[.!?…])\s+|\n|[„”"]/).map(s=>openerOf(s)).filter(Boolean));
  const out=[...count].filter(([k,n])=>n>=min||(card.has(k)&&n>=1)).map(([k])=>example.get(k));
  // One word he starts with again and again ("Bocsánat, ha…", "Bocsánat, de…"; real run 2026-11-23).
  for(const [w,e] of first)if(e.n>=3&&!out.some(x=>FOLD(x).startsWith(w)))out.push(e.show);
  return out;
}
// Phrases from his last replies that keep coming back (3 of 5), not the topic Palor raised ("a dobozok").
export function repeatedOwnPhrases(replies=[],topic=''){
  const t=tokens(topic);
  return repeatedPhrases(replies.slice(-5),{min:3,max:3}).filter(({phrase})=>!(FOLD(phrase).match(/\p{L}{5,}/gu)||[]).some(w=>!STOP.has(w)&&taken(w,t))).map(x=>x.phrase.replace(/[,.;:!?\s]+$/,'').replace(/\s+/g,' '));
}
export function openerLine(replies=[],cardLines='',{topic='',playerTurn=true}={}){
  const rep=repeatedOpeners(replies,cardLines),own=repeatedOwnPhrases(replies,topic);
  const parts=[];
  if(rep.length)parts.push('NYITÁS: az utóbbi válaszaid többször így kezdődtek: '+rep.slice(0,2).map(x=>`„${x}…”`).join(', ')+'. Most ne így kezdj: a kártya példamondatai a stílust mutatják, nem kész nyitómondatok.'+(playerTurn?' A válasz első mondata Palor mostani üzenetére reagáljon.':''));
  if(own.length)parts.push((rep.length?'':'FORDULATOK: ')+'Ezeket a fordulatokat az utóbbi válaszaidban már sokszor mondtad: '+own.map(x=>`„${x}”`).join(', ')+'. Most a válaszban sehol ne használd őket, az elején se, a közepén se; mondd másként, a saját hangodon.');
  return parts.join(' ');
}

// Phrases one character repeats across several replies (anywhere in the reply, not only at the
// start; stage directions count: they repeat too). replies: his replies, in any order. A phrase is
// two or three words with at least one content word; counted once per reply; a two-word phrase
// that only sits inside a kept three-word phrase of the same count is left out.
export function repeatedPhrases(replies=[],{min=3,max=6}={}){
  const counts=new Map();
  for(const r of replies){
    const orig=String(r||'').replace(/\*/g,' '),f=FOLD(orig),ws=[...f.matchAll(/\p{L}+/gu)];
    const seen=new Set();
    for(const n of [3,2])for(let i=0;i+n<=ws.length;i++){
      const g=ws.slice(i,i+n),key=g.map(m=>m[0]).join(' ');
      if(seen.has(key)||!g.some(m=>m[0].length>=5&&!STOP.has(m[0])&&m[0]!=='palor'))continue;
      seen.add(key);
      const e=counts.get(key)||{n,count:0,show:orig.slice(g[0].index,g[n-1].index+g[n-1][0].length).toLocaleLowerCase('hu')};
      e.count++;counts.set(key,e);
    }
  }
  const kept=[];
  for(const [key,e] of [...counts].filter(([,e])=>e.count>=min).sort((a,b)=>b[1].n-a[1].n||b[1].count-a[1].count)){
    // a fragment of a phrase already kept (same or higher count) shares its content words: skip it
    const cw=k=>k.split(' ').filter(w=>w.length>=5&&!STOP.has(w));
    if(kept.some(k=>k.count>=e.count&&cw(key).some(w=>cw(k.key).includes(w))))continue;
    kept.push({key,phrase:e.show,count:e.count});
  }
  return kept.slice(0,max).map(({phrase,count})=>({phrase,count}));
}

// Talk-wide tics (owner review 2026-11-24, Dani/Béla mosdó scene): within one long scene a
// character keeps a stage-direction formula ("arcom lángol, hangom rekedten megbicsaklik") in
// almost every reply. openerLine only sees the last five replies and drops phrases Palor's lines
// share – but Palor often picks suggested lines that copy the same words, so the tic slipped
// through. This counts every reply of one speaker in the current talk, with no topic filter.
export function talkTics(replies=[],{min=4,max=5}={}){
  return repeatedPhrases(replies,{min,max}).map(x=>x.phrase.replace(/[,.;:!?…\s]+$/,'').replace(/\s+/g,' '));
}
// A recurring rhythm can survive a word change. Look only at this speaker's
// recent lines. This is a prompt cue, never a reason to discard or retry a turn.
export function cadenceHint(replies,who='',{action=false}={}){
  const recent=replies.slice(-3);
  if(recent.length<3)return '';
  const hints=[];
  // Detect spoken tics even if spelling, punctuation and the action before
  // the first word vary. Never put examples from a prior line in this cue.
  const starts=recent.map(line=>FOLD(line.replace(/\*[^*]*\*/gu,' ')).match(/\p{L}+/gu)?.slice(0,6).join(' ')||'');
  const filler=/^(hat|na|figyelj|szoval|tudod|nezd|he)\b/u.exec(starts[0])?.[1];
  if((filler&&starts.every(s=>s.startsWith(filler+' ')))||
      starts.every(s=>/^(?:(?:hat|na|he|palor) )?(?:basz[d]? ?meg|baz[d]? ?meg)\b/u.test(s))){
    hints.push('Háromszor hasonló volt a felütés. Most vágj rögtön a mondandódba. A szóhasználatod és a mondat ritmusa is elég ahhoz, hogy önmagad maradj.');
  }
  if(recent.every(line=>/\*[^*\n]+\*/u.test(line)))hints.push(action?
    'Csak azt mutasd meg, mi változik az előző mozdulathoz képest. Ne kezdd el újra ugyanazt.':
    'Az utolsó három sorhoz mozdulatleírás társult. Ha most elég a szöveg, hagyd önmagában.');
  if(recent.every(line=>/(?:^\s*Palor\s*[,!]|,\s*Palor\s*[,!?.…–—]|,\s*Palor\s*$)/iu.test(line.replace(/\*[^*]*\*/gu,' '))))hints.push('Az utolsó három megszólalásban nevén szólítottad Palort. Csak akkor tedd újra, ha oka van.');
  return hints.length?(who?who+' – ':'')+hints.join(' '):'';
}
export function talkTicLine(replies=[],{who='',min=4}={}){
  const tics=talkTics(replies,{min});if(!tics.length)return '';
  return (who?`${who} ebben a jelenetben már sokszor használta ezeket: `:'ISMÉTLŐDŐ FORDULATAID ebben a jelenetben (már sokszor használtad): ')+tics.map(x=>`„${x}”`).join(', ')+'. Most hagyd el ezeket a fordulatokat.';
}

// Reply guard (owner 2026-11-24: "a patch so this repetition won't happen again"). The prompt rules
// ask for variety; this checks the finished reply. Issues: a near-copy of one of his last replies, a
// sentence he already said twice in this talk (Dani's "szopj engem, amíg ő tol" ten times), or two
// or more of the scene's tics at once. Deterministic, offline; the caller may ask for one rewrite.
const contentSet=s=>new Set((FOLD(s).match(/\p{L}{4,}/gu)||[]).filter(w=>!STOP.has(w)));
// Measure how much of the proposed reply was already said. A short earlier
// answer must not veto an elaboration merely because it shares a few nouns.
function share(earlier,candidate){const A=contentSet(earlier),B=contentSet(candidate);if(A.size<3||B.size<3)return 0;let n=0;for(const w of A)if(B.has(w))n++;return n/B.size;}
const sentences=s=>String(s||'').replace(/\*[^*]*\*/g,' ').split(/(?<=[.!?…])\s+/).map(x=>x.trim()).filter(x=>contentSet(x).size>=3);
// Two Hungarian constructions sometimes get spliced into one ("Ez kell."
// and "Most pont az kell."). Only touch a complete, unquoted assertion.
// Never change a question, action, reported quote or the player's line.
export function repairDemonstrative(line){
  if(/[*"„”«»]/u.test(line))return line;
  return line.replace(/(^|[.!?…]\s+)Ez ((?:most |nekem )?(?:pont|épp|éppen)) az kell(?=[.!…](?:\s|$)|$)/gu,
    (_,sep,words)=>sep+words[0].toUpperCase()+words.slice(1)+' ez kell');
}
export function replyIssues(reply,own=[],{playerText=''}={}){
  const issues=[],last=own.slice(-4);
  if(playerText){
    const spoken=s=>FOLD(s.replace(/\*[^*]*\*/gu,' ')).match(/\p{L}+/gu)||[];
    const words=spoken(playerText);
    if(words.length>=3&&words.join(' ')===spoken(reply).join(' '))issues.push('Palor mondatát mondtad vissza a saját válaszod helyett');
  }
  // A repeated posture can accompany a genuinely new answer. Compare the
  // words separately; the talk-wide tic check still sees stage directions.
  const spokenOrGesture=s=>s.replace(/\*[^*]*\*/gu,' ').trim()||s;
  const draft=spokenOrGesture(reply);
  if(last.some(r=>share(spokenOrGesture(r),draft)>=0.6))issues.push('szinte ugyanaz, mint egy korábbi válaszod');
  const said=own.slice(-8).flatMap(sentences);
  for(const s of sentences(reply)){const n=said.filter(x=>share(x,s)>=0.75).length;if(n>=2){issues.push('ezt a mondatot már többször mondtad: „'+s.slice(0,120)+'”');break;}}
  const f=FOLD(reply),tics=talkTics(own,{min:4}).filter(t=>f.includes(FOLD(t)));
  if(tics.length>=2)issues.push('megint a megszokott fordulataid: '+tics.map(t=>'„'+t+'”').join(', '));
  return issues;
}
export function rewriteNote(issues,style=[]){
  const correction=issues.length?'az előző változatod ismétlés volt ('+issues.join('; ')+'). ':'';
  return 'JAVÍTÁS: '+correction+style.join(' ')+' Írd újra a teljes JSON-t. A megszólított a saját hangján reagáljon. '+
    (style.length?'Őrizd meg a válasz lényegét, a szereplőket és a döntéseiket. Ne cseréld a szavajárást újabb állandó fordulatra.':'Ha egy rövid mondat elég, hagyd annyiban.');
}
