// Story threads – Creator tab (NEXT_GEN 3.4, step T2, 2026-11-24). Lists threads with a stage track,
// runs them (activate, step along a written exit, move back, accept/refuse a waiting step) and edits
// drafts: stages with their owner, brief, optional condition and 1–4 written exits.
import {t} from './i18n.js';

const MAX_EXITS=4,MAX_STAGES=12;
let editing=null;      // {id|null, title, premise, private, character_ids, stages:[{key,title,brief,character_id,serious,condition,exits:[{id,label,to,end,palor}]}]}
let seq=0;
const openCards=new Set(); // thread cards kept open across re-renders
let planning=null;      // T6: {ids, estimate} while the AI proposal panel is open
const newKey=()=>'k'+(++seq)+'-'+Date.now().toString(36);
const blankExit=()=>({id:'',label:'',to:'',end:'',palor:false});
const blankStage=who=>({key:newKey(),title:'',brief:'',character_id:who||'',serious:false,condition:'',exits:[blankExit()]});

export async function renderStoryThreads(box,{api,esc,toast,wrap,people}){
  const rerender=()=>renderStoryThreads(box,{api,esc,toast,wrap,people});
  const {threads,max_active,fade_days}=await api('/api/play/story-threads');
  const name=id=>people.find(p=>p.id===id)?.name||id;
  const running=threads.filter(x=>x.state.running).length;
  const statusOf=x=>x.status!=='active'?x.status:x.state.resolved?'resolved':x.state.faded?'faded':x.state.pending_step?'waiting':'running';

  // Stage track: ✓ passed, ● current, ○ ahead; a resolved thread shows its ending.
  const track=x=>{const cur=x.stages.find(s=>s.id===x.state.current_stage_id);
    return `<span class="st-track">${x.stages.map(s=>{const mark=x.state.resolved?'✓':!cur?'○':s.ord<cur.ord?'✓':s.ord===cur.ord?'●':'○';return `<span class="st-dot st-${mark==='●'?'now':mark==='✓'?'done':'ahead'}" title="${esc(s.ord+'. '+s.title)}">${mark}</span>`;}).join('')}${x.state.resolved?` <b>→ ${esc(x.state.ending)}</b>`:''}</span>`;};
  const stageTitle=(x,id)=>{const s=x.stages.find(y=>y.id===id);return s?`${s.ord}. ${s.title}`:'–';};
  const stepLine=(x,s)=>`<tr><td>${esc(s.world_day)}${s.slot?' '+esc(s.slot):''}</td><td>${esc(stageTitle(x,s.from_stage_id))} → ${s.ending?'<b>'+esc(s.ending)+'</b>':esc(stageTitle(x,s.to_stage_id))}</td><td>${esc(t('st.cause.'+s.cause))}${s.exit_id?' · '+esc(s.exit_id):''}</td><td>${esc(t('st.stepStatus.'+s.status))}</td></tr>`;

  const card=x=>{
    const st=statusOf(x),cur=x.stages.find(s=>s.id===x.state.current_stage_id),p=x.state.pending_step;
    const live=x.status==='active'&&!x.state.resolved;
    return `<details class="we-log st-thread" data-st="${esc(x.id)}"><summary><b>${esc(x.title)}</b> <span class="st-badge st-${st}">${esc(t('st.status.'+st))}</span>${x.private?` <span class="st-badge">${esc(t('st.private'))}</span>`:''} ${track(x)}</summary>
      ${x.premise?`<p>${esc(x.premise)}</p>`:''}
      <p class="muted">${esc(t('st.people'))}: ${esc(x.character_ids.map(name).join(', '))}</p>
      ${p?`<div class="st-pending"><b>${esc(t('st.pendingTitle'))}</b><p>${esc(stageTitle(x,p.from_stage_id))} → ${p.ending?'<b>'+esc(p.ending)+'</b>':esc(stageTitle(x,p.to_stage_id))} <small class="muted">(${esc(t('st.cause.'+p.cause))}, ${esc(p.world_day)})</small></p>
        <div class="we-row"><button class="primary" data-st-step="${esc(p.id)}" data-st-decide="accept">${t('st.accept')}</button><button class="subtle" data-st-step="${esc(p.id)}" data-st-decide="refuse">${t('st.refuse')}</button></div></div>`:''}
      ${cur&&live?`<div class="st-current"><b>${esc(t('st.current'))}: ${esc(cur.ord+'. '+cur.title)}</b>${cur.serious?` <span class="st-badge st-waiting">${esc(t('st.serious'))}</span>`:''}<p>${esc(cur.brief)} <small class="muted">(${esc(name(cur.character_id))})</small></p>
        ${!p?`<div class="we-row">${cur.exits.map(e=>`<button class="subtle" data-st-exit="${esc(e.id)}" data-st-id="${esc(x.id)}">${e.palor?'👤 ':''}${esc(e.label)} → ${e.end?esc(e.end):esc(stageTitle(x,e.to))}</button>`).join('')}</div>`:''}</div>`:''}
      <div class="we-row">
        ${['draft','proposed'].includes(x.status)?`<button class="primary" data-st-act="activate" data-st-id="${esc(x.id)}">${t('st.activate')}</button><button class="subtle" data-st-edit="${esc(x.id)}">${t('st.edit')}</button>`:''}
        ${x.status==='active'&&!x.state.pending_step?`<label class="st-move">${t('st.moveTo')} <select data-st-move-select="${esc(x.id)}">${x.stages.map(s=>`<option value="${esc(s.id)}"${s.id===x.state.current_stage_id?' selected':''}>${esc(s.ord+'. '+s.title)}</option>`).join('')}</select></label><button class="subtle" data-st-move="${esc(x.id)}">${x.state.resolved?t('st.reopen'):x.state.faded?t('st.revive'):t('st.move')}</button>`:''}
        ${x.status!=='archived'?`<button class="subtle" data-st-act="archive" data-st-id="${esc(x.id)}">${t('st.archive')}</button>`:''}
      </div>
      ${x.state.steps.length?`<details class="we-log"><summary>${t('st.steps',{count:x.state.steps.length})}</summary><table class="we-table"><tbody>${x.state.steps.map(s=>stepLine(x,s)).join('')}</tbody></table></details>`:''}
      ${x.source.length?`<p class="muted">${esc(t('st.source'))}: ${x.source.map(s=>esc(s.kind+': '+s.ref)).join('; ')}</p>`:''}
    </details>`;
  };

  // ---- editor ----------------------------------------------------------------------------------
  const opts=(list,sel)=>list.map(p=>`<option value="${esc(p.id)}"${p.id===sel?' selected':''}>${esc(p.name)}</option>`).join('');
  const editorHtml=()=>{if(!editing)return '';const e=editing,cast=people.filter(p=>e.character_ids.includes(p.id));
    return `<form id="st-form" class="st-form"><h3>${esc(e.id?t('st.editTitle'):t('st.newTitle'))}</h3>
      <div class="ml-form"><label class="ml-wide">${t('st.title')}<input name="title" maxlength="120" required value="${esc(e.title)}"></label>
        <label class="ml-wide">${t('st.premise')}<textarea name="premise" maxlength="600" rows="2">${esc(e.premise)}</textarea></label>
        <label class="ml-wide">${t('st.people')}<select name="who" multiple size="5">${people.map(p=>`<option value="${esc(p.id)}"${e.character_ids.includes(p.id)?' selected':''}>${esc(p.name)}</option>`).join('')}</select><small class="muted">${t('st.peopleHelp')}</small></label>
        <label><span><input type="checkbox" name="private"${e.private?' checked':''}> ${t('st.private')}</span></label></div>
      ${e.stages.map((s,i)=>`<fieldset class="st-stage" data-stage="${esc(s.key)}"><legend>${i+1}. ${t('st.stage')}</legend>
        <div class="ml-form"><label class="ml-wide">${t('st.stageTitle')}<input data-f="title" maxlength="120" value="${esc(s.title)}"></label>
          <label>${t('st.stageOwner')}<select data-f="character_id"><option value="">–</option>${opts(cast,s.character_id)}</select></label>
          <label><span><input type="checkbox" data-f="serious"${s.serious?' checked':''}> ${t('st.serious')}</span></label>
          <label class="ml-wide">${t('st.brief')}<textarea data-f="brief" maxlength="1200" rows="3" placeholder="${esc(t('st.briefHint'))}">${esc(s.brief)}</textarea></label>
          <label class="ml-wide">${t('st.condition')}<textarea data-f="condition" rows="2" placeholder="${esc(t('st.conditionHint'))}">${esc(s.condition)}</textarea>
            <span class="we-row">${['evening','weekend','level'].map(q=>`<button type="button" class="subtle st-mini" data-st-cond="${q}">${t('st.cond.'+q)}</button>`).join('')}</span></label></div>
        <div class="st-exits"><b>${t('st.exits')}</b>${s.exits.map((x,j)=>`<div class="st-exit" data-exit="${j}">
          <input data-x="label" maxlength="200" placeholder="${esc(t('st.exitLabel'))}" value="${esc(x.label)}">
          <select data-x="to"><option value="">${t('st.exitPick')}</option>${e.stages.map((y,k)=>k===i?'':`<option value="${esc(y.key)}"${x.to===y.key?' selected':''}>→ ${k+1}. ${esc(y.title||t('st.stage'))}</option>`).join('')}<option value="__end"${x.end||x.to==='__end'?' selected':''}>${t('st.exitEnd')}</option></select>
          <input data-x="end" maxlength="200" placeholder="${esc(t('st.endLabel'))}" value="${esc(x.end)}"${x.end||x.to==='__end'?'':' hidden'}>
          <label class="st-palor"><input type="checkbox" data-x="palor"${x.palor?' checked':''}> ${t('st.exitPalor')}</label>
          ${s.exits.length>1?`<button type="button" class="subtle st-mini" data-st-del-exit="${j}">✕</button>`:''}</div>`).join('')}
          ${s.exits.length<MAX_EXITS?`<button type="button" class="subtle st-mini" data-st-add-exit>+ ${t('st.addExit')}</button>`:''}</div>
        <div class="we-row">${i>0?`<button type="button" class="subtle st-mini" data-st-up>${t('st.up')}</button>`:''}${e.stages.length>1?`<button type="button" class="subtle st-mini" data-st-del-stage>${t('st.delStage')}</button>`:''}</div>
      </fieldset>`).join('')}
      <div class="we-row">${e.stages.length<MAX_STAGES?`<button type="button" class="subtle" id="st-add-stage">+ ${t('st.addStage')}</button>`:''}
        <button class="primary">${t('st.save')}</button><button type="button" class="subtle" id="st-cancel">${t('st.cancel')}</button></div></form>`;};

  // Reads the form back into `editing` (so adding/removing parts keeps what was typed).
  function collect(){
    const f=box.querySelector('#st-form');if(!f||!editing)return;
    editing.title=f.title.value;editing.premise=f.premise.value;editing.private=f.elements.namedItem('private').checked;
    editing.character_ids=[...f.who.selectedOptions].map(o=>o.value);
    for(const fs of f.querySelectorAll('[data-stage]')){const s=editing.stages.find(y=>y.key===fs.dataset.stage);if(!s)continue;
      for(const el of fs.querySelectorAll('[data-f]'))s[el.dataset.f]=el.type==='checkbox'?el.checked:el.value;
      fs.querySelectorAll('[data-exit]').forEach((row,j)=>{const x=s.exits[j];if(!x)return;
        x.label=row.querySelector('[data-x="label"]').value;const to=row.querySelector('[data-x="to"]').value;
        x.to=to;x.end=to==='__end'?row.querySelector('[data-x="end"]').value:'';x.palor=row.querySelector('[data-x="palor"]').checked;});}
  }
  // Exit ids are short slugs from the label; kept when the exit already had one.
  const slug=(label,used)=>{let base=label.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,30)||'kijarat',id=base,n=2;while(used.has(id))id=base+'-'+n++;used.add(id);return id;};
  function payload(){
    const e=editing;
    return {title:e.title,premise:e.premise,private:e.private,character_ids:e.character_ids,source:e.source||[],
      stages:e.stages.map(s=>{let condition=null;if(s.condition.trim()){try{condition=JSON.parse(s.condition);}catch{throw Object.assign(new Error(t('st.badJson',{title:s.title||s.key})),{local:true});}}
        const used=new Set(s.exits.filter(x=>x.id).map(x=>x.id));
        return {key:s.key,title:s.title,brief:s.brief,character_id:s.character_id,serious:s.serious,condition,
          exits:s.exits.map(x=>({id:x.id||slug(x.label,used),label:x.label,palor:x.palor,...(x.to==='__end'?{end:x.end}:{to:x.to})}))};})};
  }
  const condTemplate=(q,who)=>({evening:{slot_in:['este','ejszaka']},weekend:{weekday_in:[5,6,0]},level:{level:who||'',gte:2}})[q];

  box.innerHTML=`<p>${esc(t('st.runningLine',{running,max:max_active,days:fade_days}))}</p>
    ${threads.length?threads.map(card).join(''):`<p class="muted">${t('st.none')}</p>`}
    ${editing?editorHtml():`<div class="we-row"><button class="primary" id="st-new">+ ${t('st.new')}</button><button class="subtle" id="st-plan">✨ ${t('st.plan')}</button></div>${planning?planHtml():''}`}`;

  // ---- AI proposal (T6): pick 2–4 people, see the estimate, then confirm -------------------------
  function planHtml(){
    return `<div class="st-plan"><p class="muted">${t('st.planLead')}</p>
      <label>${t('st.people')}<select id="st-plan-who" multiple size="5">${people.map(p=>`<option value="${esc(p.id)}"${planning.ids.includes(p.id)?' selected':''}>${esc(p.name)}</option>`).join('')}</select></label>
      <div class="we-row"><button class="subtle" id="st-plan-estimate">${t('st.planEstimate')}</button>
        ${planning.estimate!=null?`<span>${esc(t('st.planCost',{usd:Number(planning.estimate).toFixed(4)}))}</span><button class="primary" id="st-plan-go">${t('st.planGo')}</button>`:''}
        <button class="subtle" id="st-plan-cancel">${t('st.cancel')}</button></div></div>`;
  }

  // ---- bindings --------------------------------------------------------------------------------
  const act=fn=>wrap(async ev=>{await fn(ev);await rerender();});
  for(const b of box.querySelectorAll('[data-st-act]'))b.onclick=act(()=>api(`/api/play/story-threads/${b.dataset.stId}/${b.dataset.stAct}`,{}));
  for(const b of box.querySelectorAll('[data-st-exit]'))b.onclick=act(()=>api(`/api/play/story-threads/${b.dataset.stId}/advance`,{exit_id:b.dataset.stExit}));
  for(const b of box.querySelectorAll('[data-st-decide]'))b.onclick=act(()=>api(`/api/play/story-threads/steps/${b.dataset.stStep}/${b.dataset.stDecide}`,{}));
  for(const b of box.querySelectorAll('[data-st-move]'))b.onclick=act(()=>api(`/api/play/story-threads/${b.dataset.stMove}/move`,{stage_id:box.querySelector(`[data-st-move-select="${CSS.escape(b.dataset.stMove)}"]`).value}));
  // Keep open cards open across re-renders.
  for(const d of box.querySelectorAll('[data-st]')){if(openCards.has(d.dataset.st))d.open=true;d.addEventListener('toggle',()=>d.open?openCards.add(d.dataset.st):openCards.delete(d.dataset.st));}
  for(const b of box.querySelectorAll('[data-st-edit]'))b.onclick=()=>{const x=threads.find(y=>y.id===b.dataset.stEdit);
    editing={id:x.id,title:x.title,premise:x.premise,private:x.private,character_ids:[...x.character_ids],source:x.source,
      stages:x.stages.map(s=>({key:s.id,title:s.title,brief:s.brief,character_id:s.character_id,serious:s.serious,condition:s.condition?JSON.stringify(s.condition):'',
        exits:s.exits.map(e=>({id:e.id,label:e.label,to:e.end?'__end':e.to,end:e.end||'',palor:!!e.palor}))}))};
    rerender().then(()=>box.querySelector('#st-form')?.scrollIntoView({block:'start'}));};
  const pb=box.querySelector('#st-plan');if(pb)pb.onclick=()=>{planning=planning?null:{ids:[],estimate:null};rerender();};
  const who=box.querySelector('#st-plan-who');if(who)who.onchange=()=>{planning.ids=[...who.selectedOptions].map(o=>o.value);planning.estimate=null;rerender();};
  const pe=box.querySelector('#st-plan-estimate');if(pe)pe.onclick=wrap(async()=>{const r=await api('/api/play/story-threads/propose/estimate',{character_ids:planning.ids});planning.estimate=r.usd;await rerender();});
  const pg=box.querySelector('#st-plan-go');if(pg)pg.onclick=wrap(async()=>{pg.disabled=true;try{const x=await api('/api/play/story-threads/propose',{character_ids:planning.ids,confirm:true});planning=null;openCards.add(x.id);toast(t('st.planDone'));}finally{await rerender();}});
  const pc=box.querySelector('#st-plan-cancel');if(pc)pc.onclick=()=>{planning=null;rerender();};
  const nb=box.querySelector('#st-new');if(nb)nb.onclick=()=>{editing={id:null,title:'',premise:'',private:false,character_ids:[],stages:[blankStage()]};rerender();};
  const f=box.querySelector('#st-form');if(!f)return;
  const redraw=()=>{collect();rerender();};
  f.who.onchange=redraw;
  box.querySelector('#st-cancel').onclick=()=>{editing=null;rerender();};
  const add=box.querySelector('#st-add-stage');if(add)add.onclick=()=>{collect();editing.stages.push(blankStage(editing.character_ids[0]));rerender();};
  for(const fs of f.querySelectorAll('[data-stage]')){
    const s=()=>editing.stages.find(y=>y.key===fs.dataset.stage);
    fs.querySelector('[data-st-add-exit]')?.addEventListener('click',()=>{collect();s().exits.push(blankExit());rerender();});
    for(const b of fs.querySelectorAll('[data-st-del-exit]'))b.onclick=()=>{collect();s().exits.splice(+b.dataset.stDelExit,1);rerender();};
    fs.querySelector('[data-st-del-stage]')?.addEventListener('click',()=>{collect();const k=fs.dataset.stage;editing.stages=editing.stages.filter(y=>y.key!==k);
      for(const y of editing.stages)for(const x of y.exits)if(x.to===k)x.to='';rerender();});
    fs.querySelector('[data-st-up]')?.addEventListener('click',()=>{collect();const i=editing.stages.findIndex(y=>y.key===fs.dataset.stage);[editing.stages[i-1],editing.stages[i]]=[editing.stages[i],editing.stages[i-1]];rerender();});
    for(const sel of fs.querySelectorAll('[data-x="to"]'))sel.onchange=()=>{const end=sel.closest('.st-exit').querySelector('[data-x="end"]');end.hidden=sel.value!=='__end';};
    for(const b of fs.querySelectorAll('[data-st-cond]'))b.onclick=()=>{const ta=fs.querySelector('[data-f="condition"]');
      ta.value=JSON.stringify(condTemplate(b.dataset.stCond,fs.querySelector('[data-f="character_id"]').value||editing.character_ids[0]));};
  }
  f.onsubmit=wrap(async ev=>{ev.preventDefault();collect();let body;
    try{body=payload();}catch(e){if(e.local){toast(e.message,true);return;}throw e;}
    await api('/api/play/story-threads'+(editing.id?'/'+editing.id:''),body);
    editing=null;toast(t('play.saved'));await rerender();});
}
