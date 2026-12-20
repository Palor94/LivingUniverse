import {normalizeIntimateTag,npcPreferences} from './world-intimacy.mjs';
import {hasDirectIntimacy,interviewTraits} from './play/intimacy-profile.mjs';

// These fields have a short limit at entry. Never run the accepted text
// through the general profile budget, including the smallest group cards.
import {tasteCue,tastes} from './intimate-portrait.mjs';
const labels={
  sexual_role:'Szerep',fetishes:'Fétisek',turn_offs:'Tiltólista',
  penis_size:'Farokméret',pubic_hair:'Fanszőrzet'
};
export const intimateFields=Object.keys(labels);
const modes={flirt:['sexual_role','fetishes'],agent:['sexual_role','fetishes','turn_offs'],intimate:intimateFields};
const read=(profile,id)=>{
  const value=profile?.values?.[id]?.value;
  return typeof value==='string'?value.trim():'';
};
const splitClauses=/(?<!\bkb\.)(?<=[.!?])\s+|[;\n]+/iu;
const erect=/(?:^|[^\p{L}])(?:mereven|merevedve|merevedés(?:ben|kor)|merev (?:állapotban|hossz)|keményen|erekcióban)(?!\p{L})/iu;
const rest=/(?:^|[^\p{L}])(?:ernyedten|nyugalmi állapotban|nyugalomban|petyhüdten|lankadtan)(?!\p{L})/iu;
const named=/(?:^|[^\p{L}])(?:pénisz(?:e|ének|méret|hossz)?|hímvessző(?:je)?|farka|farok(?:méret)?|fasza)(?!\p{L})/iu;
const unit=/\d\s*(?:cm|mm|centi(?:méter)?)(?!\p{L})/iu;
const grooming=/(?:^|[^\p{L}])(?:fan|szemérem|ágyék)szőr/iu;
// "Nem nyírja" is a definite grooming detail. Keep the negative in the
// quote and still reject any other uncertainty or a negated measurement.
const noTrim=/(?<!\p{L})nem\s+(?:nyír(?:ja|t)?|borotvál(?:ja|t)?|igazítja|tartja rendben)(?!\p{L})/giu;
const has=(p,id)=>Object.hasOwn(p?.values||{},id);
const tasteOf=(p,traits)=>!has(p,'fetishes')&&!read(p,'turn_offs')&&!traits.fetishes?traits.taste:'';

// Keep superseded details out of the prose sent alongside the short card.
// The original catalogue text stays intact.
export function currentDescription(profile,id,text,{hideBody=false,inArc=false}={}){
  const body=['anatomy','appearance_summary','appearance_detail'].includes(id);
  if(!(body||id==='sexuality'||id==='intimacy')||typeof text!=='string'||!text)return text;
  const direct=id==='sexuality'&&hasDirectIntimacy(profile);
  const prior=body||direct?interviewTraits(profile):{};
  const size=hideBody||body&&prior.penis_size||has(profile,'penis_size');
  const hair=hideBody||body&&prior.pubic_hair||has(profile,'pubic_hair');
  const quoted=inArc?[prior.penis_size,prior.pubic_hair,tasteOf(profile,prior)].filter(Boolean):[];
  if(!size&&!hair&&!quoted.length&&!direct)return text;
  let changed=false;
  const kept=text.split(splitClauses).filter(s=>{
    const omit=quoted.includes(s.trim())||inArc&&s.trim()===prior.fetishText||
      direct&&has(profile,'sexual_role')&&s.trim()===prior.roleText||
      direct&&has(profile,'fetishes')&&s.trim()===prior.fetishText||
      hideBody&&(named.test(s)||/^(?:Segge|Heréi)\b/iu.test(s.trim()))||
      hair&&grooming.test(s)||
      size&&unit.test(s)&&(named.test(s)||erect.test(s)||rest.test(s)||
        !id.startsWith('appearance_')&&/(?:mérete|hossz|kerület|körfogat|^\s*\d)/iu.test(s));
    if(omit)changed=true;
    return !omit;
  });
  return changed?kept.join('\n').trim():text;
}

// For pre-existing profiles, quote a short, clearly attributed clause intact.
// No new saved values, no parsing a partner's body or guessing from height.
// A manual clear and a later short description both supersede this fallback.
function anatomyNotes(profile,traits){
  let size=!has(profile,'penis_size')&&!traits.penis_size,hair=!has(profile,'pubic_hair')&&!traits.pubic_hair;
  const summary=has(profile,'appearance_summary')?read(profile,'appearance_summary'):profile?.legacy?.appearance;
  const notes=[];
  for(const text of [read(profile,'anatomy'),read(profile,'appearance_detail'),summary]){
    if(!size&&!hair)break;
    if(typeof text!=='string'||!text)continue;
    const hits=anatomyClauses(text,size,hair);
    for(const set of Object.values(hits))if(set.size===1)notes.push(...set);
    if(hits.lengths.size||hits.rest.size)size=false;
    if(hits.hair.size)hair=false;
  }
  return [...new Set(notes)];
}
function anatomyClauses(text,size,hair){
  const hits={lengths:new Set(),rest:new Set(),hair:new Set()};
  // Keep the source marker and any approximation in the quote. A paragraph
  // marked as a proposal is skipped until an explicitly established section.
  const established=text.replace(/\[(?:[^\]\n]*(?:javaslat|hipotézis|proposal|hypothesis)[^\]\n]*)\][\s\S]*?(?=\[(?:kánon|canon|meglévő)\]|$)/giu,'\n');
  for(const part of established.split(splitClauses)){
    const s=part.trim();
    const check=grooming.test(s)&&!unit.test(s)?s.replace(noTrim,''):s;
    if(!s||s.length>200||/[?„”"]|partner|másik|Palor|szeret|kedvel|vágy|becsült|bizonytalan|ismeretlen|talán|feltételez|valószínű|(?:^|\s)(?:nem|ha|vagy)(?!\p{L})/iu.test(check))continue;
    const length=(named.test(s)||erect.test(s)||rest.test(s))&&unit.test(s)&&
      !/magasság|magas\b|játék|dildó|műfarok|testhossz|bicepsz|karizma/iu.test(s);
    const hairDetail=grooming.test(s)&&
      !/^(?:C[.):]?\s*)?(?:fan|szemérem|ágyék)szőr(?:zet)?[.:]?$/iu.test(s);
    if((length&&!size)||(hairDetail&&!hair))continue;
    if(length)hits[rest.test(s)&&!erect.test(s)?'rest':'lengths'].add(s);
    if(hairDetail)hits.hair.add(s);
  }
  return hits;
}

export function intimateCard(profile,mode='intimate'){
  const flirt=mode==='flirt',world=mode==='agent';
  const traits=interviewTraits(profile);
  const rows=[];
  // A flirt is a private direction for this speaker only. Don't tease a
  // blocked preference, or reveal the boundary list itself at this stage.
  const prefs=flirt?npcPreferences(profile,traits):null;
  const selection=tastes(profile,traits);
  if(prefs?.limits.has('szex'))return '';
  for(const id of modes[mode]){
    const saved=Object.hasOwn(profile?.values||{},id);
    let value=saved?read(profile,id):traits[id]||'';
    if(!saved&&id==='sexual_role'&&value&&traits.flexible&&!prefs?.limits.size){
      const leaning=traits.roleText?.match(/inkább\s+(aktív|passzív|top|bottom)(?!\p{L})/iu)?.[0];
      value=value==='váltós'?[value,leaning].filter(Boolean).join(', '):'inkább '+value;
    }
    if(flirt&&prefs.limits.size){
      if(id==='sexual_role'&&prefs.role==='váltós'&&prefs.roles.length<2)value=prefs.roles[0]||'';
      value=value.split(/[,;\r\n]/u).map(t=>t.trim()).filter(t=>t&&!prefs.limits.has(normalizeIntimateTag(t))).join(', ');
    }
    if(id==='fetishes'&&value&&has(profile,'weighted_tastes')){
      const muted=new Set(selection.preferred.filter(t=>t.source==='manual'&&t.weight<3).map(t=>t.tag));
      value=value.split(/[,;\r\n](?![^()]*\))/u).map(t=>t.trim()).filter(t=>{
        const key=normalizeIntimateTag(t.replace(/\([^()]*\)/gu,''));
        return !muted.has(key)&&!selection.limits.has(key);
      }).join(', ');
    }
    if(value)rows.push(labels[id]+': '+value);
    if(id==='fetishes'&&value&&selection.listed.has('bőr')&&!selection.limits.has('bőr'))
      rows.push('Ha anyagról kérdeznek, különítsd el a bőrt mint ruhák vagy kiegészítők anyagát a test érintésétől. A saját leírásod az irányadó.');
  }
  if(!flirt&&!world)for(const note of anatomyNotes(profile,traits))rows.push('Saját anatómia: '+note);
  const weights=tasteCue(profile,mode);
  if(weights)rows.push(weights);
  const taste=selection.limits.size||has(profile,'weighted_tastes')?'':tasteOf(profile,traits);
  if(!world&&taste)rows.push('Saját ízlés: '+taste);
  if(!rows.length)return '';
  if(flirt)return ['FLÖRT – csak a saját szereplő belső támpontja',
    ...rows,'Ha flörtöl, a saját hangján, finom célzással vagy gesztussal terelje ebbe az irányba a beszélgetést. Ne sorolja fel, és ne feltételezze, hogy más tudja.'].join('\n');
  const instruction=world?
    'A saját vonzalmad és ízlésed irányítsa, kit keresel. A tiltólistát tartsd be. A másik ízlését, szándékát nem tudhatod magadtól.':
    'Eltérésnél a rövid adat az irányadó. A saját testről pontosan, csak ha ideillik. A szerep vágy, nem szerepcsere vagy irányítás. A megbeszélt szerepek maradnak. A tiltólista kötelező. Palorral keress olyan másik lehetőséget, amit mindketten szeretnétek. A megállás azonnal érvényes.';
  return ['INTIM ADATLAP – csak a saját szereplőé, más nem tudja automatikusan',...rows,instruction].join('\n');
}
