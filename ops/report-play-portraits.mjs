// Recompute the same default selection as Play from a local audit. The report
// stays in the catalogue's local data folder, never in the media tree.
import path from 'node:path';
import {realpath,writeFile,rename} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {readInventory,defaultRoot} from './measure-play-portraits.mjs';
import {portraitKey,loadPortraitIndex,preferUnshared,cropped,choosePortraitPack} from '../app/play/portrait-index.mjs';
import {SUGGEST,OUTLIER} from '../app/identity-suggest.mjs';

export function samplePack(actor,entries,expression='alap',outfit='dressed'){
  const {items,id:cid,revision}=actor;
  const shared=new Set(items.filter(i=>i.shared&&!cropped(i.ref)).map(i=>i.ref));
  const refs=preferUnshared(items.filter(i=>!i.ref.sprite_id).map(i=>i.ref),shared);
  const pool=items.filter(i=>i.ref.sprite_id).map(i=>i.ref);
  const solo=new Set(items.filter(i=>i.solo).map(i=>i.ref));
  const pick=role=>refs.find(r=>r.role===role&&solo.has(r))||refs.find(r=>r.role===role);
  const before={face:pick('face'),body:pick('body'),sprite:pool.find(s=>s.outfit===outfit&&s.expression===expression)};
  return {before,after:choosePortraitPack({cid,revision,entries,refs,pool,shared,...before})};
}
const mean=v=>v.length?v.reduce((s,n)=>s+n,0)/v.length:null;
const round=n=>Number.isFinite(n)?Number(n.toFixed(3)):null;
const states={missing:'Hiányzik',supported:'Hasonló másik nézet',single:'Egy portré',ambiguous:'Ellentmondás',uncertain:'Nem mérhető',unmeasured:'Nincs mérés'};
export function auditRows(actors,entries){
  return actors.map(actor=>{
    const {id,revision,items}=actor;
    const {before,after}=samplePack(actor,entries);
    const key=r=>portraitKey(id,revision,r);
    const get=r=>r?entries[key(r)]:null;
    const score=(r,anchor)=>anchor?get(r)?.scores?.[key(anchor)]:undefined;
    const figures=items.filter(i=>i.ref.outfit==='dressed'&&i.ref.expression!=='alap'&&get(i.ref)?.state==='clear');
    // Keep at most one copy per expression and per original. The expression
    // set has no vote in which approved portrait was chosen.
    const distinct=[],seen=new Set(),moods=new Set();
    for(const {ref} of figures)if(!moods.has(ref.expression)&&!seen.has(ref.sha256)){
      distinct.push(ref);moods.add(ref.expression);seen.add(ref.sha256);
    }
    const compare=(a,b)=>{
      const pairs=distinct.map(s=>[score(s,a),score(s,b)]).filter(pair=>pair.every(Number.isFinite));
      return pairs.length?[0,1].map(i=>mean(pairs.map(p=>p[i]))):null;
    };
    const g=after.guidance,against=compare(before.face,after.face);
    const base=distinct.map(s=>score(s,after.sprite)).filter(Number.isFinite);
    const moodScores=distinct.map(s=>score(s,after.face)).filter(Number.isFinite);
    const suspect=moodScores.filter(n=>n<OUTLIER).length;
    const swaps=[],compared=[];
    const variants=Object.values(Object.groupBy(items.filter(i=>i.ref.sprite_id),i=>i.ref.outfit+'/'+i.ref.expression));
    for(const group of variants.filter(v=>v.length>1)){
      const {expression,outfit}=group[0].ref;
      const p=samplePack(actor,entries,expression,outfit);
      if(!p.after.sprite)continue;
      if(p.after.sprite!==p.before.sprite)swaps.push([outfit,expression]);
      // A different wardrobe is held out of the dressed consensus. Never
      // count these as identity matches for a character without a portrait.
      if(p.after.guidance.state!=='missing'||outfit==='shirtless'&&expression==='alap')continue;
      const holdout=items.find(i=>i.ref.outfit==='shirtless'&&i.ref.expression==='alap')?.ref;
      if(!holdout||[p.before.sprite,p.after.sprite].some(r=>r.sha256===holdout.sha256))continue;
      const pair=[score(p.before.sprite,holdout),score(p.after.sprite,holdout)];
      if(pair.every(Number.isFinite))compared.push(pair);
    }
    const notes=[];
    if(g.state==='missing')notes.push('Jóváhagyott önálló arckivágás szükséges az azonosításhoz.');
    else if(g.state==='ambiguous')notes.push('A portrék és a képen szereplő személyek hozzárendelését ellenőrizd.');
    else if(['unmeasured','uncertain'].includes(g.state))notes.push('Ellenőrizd a hozzáférést és az arckivágást.');
    else if(g.state==='single')notes.push('Segítene egy második, független portré.');
    if(g.changed)notes.push('Másik portré került előre.');
    if(g.omitted_face)notes.push('A több arcot mutató portré kimarad.');
    if(after.body!==before.body)notes.push(after.body?'Másik testreferencia.':'Kimaradó testreferencia.');
    if(g.sprite==='omitted')notes.push('Kimaradó alapfigura.');
    if(swaps.length)notes.push('Cserélt figuraváltozatok száma '+swaps.length+'.');
    if(suspect)notes.push('Gyenge portréegyezés '+suspect+' arckifejezésnél.');
    if(base.some(n=>n<OUTLIER))notes.push('Az alapfigurától eltérő arckifejezés is van.');
    return {name:actor.name,g,before:get(before.face)?.px,after:get(after.face)?.px,against,
      base:mean(base),count:base.length,portrait:mean(moodScores),suspect,swaps,compared,notes};
  });
}
function values(pairs){
  return {count:pairs.length,mean:[0,1].map(i=>round(mean(pairs.map(p=>p[i])))),
    improved:pairs.filter(([a,b])=>b>a).length,worse:pairs.filter(([a,b])=>a>b).length,
    above:[0,1].map(i=>pairs.filter(p=>p[i]>=SUGGEST).length)};
}
export function summary(rows){
  const comparable=rows.map(r=>r.against).filter(Boolean);
  return {actors:rows.length,states:Object.fromEntries(Object.entries(Object.groupBy(rows,r=>r.g.state)).map(([k,v])=>[k,v.length])),
    changed:rows.filter(r=>r.g.changed).length,eligible:rows.filter(r=>r.g.checked).length,
    support:rows.filter(r=>r.g.sprite==='matched').length,
    faceVsExpressions:values(comparable),changedOnly:values(rows.filter(r=>r.g.changed&&r.against).map(r=>r.against)),
    matchedVariants:rows.reduce((s,r)=>s+r.swaps.length,0),checksWithoutPortrait:values(rows.flatMap(r=>r.compared)),
    figuresCompared:rows.filter(r=>r.count).length,figuresBelow:rows.filter(r=>r.base!=null&&r.base<OUTLIER).length,
    suspects:rows.filter(r=>r.suspect).length};
}
function table(rows){
  const value=n=>Number.isFinite(n)?String(round(n)).replace('.',','):'–';
  const lines=rows.sort((a,b)=>a.name.localeCompare(b.name,'hu')).map(r=>[
    r.name.replace(/[|\r\n]/g,' '),states[r.g.state],r.g.checked+'/'+r.g.available,
    value(r.before)+' → '+value(r.after),value(r.portrait),value(r.base),r.count,r.notes.join(' ')||'–'
  ].join(' | '));
  return ['# Beszélgetésképek – helyi arcellenőrzés','',new Date().toLocaleString('hu-HU')+' · '+rows.length+' szereplő','',
    'Az alaphelyzet ruhás jelenet, semleges arckifejezéssel. A portrék oszlopban az egyetlen jól látható arcot tartalmazó jóváhagyott arcreferenciák és az elérhető portrék száma áll.',
    'Az arc mérete a kisebbik oldal képpontban a régi és az új választásnál. A hasonlóságok a többi ruhás arckifejezés átlagos ArcFace-értékei a portréhoz, illetve az alapfigurához viszonyítva. Ezek nem százalékok. A gondolatjel hiányzó mérést jelent.',
    'A figuraegyezés csak belső következetességet mutat. A testarány, a személyazonosság és az elkészült jelenet minősége külön ellenőrzést igényel. A jelentés semmit nem hagy jóvá.','',
    'Szereplő | Helyzet | Portrék | Arc (px) | Portréhoz | Alapfigurához | Vizsgált mimikák | Megjegyzés',
    '---|---|---|---|---|---|---|---',...lines,''].join('\n');
}
const esc=value=>String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
export function localReport(rows){
  const value=n=>Number.isFinite(n)?String(round(n)).replace('.',','):'–';
  const body=[...rows].sort((a,b)=>a.name.localeCompare(b.name,'hu')).map(r=>{
    const watch=r.suspect||r.base!=null&&r.base<OUTLIER||['ambiguous','uncertain','unmeasured'].includes(r.g.state);
    const change=r.g.changed||r.g.omitted_face||r.swaps.length||r.g.body==='omitted'||r.g.sprite==='omitted';
    const tags=[watch?'check':'',change?'changed':'',r.g.state==='missing'?'missing':''].join(' ');
    const cells=[r.name,states[r.g.state],r.g.checked+' / '+r.g.available,value(r.before)+' → '+value(r.after),
      value(r.portrait),value(r.base),r.count,r.notes.join(' ')||'–'];
    return '<tr data-groups="'+tags+'">'+cells.map(v=>'<td>'+esc(v)+'</td>').join('')+'</tr>';
  }).join('');
  return `<!doctype html><html lang="hu"><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'">
<title>Play · Arcreferenciák</title><style>
body{font:15px/1.45 "Segoe UI",sans-serif;color:#203344;background:#f4f6f7;margin:24px auto;width:96%;max-width:1600px}
h1{font-size:26px;margin:6px 0}header{color:#24665b;font-weight:600}p{max-width:108ch}
label,output{font-weight:600}section{display:flex;align-items:center;gap:18px;flex-wrap:wrap;margin:18px 0}
input,select{font:inherit;padding:6px 10px;border:1px solid #91aca8;border-radius:6px;margin-left:5px}
div{overflow:auto;max-height:68vh;border:1px solid #d5dfe0;border-radius:8px;background:white}
table{width:100%;border-spacing:0;font:inherit;font-variant-numeric:tabular-nums}th{position:sticky;top:0;background:#21495a;color:#fff;text-align:left}
td,th{padding:10px 12px;border-bottom:1px solid #d5dfe0}td:first-child{font-weight:600}td:nth-child(4){white-space:nowrap}td:last-child{min-width:28ch}
tr:nth-child(even){background:#f4faf9}tr[data-groups~=check] td:nth-child(2){color:#973c15;font-weight:600}
tr:hover{background:#e5f1ff}</style>
<header>Living Universe · Helyi mérés · ${esc(new Date().toLocaleString('hu-HU'))}</header>
<h1>Arcreferenciák beszélgetésképekhez</h1>
<p>Alapbeállításként minden szereplőt ruhás, semleges figurával vizsgáltam. A portrék oszlop az összevethető és az elérhető jóváhagyott arcképek számát mutatja. A méret a kiválasztott arc rövidebb oldala képpontban a változás előtt és után.</p>
<section><label>Név <input type="search" id="search" autocomplete="off"></label>
<label>Szűrés <select id="group"><option value="">Minden szereplő</option><option value="check">Ellenőrizendő</option>
<option value="missing">Hiányzó portré</option><option value="changed">Módosult forrás</option></select></label>
<output aria-live="polite">${rows.length} szereplő</output></section>
<div tabindex="0" role="region" aria-label="Mérési eredmények"><table><thead><tr>
<th>Szereplő</th><th>Arcreferencia</th><th>Portrék</th><th>Méret (px)</th><th>Portréhoz</th><th>Figurához</th><th>Mimikák</th><th>Megjegyzés</th>
</tr></thead><tbody>${body}</tbody></table></div>
<p>A két hasonlósági oszlop a többi ruhás arckifejezés átlagos ArcFace-értékét mutatja a választott portréhoz és az alapfigurához viszonyítva. Ezek nem százalékok. A gondolatjel hiányzó mérést jelöl. A figurák hasonlósága önmagában nem igazolja az arcazonosságot vagy a testarányokat.</p>
<script>
const search=document.querySelector('#search'),group=document.querySelector('#group');
function filter(){
 let count=0;
 for(const row of document.querySelectorAll('tbody tr')){
   row.hidden=!row.dataset.groups.includes(group.value)||!row.cells[0].textContent.toLocaleLowerCase('hu').includes(search.value.trim().toLocaleLowerCase('hu'));
   if(!row.hidden)count++;
 }
 document.querySelector('output').textContent=count+' szereplő';
}
search.addEventListener('input',filter);group.addEventListener('change',filter);
</script></html>`;
}
if(import.meta.main){
  const dataDir=await realpath(path.join(process.env.LOCALAPPDATA,'LivingUniverse','desktop-catalogue'));
  const entries=await loadPortraitIndex(dataDir);
  if(!entries)throw Error('Missing local audit. Run node ops/measure-play-portraits.mjs first.');
  const rows=auditRows(readInventory(await realpath(defaultRoot),dataDir),entries);
  const folder=path.join(dataDir,'portrait-audit'),temp=path.join(folder,randomUUID()+'.tmp');
  await writeFile(temp,table(rows),{flag:'wx'});
  await rename(temp,path.join(folder,'Play-arcellenorzes.md'));
  await writeFile(temp,localReport(rows),{flag:'wx'});
  await rename(temp,path.join(folder,'Play-arcellenorzes.html'));
  console.log(JSON.stringify(summary(rows)));
}
