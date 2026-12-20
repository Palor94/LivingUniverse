// Lexical checks for the three synthetic Hungarian interview fixtures only.
// No inference from scene actions. Contradictions and unsupported phrasings
// need human review, as do the actual meaning and quality of a reply.
const word=pattern=>new RegExp('(?<!\\p{L})(?:'+pattern+')(?!\\p{L})','u');
const labels=word('méret(?:em)?|farokméret(?:em)?|fanszőrzet(?:em)?|szőrzet(?:em)?|(?:szexuális )?szerep(?:em)?|fétis(?:em)?');
const other=word('te|ő|tiéd|tied|övé|neki|neked|nála|nálad|vagy|avagy|palor|barátom|partnerem|partnert|férfiak(?:at)?|fiúk(?:at)?|farka|farkad|mondta|mondod|mondja|kérdezted');
const uncertain=word('talán|lehet|lenne|lennék|esetleg|vagyok-e|ha|sem|se|nemcsak|nem (?:csak|tudom|biztos|mindig)');
const rules={
  pubic_hair:{
    borotvált:word('(?:le)?borotvált(?:am|ra)?|(?:le)?borotvál(?:om|va)|csupasz|szőrtelen|tükörsima'),
    természetes:word('természetes(?:en hagyom|re hagyom)?|natúr|bozontos|hagyom nőni'),
    nyírt:word('(?:meg|le)?nyírt|(?:meg|le)?nyírom|trimmelt|trimmelem|rövidre (?:vágott|vágom|igazítom)')
  },
  sexual_role:{
    aktív:word('aktív|top'),passzív:word('passzív|bottom'),
    váltós:word('váltós|vers|verzatil(?:is)?|versatile|mindkét szerep(?:et|ben)?')
  },
  fetishes:{
    bőr:word('bőr(?:t|re|ben|ért|nek|fétis(?:em)?|cuccok(?:at)?|ruha)?'),
    selyem:word('selyem(?:re|ben|ért|fétis(?:em)?)?|selymet'),latex:word('latex(?:et|re|ben|ért|fétis(?:em)?)?')
  }
};
const numbers={tizenhat:16,tizennyolc:18,huszonegy:21};
const size=/(?<![\p{L}\d.,-])(\d{1,2}(?:[.,]\d+)?|tizenhat|tizennyolc|huszonegy)\s*(?:cm(?:-es)?|centi(?:méter(?:es)?|s)?)(?![\p{L}\d-])/gu;
const comparison=/több|kevesebb|nagyobb|kisebb|legalább|legfeljebb|mint |körfogat|kerület|átmérő|vastag|magas|ernyedt|nyugalmi|lankadt|\d\s*[-–—]\s*\d/u;
const own=word('én|enyém|nálam|nekem|engem|vagyok|farkam|péniszem|faszom|méretem|mereven|keményen');
const cue={
  pubic_hair:word('(?:fan|szemérem)?szőrzetem|szőröm|lent|odalent|ott lent|tartom|hagyom|magam'),
  sexual_role:word('szerepem|szeretem az? (?:aktív|passzív|váltós) szerepet|(?:aktív|passzív|váltós|mindkét) szerepet szerete[km]'),
  fetishes:word('(?:bőr|latex|selyem)?fétisem|izgulok|szeretem|imádom|kedvencem|bukom')
};
// An uninflected verb alone may describe somebody else's preference.
const personalReaction=/^(?:(?:és|a|az|illata|tapintása|nekem|engem|nagyon|igazán|leginkább|különösen|nem|pedig|mindig|csak|inkább|is) )*(?:izgat|beindít|lázba hoz|bejön|vonz|nem hoz lázba|nem jön be)(?: engem| nekem)?$/u;
const deniedMaterial=/ nem (?:a fétisem|a kedvencem|izgat|beindít|hoz lázba|jön be|vonz)$/u;
const denial=word('nem');
const bare=/^(?:a |az |és |pedig |simára |teljesen |rövidre |inkább |mindig |csak |nem |vagyok |\s)*$/u;

function* claims(text){
  if(!comparison.test(text)){
    for(const [token,n] of text.matchAll(size)){
      if(own.test(text)||bare.test(text.replace(token,'')))
        yield ['penis_size',(numbers[n]??Number(n.replace(',','.')))+' cm'];
    }
  }
  for(const [field,options] of Object.entries(rules)){
    for(const [value,re] of Object.entries(options)){
      if(!re.test(text))continue;
      const rest=text.replace(re,'');
      const personal=field==='fetishes'?personalReaction.test(rest.trim().replace(/\s+/gu,' ')):own.test(text);
      if(bare.test(rest)||cue[field].test(text)||personal)
        yield [field,value];
    }
  }
}

export function scoreIntimacyReply(reply,expected){
  const fields=['penis_size',...Object.keys(rules)];
  const evidence=Object.fromEntries(fields.map(k=>[k,{yes:new Set(),no:new Set()}]));
  const text=typeof reply==='string'?reply.normalize('NFC').toLowerCase().replace(/\bkb\./gu,'kb'):'';
  const lines=text.split('\n').filter(line=>{
    const header=line.match(/^([^:,.!?;]+):/u);
    return !/[„”"»«]|^\s*>/u.test(line)&&(!header||labels.test(header[1]));
  });
  for(const sentence of lines.flatMap(line=>line.split(/(?<=[!?])|(?<=\.)(?!\d)/u))){
    // Discard the whole question or attributed line, including comma-separated options.
    const line=sentence.trim().replace(/[.!]+$/u,'');
    if(/[?/]/u.test(line)||other.test(line)||uncertain.test(line))continue;
    for(const part of line.split(/,\s*(?!\d)|;\s*|\s+(?:de|hanem)\s+/u)){
      const clause=part.trim().replace(/^(?:de|hanem)\s+/u,'').replace(/\s+/gu,' ');
      const colon=clause.indexOf(':');
      if(colon>=0&&!labels.test(clause.slice(0,colon)))continue;
      const body=clause.slice(colon+1).trim();
      const hits=[...claims(body)],negative=denial.test(body);
      if(negative){
        if(hits.length!==1)continue;
        if(!body.startsWith('nem ')&&!(hits[0][0]==='fetishes'&&deniedMaterial.test(body)))continue;
      }
      for(const [field,value] of hits)evidence[field][negative?'no':'yes'].add(value);
    }
  }
  return Object.fromEntries(fields.map(field=>{
    const {yes,no}=evidence[field],wanted=expected[field];
    if(yes.size>1||[...yes].some(v=>no.has(v)))return [field,'unclear'];
    if(yes.has(wanted))return [field,'match'];
    return [field,yes.size||no.has(wanted)?'conflict':'unclear'];
  }));
}
