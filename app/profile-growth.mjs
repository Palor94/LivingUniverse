// Profile growth (2026-11-23, owner): a character's Szellemprofil fills in organically while Palor
// talks with him. It is meant for seed characters (Szereplőgyár "mag-szereplő": a few lines and a
// few pictures) and for every other character whose profile has gaps.
//
// How it works, with no extra AI call:
//  1. In a talk, a character with gaps may answer about them with an everyday, concrete detail
//     that fits his description (promptLine). What he says becomes true for him.
//  2. The save-point summary call that already runs gets one more key, "profile": what he said or
//     clearly showed about himself in this talk, for the listed fields only (instruction/userBlock).
//  3. apply() writes concrete facts automatically (owner decision 2026-11-23); psychological
//     traits and other impressions need matching observations in two distinct talks first.
//     An empty field is filled; a field that grew this way (or holds the seed description) gets
//     the new sentence appended. A field the owner wrote by hand, or that Grok / an accepted
//     proposal filled, is never touched. Secrets, appearance, anatomy, the character card, the
//     technical origin and the scales are never grown.
//  4. Every write is a normal profile version with a history and a growth log entry.
import {randomUUID} from 'node:crypto';
import {depthFields} from './character-depth.mjs';

export const GROWTH_SOURCE='Beszélgetésből (profil-növekedés)';
export const SEED_SOURCE='Szereplőgyár: a tulajdonos mag-leírása';
const MANUAL_SOURCE='Tulajdonos kézi szerkesztése';
// Fields that may grow, and how: fill = only when empty; append = also keeps growing.
export const GROWABLE=Object.freeze({
  identity:'append',occupation:'fill',residence:'fill',birth_date:'fill',
  personality:'append',goals:'append',conflicts:'append',fears:'append',coping:'append',
  speech:'append',relationship_speech:'append',emotional_traits:'append',memory_traits:'append',
  weekly_routine:'append',habits:'append',
  sexuality:'append',orientation:'fill',attraction:'append',presented_sexuality:'append',intimacy:'append',
  sexual_penis_use:'append',sexual_anal_use:'append',sexual_tongue_use:'append',sexual_hand_use:'append'
});
// A summary's "fact" label cannot verify a lasting psychological trait. These
// fields always need corroboration; concrete biography and declared plans keep
// their immediate fact path. Owner edits and accepted values never enter it.
const CORROBORATED_TRAITS=new Set(['personality','conflicts','fears','coping','speech','relationship_speech','emotional_traits','memory_traits']);
// What the character may improvise in a talk (an everyday detail), and what never.
const IMPROVISE=new Set(['identity','occupation','residence','goals','fears','weekly_routine','habits','personality']);
// A schedule proposal is worth making again when one of these grew.
export const ROUTINE_FIELDS=new Set(['weekly_routine','occupation','residence','habits']);
const MAX_ITEMS=5,MAX_ITEM=300,MAX_FIELD=1500;
const PLACEHOLDER=/^(?:\[?ismeretlen\]?|nincs(?: rögzítve)?|nem ismert|nem derült ki|nem tudni|n\/a|tbd|-|–|\?)(?:[\s.,;:]|$)/i;
const clean=v=>String(v??'').replace(/[\u0000-\u001f\u007f]/g,' ').replace(/\s+/g,' ').trim();
const filledText=v=>v!==undefined&&v!==null&&String(v).trim()!=='';
const sentence=s=>/[.!?…]$/.test(s)?s:s+'.';
const observationKey=(field,text)=>field+'|'+clean(text).normalize('NFKC').toLocaleLowerCase('hu').replace(/[.!?…]+$/,'');

export function installProfileGrowth({one,run,transaction,ghostProfiles,characterPolicy=null,now=()=>new Date(),log=()=>{}}){
  const iso=()=>now().toISOString();
  const key=cid=>'ghost:character:'+cid;
  const readRecord=cid=>{const row=one('SELECT value FROM application_settings WHERE key=?',key(cid));return row?JSON.parse(row.value):{version:0,values:{},history:[],proposals:[]};};
  const writeRecord=(cid,r)=>run('INSERT INTO application_settings VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value',key(cid),JSON.stringify(r));

  // Which fields may grow for him now: {id,label,mode:'fill'|'append'}. Pure read.
  function openFields(cid){
    let g;try{g=ghostProfiles.get(cid);}catch{return [];}
    // A fully authored portrait stays fixed. Memories belong to the pair, never to the profile.
    if(depthFields.every(({id})=>filledText(g?.values?.[id]?.value)))return [];
    const out=[];
    for(const f of g.template.fields){
      const mode=GROWABLE[f.id];if(!mode||f.type!=='text')continue;
      const e=g.values[f.id];
      if(!e||!filledText(e.value)){
        // A legacy column (biography, personality…) already speaks for an unset field.
        if(f.source&&filledText(g.legacy?.[f.source]))continue;
        out.push({id:f.id,label:f.label,mode:'fill'});continue;}
      if(g.manual?.[f.id]!==undefined||e.source===MANUAL_SOURCE)continue;
      if(mode==='append'&&(String(e.source||'').startsWith(GROWTH_SOURCE)||e.source===SEED_SOURCE)&&String(e.value).length<MAX_FIELD-80)out.push({id:f.id,label:f.label,mode:'append'});
    }
    return out;
  }
  const gapsOf=cid=>openFields(cid).filter(f=>f.mode==='fill');

  // Conversation prompt: he may improvise everyday details where his profile is silent.
  function promptLine(cid){
    const gaps=gapsOf(cid).filter(f=>IMPROVISE.has(f.id));if(!gaps.length)return '';
    return 'KIFORRATLAN RÉSZEID: ezekről a profilod még nem mond semmit: '+gaps.map(f=>f.label.toLocaleLowerCase('hu')).join(', ')
      +'. Ha Palor rákérdez vagy természetesen szóba kerül, válaszolhatsz egy hétköznapi, konkrét részlettel, ami illik a leírásodhoz, a jellemedhez és az eddig elmondottakhoz; amit egyszer kimondtál, az attól kezdve igaz rád, tartsd magad hozzá. Ne zúdítsd rá egyszerre: úgy nyílj meg, ahogy a kapcsolatotok engedi. Rokont, Palorral közös múltat és titkot ne találj ki.';
  }

  // Summary call: the extra key and the list of fields it may use (null when nothing can grow).
  function instruction(cid,name){
    const open=openFields(cid);if(!open.length)return null;
    return {system:` "profile": ${name} saját magáról a beszélgetésben kimondott vagy egyértelműen megmutatott új adatai, CSAK a felsorolt PROFILMEZŐKHÖZ (azonosító szerint), legfeljebb ${MAX_ITEMS}; "text" egy-két rövid, harmadik személyű mondat ${name}-ról; "kind": "fact", ha ő mondta ki, "impression", ha a viselkedéséből látszott (személyiség, beszédmód, érzelmi működés). Egyetlen jelenet átmeneti hangulata vagy szerepe nem tartós személyiség; viselkedésből levont állítást impression-ként jelölj, ne fact-ként. Ami a felsorolt meglévő szöveggel egyezik, ami csak kérdés, feltételezés, Palorról szól vagy nem hangzott el, az nem kerül bele; üres lista, ha semmi új.`,
      json:',"profile":[{"field":"","text":"","kind":"fact"}]',
      user:'PROFILMEZŐK, AMIK BŐVÜLHETNEK ('+name+'):\n'+open.map(f=>{const v=f.mode==='append'?clean(ghostProfiles.get(cid).values[f.id]?.value).slice(-240):'';return `- ${f.id} (${f.label}): ${v?'eddig: '+v:'még üres'}`;}).join('\n')};
  }
  function groupInstruction(people){
    const per=people.map(c=>({c,open:openFields(c.id)})).filter(x=>x.open.length);if(!per.length)return null;
    return {system:` "profile": résztvevőnként (név szerint) a saját magáról kimondott vagy egyértelműen megmutatott új adatai, CSAK a nála felsorolt PROFILMEZŐKHÖZ, legfeljebb ${MAX_ITEMS}, mint [{"field":"","text":"","kind":"fact|impression"}]; egyetlen jelenet hangulata vagy szerepe nem tartós személyiség; viselkedésből levont állítás impression, nem fact; üres, ha semmi új.`,
      json:',"profile":{"<név>":[]}',
      user:'PROFILMEZŐK, AMIK BŐVÜLHETNEK:\n'+per.map(x=>x.c.name+': '+x.open.map(f=>f.id).join(', ')).join('\n')};
  }

  // Writes what the talk revealed. Never throws: a bad item is skipped, a refused write is logged.
  function apply(cid,items,{conversationId=null,day=null}={}){
    const result={added:[],appended:[],skipped:0,routine:false};
    if(!Array.isArray(items)||!items.length)return result;
    try{return transaction(()=>{
      const open=new Map(openFields(cid).map(f=>[f.id,f]));if(!open.size)return result;
      const r=readRecord(cid),at=iso(),before=structuredClone(r.values||{});
      const changes=[];let observed=false;
      for(const raw of items.slice(0,MAX_ITEMS)){
        const id=String(raw?.field||'').trim(),f=open.get(id),text=clean(raw?.text).slice(0,MAX_ITEM);
        if(!f||text.length<3||PLACEHOLDER.test(text)){result.skipped++;continue;}
        const kind=CORROBORATED_TRAITS.has(id)||raw?.kind==='impression'?'impression':'fact',cur=r.values[id];
        if(kind==='impression'){
          // A transient scene must not immediately become a durable trait. Keep
          // observations outside profile values until two distinct talks agree.
          if(!conversationId){result.skipped++;continue;}
          const key=observationKey(id,text),list=Array.isArray(r.growth_observations)?r.growth_observations:[];
          if(!list.some(o=>!o.rewound_at&&o.key===key&&o.conversation_id===conversationId)){
            list.push({id:randomUUID(),key,field:id,text,kind:'impression',conversation_id:conversationId,day,at,method:'profile-observation-v1'});observed=true;
          }
          r.growth_observations=list.slice(-200);
          const talks=new Set(r.growth_observations.filter(o=>!o.rewound_at&&o.key===key).map(o=>o.conversation_id));
          if(talks.size<2){result.skipped++;continue;}
        }
        const prev=cur&&filledText(cur.value)?clean(cur.value):'';
        if(prev&&prev.toLocaleLowerCase('hu').includes(text.toLocaleLowerCase('hu').replace(/[.!?…]$/,''))){result.skipped++;continue;}
        const value=prev?(prev+' '+sentence(text)).slice(0,MAX_FIELD):sentence(text);
        const entry={value,interpretation:prev?(cur.interpretation||''):'Beszélgetés közben derült ki; a későbbi beszélgetések bővíthetik.',kind:kind==='impression'?'impression':prev?(cur.kind||kind):kind,
          source:GROWTH_SOURCE+(day?' – '+day:''),visibility:'creator'};
        try{characterPolicy?.assertValues?.({[id]:entry},cid);}catch{result.skipped++;continue;}
        r.values[id]=entry;changes.push({id,mode:prev?'append':'fill',observations:kind==='impression'?(r.growth_observations||[]).filter(o=>!o.rewound_at&&o.key===observationKey(id,text)).map(o=>o.id):[]});open.delete(id);
      }
      if(!changes.length){if(observed)writeRecord(cid,r);return result;}
      r.history=[...(r.history||[]),{version:r.version||0,values:before,actor:'profile-growth',conversation_id:conversationId,at}];
      r.version=(r.version||0)+1;
      r.growth=[...(r.growth||[]),...changes.map(c=>({id:randomUUID(),field:c.id,before:before[c.id]??null,after:r.values[c.id].value,after_entry:structuredClone(r.values[c.id]),...(c.observations.length?{supporting_observation_ids:c.observations}:{}),conversation_id:conversationId,day,at}))].slice(-200);
      writeRecord(cid,r);
      for(const c of changes)(c.mode==='fill'?result.added:result.appended).push(c.id);
      result.routine=changes.some(c=>ROUTINE_FIELDS.has(c.id));
      return result;
    });}catch(e){log('Profile growth skipped for '+cid+': '+e.message);return result;}
  }

  // Szereplőgyár seed: the owner's few lines start his life story (identity), and keep growing.
  function seed(cid,description){
    const text=clean(description).slice(0,MAX_FIELD);if(!text)return false;
    return transaction(()=>{const r=readRecord(cid);if(r.values?.identity&&filledText(r.values.identity.value))return false;
      r.history=[...(r.history||[]),{version:r.version||0,values:structuredClone(r.values||{}),actor:'character-order-seed',at:iso()}];
      r.values={...(r.values||{}),identity:{value:text,interpretation:'A tulajdonos kiinduló leírása; a beszélgetések bővítik.',kind:'fact',source:SEED_SOURCE,visibility:'creator'}};
      r.version=(r.version||0)+1;r.seed=true;writeRecord(cid,r);return true;});
  }

  // What grew lately (profile page, tests).
  function recent(cid,limit=20){return (readRecord(cid).growth||[]).filter(g=>!g.rewound_at).slice(-limit).reverse();}

  return {openFields,gapsOf,promptLine,instruction,groupInstruction,apply,seed,recent};
}
