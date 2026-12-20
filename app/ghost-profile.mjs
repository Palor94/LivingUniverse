import {appearanceFieldGuidance} from './public/profile-appearance-guide.js';
import {depthFields} from './character-depth.mjs';
import {dispositionLabels,portraitText,parseTastes,preferenceWeights} from './public/ghost-import.js';
import {normalizeGhostValues,MANUAL_SOURCE,PROFILE_FIELD_LIMIT,profileTextLimit} from './public/ghost-import.js';
// True when the owner saved this field by hand after the proposal was made.
export const overridesProposal=(record,id,p)=>(record.manual?.[id]??-1)>(p.base_version??-1);
export const profileProposalVersion=g=>digest({version:g.version,profile_version:g.profile_version,template:g.template,manual:g.manual||{},proposals:g.proposals.filter(p=>p.status==='pending')});
import {randomUUID} from 'node:crypto';
import {digest,profileVersion} from './character-edit.mjs';
import {validateTemplatePatch,applyTemplatePatch} from './profile-template.mjs';

const text=(id,label,group,source)=>({id,label,group,type:'text',...(source?{source}:{})});
const scale=(id,label,group,max=10)=>({id,label,group,type:'scale',max});
const appearanceGuidance=appearanceFieldGuidance();
export const templateCharacter={id:'system:ghost-profile',name:'Szellemprofil',playable:false,role:'profile_template'};
const shortField=(id,label,group,guide)=>({...text(id,label,group),
  guidance:guide+' Legfeljebb '+profileTextLimit(id)+' karakter. Ha nincs róla adat, hagyd üresen.'});
const shortPreferences=[
  shortField('sexual_role','Szexuális szerep','Szexuális preferenciák','A párosításhoz írd be az „aktív”, „passzív” vagy „váltós” szót. A hosszabb leírás a párbeszédet segíti, a párosításkor semleges marad.'),
  shortField('fetishes','Fétisek','Szexuális preferenciák','Mi izgatja különösen? A tételeket vesszővel, pontosvesszővel vagy sortöréssel válaszd el.'),
  shortField('turn_offs','Tiltólista','Szexuális preferenciák','Mi az, ami számára mindig kizárt? A tételeket vesszővel, pontosvesszővel vagy sortöréssel válaszd el.')
];
const shortAnatomy=[
  shortField('penis_size','Farokméret','Megjelenés','A saját mérete. Add meg a mértékegységet és az állapotot, külön a hosszt és a körfogatot.'),
  shortField('pubic_hair','Fanszőrzet','Megjelenés','Írd le röviden az ismert színt, sűrűséget, mintázatot és ápolást.')
];
export const portraitFields=[
  ...Object.entries(dispositionLabels).map(([id,label])=>scale(id,label,'Intim személyiség')),
  ...Object.entries(portraitText).map(([id,[label,hint]])=>shortField(id,label,
    id==='weighted_tastes'?'Szexuális preferenciák':id.startsWith('palor_')?'Palorhoz kötődő vágyak':'Intim jelzések',
    id==='weighted_tastes'?hint+' Erősség a következők egyike lehet. '+preferenceWeights.join(', ')+'.':hint))
];
export const sexualPreferenceFields=[
  ...shortPreferences,
  text('sexual_penis_use','Pénisz használatával kapcsolatos preferenciák','Szexuális preferenciák'),
  text('sexual_anal_use','Végbéltájék használatával kapcsolatos preferenciák','Szexuális preferenciák'),
  text('sexual_tongue_use','Nyelv használatával kapcsolatos preferenciák','Szexuális preferenciák'),
  text('sexual_hand_use','Kéz használatával kapcsolatos preferenciák','Szexuális preferenciák')
];
// Character card (E10/E13, 2026-11-21, owner: living, different characters). A short "how to
// play him" card derived from the profile and approved like any other field: voice in one
// sentence, up to three behaviour rules, one contradiction, two typical lines, and secrets
// that shape what he does without being said. Structure after Covel
// plugins/character-blueprint (MIT, Covel Contributors); short contradictory identities after
// AI Town data/characters.ts (MIT). Nothing here may be invented as fact: a proposal from the
// profile is a hypothesis until the owner approves it.
const CARD_GUIDE='Csak a profilban már meglévőből vezesd le; ami nincs benne, maradjon üres. Rövid, cselekvésre fordítható mondatok, nem leírás.';
export const cardFields=[
  {...text('play_voice','Hang egy mondatban','Szerepkártya'),guidance:'Egyetlen mondat arról, hogyan beszél (tempó, hossz, jellegzetes fordulat). '+CARD_GUIDE},
  {...text('play_rules','Viselkedési szabályok (legfeljebb 3)','Szerepkártya'),guidance:'Legfeljebb 3 szabály „ha… akkor…” formában, pl. „A pénzéről csak akkor beszél, ha előbb te nyílsz meg.” '+CARD_GUIDE},
  {...text('play_contradiction','Ellentmondás / kivétel','Szerepkártya'),guidance:'Egy ellentmondás vagy kivétel, ami élővé teszi, pl. „Mindig türelmes, kivéve ha…”. '+CARD_GUIDE},
  {...text('play_lines','Két jellemző mondata','Szerepkártya'),guidance:'Legfeljebb két rövid mondat, ahogy ő mondaná. '+CARD_GUIDE},
  {...text('secrets','Titkok (csak ő tudja)','Szerepkártya'),guidance:'Amit eltitkol. Csak a tulajdonos írja vagy hagyja jóvá; nem található ki. A szereplő viselkedését alakítja, de nem mondja ki.'}
];
export const defaultTemplate={version:1,fields:[
  text('birth_date','Születési dátum (ha ismert)','Alapok'),text('gender','Nem / önmeghatározás','Alapok'),text('occupation','Foglalkozás','Alapok'),text('residence','Lakóhely','Alapok'),text('origin','Technikai eredet és proveniencia','Alapok'),
  text('identity','Életrajz és életkörülmények','Alapok','biography'),text('appearance_summary','Rövid megjelenés','Megjelenés','appearance'),text('appearance_detail','Részletes megjelenés','Megjelenés'),text('anatomy','Részletes anatómiai alprofil','Megjelenés'),
  ...shortAnatomy,
  text('personality','Személyiség összefoglaló','Személyiség','personality'),
  ...cardFields,
  ...[['extraversion','Extraverzió'],['agreeableness','Együttműködés'],['conscientiousness','Lelkiismeretesség'],['emotional_stability','Érzelmi stabilitás'],['openness','Nyitottság']].map(([id,label])=>scale(id,label,'Big Five')),
  ...[['security','Biztonság / önfenntartás'],['attachment','Kapcsolódás / kötődés'],['reward','Öröm / jutalomkeresés'],['autonomy','Autonómia / kompetencia'],['recognition','Önértékelés / elismerés']].map(([id,label])=>scale(id,label,'Motiváció')),
  text('goals','Tudatos célok és belső késztetések','Motiváció'),text('conflicts','Belső konfliktusok','Motiváció'),text('fears','Félelmek és elkerülések','Motiváció'),text('coping','Megküzdés','Motiváció'),
  text('speech','Kommunikáció és konkrét párbeszédpéldák','Kommunikáció','speech_style'),text('relationship_speech','Kapcsolatspecifikus kommunikáció','Kommunikáció'),
  ...[['bluntness','Nyersesség'],['attentiveness','Figyelmesség'],['directness','Közvetlenség'],['sarcasm','Szarkazmus'],['expressiveness','Érzelmi kifejezés']].map(([id,label])=>scale(id,label,'Kommunikáció')),
  text('sexuality','Szexualitás és intimitás','Intimitás','sexuality'),
  text('orientation','Orientáció / önmeghatározás','Intimitás'),text('attraction','Megélt vonzalmak és ambivalencia','Intimitás'),text('presented_sexuality','Mások felé mutatott önkép','Intimitás'),text('intimacy','Preferenciák és intimitáshoz való hozzáállás','Intimitás'),
  ...sexualPreferenceFields,
  ...portraitFields,
  ...depthFields,
  scale('mood_reactivity','Hangulati reaktivitás','Érzelmi működés'),text('emotional_traits','Érzelmi / viselkedési sajátosságok','Érzelmi működés'),
  scale('emotional_memory','Érzelmi emlékek tartóssága','Memóriahajlam',5),scale('grievances','Sérelmek megőrzése','Memóriahajlam',5),scale('memory_bias','Emlékezeti torzítás','Memóriahajlam',5),
  text('memory_traits','Emlékezeti sajátosságok','Memóriahajlam'),text('weekly_routine','Rugalmas heti rutin','Életvitel'),text('habits','Személyes szokások','Életvitel') ].map(f=>({...f,...(appearanceGuidance[f.id]?{guidance:appearanceGuidance[f.id]}:{})}))};
const error=(message,status=400)=>Object.assign(new Error(message),{status});
const object=v=>v&&typeof v==='object'&&!Array.isArray(v);
export function validateTemplate(t){
  if(!object(t)||!Array.isArray(t.fields)||!t.fields.length||t.fields.length>PROFILE_FIELD_LIMIT)throw error('A sablon 1–'+PROFILE_FIELD_LIMIT+' mezőt tartalmazhat.');
  const ids=new Set();for(const f of t.fields){if(!object(f)||Object.keys(f).some(k=>!['id','label','group','type','max','source','guidance'].includes(k))||!(/^[a-z][a-z0-9_]{0,63}$/).test(f.id)||ids.has(f.id)||!['text','scale'].includes(f.type)||typeof f.label!=='string'||!f.label.trim()||f.label.length>150||typeof f.group!=='string'||f.group.length>100||f.type==='scale'&&![5,10].includes(f.max)||f.source&&!['biography','personality','appearance','speech_style','sexuality'].includes(f.source))throw error('Érvénytelen vagy ismétlődő sablonmező.');if(f.guidance!==undefined&&(typeof f.guidance!=='string'||f.guidance.length>20000))throw error('A kitöltési útmutató legfeljebb 20000 karakteres szöveg lehet.');ids.add(f.id);}
  return t;
}
export function validateEntry(e,f){
  const prefix=(f?.label||f?.id||'Ismeretlen mező')+': ';
  if(!object(e))throw error(prefix+'a mező értéke nem objektum.');
  const unknown=Object.keys(e).filter(k=>!['value','interpretation','kind','source','visibility'].includes(k));if(unknown.length)throw error(prefix+'ismeretlen tulajdonság: '+unknown.join(', '));
  if(!['fact','impression','hypothesis'].includes(e.kind))throw error(prefix+'az állítástípus (kind/type) fact, impression vagy hypothesis lehet.');
  if(!['creator','public'].includes(e.visibility))throw error(prefix+'a visibility creator vagy public lehet.');
  for(const key of ['source','interpretation'])if(typeof e[key]!=='string'||e[key].length>4000)throw error(prefix+'a '+key+' mező szövegként szükséges (legfeljebb 4000 karakter).');
  const limit=profileTextLimit(f.id);
  if(f.id==='weighted_tastes'&&f.type==='text'&&typeof e.value==='string'&&e.value.length<=limit){
    const {errors}=parseTastes(e.value);
    if(errors.length)throw error(prefix+'hibás vagy ismételt tétel a következő sorban: '+errors.join(', ')+'. Példa: masszázs | kedveli | adni.');
  }
  if(f.type==='scale'?(e.value!==null&&(!Number.isFinite(e.value)||e.value<0||e.value>f.max)):(typeof e.value!=='string'||e.value.length>limit))throw error(prefix+(f.type==='scale'?'a value 0–'+f.max+' közötti szám vagy null lehet.':'a value szöveg lehet (legfeljebb '+limit+' karakter).'));
  return e;
}
// Additive, portable records use the existing backed-up settings table. No character
// columns, media, relationships or appearance-canon records are rewritten.
export function installGhostProfiles({one,all=()=>[],run,transaction,characterPolicy}){
  const read=(key,fallback)=>{const row=one('SELECT value FROM application_settings WHERE key=?',key);return row?JSON.parse(row.value):structuredClone(fallback);};
  const write=(key,value)=>run('INSERT INTO application_settings VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value',key,JSON.stringify(value));
  const template=()=>({...read('ghost:template',defaultTemplate),character:templateCharacter,...(characterPolicy?.description?{character_policy:characterPolicy.description}:{})});
  function get(cid){const c=one('SELECT * FROM characters WHERE id=?',cid);if(!c)throw error('Nincs ilyen szereplő.',404);const record=read('ghost:character:'+cid,{version:0,values:{},history:[],proposals:[]});return {...record,template:template(),character_id:cid,profile_version:profileVersion(c),legacy:Object.fromEntries(['biography','appearance','personality','speech_style','sexuality'].map(k=>[k,c[k]||'']))};}
  function readiness({palorId=null,placedLocationIds=new Set()}={}){
    const figures=new Map(all("SELECT character_id,count(*) n FROM character_sprites WHERE missing=0 AND outfit='dressed' GROUP BY character_id").map(row=>[row.character_id,row.n]));
    const homes=new Set(all("SELECT character_id,location_id FROM world_places WHERE role='home'").filter(row=>placedLocationIds.has(row.location_id)).map(row=>row.character_id));
    const known=new Set();if(palorId){for(const row of all('SELECT source_id,target_id FROM world_relationship_levels WHERE level>0 AND (source_id=? OR target_id=?)',palorId,palorId))known.add(row.source_id===palorId?row.target_id:row.source_id);
      for(const row of all("SELECT source_id,target_id FROM relationships WHERE trim(description)<>'' AND (source_id=? OR target_id=?)",palorId,palorId))known.add(row.source_id===palorId?row.target_id:row.source_id);
      for(const row of all('SELECT DISTINCT character_id FROM play_conversations WHERE rewound_at IS NULL'))known.add(row.character_id);}
    return {characters:all('SELECT id FROM characters').map(({id})=>{const g=get(id),filled=g.template.fields.filter(field=>{const entry=g.values[field.id],value=entry?entry.value:field.source?g.legacy[field.source]:null;return value!==null&&value!==undefined&&String(value).trim()!=='';}).length;
      return {id,profile_filled:filled,profile_total:g.template.fields.length,profile_percent:Math.round(filled/g.template.fields.length*100),figures:figures.get(id)||0,has_routine:!!String(g.values.weekly_routine?.value||'').trim(),has_home:homes.has(id),knows_palor:known.has(id),is_palor:id===palorId,occupation:String(g.values.occupation?.value||'')};})};
  }
  function persistTemplate(body,actor='local-creator'){
    const old=template();if(body.expected_version!==old.version)throw error('A sablon közben megváltozott.',409);
    const next=validateTemplate({version:old.version+1,fields:body.fields});
    for(const f of old.fields){const n=next.fields.find(n=>n.id===f.id);if(!n||n.type!==f.type||n.max!==f.max)throw error('A meglévő mezők azonosítója, típusa és skálája megőrzendő.');}
    write('ghost:template-history:'+next.version,{previous:old,next,actor,at:new Date().toISOString()});write('ghost:template',next);return next;
  }
  function saveTemplate(body,actor='local-creator'){return transaction(()=>persistTemplate(body,actor));}
  // Append missing definitions once. Preserve all customized fields, their
  // order, character records and proposals. Only the shared template changes.
  transaction(()=>{
    if(!one('SELECT value FROM application_settings WHERE key=?','ghost:template'))return;
    function appendMissing(fields,actor,limit){
      const old=template(),missing=fields.filter(f=>!old.fields.some(x=>x.id===f.id));
      if(missing.length&&old.fields.length+missing.length<=limit)persistTemplate({expected_version:old.version,fields:[...old.fields,...missing]},actor);
    }
    appendMissing(cardFields,'code:E10-character-card',100);
    appendMissing([...shortPreferences,...shortAnatomy],'code:short-intimate-fields',PROFILE_FIELD_LIMIT);
    appendMissing(portraitFields,'code:intimate-portrait',PROFILE_FIELD_LIMIT);
  });
  function updateTemplate(args,actor='mcp-trusted'){
    const requestHash=validateTemplatePatch(args);
    return transaction(()=>{
      const key='ghost:template-request:'+args.request_key,prior=read(key,null);
      if(prior){if(prior.request_hash!==requestHash)throw Object.assign(error('This request_key belongs to a different template edit.',409),{code:'IDEMPOTENCY_CONFLICT'});return prior.receipt;}
      const old=template(),patch=applyTemplatePatch(old,args);
      // Reuse the same validator, version history and persistence as the creator UI.
      const next=patch.changed?persistTemplate({expected_version:args.expected_version,fields:patch.fields},actor):old;
      const receipt={applied:true,changed:patch.changed,template_version:next.version,previous_version:old.version,request_key:args.request_key,scope:'shared_all_characters',updated_field_ids:patch.updated,added_field_ids:patch.added,reordered:patch.reordered,field_count:next.fields.length,character_values_unchanged:true,canon_unchanged:true};
      write(key,{request_hash:requestHash,receipt,actor,at:new Date().toISOString()});return receipt;
    });
  }
  function propose(cid,body){return transaction(()=>{const current=get(cid);if(body.expected_version!==current.version||body.template_version!==current.template.version||body.profile_version!==current.profile_version)throw error('A profil vagy sablon közben megváltozott. Töltsd újra.',409);
    let values=normalizeGhostValues(body.values,current.template.fields);
    if(body.from_legacy===true){values={};for(const f of current.template.fields)if(f.source&&current.legacy[f.source]&&!current.values[f.id])values[f.id]={value:current.legacy[f.source],interpretation:'Változtatás nélkül átvett meglévő munkaszöveg.',kind:'hypothesis',source:'Meglévő profil: '+f.source,visibility:'creator'};}
    if(!object(values)||!Object.keys(values).length||Object.keys(values).length>PROFILE_FIELD_LIMIT||typeof body.model!=='string'||!body.model.trim()||body.model.length>200)throw error('Adj meg javaslatokat és forrásmodell-nevet.');
    for(const [id,e] of Object.entries(values)){const f=current.template.fields.find(f=>f.id===id);if(!f)throw error('Ismeretlen sablonmező.');validateEntry(e,f);}
    characterPolicy?.assertValues(values,cid,{requireKnown:body.from_legacy!==true});
    const duplicate=current.proposals.find(p=>p.status==='pending'&&p.base_version===current.version&&p.template_version===current.template.version&&p.profile_version===current.profile_version&&p.model===body.model&&digest(p.values)===digest(values));if(duplicate)return duplicate;
    const p={id:randomUUID(),base_version:current.version,template_version:current.template.version,profile_version:current.profile_version,values,model:body.model,status:'pending',at:new Date().toISOString()};
    const {template:t,character_id,profile_version,legacy,...record}=current;record.proposals.push(p);write('ghost:character:'+cid,record);return p;});}
  function decide(cid,pid,body,actor='local-creator'){return transaction(()=>{const current=get(cid),p=current.proposals.find(p=>p.id===pid);if(!p)throw error('Nincs ilyen javaslat.',404);if(p.status!=='pending')throw error('A javaslat már elbírált.',409);if(!['accept','reject'].includes(body.decision))throw error('Válassz elfogadást vagy elutasítást.');
    const {template:t,character_id,profile_version,legacy,...record}=current;
    if(body.decision==='accept'){
      if(body.expected_version!==current.version||p.base_version!==current.version||p.template_version!==t.version||p.profile_version!==profile_version)throw error('A javaslat alapjául szolgáló adat megváltozott. Készíts friss javaslatot.',409);
      if(!object(body.values)||!Object.keys(body.values).length)throw error('Válassz legalább egy mezőt.');
      for(const [id,e] of Object.entries(body.values)){if(!Object.hasOwn(p.values,id))throw error('Csak a javasolt mezők fogadhatók el.');validateEntry(e,t.fields.find(f=>f.id===id));}
      characterPolicy?.assertValues(body.values,cid,{requireKnown:true});
      record.history.push({version:current.version,values:current.values,actor,proposal_id:pid,at:new Date().toISOString()});record.values={...record.values,...body.values};record.version++;p.accepted_values=body.values;
      // Owner rule 2026-11-15: remember at which version the owner set a field by hand, so no
      // proposal made before that (accept-all, carried-over proposals) can overwrite it.
      for(const [id,e] of Object.entries(body.values))if(p.model===MANUAL_SOURCE&&e.source===MANUAL_SOURCE)record.manual={...record.manual,[id]:record.version};
    }
    p.status=body.decision==='accept'?'accepted':'rejected';p.decided_at=new Date().toISOString();p.actor=actor;write('ghost:character:'+cid,record);return get(cid);});}
  function saveManual(cid,body,actor='local-creator'){return transaction(()=>{
    const current=get(cid);if(body.expected_version!==current.version||body.template_version!==current.template.version)throw error('A profil vagy sablon közben megváltozott. A piszkozat megmaradt.',409);
    const values=normalizeGhostValues(body.values,current.template.fields);
    if(!object(values)||!Object.keys(values).length||Object.keys(values).length>PROFILE_FIELD_LIMIT)throw error('Válassz legalább egy profilmezőt.');
    const mirrors=new Map();
    for(const [id,entry] of Object.entries(values)){
      const field=current.template.fields.find(f=>f.id===id);if(!field)throw error('Ismeretlen sablonmező.');validateEntry(entry,field);
      if(field.source){if(!['biography','personality','appearance','speech_style','sexuality'].includes(field.source))throw error('Ismeretlen korábbi profilmező.');if(!object(body.expected_legacy)||!Object.hasOwn(body.expected_legacy,field.source))throw error('A korábbi profilmező értéke szükséges.');
        if(current.legacy[field.source]!==body.expected_legacy[field.source]&&current.legacy[field.source]!==String(entry.value??''))throw error('A profilmező másik eszközön megváltozott. A piszkozat megmaradt.',409);
        mirrors.set(field.source,String(entry.value??''));}
      entry.source=MANUAL_SOURCE;
    }
    characterPolicy?.assertValues(values,cid,{requireKnown:true});
    const {template,character_id,profile_version,legacy,...record}=current,at=new Date().toISOString();
    record.history.push({version:current.version,values:current.values,actor,manual:true,at});record.values={...current.values,...values};record.version++;
    for(const id of Object.keys(values))record.manual={...record.manual,[id]:record.version};
    // The source fields are validated by validateTemplate; no canonical table is touched.
    for(const [field,value] of mirrors)run('UPDATE characters SET '+field+'=? WHERE id=?',value,cid);
    write('ghost:character:'+cid,record);return get(cid);
  });}
  // Owner request (2026-11-14): "Mindet elfogadom" accepts every pending proposal of a character,
  // even stale ones, oldest first, so a newer proposal overwrites the same field of an older one.
  // Fields missing from the current template or failing validation are left out; the character
  // policy checks the merged result. One history entry keeps the previous values restorable.
  function acceptAll(cid,actor='local-creator'){return transaction(()=>{const current=get(cid);
    const {template:t,character_id,profile_version,legacy,...record}=current;
    const pending=record.proposals.filter(p=>p.status==='pending').sort((a,b)=>String(a.at).localeCompare(String(b.at)));
    if(!pending.length)throw error('Nincs elbírálatlan javaslat.',409);
    const merged={},applied=new Map();let skipped_fields=0;
    for(const p of pending){const own={};
      for(const [id,e] of Object.entries(p.values||{})){const f=t.fields.find(f=>f.id===id);try{if(!f||overridesProposal(record,id,p))throw 0;validateEntry(e,f);own[id]=e;merged[id]=e;}catch{skipped_fields++;}}
      applied.set(p.id,own);}
    if(!Object.keys(merged).length)throw error('Egyik javaslat mezője sem fogadható el a jelenlegi sablonnal.',409);
    characterPolicy?.assertValues(merged,cid,{requireKnown:true});
    const at=new Date().toISOString();
    record.history.push({version:current.version,values:current.values,actor,proposal_ids:pending.map(p=>p.id),at});record.values={...record.values,...merged};record.version++;
    for(const p of pending){p.status='accepted';p.decided_at=at;p.actor=actor;p.accepted_values=applied.get(p.id);}
    write('ghost:character:'+cid,record);return {...get(cid),accepted:pending.length,skipped_fields};});}
  function mergeProposals(cid,{expected_hash,values,model,provenance},actor='local-creator'){return transaction(()=>{
    const current=get(cid);if(profileProposalVersion(current)!==expected_hash)throw error('A profil, sablon vagy javaslatok közben megváltoztak. Az eredmény nem került mentésre.',409);
    const pending=current.proposals.filter(p=>p.status==='pending');
    const proposal=propose(cid,{expected_version:current.version,profile_version:current.profile_version,template_version:current.template.version,values,model});
    const {template,character_id,profile_version,legacy,...record}=get(cid),at=new Date().toISOString();
    for(const p of record.proposals)if(pending.some(old=>old.id===p.id)){p.status='superseded';p.decided_at=at;p.actor=actor;p.superseded_by=proposal.id;}
    const result=record.proposals.find(p=>p.id===proposal.id);result.merge={...provenance,proposal_ids:pending.map(p=>p.id),actor,at};
    write('ghost:character:'+cid,record);return result;
  });}
  return {get,template,saveTemplate,updateTemplate,propose,decide,saveManual,readiness,acceptAll,mergeProposals,handle({p,req,body,json,preview}){
    const manual=p.match(/^\/api\/characters\/([a-f0-9-]{36})\/ghost\/manual$/i);if(manual){if(req.method!=='POST')throw error('Nem támogatott művelet.',405);json(saveManual(manual[1],body));return true;}
    if(p==='/api/ghost-template'){if(req.method==='GET'){json(template());return true;}if(req.method==='PUT'){json(saveTemplate(body));return true;}}
    const all=p.match(/^\/api\/characters\/([a-f0-9-]{36})\/ghost\/accept-all$/i);if(all){if(req.method!=='POST')throw error('Nem támogatott művelet.',405);json(acceptAll(all[1]));return true;}
    const m=p.match(/^\/api\/characters\/([a-f0-9-]{36})\/ghost(?:\/proposals(?:\/([a-f0-9-]{36})\/decision)?)?$/i);if(!m)return false;
    if(req.method==='GET'&&!p.endsWith('/proposals')&&!m[2])json({...get(m[1]),...(preview?{intimate_preview:preview(m[1])}:{})});else if(req.method==='POST'&&m[2])json(decide(m[1],m[2],body));else if(req.method==='POST'&&p.endsWith('/proposals'))json(propose(m[1],body));else throw error('Nem támogatott művelet.',405);return true;
  }};
}
