import {spoken} from './play/encounters.mjs';

// Creator-only, read-only sample. Keep the amount of transcript material read
// bounded even in a long-lived world. No profiles, summaries or generated text.
const rowsSql = `
  WITH recent AS MATERIALIZED (
    SELECT l.rowid seq,l.id,l.conversation_id,l.speaker,l.text
    FROM active_play_lines l ORDER BY l.rowid DESC LIMIT 2000
  )
  SELECT r.conversation_id,r.speaker,r.text,c.character_id,p.name,s.character_id as attributed_to
  FROM recent r JOIN play_conversations c ON c.id=r.conversation_id
  JOIN characters p ON p.id=c.character_id
  LEFT JOIN play_line_speaker s ON s.line_id=r.id
  WHERE c.rewound_at IS NULL AND coalesce(c.mode,'normal')<>'group' AND c.channel IN ('in_person','phone')
    AND NOT EXISTS (SELECT 1 FROM play_guests g WHERE g.conversation_id=c.id)
  ORDER BY r.seq`;
const sentences=new Intl.Segmenter('hu',{granularity:'sentence'});
const clean=s=>spoken(s).replace(/\s+/g,' ').trim();
const words=s=>s.toLocaleLowerCase('hu').match(/\p{L}+/gu)||[];
const hu=s=>/[áéíóöőúüű]/iu.test(s)||words(s).some(w=>/^(az|ez|itt|nem|van|vagy|hogy|igen|engem|mert|veled|nekem|akkor|megyek|szeret|tudom|te|mit|mi|ma|most|milyen|neked|majd|egy|lesz|kell|szerintem|mondtam|gyere|vagyok)$/u.test(w));

function shuffle(items,random){
  for(let i=items.length-1;i>0;i--){
    const j=Math.floor(random()*(i+1));
    [items[i],items[j]]=[items[j],items[i]];
  }
  return items;
}

export function voiceTrial(all,random=Math.random){
  const rows=all(rowsSql),names=new Set(['palor']);
  for(const row of rows)for(const part of words(row.name))if(part.length>=2)names.add(part);
  const hideNames=s=>s.replace(/\p{L}+/gu,word=>names.has(word.toLocaleLowerCase('hu'))?'…':word);
  const previous=new Map(),stats=new Map(),candidates=[],questions=new Map();
  for(const row of rows){
    const {character_id:id,name,conversation_id:chat}=row;
    const prev=previous.get(chat);
    previous.set(chat,row);
    if(row.speaker!=='character'||row.attributed_to&&row.attributed_to!==id)continue;
    const parts=Array.from(sentences.segment(clean(row.text)),x=>x.segment.trim()).filter(s=>hu(s)&&words(s).length);
    if(!parts.length)continue;
    if(!stats.has(id))stats.set(id,{name,answers:0,sentences:0,words:0,questions:0,exclamations:0});
    const counts=stats.get(id);
    counts.answers++;
    for(const sentence of parts){
      counts.sentences++;
      counts.words+=words(sentence).length;
      if(sentence.includes('?'))counts.questions++;
      if(sentence.includes('!'))counts.exclamations++;
    }
    // Keep an actual complete sentence without a name or speaker prefix.
    const quote=parts.find(s=>s.length<=260&&words(s).length>=3&&hideNames(s)===s&&!s.includes(':'));
    if(!quote)continue;
    const input=prev?.speaker==='palor'?hideNames(clean(prev.text)):'';
    const question=input.length<=240&&input.includes('?')&&hu(input)?input:'';
    const key=words(question).join(' ');
    if(key){
      if(!questions.has(key))questions.set(key,new Set());
      questions.get(key).add(id);
    }
    candidates.push({id,quote,question,key});
  }
  // Prefer answers to identical questions. Give each speaker a chance
  // before repeating a prolific partner. Only distinct lines enter a round.
  const seen=new Set(),chosen=[],ids=new Set();
  const pool=shuffle(candidates,random).sort((a,b)=>(questions.get(b.key)?.size||0)-(questions.get(a.key)?.size||0));
  for(const first of [true,false])for(const x of pool){
    if(chosen.length>=10)break;
    const key=words(x.quote).join(' ');
    if(first&&ids.has(x.id)||seen.has(key))continue;
    seen.add(key);ids.add(x.id);chosen.push(x);
  }
  const order=[...stats.keys()].sort((a,b)=>stats.get(a).name.localeCompare(stats.get(b).name,'hu'));
  const speakers=order.map(id=>({...stats.get(id),candidate:ids.has(id)}));
  const samples=ids.size<2?[]:shuffle(chosen,random).map(x=>({
    quote:x.quote,question:x.question,answer:order.indexOf(x.id),
    shared:chosen.some(y=>x.key&&y.key===x.key&&x.id!==y.id)
  }));
  return {speakers,samples};
}
