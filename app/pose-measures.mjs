// Local visual input only. Never forward profile prose to a participant.
const fold=s=>s.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replace(/(\d),(\d)/g,'$1.$2');
const rules={
  mouthLength:['szajureg hossza|oral cavity length',2,20],throatLength:['garat hossza|pharynx length',1,20],
  canalLength:['analis csatorna hossza|vegbelcsatorna hossza|anal canal length',1,12],
  rectalLength:['vegbel hossza|rectal length',3,35],
  height:['testmagassag|magassag|height',100,260],shoulder:['vallszelesseg|vall szelessege|shoulder width',25,75],
  chest:['mellkas(?:kerulet| korfogat)?|mellboseg|mellkorfogat|chest circumference',55,180],
  waist:['derek(?:boseg|korfogat|kerulet)?|waist',40,190],hip:['csipo(?:boseg|korfogat|kerulet)|hip circumference',55,180],
  thigh:['comb(?:korfogat|kerulet)|thigh circumference',25,110],arm:['felkar(?:korfogat|kerulet)|bicepsz|upper arm circumference',15,70],
  erect:['mereven|merev(?: allapotban| hossz(?:a)?)?|erekcioban|felallva|erektalt(?: hossz)?|erect length',2,50],
  resting:['ernyedten|ernyedt(?: allapotban| hossz(?:a)?)?|petyhudten|petyhudt(?:en)?|nyugalmi(?: hossz(?:a)?)?|lankan|flaccid length',1,40],
  restingGirth:['nyugalmi (?:korfogat|kerulet)|ernyedt (?:korfogat|kerulet)|flaccid girth',3,32],
  restingDiameter:['nyugalmi atmero|ernyedt atmero|flaccid diameter',1,10],
  girth:['merev (?:korfogat|kerulet)|penisz(?:enek)? (?:korfogata|kerulete)|peniszkorfogat|peniszkerulet|girth',3,32],
  diameter:['penisz(?:enek)? atmeroje|peniszatmero|shaft diameter',1,10],
  glans:['makk(?:janak)? (?:atmeroje|szelessege)|makkatmero|glans diameter',1,10],
  testis:['here(?:k)? (?:hossza|merete)|herehossz|testis length',1,10],
  scrotum:['herezacsko (?:hossza|logasa)|scrotal length',2,20]
};
// Ignore proposed or uncertain clauses without splitting a decimal number
// or the abbreviation "kb.". The same filter applies to stage and preview.
export function statedAppearance(source){
  return fold(source).split(/\[(?:uj javaslat|javaslat|hipotezis|new proposal|proposal)\]/)[0]
    .replace(/\bkb\./g,'kb')
    .split(/(?<!\d)\.|\.(?!\d)|[!;\n]/u)
    .filter(part=>!/[?]|\b(?:nem|nincs|ismeretlen|talan|valoszinuleg|bizonytalan|feltetelezett|not|unknown|perhaps|maybe)\b/.test(part))
    .join('; ');
}
export function measurements(sources,{heightOnly=false}={}){
  const out={};
  for(const source of sources){
    if(typeof source!=='string')continue;
    const raw=fold(source).split(/\[(?:uj javaslat|javaslat|hipotezis|new proposal|proposal)\]/)[0];
    const stated=statedAppearance(source);
    if(!heightOnly&&out.weight==null){
      const kg=stated.match(/(?:^|[^\d.])(\d{2,3}(?:\.\d+)?)(?:\s*[-–]\s*(\d{2,3}(?:\.\d+)?))?\s*kg\b/);
      if(kg&&+kg[1]>=30&&+(kg[2]||kg[1])<=350&&+(kg[2]||kg[1])>=+kg[1])out.weight=(+kg[1]+ +(kg[2]||kg[1]))/2;
    }
    const genital=/penisz|himvesszo|fallosz|farka|mereven|erekcio|makk|herezacsko|penis\b/.test(raw);
    for(const [key,[label,min,max]] of Object.entries(rules)){
      if(heightOnly&&key!=='height')continue;
      if(out[key]!=null||(!genital&&['erect','resting'].includes(key)))continue;
      const s=['height','shoulder','chest','waist','hip','thigh','arm'].includes(key)?stated:raw;
      const unit=String.raw`(\d{1,3}(?:\.\d+)?)(?:\s*[-–]\s*(\d{1,3}(?:\.\d+)?))?\s*(cm|mm|m)\b`;
      const suffix=key==='girth'&&genital?'|korfogata|kerulete':'';
      let m=s.match(new RegExp('(?:^|[^a-z])(?:'+label+suffix+')(?:a|e)?(?:\\s+(?:penisz|hossza|kb\\.?|kore|korulbelul|hossz)){0,2}\\s*[:=~-]?\\s*'+unit));
      if(!m&&key==='height')m=s.replace(/(?:mell|csipo|derek|comb|vall)[a-z ]{0,22}[:=]?\s*\d{3}\s*cm/g,'').match(/(?:^|[^\d.])(1[4-9]\d|2[0-2]\d)(?:\s*[-–]\s*(1[4-9]\d|2[0-2]\d))?\s*(cm)\b(?!\s*(?:mell|derek|csipo|kerulet))/);
      if(!m&&['erect','resting'].includes(key)&&genital)m=s.match(new RegExp(unit+'(?:-es)?\\s+(?:'+label+')(?![a-z])'));
      if(!m)continue;
      const scale={cm:1,mm:.1,m:100}[m[3]],a=+m[1]*scale,b=+(m[2]||m[1])*scale;
      if(a>=min&&b>=a&&b<=max)out[key]=Number(((a+b)/2).toFixed(4));
    }
    if(heightOnly){if(out.height!=null)break;continue;}
    if(out.cut==null&&/korulmetelt|korulmeteletlen|nincs korulmetelve|nem korulmetelt/.test(raw)&&!/ismeretlen|nem ismert|bizonytalan/.test(raw))out.cut=!/korulmeteletlen|nem korulmetelt|nincs korulmetelve/.test(raw);
    if(!out.curve&&genital)out.curve=raw.match(/(balra|jobbra|felfele|lefele)\s+(?:enyhen\s+)?(?:gorbul|hajlik|ivelt)/)?.[1];
    if(out.restingGirth&&out.restingDiameter==null)out.restingDiameter=out.restingGirth/Math.PI;
    if(out.girth&&out.diameter==null)out.diameter=out.girth/Math.PI;
  }
  return Object.fromEntries(Object.entries(out).filter(([,v])=>v!=null));
}
// Local evidence only. Keep the same source order for stage, pose and image
// planning. Raw values must not leave the local visual resolver.
export function appearanceSources(one,id){
  let values={};
  try{values=JSON.parse(one('SELECT value FROM application_settings WHERE key=?','ghost:character:'+id)?.value||'{}').values||{};}catch{}
  const relevant=/anatom|appearance|height|weight|testsuly|testtomeg|body|physique|measure|genital|penis|testis|looks|kulso|megjelenes|testalkat|meret|magassag|nemiszerv|^(?:(?:eye|hair)_?colou?r|(?:szem|haj)_?szin|eyes|hair|build)$/;
  const feature=/^(?:face(?:_shape)?|arc(?:forma)?|jaw(?:line)?|allkapocs|nose|orr|eyebrows?|szemoldok|eye_shape|hair(?:line|_style|_length|_texture)|hajvonal|facial_hair|beard|szakall|moustache|bajusz|chest_hair|abdomen|belly|distinctive_marks)$/;
  const entries=Object.entries(values).filter(([k,v])=>(relevant.test(fold(k))||feature.test(fold(k)))&&typeof v?.value==='string'&&(v.kind==='fact'||/^\s*\[(?:kánon|canon)\]/iu.test(v.value)));
  const fields=visibility=>entries.filter(([,v])=>(v.visibility==='creator')===visibility)
    .sort(([a],[b])=>rank(a)-rank(b)).map(([k,v])=>({source:visibility?'creator':'profile',field:fold(k),text:k.replace(/_/g,' ')+' '+v.value}));
  const rank=k=>['anatomy','appearance_detail','appearance_summary'].includes(k)?['anatomy','appearance_detail','appearance_summary'].indexOf(k):3;
  return [...fields(true),{source:'canon',text:one('SELECT appearance FROM canon WHERE character_id=? ORDER BY rowid DESC LIMIT 1',id)?.appearance},
    ...fields(false),{source:'legacy',text:one('SELECT appearance FROM characters WHERE id=?',id)?.appearance}].filter(s=>s.text);
}
export function poseMeasures(one,id,options){
  return measurements(appearanceSources(one,id).map(s=>s.text),options);
}
