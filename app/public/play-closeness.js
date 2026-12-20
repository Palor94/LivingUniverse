// The UI only offers the current server menu. A single selection is sent
// through the ordinary chat form's turn, streaming and cancellation logic.
const bindings=new WeakMap();
const castOf=talk=>talk.mode==='group'?talk.participants:[talk.character];

export function closenessSummary(talk){
  const {leader,moments}=talk.closeness,state=talk.scene_state;
  if(talk.closeness.settling)return moments.length?'Ami jólesett kettőnknek':'Csendes lezárás';
  // An explicitly cleared leader supersedes the older gesture history too.
  const lead=state&&Object.hasOwn(state,'leader_id')?state.cast?.find(p=>p.id===state.leader_id)?.name:
    leader==='palor'?'Palor':castOf(talk).find(person=>person.id===leader)?.name;
  return 'Közelebb'+(lead?' · '+lead+' vezet':'')+(moments.length?' · Közös emlékek ('+moments.length+')':'');
}

export function closenessHTML(talk,esc){
  if(!talk?.closeness?.actions?.length||talk.status!=='open'||talk.channel!=='in_person')return '';
  const people=castOf(talk),{actions,moments,settling}=talk.closeness;
  const name=id=>people.find(person=>person.id===id)?.name||'';
  const menu=(label,key)=>`<label>${label} <select data-gesture-${key}>${people.map(p=>
    `<option value="${esc(p.id)}">${esc(p.name)}</option>`).join('')}</select></label>`;
  const button=a=>`<button class="subtle" type="button" data-gesture="${esc(a.kind)}" title="${esc(a.text)}">${esc(a.label)}</button>`;
  const duet=actions.find(a=>a.kind==='together');
  const exchange=m=>{
    const lines=[['Palor',m.text],...m.quotes.map(q=>[name(q.id),q.text])];
    if(m.by_partner)lines.reverse();
    return lines.map(([who,text])=>`<p><b>${esc(who)}</b> ${esc(text)}</p>`).join('');
  };
  return `<details class="vn-closeness" data-closeness="${esc(talk.id)}">
    <summary>${esc(closenessSummary(talk))}</summary>
    <div class="vn-closeness-menu">
      ${people.length>1?menu('Kihez fordulsz?','target'):`<strong>${esc(people[0].name)}</strong>`}
      <div class="vn-closeness-actions">${actions.filter(a=>!['together','again','tradition'].includes(a.kind)).map(button).join('')}</div>
      ${duet?`<div class="vn-closeness-actions">${menu('Kivel hívod közös játékra?','other')} ${button(duet)}</div>`:''}
      ${moments.map((m,i)=>`<details class="vn-closeness-memory"${settling&&!i?' open':''}><summary>${esc(m.label)}${m.tradition?" · Közös szokás":""} · ${esc(m.quotes.map(q=>name(q.id)).join(' és '))} · ${esc(m.day)}</summary>
        ${exchange(m)}
        ${actions.some(a=>a.kind==='again')?`<button type="button" class="subtle" data-gesture="again" data-moment="${esc(m.id)}">Megkérdezem, lenne-e kedve újra</button>`:''}
        ${!m.tradition&&actions.some(a=>a.kind==="tradition")?`<button type="button" class="subtle" data-gesture="tradition" data-moment="${esc(m.id)}">Legyen a szokásunk</button>`:""}</details>`).join('')}
    </div>
  </details>`;
}

export function bindCloseness({talk,root=document,send}){
  bindings.get(root)?.abort();
  const panel=root.querySelector('[data-closeness]');
  if(!panel||!talk?.closeness||panel.dataset.closeness!==talk.id)return;
  const controller=new AbortController(),{signal}=controller;
  bindings.set(root,controller);
  const people=castOf(talk),targets=panel.querySelector('[data-gesture-target]'),other=panel.querySelector('[data-gesture-other]');
  const selected=()=>targets?.value||people[0].id;
  function refresh(){
    if(other){
      for(const option of other.options)option.disabled=option.value===selected();
      if(other.value===selected())other.value=people.find(p=>p.id!==selected()).id;
    }
    if(panel.open)panel.scrollIntoView({block:'nearest'});
  }
  const addressed=root.querySelector('[data-group-address][aria-pressed="true"]')?.dataset.groupAddress;
  if(targets&&people.some(p=>p.id===addressed))targets.value=addressed;
  targets?.addEventListener('change',refresh,{signal});
  panel.addEventListener('toggle',refresh,{signal});
  refresh();

  // Capture before the ordinary character-card handler. The stage can be
  // replaced between turns, so listen on the stable root and retire on render.
  root.addEventListener('click',event=>{
    if(!panel.isConnected){controller.abort();return;}
    const person=event.target.closest('.vn-stage [data-play-talk]');
    if(!person||!people.some(p=>p.id===person.dataset.playTalk))return;
    if(event.ctrlKey||event.metaKey||event.shiftKey)return;
    event.preventDefault();event.stopPropagation();
    if(targets)targets.value=person.dataset.playTalk;
    panel.open=true;refresh();panel.querySelector('[data-gesture]')?.focus({preventScroll:true});
  },{capture:true,signal});

  panel.addEventListener('click',event=>{
    const button=event.target.closest('button[data-gesture]');
    if(!button||!panel.isConnected||button.disabled)return;
    const {actions,moments,based_on}=talk.closeness;
    const action=actions.find(a=>a.kind===button.dataset.gesture);
    if(!action)return;
    const {kind,text}=action;
    const moment=['again','tradition'].includes(kind)?moments.find(m=>m.id===button.dataset.moment):null;
    const target_id=moment?.target_id||selected();
    const closeness={kind,target_id,based_on,...(moment?{moment_id:moment.id}:{}),...(kind==='together'?{other_id:other.value}:{})};
    const invited=[target_id,closeness.other_id,moment?.quotes[1]?.id];
    // Keep room geometry and any fitted figure anchored to its furniture.
    for(const figure of root.querySelectorAll('.vn-stage [data-play-talk]')){
      if(!invited.includes(figure.dataset.playTalk))continue;
      if(!matchMedia('(prefers-reduced-motion: reduce)').matches)
        figure.querySelector('.vn-name')?.animate?.([{color:'#fff',textShadow:'0 0 12px #ff8bb2'},{color:'inherit',textShadow:'none'}],{duration:760});
    }
    send({text,closeness,...(targets?{address_id:target_id}:{})});
  },{signal});
}
