// Creator catalogue editor; the server validates and versions every save.
import {t} from './i18n.js';

export async function renderActivitiesEditor(box,{api,esc,toast}){
  const base='/api/play/activity-catalogue';
  let snapshot=await api(base),editing=null;
  const kindNames={home:'otthon',room:'helyiség',leisure:'szórakozóhely',nature:'természet',work:'munkahely',shop:'bolt',public:'intézmény',transit:'út / utca',vehicle:'jármű',place:'egyéb hely'};
  const slotNames={reggel:'reggel',delutan:'délután',este:'este',ejszaka:'éjszaka'};
  function draw(){
    box.innerHTML=`<p class="muted">${t('act.lead')}</p><div class="we-row"><button type="button" data-new>${t('act.new')}</button></div><div data-error role="alert"></div>`+
      snapshot.activities.map((a,i)=>`<article class="we-event"><b>${esc(a.label)}</b><p>${a.minutes} ${t('act.minutes')} · ${esc(a.slots.map(s=>slotNames[s]).join(', '))} · ${t('act.level')}: ${a.min_level??0}</p><p class="muted">${esc([...a.kinds.map(k=>kindNames[k]),...a.names,...(a.work?[t('act.work')]:[])].join(', '))}</p><button type="button" data-edit="${i}">${t('act.edit')}</button></article>`).join('');
    box.querySelector('[data-new]').onclick=()=>open(null);
    for(const b of box.querySelectorAll('[data-edit]'))b.onclick=()=>open(Number(b.dataset.edit));
  }
  function open(index){
    editing=index;
    const a=index===null?{id:'',label:'',minutes:45,min_level:0,hint:'',slots:['reggel','delutan','este'],kinds:[],names:[],work:false}:snapshot.activities[index];
    box.innerHTML=`<h3>${t(index===null?'act.new':'act.edit')}</h3><form class="ml-form act-editor">
      <label>${t('act.id')}<input name="id" value="${esc(a.id)}" pattern="[a-z0-9_-]{1,40}" maxlength="40" required ${index===null?'':'readonly'}></label>
      <label>${t('act.name')}<input name="label" value="${esc(a.label)}" maxlength="80" required></label>
      <label>${t('act.duration')}<input name="minutes" type="number" min="15" max="180" value="${a.minutes}" required></label>
      <label>${t('act.level')}<input name="min_level" type="number" min="-2" max="5" value="${a.min_level??0}" required></label>
      <fieldset><legend>${t('act.slots')}</legend>${snapshot.slots.map(s=>`<label><input type="checkbox" name="slots" value="${s}" ${a.slots.includes(s)?'checked':''}> ${esc(slotNames[s])}</label>`).join('')}</fieldset>
      <fieldset><legend>${t('act.kinds')}</legend>${snapshot.kinds.map(k=>`<label><input type="checkbox" name="kinds" value="${k}" ${a.kinds.includes(k)?'checked':''}> ${esc(kindNames[k])}</label>`).join('')}</fieldset>
      <label>${t('act.names')}<textarea name="names" rows="3" maxlength="4000">${esc(a.names.join(', '))}</textarea><small>${t('act.matchHelp')}</small></label>
      <label><span><input type="checkbox" name="work" ${a.work?'checked':''}> ${t('act.work')}</span></label>
      <label class="ml-wide">${t('act.hint')}<textarea name="hint" rows="3" maxlength="300">${esc(a.hint||'')}</textarea></label>
      <div class="ml-wide" role="alert" data-error></div><div class="we-row ml-wide"><button class="primary" type="submit">${t('act.save')}</button><button type="button" data-cancel>${t('act.cancel')}</button></div></form>`;
    const form=box.querySelector('form');
    form.querySelector('[data-cancel]').onclick=draw;
    form.onsubmit=async event=>{
      event.preventDefault();const error=form.querySelector('[data-error]');error.textContent='';
      const fields=form.elements,checked=name=>[...form.querySelectorAll(`input[name="${name}"]:checked`)].map(x=>x.value);
      const value={id:fields.namedItem('id').value.trim(),label:fields.namedItem('label').value.trim(),minutes:Number(fields.namedItem('minutes').value),min_level:Number(fields.namedItem('min_level').value),slots:checked('slots'),kinds:checked('kinds'),names:fields.namedItem('names').value.split(',').map(n=>n.trim()).filter(Boolean),work:fields.namedItem('work').checked,hint:fields.namedItem('hint').value.trim()};
      const activities=snapshot.activities.slice();if(editing===null)activities.push(value);else activities[editing]=value;
      const buttons=[...form.querySelectorAll('button')];buttons.forEach(b=>b.disabled=true);
      try{snapshot=await api(base,{activities,expected_version:snapshot.version});toast(t('act.saved'));draw();}
      catch(e){error.textContent=e.message;buttons.forEach(b=>b.disabled=false);}
    };
    form.elements.namedItem('label').focus();
  }
  draw();
}

export async function renderOccasionalVisitsEditor(box,{api,esc,toast}){
  const base='/api/play/occasional-visits';
  let snapshot;
  try{snapshot=await api(base);}
  catch(error){box.textContent=error.message;return;}

  box.innerHTML=`<p class="muted">${t('visit.lead')}</p>
    <details>
      <summary>${t('visit.new')}</summary>
      <form class="ml-form act-editor visit-editor">
        <label>${t('visit.character')}<select name="character_id" required></select></label>
        <label>${t('visit.place')}<select name="location_id" required></select></label>
        <label>${t('visit.start')}<input name="starts_at" type="datetime-local" required></label>
        <label>${t('visit.end')}<input name="ends_at" type="datetime-local" required></label>
        <label class="ml-wide">${t('visit.reason')}<textarea name="reason" rows="2" maxlength="200" placeholder="${esc(t('visit.reasonExample'))}"></textarea>
          <small>${t('visit.reasonHelp')}</small></label>
        <div class="we-row ml-wide"><button class="primary" type="submit">${t('act.save')}</button></div>
      </form>
    </details>
    <p data-visit-error role="alert" hidden></p>
    <div data-visit-list></div>`;

  const form=box.querySelector('form'),fields=form.elements;
  const character=fields.namedItem('character_id'),place=fields.namedItem('location_id');
  const start=fields.namedItem('starts_at'),end=fields.namedItem('ends_at');
  const save=form.querySelector('button'),errorBox=box.querySelector('[data-visit-error]');
  const list=box.querySelector('[data-visit-list]');
  let busy=false;

  function draw(){
    const options=(entries,label)=>`<option value="">${t(label)}</option>`+
      entries.map(({id,name})=>`<option value="${esc(id)}">${esc(name)}</option>`).join('');
    const updateSelect=(select,entries,label)=>{
      const current=select.value;
      select.innerHTML=options(entries,label);
      if(entries.some(entry=>entry.id===current))select.value=current;
    };
    updateSelect(character,snapshot.characters,'visit.pickCharacter');
    updateSelect(place,snapshot.places,'visit.pickPlace');
    const names=new Map(snapshot.characters.map(({id,name})=>[id,name]));
    const places=new Map(snapshot.places.map(({id,name})=>[id,name]));
    const time=value=>`<time datetime="${esc(value)}">${esc(value.replace('T',' '))}</time>`;
    list.innerHTML=snapshot.visits.length?snapshot.visits.map(visit=>{
      const visitor=names.get(visit.character_id)||t('visit.unknownCharacter');
      return `<article class="we-event">
        <div class="we-event-head"><b>${esc(visitor)}</b><small>${esc(places.get(visit.location_id)||t('visit.unknownPlace'))}</small></div>
        <p>${time(visit.starts_at)} – ${time(visit.ends_at)}</p>
        ${visit.reason?`<p class="muted">${esc(visit.reason)}</p>`:''}
        <button type="button" class="subtle" data-remove-visit="${esc(visit.id)}" aria-label="${esc(t('visit.removeFor',{name:visitor}))}">${t('visit.remove')}</button>
      </article>`;
    }).join(''):`<p class="muted">${t('visit.empty')}</p>`;
    for(const button of list.querySelectorAll('[data-remove-visit]')){
      button.onclick=()=>change({remove_id:button.dataset.removeVisit},'visit.removed');
    }
  }

  function updateButtons(){
    save.disabled=busy||!snapshot.characters.length||!snapshot.places.length;
    for(const button of list.querySelectorAll('[data-remove-visit]'))button.disabled=busy;
  }

  async function change(body,message){
    if(busy)return;
    busy=true;
    errorBox.hidden=true;
    updateButtons();
    try{
      snapshot=await api(base,body);
      if(!body.remove_id)form.reset();
      draw();
      toast(t(message));
    }catch(error){
      errorBox.textContent=error.message;
      errorBox.hidden=false;
    }finally{
      busy=false;
      updateButtons();
    }
  }

  start.oninput=end.oninput=()=>end.setCustomValidity('');
  form.onsubmit=event=>{
    event.preventDefault();
    if(end.value<=start.value){
      end.setCustomValidity(t('visit.invalidEnd'));
      end.reportValidity();
      return;
    }
    const body=Object.fromEntries(new FormData(form));
    body.reason=body.reason.trim();
    void change(body,'visit.saved');
  };
  draw();
  updateButtons();
}
