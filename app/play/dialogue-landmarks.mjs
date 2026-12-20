// Notes are quote indexes into this conversation, not facts, profile edits or
// shared memories. The summary can omit old notes to retire them.
export const landmarkSchema=',"landmarks":[{"kind":"open | fulfilled | changed","speaker":"palor | character","quote":"legfeljebb 200 karakter, az eredeti teljes megszólalás szó szerint"}]';
export const landmarkRule='Az összefoglaló mellé legfeljebb három fontos, még érvényes idézetet válassz. open = még megválaszolatlan kérdés, fulfilled = már teljesített ígéret igazolása, changed = egy korábbi kérés módosítása vagy visszavonása. Témánként és beszélőnként a legutóbbi döntést őrizd meg az összefoglalóban is. A megválaszolt kérdést hagyd el. A puszta ígéret még nem teljesítés. Ha egyik sem biztos, üres lista kell.';
const labels={open:'korábban nyitva maradt kérdés',fulfilled:'teljesítésről szólt',changed:'változás a korábbi kéréshez képest'};
const change=/(?:^|[\s,])(?:mégse(?:m)?|mégis(?:csak)?|meggondoltam magam|visszavonom|inkább ne|már nem szeretném|változott a terv)(?:$|[\s,.!?])/iu;
const revision=text=>change.test(text)&&!/[?„”"*«»]/u.test(text)&&!/(?:^|\s)(?:ha|mintha|mondta|mondtad|kérdezte)(?=\s|,)/iu.test(text);
// Suppress an obsolete quotation only when the speaker and the subject match.
// Neither a revised plan nor a reported fulfilment executes any game action.
const subjects=[
  /(?:^|\s)(?:menjünk|átmenjünk|induljunk|átmegyek|megyek|gyere|jössz|elindulok)(?!\p{L})/iu,
  /(?:^|\s)(?:telefonál\p{L}*|hívj(?:ál)? fel|felhív\p{L}*|hívlak)(?!\p{L})/iu,
  /(?:^|\s)(?:találkozzunk|találkozásról|randi\p{L}*)(?!\p{L})/iu,
  /(?:^|\s)(?:köztünk|kettőnknek|diszkrécióról)(?!\p{L})/iu,
  /(?:^|\s)(?:sétál\p{L}*|sétára)(?!\p{L})/iu
];
function subject(text){
  const hits=subjects.filter(pattern=>pattern.test(text));
  return hits.length===1?subjects.indexOf(hits[0]):null;
}
const fulfilled=/(?:^|\s)(?:megtettem|teljesítettem|elintéztem|elhoztam|megcsináltam)(?:[\s,.!]|$)/iu;
const valid=l=>l&&['character','palor'].includes(l.speaker)&&typeof l.text==='string'&&l.text.length<=200&&!l.speaker_id?.startsWith('guest:');
export function landmarkIndex(history,raw){
  if(!Array.isArray(raw))return [];
  const saved=[];
  for(const entry of raw.slice(0,6)){
    if(!entry||typeof entry.kind!=='string'||!Object.hasOwn(labels,entry.kind)||typeof entry.quote!=='string')continue;
    const row=history.findLast(l=>valid(l)&&l.speaker===entry.speaker&&l.text===entry.quote);
    if(!row?.id||saved.some(s=>s.id===row.id))continue;
    if(entry.kind==='open'&&!row.text.includes('?'))continue;
    if(entry.kind==='fulfilled'&&(!fulfilled.test(row.text)||/(?:^|\s)(?:nem|mégsem|se|sem|dehogy|majd|ha)(?:\s|$)|[?„”"*]/iu.test(row.text)))continue;
    if(entry.kind==='changed'&&!revision(row.text))continue;
    saved.push({id:row.id,kind:entry.kind});
    if(saved.length===3)break;
  }
  return saved;
}

export function landmarkContext(history,notes,window,latest,reviewed=history.length){
  if(history.length<=window||history.some(l=>l.speaker_id?.startsWith('guest:')))return [];
  const indexed=new Map((Array.isArray(notes)?notes:[]).filter(n=>n&&typeof n.kind==='string').map(n=>[n.id,n.kind]));
  const outside=history.length-window,quotes=[],changed=new Set();
  if(revision(latest)&&subject(latest)!=null)changed.add('palor-'+subject(latest));
  // Scan newer lines too. They are already present in the prompt, so they
  // supersede previous decisions without being quoted twice. An explicit []
  // from the latest review retires its old notes (including cancellations).
  for(let i=history.length-1;i>=0&&quotes.length<3;i--){
    const l=history[i];
    if(!valid(l))continue;
    const newer=revision(l.text),topic=subject(l.text),key=l.speaker+'-'+topic;
    if(topic!=null&&changed.has(key))continue;
    if(newer&&topic!=null)changed.add(key);
    if(i>=outside)continue;
    const kind=indexed.get(l.id)??(newer&&(!Array.isArray(notes)||i>=reviewed)?'changed':null);
    if(!Object.hasOwn(labels,kind))continue;
    if(kind==='changed'&&!newer)continue;
    if(kind==='open'&&revision(latest)&&subject(latest)==null)continue;
    quotes.unshift({kind,l});
  }
  if(!quotes.length)return [];
  return ['KORÁBBI FORDULATOK A KETTŐTÖK BESZÉLGETÉSÉBEN\n'+quotes.map(({kind,l})=>
    (l.speaker==='palor'?'Palor':'Te')+' ('+labels[kind]+') '+JSON.stringify(l.text)).join('\n')+
    '\nEzek korábbi mondatok, csak a beszélő állításai. Az újabb pontosítás és a mostani kérdés az első. Ne ajánlj fel újra lezárt dolgot. Ha még válasszal tartozol, a saját fordulataiddal reagálj, amikor ideillik.'];
}
