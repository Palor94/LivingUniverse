// Local, explainable matching of Hungarian scene descriptions. No provider calls.
// This recognizes a bounded vocabulary, not unrestricted semantic understanding.
const fold=s=>String(s||'').normalize('NFD').replace(/\p{M}/gu,'').toLocaleLowerCase('hu');
const GENERIC=/^(egy|ket|harom|ferfi|ember|szemely|alak|figura|kep|foto|lathat|latsz|mutat|teljes|reszben|test|felso|also|arc|kivag|nez[eo]t|kamera|jelenet|valaki|valami|most|hogy|mint|ilyen|olyan|mellett|elott|utan|kozep|kozel|the$|with$|image$|person$|visible$|man$)/;
const CONCEPTS={
  reading:/^(olvas|konyv|reading|reads|book)/,
  train:/^(vonat|vasut|vagon|train|railway|carriage)/,
  stretching:/^(nyujt|bemelegit|stretch)/,
  car:/^(auto|kocsi|jarmu|motorhaz|motorter|engine|vehicle|car$)/,
  repairing:/^((?:meg)?(?:szerel(?!m|em|esem)|javit)|motorter|motorhaz|repair|maintenance|engine)/,
  mug:/^(bogr|csesz|mug|cup$)/,
  coffee:/^(kave|coffee)/,
  drinking:/^(isz(?:ik|om|ol|unk|tok|nak)|iva[sr]|ivo|korty|drink|sip)/,
  cooking:/^(foz|sut[no]|sut[ue]|labas|labos|serpenyo|tuzhely|cook|stove|saucepan)/,
  kitchen:/^(konyha|kitchen)/,
  eating:/^(eszik|eszem|eszel|eszunk|eves$|vacsora|ebed|reggeli|eat|dining|dinner|lunch)/,
  exercise:/^(edz|sportol|tornaz|kondiz|sulyzoz|gym|workout|exercise)/,
  running:/^(fut|kocog|jog|running)/,
  walking:/^(seta|gyalog|walking|walks)/,
  shower:/^((?:le|meg)?zuhany|(?:le|meg)?tusol|shower)/,
  swimming:/^(uszi|uszo|uszn|uszik|medence|swim|pool)/,
  sleeping:/^(alsz|alud|alvo|sleep)/,
  kissing:/^((?:meg)?csok(?!i)|kiss)/,
  hugging:/^((?:meg|at|ossze)?olel|atkarol|(?:oda|hozza|ossze)?buj|hug|embrac|cuddl)/,
  sitting:/^(?:le|oda|melle|at|be|ide)?ul(?:ok|sz|unk|nek|tem|jetek|junk|ve|es|o|t)?$|^sitting$/,
  standing:/^(?:ott|melle|oda)?all(?:ok|sz|unk|nak|tam|va|o)?$|^standing$/,
  lying:/^(?:(?:le|oda|melle|hanyatt)?(?:feksz|fekv|fekud)|hever|lying)/,
  kneeling:/^(?:(?:le|oda)?terdel|negykezlab|kneeling)/,
  crouching:/^(?:le)?guggol|^crouching/,
  bending:/^(?:elore|le|oda)hajol|^bending/,
  leaning:/^(?:(?:hatra|oda|neki)?dol(?:ok|sz|unk|nek|ve)?$|tamaszkod|leaning)/,
  posing:/^(?:pozol|posing)/,
  talking:/^(?:beszelget|tarsalog|cseveg|dumal|talking)/,
  gesturing:/^(?:gesztikulal|mutogat|gesturing)/,
  looking_back:/^(?:visszanez|hatranez)/,
  looking_away:/^(?:felrenez|elnez(?:ek|unk|nek)$)/,
  resting:/^(?:pihen|lazit|relaxal|resting)/,
  sunbathing:/^(?:napoz|sutkerez|sunbath)/,
  fishing:/^(?:horgasz|pecaz|fishing)/,
  cards:/^(?:kartyaz|pokerez|ultiz|zsugaz)/,
  urinating:/^(?:vizel|pisil|hugyoz|piss|urinating)/,
  washing_hands:/^kezmos/,
  grooming:/^(?:borotval|fesulkod|szepitkez|grooming)/,
  touching:/^(?:(?:meg)?erint(?:em|i|esz|ed|juk|es|elek|eni)?$|(?:meg|vegig)?simogat|(?:meg|vegig)simit|cirogat|touching)/,
  undressing:/^(?:(?:le)?vetkoz|vetkez|levetkez|undressing)/,
  intimacy:/^(?:egyuttlet|szeretkez|szex(?:el|ualis|et|re|ben|nel|$)|intimitas|intimacy)/,
  interview:/^(?:interju|riport)/,
  selfie:/^(szelfi|tukorszelfi|selfie)/,
  phone:/^(telefon|mobil|phone)/,
  sofa:/^(kanape|pamlag|sofa|couch)/,
  bed:/^(?:agy(?:on|ban|ba|ra|rol|bol|ak\w*|nal|hoz)?|bed)$/,
  chair:/^(?:(?:forgo|irodai)?szek(?:en|ben|be|re|ek\w*)?|fotel\w*|chair)$/,
  pier:/^(?:steg\w*|pier)$/,
  bathtub:/^(?:(?:furdo)?kad(?:ban|ba|nal|on)?|bathtub)$/,
  bedroom:/^(haloszoba|agyban|agyon|agy$|bedroom|bed$)/,
  hospital:/^(korhaz|korter|hospital|ward$)/,
  oral_activity:/^(oralis|szop|leszop|oral$|fellatio|blowjob)/,
  manual_activity:/^(maszturb|onkieleg|kiverem|masturb|manual$|handjob)/,
  // Owner audit 2026-12-01: everyday Hungarian words for intercourse count, so the act can be matched.
  penetration:/^(behatol|penetrat|anal|kozosul|intercourse|dug[jo]?$|dugl|dugo[mt]|dugas|basz|kefel|lovagol|seggbe|fenekbe|beled$|belem$|benned$|bennem$)/,
  office:/^(iroda|munkahely|office)/,
  forest:/^(erdo|erdei|forest|woodland)/,
  stream:/^(patak|stream|creek)/,
  gate:/^(kapu|gate)/,
  beach:/^(strand|tengerpart|beach|seaside)/,
  garden:/^(kert|udvar|garden|yard)/
};
function positiveWords(text){
  const tokens=fold(text).match(/[\p{L}\p{N}]+|[.!?;,]/gu)||[],out=[];
  let negated=false;
  for(const token of tokens){
    if(/^[.!?;,]$/.test(token)||['hanem','viszont','de','but','instead'].includes(token)){negated=false;continue;}
    if(['nem','ne','nincs','nincsen','nelkul','not','no','without','never'].includes(token)){negated=true;continue;}
    if(!negated)out.push(token);
  }
  return out;
}
export function sceneConcepts(text){
  const tokens=positiveWords(text);
  const concepts=new Set(Object.entries(CONCEPTS).filter(([,r])=>tokens.some(t=>r.test(t))).map(([id])=>id));
  const phrase=tokens.join(' ');
  if(/\begymas(ra| szemebe) nez|\bnez\w* egymas(ra| szemebe)/.test(phrase))concepts.add('looking_at_each_other');
  if(/\b(?:kezen fog|megfog\w* (?:a )?kez|fog\w* egymas kezet)/.test(phrase))concepts.add('holding_hands');
  if(/\b(?:kezet mos|(?:meg)?mos\w* (?:a )?kez)/.test(phrase))concepts.add('washing_hands');
  if(/\bkezzel (?:inger|kenyeztet)/.test(phrase))concepts.add('manual_activity');
  if(/\b(?:haj\w* (?:torol|torl|szarit)|(?:meg)?(?:torol|torl|szarit)\w* (?:a )?haj)/.test(phrase))concepts.add('drying_hair');
  if(/\b(?:levesz|levessz|levet|lehuz)\w* (?:a |az )?(?:ing|polo|nadrag|furdonadrag|alsonadrag|ruha)/.test(phrase))concepts.add('undressing');
  if(/\b(?:mikrofont (?:tart|fog)|mikrofon\w* (?:a )?kez)/.test(phrase))concepts.add('holding_microphone');
  if(/\b(?:papirt (?:tart|fog)|papir\w* (?:a )?kez)/.test(phrase))concepts.add('holding_paper');
  if(concepts.has('train')&&!concepts.has('repairing'))concepts.delete('car');
  return concepts;
}

// A common room or prop cannot stand in for what is actually happening there.
// Prefer established contact to a suggestion in dialogue or a past activity.
const contactConcepts=new Map([['szop','oral_activity'],['behatol','penetration'],['maszturbál','manual_activity']]);
const contact=new Set(contactConcepts.values());
const postures=new Set(['sitting','standing','lying','kneeling','crouching','leaning','bending']);
const supports=new Set(['sofa','bed','chair','pier','bathtub']);
const activities=new Set(['reading','stretching','repairing','coffee','drinking','cooking','eating','exercise','running','walking',
  'shower','swimming','sleeping','kissing','hugging','selfie','posing','talking','gesturing','looking_back','looking_away',
  'resting','sunbathing','fishing','cards','urinating','washing_hands','grooming','touching','undressing','intimacy','interview',
  'looking_at_each_other','holding_hands','holding_microphone','holding_paper','drying_hair',...contact]);
export function sceneRequirements(currentTurn,acts=[]){
  const text=String(currentTurn||'').slice(-1600);
  const concepts=[...sceneConcepts(text)];
  const narrated=[...text.matchAll(/\*([^*]+)\*/gu)].map(m=>({text:m[1],concepts:[...sceneConcepts(m[1])]}))
    .findLast(a=>a.concepts.some(c=>activities.has(c)||postures.has(c)));
  const tracked=acts.filter(a=>contactConcepts.has(a.act));
  const focus=narrated?.concepts||concepts;
  const named=focus.filter(c=>contact.has(c));
  const actions=focus.filter(c=>activities.has(c));
  const poses=focus.filter(c=>postures.has(c));
  const required=tracked.length?[...new Set(tracked.map(a=>contactConcepts.get(a.act)))]:named.length?named:
    actions.length?actions:poses;
  const paired=required.some(c=>['oral_activity','penetration','kissing','hugging','holding_hands','looking_at_each_other'].includes(c))||
    poses.length>0&&positiveWords(narrated?.text||text).some(w=>w.endsWith('unk')&&poses.some(p=>CONCEPTS[p].test(w)));
  return {required,poses,supports:poses.length?focus.filter(c=>supports.has(c)):[],
    participants:[...new Set(tracked.flatMap(a=>[a.by,a.to]))],paired,hasContext:!!(concepts.length||required.length)};
}
const meaningful=text=>new Set(positiveWords(text).filter(w=>w.length>3&&!GENERIC.test(w)).map(w=>w.slice(0,7)));

// Only directly observed, non-uncertain fields supplement the display caption.
export function observationText(raw,document=null){
  if(!raw||typeof raw!=='object')return '';
  const fields=[];const scene=raw.scene_details;
  const value=(id,original)=>{const edit=document?.fields?.[id];return edit?.state==='rejected'?'':edit?.state==='accepted'?edit.value?.hu||'':original||'';};
  if(scene?.environment&&!scene.environment.uncertain)fields.push(value('environment',scene.environment.observed_function?.hu));
  for(const a of scene?.activities||[])if(!a.uncertain)fields.push(value('activity:'+a.id,a.activity?.hu),value('position:'+a.id,a.position?.hu));
  for(const [i,t]of (raw.tags||[]).entries())if(!t.uncertain&&['action','background','clothing','pose'].includes(t.category))fields.push(value('tag:'+i,t.hu));
  return fields.join(' ');
}

export function matchMediaContext(context,description,observed='',requirements=null,reviewedActions=null){
  if(!String(context||'').trim()&&!requirements)return {score:0,concepts:[],word_overlap:0};
  // The newest turn matters most; generic camera/people words contribute nothing.
  const recent=String(context||'').slice(-1600),query=sceneConcepts(recent),image=sceneConcepts(`${description||''}. ${observed}`);
  if(reviewedActions){
    // A book in the room does not establish reading. Use only observed actions,
    // retaining setting and object words from the reviewed description for ranking.
    for(const c of image)if(activities.has(c)||postures.has(c))image.delete(c);
    for(const c of reviewedActions)image.add(c);
  }
  for(const c of requirements?.required||[])query.add(c);
  const concepts=[...query].filter(c=>image.has(c));
  const qWords=meaningful(recent),iWords=meaningful(`${description||''} ${observed}`);
  const overlap=[...iWords].filter(w=>qWords.has(w)).length;
  const fit={score:Math.min(8,concepts.length*3+Math.min(2,overlap)),concepts,word_overlap:overlap};
  if(requirements){
    const required=requirements.required;
    fit.matchesAction=required.length?required.some(c=>image.has(c)):!reviewedActions&&![...image].some(c=>activities.has(c));
    if(requirements.supports?.length&&!requirements.supports.some(c=>image.has(c)))fit.matchesAction=false;
    if(requirements.poses?.length&&[...postures].some(c=>image.has(c))&&!requirements.poses.some(c=>image.has(c)))fit.matchesAction=false;
    if(reviewedActions){
      // Sitting together is not enough to illustrate a hug, or vice versa.
      if(required.every(c=>postures.has(c))&&reviewedActions.some(c=>activities.has(c)))fit.matchesAction=false;
      // A shared secondary activity cannot stand in for the one specified.
      if(required.includes('talking')&&required.length>1&&!required.some(c=>c!=='talking'&&image.has(c)))fit.matchesAction=false;
      if(required.includes('coffee')&&required.includes('drinking')&&!image.has('coffee'))fit.matchesAction=false;
    }
  }
  return fit;
}
