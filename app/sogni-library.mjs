import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
const text=v=>typeof v==='string'?v.trim():v==null?'':JSON.stringify(v);
function formatValue(v){
  const value=text(v.value),interpretation=text(v.interpretation),source=text(v.source);
  return [value,interpretation&&interpretation!==value?'Értelmezés: '+interpretation:'',source?'Forrás: '+source:''].filter(Boolean).join('\n');
}
const genital=/pénisz|hímvessző|farok|farka|farkának|makk|fityma|here|szemérem|fanszőr|intim.{0,20}szőr|alhasi.{0,20}szőr|ágyék|tövén|merev|lankadt|körülmetél|görbül|ível|vénáz|erekzet|vastagság|kerület|\d[\d.,– -]*\s*(?:cm|centiméter|mm)\b/iu;
const preference=/prefer|szex|izgat|kedvel|vonz|orientáció|aktív|passzív|verzatil|befogad|behatol|orál|anál|határ|beleegyez|intimi|dominán|alárendel|élvez|elutasít|tabu/iu;
const segments=s=>text(s).split(/\n+|(?<=[.!?;])\s+(?=[\p{Lu}\d[(])/u).map(v=>v.trim()).filter(Boolean);
function excerpt(s,limit,pattern){
  if(s.length<=limit)return s;
  const units=[...new Set(segments(s))];
  const selected=[];let used=0;
  for(const unit of [...units.filter(v=>pattern?.test(v)),...units.filter(v=>!pattern?.test(v))]){
    if(used+unit.length+1>limit)continue;
    selected.push(unit);used+=unit.length+1;
  }
  if(selected.length)return selected.sort((a,b)=>units.indexOf(a)-units.indexOf(b)).join(' ');
  const cut=s.slice(0,limit-1).replace(/\s+\S*$/u,'');return (cut||s.slice(0,limit-1))+'…';
}
function fit(sections,limit=8000){
  const items=sections.filter(x=>x.body);const render=arr=>arr.map((x,i)=>items[i].label+' — '+x).join('\n\n');
  const full=render(items.map(x=>x.body));if(full.length<=limit)return full;
  const budgets=items.map(()=>0);let remaining=limit-render(items.map(()=> '')).length;
  // Reserve room for each required category before filling longer sections.
  for(const priority of [0,1,2]){
    const indices=items.map((x,i)=>i).filter(i=>items[i].priority===priority);
    let active=indices;
    while(remaining>0&&active.length){
      const share=Math.max(1,Math.floor(remaining/active.length));
      for(const i of active){const n=Math.min(remaining,share,items[i].body.length-budgets[i],items[i].cap-budgets[i]);remaining-=n;budgets[i]+=n;}
      active=active.filter(i=>budgets[i]<Math.min(items[i].cap,items[i].body.length));
    }
  }
  return items.map((x,i)=>budgets[i]>8?x.label+' — '+excerpt(x.body,budgets[i],x.pattern):'').filter(Boolean).join('\n\n');
}
export function websiteFields(c,canon,template,values){
  const main=[],appearance=[],attire=[];
  const add=(list,label,input,priority,cap,pattern)=>{const body=text(input);if(body)list.push({label,body,priority,cap,pattern});};
  const defs=new Map(template.map(f=>[f.id,f]));const fields=Object.entries(values);
  const strictGenital=/pénisz|hímvessző|farok|farka|makk|fityma|herez|herék|szemérem|fanszőr|intim.{0,20}szőr|körülmetél|lankadt|mereven/iu;
  const extract=(list,re)=>[...new Set(list.flatMap(s=>segments(s)).filter(x=>re.test(x)))].join('\n');
  const lookFields=fields.filter(([id])=>defs.get(id)?.group==='Megjelenés').map(([,v])=>v.value);
  const physicalNotes=extract([canon,c.appearance,...lookFields,c.notes,c.sexuality],strictGenital);
  add(appearance,'Rögzített intim jellemzők',physicalNotes,0,3300,genital);
  add(main,'Alkotói jegyzetben szereplő preferenciák és határok',extract([c.notes],preference),1,650,preference);
  for(const [id,v] of fields){
    const d=defs.get(id)||{},label=(d.label||id)+(v.kind==='hypothesis'?' (hipotézis)':'')+(v.visibility==='creator'?' (alkotói)':'');
    const body=text(v.value)||text(v.interpretation);
    if(/ruházat|öltözék|outfit|attire/i.test(id+' '+label))add(attire,label,body,0,1800);
    else if(d.group==='Megjelenés')add(appearance,label,body,id==='anatomy'?0:1,id==='anatomy'?2400:850,genital);
    else if(d.group==='Szexuális preferenciák'||d.group==='Intimitás')add(main,label,body,0,id==='sexuality'?1100:id==='intimacy'?650:520,preference);
    else add(main,label,body,2,300);
  }
  add(appearance,'Jóváhagyott megjelenés',canon,1,1400,genital);
  if(c.appearance!==canon)add(appearance,'Megjelenés',c.appearance,1,1300,genital);
  add(main,'Szexualitás és határok',c.sexuality,0,1500,preference);
  add(main,'Alkotói jegyzet',c.notes,1,600);add(main,'Életrajz',c.biography,1,1000);add(main,'Személyiség',c.personality,1,900);add(main,'Beszédmód',c.speech_style,1,400);add(main,'Faj',c.race,1,120);
  const raw=fields.map(([id,v])=>(defs.get(id)?.label||id)+' — '+formatValue(v)).join('\n\n');
  return {brief:fit(main),appearance:fit(appearance),outfit:fit(attire,2000),aliases:text(c.aliases),overflow:raw};
}
export async function sogniLibrary(all,includeCreator=false){
  const root=await fs.realpath(path.join(os.homedir(),'.config','sogni','personas'));
  const index=JSON.parse(await fs.readFile(path.join(root,'index.json'),'utf8'));
  const byName=new Map(index.filter(p=>/ \(LU [a-f0-9]{16}\)$/.test(p.name)).sort((a,b)=>a.updatedAt-b.updatedAt).map(p=>[p.name.replace(/ \(LU [a-f0-9]{16}\)$/,''),p]));
  const rows=all('SELECT id,name,aliases,biography,personality,appearance,notes,sexuality,speech_style,race FROM characters ORDER BY name COLLATE NOCASE');
  const template=includeCreator?JSON.parse(all("SELECT value FROM application_settings WHERE key='ghost:template'")[0]?.value||'{}').fields||[]:[];
  const result=[];
  for(const row of rows){
    const local=byName.get(row.name);
    if(!local?.photoPath)continue;
    const file=await fs.realpath(local.photoPath).catch(()=>null);
    if(!file||path.relative(root,file).startsWith('..')||path.isAbsolute(path.relative(root,file)))continue;
    const canon=all('SELECT appearance FROM canon WHERE character_id=? ORDER BY rowid DESC LIMIT 1',row.id)[0];
    const entry=includeCreator?all('SELECT value FROM application_settings WHERE key=?','ghost:character:'+row.id)[0]:null;
    const fields=includeCreator?websiteFields(row,canon?.appearance,template,JSON.parse(entry?.value||'{}').values||{}):{};
    result.push({id:row.id,name:row.name,brief:[row.biography,row.personality].filter(Boolean).join('\n'),appearance:canon?.appearance||row.appearance||'',photo:file,...fields});
  }
  return result;
}
export async function sogniAccountLibrary(apiKey){
  if(!apiKey)throw Object.assign(Error('A Sogni API-kulcs nincs beállítva.'),{status:409});
  const records=[];let cursor;const seen=new Set();
  do{
    const url=new URL('https://api.sogni.ai/v1/personas');if(cursor)url.searchParams.set('after',cursor);
    const r=await fetch(url,{headers:{Authorization:'Bearer '+apiKey},redirect:'error',signal:AbortSignal.timeout(20000)});
    if(!r.ok)throw Object.assign(Error('A Sogni-fiók olvasása sikertelen ('+r.status+').'),{status:502});
    const {data}=await r.json();
    for(const item of data.items)records.push({id:item.id,name:item.name,identityReferenceId:item.identityReferenceId||null,referenceCount:item.referenceCount??item.references?.length??null});
    cursor=data.nextCursor;if(cursor&&seen.has(cursor))throw Object.assign(Error('A Sogni ugyanazt a találati oldalt küldte vissza.'),{status:502});seen.add(cursor);
  }while(cursor);
  return records;
}
