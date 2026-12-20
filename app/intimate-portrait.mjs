import {parseTastes,preferenceWeights} from './public/ghost-import.js';
import {playIntimacyText,hasDirectIntimacy,interviewTraits} from './play/intimacy-profile.mjs';

export const detail=(p,k)=>typeof p?.values?.[k]?.value==='string'?p.values[k].value.trim():'';
export const scale=(p,k)=>{
  const n=p?.values?.[k]?.value;
  return Number.isFinite(n)&&n>=0&&n<=10?(n-5)/5:0;
};
export const normalizeIntimateTag=text=>typeof text==='string'?text.normalize('NFC').trim().toLowerCase().replace(/\s+/gu,' '):'';
const tags=value=>new Set((typeof value==='string'?value:'').split(/[,;\r\n]/u).map(normalizeIntimateTag)
  .filter(tag=>/[\p{L}\p{N}]/u.test(tag)&&!/^(?:nincs|ismeretlen|nem ismert|nem tudni|nincs megadva|semmi)\.?$/u.test(tag)));
const has=(p,k)=>Object.hasOwn(p?.values||{},k);
const subjects=/^(?:szereti|kedveli|élvezi|imádja|izgatja|nagyon szereti|rajong|kíváncsi)\b/iu;
const blocked=/[?„”"]|(?:^|[^\p{L}])(?:nem|csak ha|régen|talán|vagy|soha|tilos|utálja|kerüli|szeretné|partnere|másik|palor|lehet|lenne|de)(?!\p{L})/iu;
// Positive self-statements provide weak evidence of a taste. They are never
// upgraded into hard requirements, a fetish, a scene fact or a saved score.
const motifs=[
  ['csók',/csók/iu],['ölelés',/ölel|összebúj/iu],['simogatás',/simogat/iu],
  ['masszázs',/masszázs|masszíroz/iu],['szerepcsere',/szerepcser/iu],
  ['játékosság',/játékos|csipkel/iu],['közelség',/közelség/iu],
  ['előjáték',/(?:hosszú|sok|alapos) előjáték/iu],['lassú tempó',/lassú|ráérős|komótos/iu],
  ['nyugodt tempó',/nyugodt|kényelmes/iu],['gyors tempó',/gyors|pörgős/iu],['gyengédség',/gyengéd|gyöngéd/iu],
  ['figyelmesség',/figyelmes|odaadó|gondoskodó/iu],['határozottság',/határozott|erőteljes/iu],
  ['szenvedély',/szenvedélyes/iu],['kölcsönösség',/kölcsönös/iu],
  ['szemkontaktus',/szemkontakt/iu],['hátulról',/hátulról/iu],
  ['selyem',/\bsely(?:em|met)\b/iu],['latex',/\blatex(?:et|ben)?\b/iu]
];
export function impliedTastes(p){
  if(has(p,'weighted_tastes'))return [];
  const text=playIntimacyText(p)||detail(p,'intimacy');
  const found=new Map();
  for(const sentence of text.split(/(?<=[.!?])\s+|[;\n]+/u)){
    const full=sentence.trim();
    // Keep an unambiguous leading description even when the location or
    // the other man's part in the next clause has multiple alternatives.
    const pace=/^tempója\s+/iu.test(full);
    if(!pace&&!subjects.test(full))continue;
    const s=full.split(/,\s+(?:ahol|ha|amikor|aztán|miközben|utána|amiben|amelyben)\s+/iu)[0];
    if(blocked.test(s)||s.length>350||/feltételez|korábban|javaslat|hipotézis/iu.test(full))continue;
    if(pace){
      const style=/^tempója (egyenletes|barátságos|visszafogott|spontán|csendes|kitartó|váltakozó|diszkrét|közepes|nyers|vad|kontrollált|lelkes|közvetlen|laza|nevetős|forró|viccelős|domináns)(?!\p{L})/iu.exec(s);
      if(style){
        const tag=style[1].toLowerCase()+' tempó';
        found.set(tag,{tag,weight:3,source:'description'});
      }
    }
    const weight=/^(?:imádja|rajong)/iu.test(s)?5:/^nagyon szereti/iu.test(s)?4:/^kíváncsi/iu.test(s)?2:3;
    for(const [tag,re] of motifs)if(re.test(s)&&!found.has(tag))found.set(tag,{tag,weight,source:'description'});
  }
  if(found.has('lassú tempó')&&found.has('gyors tempó')){
    found.delete('lassú tempó');found.delete('gyors tempó');
  }
  return [...found.values()];
}
export function tastes(p,traits=interviewTraits(p)){
  const rows=parseTastes(detail(p,'weighted_tastes')).rows;
  const limits=tags(detail(p,'turn_offs'));
  const listed=tags(has(p,'fetishes')?detail(p,'fetishes'):traits.fetishes?.replace(/\([^()]*\)/gu,''));
  const items=new Map(impliedTastes(p).map(t=>[t.tag,t]));
  for(const tag of listed)items.set(tag,{tag,weight:4,source:'fetish'});
  for(const row of rows){
    if(!row.weight)limits.add(row.tag);
    items.set(row.tag,{...row,source:'manual'});
  }
  for(const tag of limits)items.delete(tag);
  const preferred=[...items.values()].sort((a,b)=>b.weight-a.weight);
  return {preferred,limits,listed:new Set([...listed].filter(tag=>limits.has(tag)||(items.get(tag)?.weight||0)>=3))};
}
export function complementary(a,b){
  if(!a||!b)return true;
  if(a==='együtt'||b==='együtt')return a===b||a==='látni'||b==='látni';
  return a!==b;
}
export function commonTastes(a,b){
  const found=[];
  for(const t of a.preferred||[]){
    const u=b.preferred?.find(r=>r.tag===t.tag);
    if(!u||!complementary(t.direction,u.direction)||a.limits.has(t.tag)||b.limits.has(t.tag))continue;
    const weight=Math.min(t.weight,u.weight);
    if(weight>=2)found.push({tag:t.tag,weight});
  }
  return found.sort((x,y)=>y.weight-x.weight);
}
export function tasteCue(p,mode){
  const {preferred,limits}=tastes(p);
  const chosen=preferred.filter(t=>t.source==='manual'&&(mode!=='flirt'||t.weight>=3));
  const rows=[];
  if(mode!=='flirt'){
    const excluded=[...limits].filter(t=>!tags(detail(p,'turn_offs')).has(t));
    if(excluded.length)rows.push('Kizárt: '+excluded.join(', '));
  }
  if(!limits.has('szex')&&chosen.length){
    const show=mode==='flirt'?chosen.slice(0,1):chosen;
    rows.push('Saját ízlés, legerősebb elöl: '+show.map(t=>t.tag+' ('+preferenceWeights[t.weight]+', '+t.direction+')').join('; '));
  }
  return rows.join('\n');
}

// Short behavioral cues, kept separate from identity, the current physical
// role, and the evidence of a previous encounter.
const contrasts={
  libido:['időzz el a ráhangolódásnál','hamar hangot adhatsz a vágyadnak'],
  sexual_initiative:['válaszolj egy jelre','indíts saját ötlettel'],
  dominance:['hagyd rá a vezetést','ajánld fel, hogy te vezetsz'],
  role_flexibility:['maradj a bevált szerepnél','rákérdezhetsz a cserére'],
  experimentation:['a bevált kedvencedből indulj ki','egy új lehetőségre kérdezhetsz rá'],
  inhibition:['könnyen kimondod, mit kívánsz','egy félbehagyott mondat is árulkodhat'],
  body_confidence:['óvatosan mutatod magad','magabiztosan vállalod a tested'],
  passion:['visszafogott jelzések','szenvedélyes reakció'],
  intimate_attachment:['élvezd a pillanatot ígéret nélkül','fontos neked az érzelmi közelség'],
  possessiveness:['természetesen hagysz neki teret','ha másról mesél, a saját féltékenységedről beszélhetsz'],
  renewed_desire:['jólesik a hosszabb szünet','később újra kedvet kaphatsz'],
  arousal_speed:['lassan izzít fel','könnyen izgalomba jössz'],
  body_control:['nehezen leplezed az érzetet','fegyelmezetten jelzel'],
  stamina:['tarts lélegzetvételnyi szünetet','jól bírod a kitartott ritmust'],
  recovery_speed:['adj magadnak időt pihenni','gyorsan kipihenheted magad']
};
export function disposition(p,phase,turn=0){
  const keys=phase==='after'?['intimate_attachment','recovery_speed','renewed_desire']:
    phase==='building'?['body_control','stamina','passion','dominance','role_flexibility','arousal_speed']:
    ['sexual_initiative','libido','experimentation','inhibition','body_confidence','possessiveness'];
  const available=keys.filter(k=>Math.abs(scale(p,k))>=.4);
  return available.slice(0,2).map((_,i)=>available[(turn+i)%available.length])
    .map(k=>contrasts[k][Number(scale(p,k)>0)]).join(', ');
}
export function portraitCoverage(p){
  const {preferred,limits}=tastes(p);
  return {direct:hasDirectIntimacy(p),interests:preferred.length,blocked:limits.size,
    authored:preferred.filter(t=>t.source==='manual').length,
    inferred:preferred.filter(t=>t.source==='description').length};
}
export function portraitPreview(p){
  if(!p)return null;
  const {preferred,limits}=tastes(p);
  return {direct:hasDirectIntimacy(p),limits:limits.size,items:preferred.map(t=>({
    tag:t.tag,source:t.source,level:t.source==='description'?'':preferenceWeights[t.weight],direction:t.direction||''
  }))};
}
