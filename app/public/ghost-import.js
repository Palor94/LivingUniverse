// Owner decision 2026-11-15: values the owner types and saves on the profile are owner facts.
// They outrank every AI proposal or inference made before them, wherever they are read.
export const MANUAL_SOURCE='Tulajdonos kézi szerkesztése';
// Shared by the editor, field review and server. Reserve space for the five
// additions even in a saved template that used all 100 earlier slots.
export const intimateFieldLimits=Object.freeze({sexual_role:100,fetishes:300,turn_offs:300,penis_size:120,pubic_hair:160});
export const dispositionLabels=Object.freeze({
  libido:'Libidó',sexual_initiative:'Szexuális kezdeményezőkészség',dominance:'Irányítási vágy',
  role_flexibility:'Szereprugalmasság',experimentation:'Kísérletezőkedv',inhibition:'Gátlásosság',
  body_confidence:'Testi önbizalom',passion:'Szenvedélyesség',intimate_attachment:'Érzelmi kötődés az együttlét során',
  possessiveness:'Birtoklási vágy',renewed_desire:'Újabb együttlét iránti vágy',
  arousal_speed:'Izgalom gyorsasága',body_control:'Testi önfegyelem',stamina:'Állóképesség',recovery_speed:'Regenerálódás gyorsasága'
});
export const portraitText=Object.freeze({
  weighted_tastes:['Súlyozott preferenciák','Soronként egy tétel, például „masszázs | nagyon szereti | adni”. Az irány lehet adni, kapni, látni vagy együtt.'],
  palor_attraction:['Mi vonzza Palorban?', 'Külső, viselkedés vagy közös pillanat, amely megragadta.'],
  palor_exception:['Miben más Palorral?', 'Csak az ő saját, Palorhoz kötődő kezdeményezése vagy kivétele.'],
  palor_fantasy:['Palorral elképzelt helyzetek','Soronként egy lehetséges terv vagy vágy. Csak négyszemközt, kialakult bizalomnál kerülhet szóba.'],
  intimate_hint:['Amit flörtöléskor sejtet','Egy finom jel, amivel beszélgetést kezdeményezhet.'],
  intimate_confidence:['Amit bizalmasan elmondhat','Kettesben, közös pozitív tapasztalat után mesélhet róla.'],
  intimate_discovery:['Még alakuló kíváncsiság','Csak saját kérdésként merülhet fel több közös élmény után.'],
  sensitive_touch:['Érzékeny területek és érintés','Mit érez és hogyan jelez az érintésre?'],
  intimate_expression:['Hang, mimika, gesztus','A saját jellegzetes, megfigyelhető reakciója.'],
  intimate_rest:['Pihenés és közelség utána','Mi esne jól neki egy együttlét után?']
});
export const portraitIds=new Set([...Object.keys(dispositionLabels),...Object.keys(portraitText)]);
export const preferenceWeights=['kizárt','közömbös','kíváncsi','kedveli','nagyon szereti','rajong érte'];
export const preferenceDirections=['adni','kapni','látni','együtt'];
export function parseTastes(text){
  const rows=[],errors=[],seen=new Set();
  for(const [i,line] of String(text||'').split(/\r?\n/u).entries()){
    if(!line.trim())continue;
    const parts=line.split('|').map(s=>s.trim().normalize('NFC').toLowerCase().replace(/\s+/gu,' '));
    const [tag,level,direction]=parts,weight=preferenceWeights.indexOf(level);
    if(parts.length!==3||!tag||tag.length>60||/[,;]/u.test(tag)||weight<0||!preferenceDirections.includes(direction)||seen.has(tag)){
      errors.push(i+1);continue;
    }
    rows.push({tag,weight,direction});seen.add(tag);
  }
  return {rows,errors};
}
export const PROFILE_FIELD_LIMIT=100+Object.keys(intimateFieldLimits).length+portraitIds.size;
export const profileTextLimit=id=>Object.hasOwn(intimateFieldLimits,id)?intimateFieldLimits[id]:
  id==='weighted_tastes'?1200:Object.hasOwn(portraitText,id)?300:30000;
// Transport compatibility only: never infer facts, sources or visibility.
export function normalizeGhostValues(values,fields=[]){
  if(!values||typeof values!=='object'||Array.isArray(values))return values;
  return Object.fromEntries(Object.entries(values).map(([id,input])=>{
    if(!input||typeof input!=='object'||Array.isArray(input))return [id,input];
    const e={...input};
    if(Object.hasOwn(e,'type')){
      if(e.kind!==undefined&&e.kind!==e.type)throw Error(id+': a type és kind eltérő állítástípust tartalmaz.');
      e.kind=e.type;delete e.type;
    }
    if(e.value===null&&fields.find(f=>f.id===id)?.type==='text')e.value='';
    return [id,e];
  }));
}
