import {t} from './i18n.js';
const collator=new Intl.Collator('hu',{sensitivity:'base',numeric:true});
export function sortNames(items){return [...items].sort((a,b)=>Number(!!a.is_group)-Number(!!b.is_group)||collator.compare(a.name||'',b.name||'')||String(a.id||'').localeCompare(String(b.id||'')));}
export const foldName=value=>String(value||'').normalize('NFD').replace(/\p{M}/gu,'').toLocaleLowerCase('hu');
// Enhances the existing select, preserving its value/change handlers and form
// submission contract. Keyboard and touch use the same filtered list.
export function searchableSelect(select,{storage=globalThis.localStorage,key=select.id}={}){
  if(!select||select.dataset.searchPicker)return;select.dataset.searchPicker='1';
  // Keep the original label attached to the select after adding another input.
  if(!select.id)select.id='picker-'+crypto.randomUUID();
  for(const label of [...select.labels])if(!label.htmlFor)label.htmlFor=select.id;
  const host=document.createElement('div');host.className='name-picker';
  const input=document.createElement('input');input.type='search';input.autocomplete='off';input.setAttribute('aria-label',t('pickers.search'));input.placeholder=t('pickers.search');
  const list=document.createElement('div');list.className='name-picker-results';list.id=select.id+'-results';list.setAttribute('role','listbox');list.hidden=true;
  input.setAttribute('role','combobox');input.setAttribute('aria-autocomplete','list');input.setAttribute('aria-controls',list.id);input.setAttribute('aria-expanded','false');
  select.before(host);host.append(input,select,list);let focused=0,recent=[];
  try{recent=JSON.parse(storage?.getItem('lu-recent-picker:'+key)||'[]');if(!Array.isArray(recent))recent=[];}catch{}
  const expanded=value=>{list.hidden=!value;input.setAttribute('aria-expanded',String(value));if(!value)input.removeAttribute('aria-activedescendant');};
  function draw(){
    const query=foldName(input.value),items=[...select.options].filter(o=>o.value&&!o.disabled&&!o.parentElement?.disabled).map(o=>({value:o.value,name:o.textContent})).filter(o=>foldName(o.name).includes(query)).sort((a,b)=>(recent.includes(b.value)?1:0)-(recent.includes(a.value)?1:0)||collator.compare(a.name,b.name));
    focused=Math.max(0,Math.min(focused,items.length-1));list.replaceChildren();
    items.forEach((option,index)=>{const button=document.createElement('button');button.type='button';button.id=list.id+'-'+index;button.textContent=option.name;button.setAttribute('role','option');button.setAttribute('aria-selected',String(index===focused));button.tabIndex=-1;button.onclick=()=>choose(option);list.append(button);});
    if(items.length&&!list.hidden)input.setAttribute('aria-activedescendant',list.children[focused].id);else input.removeAttribute('aria-activedescendant');
    return items;
  }
  function choose(option){select.value=option.value;recent=[option.value,...recent.filter(value=>value!==option.value)].slice(0,8);try{storage?.setItem('lu-recent-picker:'+key,JSON.stringify(recent));}catch{}input.value='';select.dispatchEvent(new Event('change',{bubbles:true}));input.focus();expanded(false);}
  input.onfocus=()=>{focused=0;expanded(true);draw();};input.oninput=()=>{focused=0;expanded(true);draw();};
  input.onkeydown=e=>{if(e.key==='Escape'){e.preventDefault();expanded(false);select.focus();return;}if(!['ArrowDown','ArrowUp','Enter'].includes(e.key))return;e.preventDefault();expanded(true);const items=draw();if(e.key==='Enter'){if(items[focused])choose(items[focused]);}else{focused=Math.max(0,Math.min(items.length-1,focused+(e.key==='ArrowDown'?1:-1)));draw();list.children[focused]?.scrollIntoView({block:'nearest'});}};
  host.addEventListener('focusout',()=>{setTimeout(()=>{if(!host.contains(document.activeElement))expanded(false);},0);});return {input,refresh:draw};
}
