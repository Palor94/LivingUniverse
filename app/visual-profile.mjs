import {appearanceSources,measurements,statedAppearance} from './pose-measures.mjs';

// Only finite vocabulary and bounded drawing dimensions may supplement the
// approved notes. Never forward field names, prose, guesses or measurements
// of internal anatomy as appearance instructions.
const colours={
  kek:'blue',barna:'brown',sotetbarna:'dark brown',vilagosbarna:'light brown',
  zold:'green',szurke:'grey',fekete:'black',mogyorobarna:'hazel',voros:'red',
  szoke:'blond',osz:'grey',feher:'white',brown:'brown',blue:'blue',black:'black',
  green:'green',grey:'grey',gray:'grey',hazel:'hazel',blond:'blond',red:'red',white:'white',
  'dark brown':'dark brown','light brown':'light brown'
};
const builds={sovany:'thin',vekony:'slim',karcsu:'slim',sportos:'athletic',izmos:'muscular',zomok:'stocky',pocakos:'prominent belly',testes:'heavyset',kover:'heavyset',
  thin:'thin',slim:'slim',athletic:'athletic',muscular:'muscular',stocky:'stocky',heavyset:'heavyset'};
const widths={szeles:'wide',keskeny:'narrow',wide:'wide',narrow:'narrow'};
const lengths={rovid:'short',hosszu:'long',kozepes:'medium',felhosszu:'medium',short:'short',long:'long'};
const density={ritka:'sparse',gyer:'sparse',suru:'dense',eros:'dense',dus:'dense',sparse:'sparse',dense:'dense',thick:'dense'};
const eyes='szem(?:e|u|ei|szin|szine| szin)?|eyes?|eye colou?r';
const hair='haj(?:a|u|szin|szine| szin)?|hair(?: colou?r)?';
const textures={hullamos:'wavy',gondor:'curly',egyenes:'straight',wavy:'wavy',curly:'curly',straight:'straight'};
const shapes={...widths,kerek:'round',ovalis:'oval',szogletes:'angular',hosszukas:'oblong',telt:'full',round:'round',oval:'oval',square:'square'};
const thickness={vastag:'thick',vekony:'thin',thick:'thick',thin:'thin'};
const hairTerms=Object.keys({...lengths,...colours,...textures,...density}).join('|');
// Compile once. Allow lists of known hair adjectives, never arbitrary words between a trait and its subject.
function trait(key,subject,values){
  const words=Object.keys(values).join('|');
  const other=subject===hair?'(?:(?:,\\s*|\\s+)(?:'+hairTerms+')){0,3}':'';
  const pattern=new RegExp('\\b(?:('+words+')'+other+'\\s+(?:'+subject+')|(?:'+subject+')(?:\\s*[:=-]\\s*|\\s+)('+words+'))\\b','g');
  return {key,pattern,values};
}
const traits=[
  trait('eyes',eyes,colours),trait('hair',hair,colours),
  trait('build','testalkat(?:a|u)?|alkat(?:a|u)?|build',builds),
  trait('face','arc(?:a|u|forma|formaja)?|face(?: shape)?',shapes),
  trait('jaw','allkapocs|allkapcsa|allkapcsu|allvonal(?:a)?|jaw(?:line)?',{...widths,eros:'strong',szogletes:'square',hatarozott:'defined',strong:'strong',square:'square'}),
  trait('nose','orr(?:a|u)?|nose',{...widths,...lengths,egyenes:'straight',sas:'aquiline',pisze:'upturned',straight:'straight',aquiline:'aquiline'}),
  trait('brows','szemoldok(?:e|u)?|eyebrows?',{...density,...thickness,ivelt:'arched',egyenes:'straight',arched:'arched'}),
  trait('eyeShape',eyes+'|eye shape',{mandulavagasu:'almond',kerek:'round',melyenulo:'deep-set','melyen ulo':'deep-set',almond:'almond',round:'round'}),
  trait('hairLength',hair,lengths),trait('hairTexture',hair,textures),
  trait('hairline','hajvonal(?:a)?|hairline',{magas:'high',alacsony:'low',hatrahuzodo:'receding',ritkulo:'thinning',high:'high',receding:'receding'}),
  trait('beard','szakall(?:a|as)?|beard',{...lengths,...density,teljes:'full',nyirt:'trimmed',full:'full',trimmed:'trimmed'}),
  trait('moustache','bajusz(?:a|os)?|moustache|mustache',{...thickness,...density}),
  trait('abdomen','has(?:a|u)?|pocak(?:ja)?|belly|abdomen',{eloreugro:'projecting',eloreallo:'projecting',kidomborodo:'projecting',domboru:'rounded',kerek:'round',lapos:'flat',nagy:'large',puha:'soft',projecting:'projecting',round:'round',flat:'flat'}),
  trait('chestHair','mellkasszor(?:zet)?(?:e|a)?|mellszor(?:zet)?(?:e|a)?|chest hair',density),
  trait('bodyHair','testszor(?:zet)?(?:e|a)?|body hair',density),
  trait('armHair','karszor(?:zet)?(?:e|a)?|arm hair',density),
  trait('legHair','labszor(?:zet)?(?:e|a)?|leg hair',density)
];
const locations={alkar:'forearm',felkar:'upper arm',vall:'shoulder',arc:'face',orca:'cheek',szemoldok:'eyebrow',mellkas:'chest',nyak:'neck',hat:'back',kez:'hand'};
const marks=new RegExp('\\b(tetovalas|heg|sebhely|anyajegy) (?:a |az )?(?:(bal|jobb) )?('+Object.keys(locations).join('|')+')(?:jan|jen|an|en|on)\\b','g');
function descriptors(source){
  const found={};
  const add=(key,value)=>(found[key]??=new Set()).add(value);
  for(const s of source.split(/[.!?;\n]/u)){
    if(/\b(?:mintha|lehet|volna|lehetseges|szeretne|elkepzelt|nelkul|no|possibly|could|might|without)\b/.test(s))continue;
    for(const {key,pattern,values} of traits){
      for(const m of s.matchAll(pattern))add(key,values[m[1]||m[2]]);
    }
    if(/\b(?:kopasz|bald)\b/.test(s))add('hairLength','bald');
    if(/\b(?:borostas|borosta|stubble)\b/.test(s))add('beard','stubble');
    if(/\b(?:simara borotvalt arc|clean-shaven)\b/.test(s))add('beard','clean-shaven');
    if(/\b(?:szoros mellkas|szoros mellu|hairy chest)\b/.test(s))add('chestHair','hairy');
    for(const [,mark,side,place] of s.matchAll(marks)){
      const location=(side==='bal'?'left ':side==='jobb'?'right ':'')+locations[place];
      add(mark==='tetovalas'?'tattoo':mark==='anyajegy'?'mole':'scar',location);
    }
  }
  return Object.fromEntries(Object.entries(found).filter(([,v])=>v.size===1).map(([k,v])=>[k,[...v][0]]));
}
const dimensions=['height','weight','shoulder','chest','waist','hip','thigh','arm'];
export function visualProfile(one,id){
  const facts={},conflicts=[];
  for(const {text,source,field} of appearanceSources(one,id)){
    let raw=statedAppearance(text);
    // A standalone hair field may be a list like "short, curly". Only
    // normalize lists of recognized adjectives, never free-form clauses.
    if(['hair_style','hair_length','hair_texture','hair'].includes(field)){
      const adjectives=raw.replace(/^hair(?: style| length| texture)?\s+/,'').replace(/[;,]/g,' ').trim();
      if(adjectives.split(/\s+/).every(w=>hairTerms.split('|').includes(w)))raw=adjectives+' hair';
    }
    const m=measurements([raw]);
    const available=descriptors(raw);
    for(const k of dimensions)if(m[k]!=null)available[k]=m[k];
    for(const [key,value] of Object.entries(available)){
      if(value==null)continue;
      if(!facts[key])facts[key]={value,source};
      else if(value!==facts[key].value&&!conflicts.includes(key))conflicts.push(key);
    }
  }
  return {method:'visual-facts-v2',facts,conflicts};
}

export function visualInstructions(profiles){
  const lines=profiles.flatMap(({slot,visual_profile:profile})=>{
    if(!profile)return [];
    const values=Object.entries(profile.facts).map(([key,{value}])=>key.replace(/[A-Z]/g,c=>' '+c.toLowerCase())+' '+value+
      (typeof value==='number'?(key==='weight'?' kg':' cm'):''));
    return values.length?['Slot '+slot+' — '+values.join(', ')+'.']:[];
  });
  const known=profiles.filter(b=>b.visual_profile?.facts.height).sort((a,b)=>a.visual_profile.facts.height.value-b.visual_profile.facts.height.value);
  if(known.length>=2){
    const short=known[0],tall=known.at(-1),delta=tall.visual_profile.facts.height.value-short.visual_profile.facts.height.value;
    if(delta>0)lines.push('At equal depth and posture, slot '+tall.slot+' is '+Number(delta.toFixed(2))+' cm taller than slot '+short.slot+'.');
  }
  return lines.length?['Use these per-person visual facts in preference to conflicting descriptions.',...lines].join('\n'):'';
}
