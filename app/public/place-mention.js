// Places named with "@" inside what Palor says (owner, 2026-11-23): "Menjünk a @Rejtekhelyre!"
// face to face suggests going there together; on the phone it asks him to come there.
// places: [{id, label, town, near}] – near = in Palor's own town (listed and preferred first).

const norm=s=>String(s||'').toLocaleLowerCase('hu').replace(/[\s_-]+/g,'');
// Hungarian case endings a typed place name may carry ("@búvóhelyre", "@kocsmába", "@Sanyihoz").
const SUFFIX=/(ban|ben|ba|be|ra|re|ról|ről|ról|ból|ből|tól|től|hoz|hez|höz|nál|nél|ig|on|en|ön|n)$/u;
// "@" only at the start of a word (not inside an e-mail address).
const TOKEN=/(?:^|[\s(„"'«])@([\p{L}\p{N}][\p{L}\p{N}_-]*)/u,AT=/(^|[\s(„"'«])@(?=[\p{L}\p{N}])/gu;
// A final a/e lengthens before an ending: kocsma → kocsmába, Pince → Pincében.
const long=n=>/[ae]$/.test(n)?[n,n.slice(0,-1)+(n.endsWith('a')?'á':'é')]:[n];
const short=s=>s.replace(/á$/,'a').replace(/é$/,'e');

// Which places fit a typed token: the token starts with the whole name ("rejtekhelyre",
// "kocsmába"), or, without its ending, starts the name ("rejtek" → "Rejtekhely").
export function placesFor(token,places){
  const t=norm(token);if(!t)return [];
  const stem=short(t.replace(SUFFIX,'')),base=stem.length>=3?stem:t;
  return places.filter(p=>{const n=norm(p.label);return n&&(long(n).some(v=>t.startsWith(v))||n.startsWith(base));});
}
const whole=(token,p)=>long(norm(p.label)).some(v=>norm(token).startsWith(v));

// The place named in a line, and the line as it is said (without the "@").
// picked: Map label → id of places chosen from the list. Result: null (no "@"), {id, text},
// or {error:'unknown'|'ambiguous', token}.
export function resolveMention(text,places,picked=new Map()){
  const raw=String(text||'');const m=raw.match(TOKEN);if(!m)return null;
  const clean=raw.replace(AT,'$1');
  for(const [label,id] of picked)if(long(label).some(v=>raw.includes('@'+v))&&places.some(p=>p.id===id))return {id,text:clean};
  let hits=placesFor(m[1],places);
  // A whole name beats a prefix; the longest whole name wins ("Sanyi háza" over "Sanyi").
  if(hits.length>1){const exact=hits.filter(p=>whole(m[1],p));if(exact.length){const max=Math.max(...exact.map(p=>norm(p.label).length));hits=exact.filter(p=>norm(p.label).length===max);}}
  // The same name in several towns: the one in Palor's town.
  if(hits.length>1&&hits.some(p=>p.near))hits=hits.filter(p=>p.near);
  if(hits.length>1&&new Set(hits.map(p=>norm(p.label))).size===1)hits=hits.slice(0,1);
  if(hits.length===1)return {id:hits[0].id,text:clean};
  return {error:hits.length?'ambiguous':'unknown',token:m[1]};
}

// A small list under the field while "@…" is being typed; Enter/Tab or a click puts the name in.
// Returns the picked-names map that resolveMention reads.
export function attachMentions(input,getPlaces,{esc=s=>s,max=8,picked=new Map()}={}){
  if(!input||input.dataset.mentions)return picked;input.dataset.mentions='1';
  const pop=document.createElement('div');pop.className='mention-pop';pop.setAttribute('role','listbox');pop.hidden=true;
  input.parentElement?.insertBefore(pop,input);
  let items=[],active=0,start=-1;
  const close=()=>{pop.hidden=true;items=[];start=-1;};
  const query=()=>{const before=input.value.slice(0,input.selectionStart??input.value.length);const m=before.match(/@([\p{L}\p{N}_-]*)$/u);return m?{q:m[1],at:before.length-m[0].length}:null;};
  const show=()=>{
    const s=query();if(!s){close();return;}
    const all=getPlaces(),q=norm(s.q);
    // The town/parent counts too (2026-11-24): "@pákozdi" also lists its "Mosdó".
    items=(q?all.filter(p=>norm(p.label).includes(q)||norm(p.town).includes(q)||placesFor(s.q,[p]).length):all).sort((a,b)=>(b.near-a.near)||(norm(a.label).startsWith(q)?0:1)-(norm(b.label).startsWith(q)?0:1)).slice(0,max);
    if(!items.length){close();return;}
    start=s.at;active=Math.min(active,items.length-1);
    pop.innerHTML=items.map((p,i)=>`<button type="button" role="option" data-i="${i}" class="${i===active?'active':''}" aria-selected="${i===active}"><b>${esc(p.label)}</b>${p.town?` <small>${esc(p.town)}</small>`:''}</button>`).join('');
    pop.hidden=false;
  };
  const pick=i=>{const p=items[i];if(!p||start<0)return;const end=input.selectionStart??input.value.length;
    input.value=input.value.slice(0,start)+'@'+p.label+input.value.slice(end);picked.set(p.label,p.id);
    const caret=start+1+p.label.length;close();input.focus();input.setSelectionRange(caret,caret);};
  input.addEventListener('input',()=>{active=0;show();});
  input.addEventListener('keydown',e=>{if(pop.hidden)return;
    if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();active=(active+(e.key==='ArrowDown'?1:-1)+items.length)%items.length;show();}
    else if(e.key==='Enter'||e.key==='Tab'){e.preventDefault();e.stopImmediatePropagation();pick(active);}
    else if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();close();}},true);
  input.addEventListener('blur',()=>setTimeout(close,150));
  pop.addEventListener('mousedown',e=>{const b=e.target.closest('[data-i]');if(b){e.preventDefault();pick(Number(b.dataset.i));}});
  return picked;
}
