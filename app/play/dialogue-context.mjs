import {clip} from '../world-common.mjs';
import {recentExchanges} from '../conversation-flow.mjs';

// Only fields already admitted by the profile renderer can compete here.
// The role card and protected instructions are kept separately, even in a long talk.
const topics=[
  [/munka|dolgoz|állás|műszak|ügyelet|egyetem|tanul|foglalkoz/,['occupation','identity']],
  [/napirend|holnap|hétvég|ráér|szabadid|szokás|szokt|mikor/,['weekly_routine','habits']],
  [/család|gyerek|szület|honnan|lak[szik]|otthon|múltad/,['identity','residence','birth_date']],
  [/hogy vagy|mi bánt|félsz|félelem|aggód|zavar|düh|bajod/,['fears','conflicts','coping','emotional_traits']],
  [/vágy|szeretn|terv|jövő|álmo|érdekel/,['goals','attraction']],
  [/tetsz|csók|vonz|kapcsolat|köztünk|szex|szeretsz/,['attraction','sexuality','intimacy','relationship_speech']],
  [/hajad|szemed|külső|kinéz|test[ée]|tetovál/,['appearance_summary','appearance_detail']]
];
const base=new Map(Object.entries({
  speech:90,personality:88,identity:86,goals:84,occupation:80,appearance_summary:78,
  fears:71,relationship_speech:68,habits:56,conflicts:54,coping:51,attraction:49
}));
const fold=s=>String(s||'').toLocaleLowerCase('hu');
const words=s=>new Set((fold(s).match(/\p{L}{5,}/gu)||[]).map(w=>w.slice(0,5)));
function matching(sentence,keys){
  let score=0;
  for(const key of words(sentence))if(keys.has(key))score++;
  return Math.min(score,3);
}
// Quote a contiguous passage. Never stitch together distant clauses of a fact.
function excerpt(value,max,keys){
  const text=String(value).trim().slice(0,4800);
  if(text.length<=max)return text;
  const parts=text.split(/(?<=[.!?])\s+|\n+/u);
  let best=0,score=0;
  if(keys.size)for(let i=0;i<parts.length;i++){
    const n=matching(parts[i],keys);
    if(n>score){score=n;best=i;}
  }
  let result=parts[best];
  for(let i=best+1;i<parts.length&&result.length+1+parts[i].length<=max;i++)result+=' '+parts[i];
  return clip(result,max);
}

export function fitProfile(rows,head,{text='',explicit=false}={}){
  const budget=explicit?4600:3600;
  const render=list=>[...head,...list.map(row=>row.line)].join('\n');
  const full=render(rows);
  const query=fold(text).slice(0,1800),keys=words(query);
  if(full.length<=budget){
    return render(rows.map(r=>r.scale||r.id==='speech'||String(r.value).length<=700?r:
      {line:r.label+excerpt(r.value,700,keys)}));
  }
  const relevant=new Set(topics.filter(([re])=>re.test(query)).flatMap(([,ids])=>ids));
  const ranked=rows.map(({id,value,line,label,scale,sensitive},index)=>{
    if(scale)return {index,line,priority:95,scale};
    const match=matching(value,keys),focus=relevant.has(id);
    const priority=(base.get(id)||25)+(focus?70:0)+match*15+(sensitive?55:0);
    const size=id==='speech'?420:focus||sensitive||match?300:200;
    const essential=['speech','personality','identity','goals','appearance_summary'].includes(id)||explicit&&id==='intimacy';
    const lineText=excerpt(value,size,id==='speech'?new Set():keys);
    return {index,line:label+lineText,priority,essential,focus,match};
  }).sort((a,b)=>b.priority-a.priority||a.index-b.index);
  // Even a long role card should leave the answer to an explicit question available.
  const relevantRow=ranked.find(row=>row.focus&&!row.essential);
  if(relevantRow)relevantRow.essential=true;
  const matchingRow=ranked.filter(row=>row.match).sort((a,b)=>b.match-a.match)[0];
  if(matchingRow)matchingRow.essential=true;
  const essentialSize=ranked.reduce((n,r)=>n+(r.scale||r.essential?r.line.length+1:0),0);
  let left=Math.max(budget-head.join('\n').length,essentialSize);
  let reserve=essentialSize;
  const selected=[];
  for(const row of ranked){
    if(row.essential||row.scale)reserve-=row.line.length+1;
    if(row.line.length+1>left-reserve)continue;
    selected.push(row);
    left-=row.line.length+1;
  }
  return render(selected.sort((a,b)=>a.index-b.index));
}

// Once a running summary covers the old exchanges, do not pay to send them
// again. Always retain complete turns including every guest and silent start.
export function dialogueWindow(history,memo,coveredIntimacy){
  if(coveredIntimacy)return recentExchanges(history,6,5200);
  const covered=memo?.text&&Number.isInteger(memo.lines)?memo.lines:0;
  if(covered){
    const shorter=recentExchanges(history,5,3200);
    if(history.length-shorter.length<=covered)return shorter;
    const normal=recentExchanges(history,10,7500);
    if(history.length-normal.length<=covered)return normal;
  }
  // With no usable summary, preserve the original ten exchanges (18k).
  return recentExchanges(history);
}

// Already public or personally witnessed facts only. Keep the latest one,
// then favour the subject Palor is asking about. Preserve chronology.
export function momentLines(lines,text,limit=4){
  const distinct=[...new Set(lines.slice().reverse())].reverse();
  if(distinct.length<=limit)return distinct;
  const keys=words(text);
  return distinct.map((line,i)=>({line,i,score:i===distinct.length-1?4:matching(line,keys)}))
    .sort((a,b)=>b.score-a.score||b.i-a.i).slice(0,limit)
    .sort((a,b)=>a.i-b.i).map(r=>r.line);
}
