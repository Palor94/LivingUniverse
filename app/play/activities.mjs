// Shared activities (NEXT_GEN 3.7, step A1; plan docs/TERV_TEVEKENYSEGEK_2026-11-24.md; owner
// decisions D2 and E1–E4, 2026-11-24). A catalogue in app/play/activities.json says where, when and
// from which level Palor may suggest doing something together with a character. No resources: the
// only cost is game time. Matching is pure; the talk integration is step A2.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {kindOf} from '../place-network.mjs';

export const ACTIVITY_SLOTS=['reggel','delutan','este','ejszaka'];
export const ACTIVITY_KINDS=['home','room','leisure','nature','work','shop','public','transit','vehicle','place'];
const KINDS=ACTIVITY_KINDS;
const fold=s=>String(s||'').normalize('NFC').toLocaleLowerCase('hu');
// Whole words only: "tó" must not match "autója", nor "park" "parkoló".
const wholeWord=n=>new RegExp('(^|[^\\p{L}])'+n.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'($|[^\\p{L}])','u');

// A Hungarian problem, or null when the entry is usable.
export function activityProblem(a){
  if(!a||typeof a!=='object')return 'nem objektum';
  if(!/^[a-z0-9_-]{1,40}$/.test(String(a.id||'')))return 'hibás azonosító';
  if(!String(a.label||'').trim()||String(a.label).length>80)return 'a név 1–80 karakter legyen';
  if(!Number.isInteger(a.minutes)||a.minutes<15||a.minutes>180)return 'az idő 15–180 perc legyen';
  if(!Array.isArray(a.slots)||!a.slots.length||a.slots.some(s=>!ACTIVITY_SLOTS.includes(s)))return 'ismeretlen napszak';
  if(!Array.isArray(a.kinds)||a.kinds.some(k=>!KINDS.includes(k)))return 'ismeretlen helyfajta';
  if(!Array.isArray(a.names)||a.names.some(n=>typeof n!=='string'||!n.trim()))return 'hibás névrészlet';
  if(!a.kinds.length&&!a.names.length&&a.work!==true)return 'nincs megadva, hol érhető el';
  if(!Number.isInteger(a.min_level??0)||(a.min_level??0)<-2||(a.min_level??0)>5)return 'a szint -2 és 5 között legyen';
  if(String(a.hint||'').length>300)return 'a vázlat legfeljebb 300 karakter';
  return null;
}

// Valid entries only; a broken one is skipped with a warning, never the whole catalogue.
export function loadActivities(file=new URL('./activities.json',import.meta.url)){
  let data;try{data=JSON.parse(readFileSync(file,'utf8'));}catch(e){console.warn('Activities: catalogue unreadable: '+e.message);return [];}
  const seen=new Set(),out=[];
  for(const a of Array.isArray(data?.activities)?data.activities:[]){
    const p=activityProblem(a);if(p||seen.has(a.id)){console.warn(`Activities: skipped ${a?.id||'?'}: ${p||'ismétlődő azonosító'}`);continue;}
    seen.add(a.id);out.push({id:a.id,label:a.label.trim(),kinds:a.kinds,names:a.names.map(fold),minutes:a.minutes,slots:a.slots,min_level:a.min_level??0,work:a.work===true,hint:String(a.hint||'').trim()});
  }
  return out;
}

// What fits here and now. node: Palor's place; ancestors: its parents (nearest first);
// level: the character's level towards Palor; worksHere: the place is one of his workplaces.
export function activitiesFor(list,{node,ancestors=[],slotId,level=0,worksHere=false}){
  if(!node)return [];
  const chain=[node,...ancestors.slice(0,3)];
  const kinds=new Set(chain.map(n=>kindOf(n))),text=fold(chain.map(n=>(n.short_name||'')+' '+(n.name||'')).join(' '));
  return list.filter(a=>a.slots.includes(slotId)&&(level??0)>=a.min_level&&(!a.work||worksHere)
    &&(a.work&&worksHere||a.kinds.some(k=>kinds.has(k))||a.names.some(n=>wholeWord(n).test(text))))
    .map(a=>({id:a.id,label:a.label,minutes:a.minutes}));
}

// Creator edits belong to the local catalogue, so they travel with its existing settings backup.
export function installActivityCatalogue({one,run,transaction,fail}){
  const key='play:activity-catalogue';
  const version=activities=>createHash('sha256').update(JSON.stringify(activities)).digest('hex');
  function read(){
    const saved=one('SELECT value FROM application_settings WHERE key=?',key);
    const activities=saved?JSON.parse(saved.value):loadActivities();
    return {activities,version:version(activities),slots:ACTIVITY_SLOTS,kinds:ACTIVITY_KINDS};
  }
  function save(body){
    if(!Array.isArray(body?.activities)||body.activities.length>100)throw fail('Legfeljebb 100 tevékenység menthető.',400);
    const seen=new Set();
    const activities=body.activities.map((a,i)=>{
      const problem=activityProblem(a);
      if(problem||seen.has(a.id))throw fail(`${i+1}. tevékenység: ${problem||'ismétlődő azonosító'}.`,400);
      if(typeof a.id!=='string'||typeof a.label!=='string'||typeof (a.hint??'')!=='string'||a.names.length>40||a.names.some(n=>n.length>100)||!['boolean','undefined'].includes(typeof a.work))throw fail(`${i+1}. tevékenység: hibás mezőérték.`,400);
      seen.add(a.id);
      return {id:a.id,label:a.label.trim(),minutes:a.minutes,kinds:[...new Set(a.kinds)],names:[...new Set(a.names.map(n=>fold(n.trim())))],slots:[...new Set(a.slots)],min_level:a.min_level??0,work:a.work===true,hint:(a.hint||'').trim()};
    });
    return transaction(()=>{
      if(body.expected_version!==read().version)throw fail('A katalógus közben megváltozott. Töltsd újra a fület, majd végezd el újra a módosítást.',409);
      run('INSERT INTO application_settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value',key,JSON.stringify(activities));
      return read();
    });
  }
  return {read,save};
}
