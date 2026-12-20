import {t} from './i18n.js';
import {requestJson,appendStatusRetry} from './api-json.js';
import {evidenceHtml} from './visual-profile.js';

// The order already includes the server's event log. Only keep numeric timings for F9.
// Never mix the browser clock, a provider clock or the time between UI polls into these spans.
let latest=null,latestRun=null;
const clocks=new Map();
export function startPictureClock(id,start){
  if(!id||!Number.isFinite(start))return;
  clocks.set(id,{start});
  if(clocks.size>16)clocks.delete(clocks.keys().next().value);
}
export function visiblePicture(id,at=performance.now()){
  const clock=clocks.get(id);
  if(!clock||clock.visible!=null||at<clock.start)return;
  clock.visible=Math.round(at-clock.start);
  if(latest&&latestRun===id)latest.phases.visible=clock.visible;
}
const span=(start,end)=>Number.isFinite(start)&&Number.isFinite(end)&&end>=start?end-start:null;
export function pictureTiming({plan,requested_at,repairs=[],repair_status,output_review,placed_at}={}){
  if(plan?.manifest?.provider!=='sogni'||!Array.isArray(plan.events))return null;
  const times={};
  for(const key of ['submitted','provider_submitting','provider_job_created','provider_ready','provider_result_staged','registered']){
    times[key]=Date.parse(plan.events.find(item=>item.event===key)?.created_at);
  }
  const {submitted,provider_submitting:send,provider_job_created:ack,provider_ready:ready,provider_result_staged:staged,registered}=times;
  if(!Number.isFinite(submitted))return null;
  const durations=(repairs||[]).map(r=>span(Date.parse(r?.started_at),Date.parse(r?.finished_at))).filter(Number.isFinite);
  const values={
    prepare:span(requested_at,submitted),
    connect:span(submitted,send),
    submit:span(send,ack),
    provider:span(ack,ready),
    download:span(ready,staged),
    combined:Number.isFinite(ready)?null:span(ack,staged),
    register:span(staged,registered),
    review:output_review?.elapsed_ms,
    placed:span(requested_at,placed_at),
    repair:repair_status==='done'&&durations.length?durations.reduce((a,b)=>a+b,0):null
  };
  return {submitted,phases:Object.fromEntries(Object.entries(values).filter(([,v])=>Number.isFinite(v)))};
}
export function recordPictureTiming(order){
  const next=pictureTiming(order);
  if(next&&(!latest||next.submitted>=latest.submitted)){
    latest=next;latestRun=order.run_id;
    const time=clocks.get(latestRun)?.visible;
    if(Number.isFinite(time))next.phases.visible=time;
  }
}
export const lastPictureTiming=()=>latest?.phases;

// Updating a notice never creates or approves an order. Only the original
// snapshot can select a single output automatically, after any repairs.
export function pictureProgress(value,{snapshot=false,savePolls=0,autoChosen=null}={}){
  const {plan,repair_status}=value,outputs=plan.outputs||[];
  const saved=['placed','catalogued'].includes(value.status);
  const stopped=['uncertain','failed','rejected','withdrawn','expired'].includes(plan.status);
  const local=plan.status==='generated';
  const saving=local&&!plan.error_code&&savePolls<180;
  const check=local&&!plan.error_code&&!saving;
  const repair=repair_status==='running';
  const choose=snapshot&&!saved&&!value.finishing&&value.status!=='review_required'&&plan.status==='succeeded'&&!repair&&outputs.length===1&&
    !!outputs[0].active&&autoChosen!==plan.run_id;
  const poll=saved||stopped?0:plan.status==='running'||saving||value.finishing?2000:repair?4000:0;
  let message;
  if(saved)message=t(value.status==='catalogued'?'picture.catalogued':snapshot?'picture.previousReady':'picture.ready');
  else if(local){
    const {attempt,max_attempts}=plan.local_save||{};
    if(plan.error_code)message=t('picture.localFailed');
    else if(check)message=t('picture.localCheck');
    else if(attempt>1&&attempt<=max_attempts)message=t('picture.savingAgain',{attempt,max:max_attempts});
    else message=t('picture.status.generated');
  }else if(repair||value.finishing&&plan.status==='succeeded')message=t('picture.finishing');
  else if(choose)message=t('picture.attaching');
  else if(plan.status==='succeeded')message=t(outputs.length>1?'picture.variantsReady':'picture.ready');
  else message=t('picture.status.'+plan.status);
  return {message,saved,stopped,saving,check,choose,poll,active:!!poll||choose,
    waiting:!!(local&&plan.error_code)||['pending','approved'].includes(plan.status)};
}

// The notification is one-shot. If its following GET is lost, the server may
// already have finished. Retry only that read, never a provider or order write.
export async function readPictureStatus(api,run,current,wait=ms=>new Promise(resolve=>setTimeout(resolve,ms))){
  const delays=[250,750,1500];
  for(let attempt=0;current();attempt++){
    try{
      const value=await api('/api/play/picture-orders/'+run);
      return current()?value:null;
    }catch(problem){
      if(!current())return null;
      if(attempt>=delays.length||!(problem.transport||[408,429,500,502,503,504].includes(problem.status)))throw problem;
      await wait(delays[attempt]);
    }
  }
  return null;
}

// A stack of ordinary buttons stays out of the browser's modal top layer.
// Keep the same button through polls, including while it has keyboard focus.
function pictureNotice(label,open,dismiss){
  const card=document.createElement('div'),button=document.createElement('button');
  const title=document.createElement('span'),status=document.createElement('strong');
  const bar=document.createElement('progress'),close=document.createElement('button');
  card.className='picture-mini';
  button.type=close.type='button';
  button.className='picture-mini-open';
  button.title=t('picture.openOrder');
  button.onclick=open;
  title.textContent=label;
  status.setAttribute('role','status');
  bar.setAttribute('aria-hidden','true');
  close.setAttribute('aria-label',t('common.closeDialog'));
  close.textContent='✕';
  close.onclick=dismiss;
  button.append(title,status,bar);
  card.append(button,close);
  return {
    show({message,active}){
      if(status.textContent!==message)status.textContent=message;
      bar.hidden=!active;close.hidden=active;
      if(card.isConnected)return;
      let tray=document.querySelector('[data-picture-tray]');
      if(!tray){
        tray=document.createElement('aside');tray.dataset.pictureTray='';
        tray.setAttribute('aria-label',t('picture.tray'));
        document.body.append(tray);
      }
      tray.append(card);
    },
    hide(){
      const tray=card.parentElement;
      card.remove();
      if(tray&&!tray.childElementCount)tray.remove();
    }
  };
}

// Same local, revision-bound comparison in a single order and in the queue.
// The two judgements are about this output only. They never promote a reference.
export function attachFigureReview(parent,order,index,api){
  if(order?.brief?.target!=='figure'||order.status==='placed'||!order.plan?.outputs?.[index]?.active)return;
  const cid=order.brief.character_id,mid=order.plan.outputs[index].media_id;
  const node=(name,text)=>{const el=document.createElement(name);if(text)el.textContent=text;return el;};
  const panel=node('details'),head=node('summary','Arc és testalkat ellenőrzése'),summary=node('p'),result=node('div');
  const verdict=value=>({matches:'egyezik',match:'egyezik',mismatch:'eltér'}[value]||'nem eldönthető');
  const status=check=>{summary.textContent='Arc · '+verdict(check?.human_face||check?.face_verdict)+'   |   Testalkat · '+verdict(check?.body_verdict);};
  status(order.checks?.[index]);summary.setAttribute('role','status');
  const scope=node('label'),single=node('input');single.type='checkbox';scope.append(single,' Egyetlen férfi látható, a testalkata is megítélhető.');
  const method=node('label'),scores=node('input');scores.type='checkbox';method.append(scores,' Kérek helyi hasonlósági pontszámokat is.');
  const compare=node('button','Összevetés a jóváhagyott referenciákkal');compare.type='button';
  single.onchange=scores.onchange=()=>result.replaceChildren();
  compare.onclick=async()=>{
    compare.disabled=single.disabled=scores.disabled=true;result.replaceChildren(node('p','Helyi összehasonlítás folyamatban…'));
    try{
      const report=await api('/api/identity/quality/compare',{character_id:cid,media_id:mid,single_person:single.checked,body_visible:single.checked,visual_only:!scores.checked});
      const fields={};result.replaceChildren(node('p',(scores.checked?'A hasonlósági érték tájékoztató jellegű. ':'')+'A mentés csak ezt a változatot értékeli.'));
      for(const key of ['face','body']){
        const label=key==='face'?'Arc':'Testalkat',side=node('section'),choices=node('select');
        choices.setAttribute('aria-label',label);
        for(const v of ['unknown','match','mismatch']){const option=node('option',verdict(v));option.value=v;choices.append(option);}
        choices.disabled=!report.references[key].length||key==='body'&&(!single.checked||report.body.reason==='MULTIPLE_PEOPLE');
        side.append(node('b',label),choices);fields[key]=choices;
        const referenceList=node('div');Object.assign(referenceList.style,{display:'flex',gap:'8px',overflowX:'auto',maxWidth:'100%'});
        for(const ref of report.references[key]){
          const wrap=node('div'),image=node('img');image.alt=label+' · referencia';image.loading='lazy';
          image.src='/api/characters/'+encodeURIComponent(cid)+'/references/'+encodeURIComponent(ref.media_id)+'/image?'+new URLSearchParams({revision_id:report.canon_id,...(ref.reference_id?{reference_id:ref.reference_id}:{})});
          Object.assign(image.style,{height:'150px',width:'124px',objectFit:'contain',display:'block'});
          const score=report[key].scores.find(s=>s.media_id===ref.media_id&&s.reference_id===ref.reference_id)?.score;
          wrap.append(image);if(scores.checked)wrap.append(node('small',Number.isFinite(score)?score.toFixed(3):'Nincs mért érték'));referenceList.append(wrap);
        }
        side.append(referenceList);if(!report.references[key].length)side.append(node('small','Nincs külön referencia.'));result.append(side);
      }
      const note=node('input');note.type='text';note.maxLength=600;note.placeholder='Például szem, arcforma, életkor, has, testarány';
      note.setAttribute('aria-label','Melyik részlet tér el?');result.append(note);
      const save=node('button','Értékelés mentése');save.type='button';
      save.onclick=async()=>{
        single.disabled=scores.disabled=compare.disabled=save.disabled=true;
        try{status(await api('/api/identity/quality/review',{report_id:report.id,face:fields.face.value,body:fields.body.value,note:note.value.trim()}));result.replaceChildren(node('p','Az értékelés mentve. A kánon változatlan.'));}
        catch(error){summary.textContent=error.message;}finally{single.disabled=scores.disabled=compare.disabled=save.disabled=false;}
      };
      result.append(save);
    }catch(error){result.replaceChildren(node('p',error.message));}finally{compare.disabled=single.disabled=scores.disabled=false;}
  };
  panel.append(head,scope,method,compare,result);parent.append(summary,panel);
}
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
// Placement records the original line. The conversation read independently
// checks whether that picture still fits the last committed reply.
export function currentSnapshot(order,talk){
  if(order?.status!=='placed'||!order.brief?.line_id||talk?.status!=='open'||talk.id!==order.request?.conversation_id||
    talk.location_id!==order.brief.location_id)return false;
  const last=talk.lines?.at(-1)?.id,scene=talk.lines?.find(l=>l.id===order.brief.line_id)?.scene;
  if(scene)return !!last&&scene.run_id===order.run_id&&scene.current_for===last;
  return (!order.attachment||order.attachment==='current')&&last===order.brief.line_id;
}
// Owner 2026-12-01: the local penis count is a hint under each explicit variant, never a choice.
export function anatomyNote(check){
  const verdict=check?.verdict==='fewer'?'partial':check?.verdict;
  if(!['ok','partial','extra'].includes(verdict))return '';
  return `<small class="anatomy-note ${verdict}" title="${esc(t('picture.anatomy.help'))}">${esc(t('picture.anatomy.'+verdict,{n:check.penises,men:check.men}))}</small>`;
}
// Owner 2026-12-01: explicit variants are repaired one after another; the repaired picture is shown.
const repairing=item=>['queued','running'].includes(item?.status);
const displayedId=(order,index)=>order.repairs?.[index]?.status==='repaired'?
  order.repairs[index].media_id:order.plan.outputs[index].media_id;
const unknownReason={
  side_view:'oldalnézet',small:'az arc túl kicsi',obscured:'takart arc',no_reference:'nincs használható referencia',
  ambiguous:'nem egyértelmű, ki látható',conflicting_references:'eltérő referenciaeredmények',uncertain:'kevés látható részlet'
};
const faceLabel=actor=>actor.face==='likely'?'Valószínű egyezés':actor.face==='unlikely'?'Eltérés gyanúja':
  'Nem megítélhető'+(Object.hasOwn(unknownReason,actor.face_reason)?' · '+unknownReason[actor.face_reason]:'');

// Reports refer to one exact output, including any repair, and to stable slots
// in this order. A stale report must never be shown against a different face.
export function sceneVariantReviews(order){
  const {brief,plan}=order,outputs=plan.outputs||[],characters=plan.manifest.characters||[];
  if(brief?.target!=='scene'||plan.manifest.provider==='seedance'||!outputs.length)return [];
  const expected=brief.character_ids||characters.map(c=>c.character_id);
  const cast=expected.map(id=>{
    const matches=characters.filter(c=>c.character_id===id);
    const c=matches.length===1?matches[0]:null;
    return c&&Number.isInteger(c.slot)&&characters.filter(x=>x.slot===c.slot).length===1?c:null;
  }).sort((a,b)=>(a?.slot??Infinity)-(b?.slot??Infinity));
  const complete=cast.length>0&&cast.length===characters.length&&new Set(expected).size===cast.length&&cast.every(Boolean);
  const cards=outputs.map((output,index)=>{
    const id=displayedId(order,index);
    const report=[order.output_review,order.variant_reviews?.[index]].find(r=>r?.index===index&&r.media_id===id&&id)||null;
    const rows=report?.actors||[];
    const actors=cast.map((c,i)=>{
      const bySlot=c?rows.filter(a=>a.slot===c.slot):[];
      const actor=bySlot.length===1?bySlot[0]:null;
      return {name:c?.name||((c?.slot||i+1)+'. szereplő'),
        face:['likely','unlikely'].includes(actor?.face)?actor.face:'unknown',face_reason:actor?.face_reason};
    });
    const selected=order.selected?.index===index&&order.selected.media_id===id;
    return {actors,report,selected,best:false,pending:!report&&!!(order.finishing||repairing(order.repairs?.[index]))};
  });
  // The scene classifier can abstain on a conversation even when each face
  // is clear. Only compare complete reports, and recommend faces alone.
  const assessed=({report},i)=>outputs[i].active&&report&&
    !['timeout','inactive','unavailable'].includes(report.reason)&&report.actors?.length===cast.length&&
    cast.every(c=>report.actors.filter(a=>a.slot===c.slot&&['likely','unknown','unlikely'].includes(a.face)).length===1);
  if(complete&&cards.length>1&&!order.finishing&&cards.every(assessed)){
    const winners=cards.filter(({actors,report})=>['match','unknown'].includes(report.verdict)&&
      !report.reason&&!report.issues?.length&&actors.every(a=>a.face==='likely'&&!a.face_reason)&&
      report.faces===cast.length&&report.people===cast.length&&report.anatomy!=='extra'&&
      ![report.clothing,report.place,report.activity].includes('check')&&!report.actors.some(a=>a.pose_fit==='check'));
    if(winners.length===1)winners[0].best=true;
  }
  return cards;
}

function faceFeedback(card,index,multi){
  if(!card)return '';
  const {pending,actors,selected,report,best}=card;
  const note=selected?'Kiválasztva':best?'Ajánlott az arcok alapján':
    report?.verdict==='conflict'?'A szereplők száma eltér':report?.verdict==='partial'?'Érdemes ellenőrizni':'';
  return `<div class="picture-faces">
    <div class="picture-face-title"><b>${multi?(index+1)+'. változat':'Helyi arcegyezés'}</b>
    ${note?`<span ${best&&!selected?'data-best-face':''}>${note}</span>`:''}</div>
    ${pending?'<small role="status">Az összevetés folyamatban…</small>':
      actors.map(a=>`<div class="picture-face-row" data-face="${a.face}"><b>${esc(a.name)}</b><span>${esc(faceLabel(a))}</span></div>`).join('')||'<small>Az arcok nem megítélhetők.</small>'}
  </div>`;
}

export function pictureGrid(value,cards=sceneVariantReviews(value)){
  const outputs=value.plan.outputs||[];
  if(!outputs.length)return '';
  const multi=cards.length>1;
  const intro=multi?`<p class="picture-face-help">Helyi arcegyezés · Tájékoztató eredmény. ${value.finishing?'Az ellenőrzés után választhatsz.':value.selected?'':'Te választasz a képek közül.'}</p>`:'';
  return intro+`<div class="generation-contact-sheet${multi?' picture-compare':''}">${outputs.map((output,index)=>{
    const repair=value.repairs?.[index],card=cards[index];
    return `<div${card?.best&&!card.selected?' class="picture-face-best"':''}>
      <button type="button" class="generation-pick" data-action data-select="${index}" aria-label="${esc(t('picture.choose')+' · '+t('gen.variant',{number:index+1}))}"><img src="/media/${esc(displayedId(value,index))}" alt="${esc(t('gen.variant',{number:index+1}))}"></button>
      ${faceFeedback(card,index,multi)}
      <button type="button" class="primary" data-action data-select="${index}">${t('picture.choose')}</button>
      ${repair?.status==='repaired'||repair?.reason==='LIMITED_VISIBILITY'?'':anatomyNote(value.anatomy?.[index])}${repairNote(repair)}
    </div>`;
  }).join('')}</div>`;
}
export const repairNote=item=>!item?'':item.status==='abstained'&&item.reason==='LIMITED_VISIBILITY'?`<small class="anatomy-note">${esc(t('picture.repair.occluded'))}</small>`:item.status==='repaired'?`<small class="anatomy-note ok">${esc(t('picture.repair.done'))}</small>`:repairing(item)?`<small class="anatomy-note">${esc(t('picture.repair.'+item.status))}</small>`:`<small class="anatomy-note" title="${esc(item.reason||'')}">${esc(t('picture.repair.kept'))}</small>`;
// Owner decision 2026-11-30: one explicit "make the picture" click gives the upload and cost
// consent. It prepares the plan, takes Sogni's quote, approves and submits in one go; the
// provider still re-checks the quote and the capacity ceiling before charging. A billed
// call is never retried on its own; a new order is always a new click.
export async function openPictureOrder({target,api,onSaved=async()=>{}}){
  const previous=document.activeElement;
  const base='/api/play/picture-orders',context=await api(base+'?'+new URLSearchParams(target));
  // Keep the preview's line even if Play advances while the chooser is open.
  if(target.target==='snapshot'&&context.brief.line_id)target={...target,line_id:context.brief.line_id};
  if(!document.querySelector('link[data-interactions]')){const link=document.createElement('link');link.rel='stylesheet';link.href='/interactions.css';link.dataset.interactions='';document.head.append(link);}
  const observation=target.target==='observation',title=t(observation?'picture.observation':target.target==='snapshot'?'picture.snapshot':'picture.figure');
  const makeLabel=t(observation?'picture.observationMake':'picture.make');
  const snapshot=target.target==='snapshot',dialog=document.createElement('dialog');
  dialog.className='lu-modal asset-generation-dialog';
  dialog.setAttribute('aria-label',title);
  dialog.innerHTML=`<header class="dialog-head"><h2>${esc(title)}</h2>
    <button type="button" class="subtle" data-mini hidden>${t('picture.toBackground')}</button>
    <button type="button" data-close aria-label="${esc(t('common.closeDialog'))}">✕</button></header>
    <div data-body></div><p role="alert" data-error></p>`;
  document.body.append(dialog);
  const q=s=>dialog.querySelector(s),body=q('[data-body]'),alert=q('[data-error]');
  let alive=true,busy=false,record=null,timer,key=null,done,savePolls=0,autoChosen=null,loadVersion=0,notified=false;
  const finished=new Promise(resolve=>{done=resolve;});
  let small=false,userOpen=false,progress=null,stream=null,watched=null;
  function watchCompletion(value){
    if(!snapshot||typeof EventSource==='undefined'||watched===value.run_id||!value.finishing)return;
    stream?.close();
    const id=watched=value.run_id;
    let source;
    try{source=stream=new EventSource(base+'/'+id+'/events');}catch{return;}
    // The stream only wakes the UI. Read the actual saved order from the server.
    // Keep the normal status timer as a fallback for disconnected laptops.
    source.onerror=()=>source.close();
    source.onmessage=async()=>{
      source.close();
      if(record?.run_id!==id||notified)return;
      try{
        if(alive){clearTimeout(timer);await load();return;}
        const saved=await readPictureStatus(api,id,()=>record?.run_id===id&&!notified);
        if(saved?.status==='placed'&&!notified){
          notified=true;recordPictureTiming(saved);
          window.dispatchEvent(new CustomEvent('lu-picture-placed',{detail:saved}));
        }
      }catch(problem){if(alive)error(problem);}
    };
  }
  const actor=context.visual_inputs?.find(c=>c.character_id===target.character_id)?.name;
  const label=[actor||title,context.brief.capture?.place,context.brief.capture?.time].filter(Boolean).join(' · ');
  const notice=pictureNotice(label,()=>{
    if(!alive)return;
    userOpen=true;small=false;notice.hide();
    if(record&&!busy)renderOrder(record);
    dialog.showModal();
  },close);
  function close(){
    if(!alive)return;
    alive=false;clearTimeout(timer);notice.hide();dialog.close();dialog.remove();
    // An order may finish after the player moved on. Never steal the cursor.
    if(!small&&previous?.isConnected)previous.focus({preventScroll:true});
    done(record);
  }
  function minimize(){
    if(!alive||!progress)return;
    userOpen=false;
    if(!small){
      small=true;dialog.close();
      // Observation starts inside a second modal. Return to the game, leaving
      // any unrelated dialog or later conversation alone.
      if(observation)previous?.closest('.play-person-card[open]')?.close();
      if(snapshot)document.getElementById('play-input')?.focus({preventScroll:true});
      // The workshop waits on this promise to unlock its other commands.
      if(target.target==='figure')done(null);
    }
    notice.show(progress);
  }
  function updateProgress(next,background=false){
    progress=next;
    q('[data-mini]').hidden=!next?.active;
    if(small||background&&!userOpen)minimize();
  }
  function error(problem){
    if(!alive)return;
    alert.textContent=problem.message;
    updateProgress({message:t('picture.needsAttention'),active:false});
    if(record&&(problem.transport||record.plan?.status==='running'||record.plan?.status==='generated'||record.repair_status==='running'))
      appendStatusRetry(alert,()=>load().catch(error));
  }
  q('[data-mini]').onclick=minimize;
  q('[data-close]').onclick=()=>progress?.active?minimize():close();
  dialog.addEventListener('cancel',e=>{e.preventDefault();q('[data-close]').click();});
  const write=(suffix,args)=>requestJson(base+suffix,{method:'POST',headers:{'Content-Type':'application/json','X-LU-Asset-CSRF':context.csrf},body:JSON.stringify(args)});
  const act=fn=>async()=>{
    if(!alive||busy)return;
    busy=true;clearTimeout(timer);loadVersion++;
    const enabled=[...dialog.querySelectorAll('[data-action]:enabled')];
    for(const button of enabled)button.disabled=true;
    alert.textContent='';
    try{await fn();}
    catch(problem){
      error(problem);
      if(record&&problem.uncertain){
        // Only read the status. Never resubmit a write after losing its response.
        try{await load();}catch(readError){error(readError);}
      }else if(record)show(record);
      else start();
    }finally{
      busy=false;for(const button of enabled)if(button.isConnected)button.disabled=false;
    }
  };
  const working=(background=true)=>{
    body.innerHTML=`<progress aria-label="${esc(t('gen.running'))}"></progress><p class="muted">${t('picture.starting')}</p>`;
    if(background)updateProgress({message:t('picture.starting'),active:true},true);
  };
  // Carries one order from wherever it stands to submission.
  async function advance(value){
    let plan=value.plan;
    if(plan.status==='pending'&&!['private_gpu','seedance'].includes(plan.manifest.provider)&&!plan.manifest.sogni_estimate){
      record=await write('/'+plan.run_id+'/estimate',{manifest_hash:plan.manifest_hash,acknowledge_external_upload:true});plan=record.plan;
    }
    if(plan.status==='pending'){
      record=await write('/'+plan.run_id+'/approve',{manifest_hash:plan.manifest_hash,acknowledge_external_upload_and_cost:true});plan=record.plan;
    }
    if(['approved','generated'].includes(plan.status))return show(await write('/'+plan.run_id+'/execute',{manifest_hash:plan.manifest_hash}));
    show({...value,plan});
  }
  const choose=(plan,index)=>act(async()=>{
    show(await write('/'+plan.run_id+'/select',{manifest_hash:plan.manifest_hash,index}));
    if(!snapshot)await onSaved(record);
  });
  function renderOrder(value){
    const plan=value.plan,outputs=plan.outputs||[],estimate=plan.manifest.sogni_estimate;
    const cards=sceneVariantReviews(value);
    const {saved,stopped,waiting,check,message,active}=progress;
    const video=plan.manifest.provider==='seedance',review=video&&['pending','approved'].includes(plan.status);
    const price=n=>Number(n).toLocaleString('hu-HU',{maximumFractionDigits:4});
    body.innerHTML=`${!active&&(plan.status==='succeeded'||saved)?'':`<p role="status"><strong>${esc(message)}</strong></p>`}
      ${check?`<p><button type="button" data-action data-refresh>${esc(t('picture.refresh'))}</button></p>`:''}
      ${stopped&&plan.error_detail?`<p class="muted">${esc(plan.error_detail)}</p>`:''}
      ${active?`<progress aria-label="${esc(t('gen.running'))}"></progress>`:''}
      ${review?`<h3>Seedance 2.5 · 5 másodperc · 720p</h3>
        <img class="picture-frame" src="/media/${esc(plan.manifest.first_frame.media_id)}" alt="Feltöltendő kezdőkép">
        <p>${esc(plan.manifest.prompt)}</p>
        <p>A kiválasztott képet és a fenti leírást a Sogni és a BytePlus kapja meg. Csak akkor indítsd el, ha minden szereplő hozzájárult. A videó ennél a megszólalásnál jelenik meg. Az állókép megmarad.</p>
        <p>${price(plan.manifest.video_quote.spark)} Premium Spark, kb. ${price(plan.manifest.video_quote.usd)} USD. Az ajánlat öt percig érvényes.</p>
        <button type="button" data-action data-back>Vissza a modellválasztáshoz</button>`:''}
      ${waiting?`<p><button type="button" class="primary" data-action data-run>${plan.status==='generated'?t('picture.localRetry'):review?'Engedélyezem a feltöltést és a fizetős videót · '+price(plan.manifest.video_quote.usd)+' USD':plan.manifest.provider==='private_gpu'&&plan.status!=='generated'?'Saját GPU · leírás küldése és fizetős indítás · kb. '+esc(plan.manifest.estimated_cost_usd)+' USD':makeLabel}</button></p>`:''}
      ${video&&outputs.length?`<video class="picture-video" controls playsinline src="/media/${esc(outputs[0].media_id)}"></video><button data-action data-select="0">Videó elhelyezése</button>`:pictureGrid(value,cards)}
      ${value.status==='placed'?`<p class="ok">${t(observation?'picture.observationSaved':'picture.saved')}</p>`:''}
      ${value.status==='catalogued'?'<p>Elmentve a katalógusba. '+(value.attachment==='superseded'?'Egy újabb választást megtartottunk ennél a sornál.':'A képet kérő sor már nincs a beszélgetésben.')+'</p>':''}
      ${stopped||plan.status==='succeeded'?`<p><button type="button" class="${stopped?'primary':'subtle'}" data-action data-new>${observation?makeLabel:t('picture.again')}</button></p>`:''}
      ${observation&&plan.status!=='generated'&&(waiting||stopped||plan.status==='succeeded')?`<p class="muted"><small>${t('picture.makeAck')}</small></p>`:''}
      ${Number.isFinite(estimate?.spark)?`<p class="muted"><small>${esc(estimate.spark+' Spark'+(Number.isFinite(estimate.usd)?' · $'+estimate.usd:''))}</small></p>`:''}`;
    if(value.output_review&&cards.some(card=>card.report===value.output_review)){
      const report=value.output_review;
      const label=v=>({supported:'felismerhető',likely:'valószínű egyezés',unlikely:'eltérés gyanúja',check:'ellenőrizendő',advisory:'külön mérve'}[v]||'nem állapítható meg');
      const details=document.createElement('details'),summary=document.createElement('summary');
      summary.textContent='Helyi képellenőrzés · '+({match:'a látható jelek illenek',partial:'ellenőrzést igényel',conflict:'eltérés'}[report.verdict]||'részben ellenőrizhető');
      details.append(summary);
      const row=text=>{const p=document.createElement('p');p.textContent=text;details.append(p);};
      if(report.people!=null)row('Észlelt alakok száma '+report.people+' · felismerhető arcok száma '+(report.faces??'–'));
      for(const actor of report.actors||[]){
        const bindings=plan.manifest.characters.filter(c=>c.slot===actor.slot);
        if(bindings.length!==1||report.actors.filter(a=>a.slot===actor.slot).length!==1)continue;
        const name=bindings[0].name||actor.slot+'. szereplő';
        row(name+' · testhelyzet '+label(actor.pose_fit)+' · testalkat '+label(actor.body)+
          (Number.isFinite(actor.proportion_similarity)?' · váll- és csípőarányok hasonlósága '+actor.proportion_similarity.toFixed(2):''));
      }
      row('Ruházat '+label(report.clothing)+' · cselekvés '+label(report.activity)+' · helyszín '+label(report.place));
      row('Tájékoztató összevetés. A takarás és a nézőpont befolyásolja a mérést.');
      body.append(details);
    }
    if(plan.manifest.provider==='sogni')body.insertAdjacentHTML('beforeend',evidenceHtml(plan.manifest.characters,esc));
    if(q('[data-back]'))q('[data-back]').onclick=()=>{record=null;key=null;notified=false;start()};
    if(q('[data-refresh]'))q('[data-refresh]').onclick=act(()=>{savePolls=0;return load();});
    if(q('[data-run]'))q('[data-run]').onclick=act(()=>{savePolls=0;return advance(value);});
    if(q('[data-new]'))q('[data-new]').onclick=act(()=>{key=null;notified=false;if(video||plan.manifest.provider==='private_gpu')return start();return make(Number(plan.manifest.n)||1);});
    for(const button of dialog.querySelectorAll('[data-select]')){
      const index=Number(button.dataset.select);
      button.disabled=plan.status!=='succeeded'||saved||!!(cards.length>1&&value.finishing)||!outputs[index]?.active||repairing(value.repairs?.[index]);
      button.onclick=choose(plan,index);
    }
    for(const button of dialog.querySelectorAll('button.primary[data-select]'))attachFigureReview(button.parentElement,value,Number(button.dataset.select),api);
  }
  function show(value){
    if(!alive)return;
    record=value;clearTimeout(timer);
    recordPictureTiming(value);
    const plan=value.plan;
    if(plan.status!=='generated')savePolls=0;
    const next=pictureProgress(value,{snapshot,savePolls,autoChosen});
    if(next.saved||!next.active)stream?.close();else watchCompletion(value);
    updateProgress(next,next.active&&plan.manifest.provider!=='seedance');
    if(small&&!next.active&&alert.textContent)notice.show({message:t('picture.needsAttention'),active:false});
    // While minimized, do not reload reference thumbnails or rebuild the
    // output grid on every poll. Expanding it reads this exact order.
    if(!small)renderOrder(value);
    if(next.saved&&snapshot&&!notified){
      notified=true;Promise.resolve().then(()=>onSaved(value)).then(displayed=>{
        if(!alive||record!==value)return;
        if(displayed!==false)return close();
        // Keep the original line and leave a notice if the player moved on.
        if(!userOpen)minimize();
      }).catch(problem=>{notified=false;error(problem);if(alive&&!alert.querySelector('button'))appendStatusRetry(alert,()=>load().catch(error));});
    }
    if(next.choose){
      autoChosen=plan.run_id;
      setTimeout(choose(plan,0),0);
    }
    if(next.saving)savePolls++;
    if(next.poll)timer=setTimeout(()=>{load().catch(error);},next.poll);
  }
  async function load(){
    if(!record||!alive)return;
    const run=record.run_id,version=++loadVersion;
    const current=()=>alive&&version===loadVersion&&record?.run_id===run;
    const value=await readPictureStatus(api,run,current);
    if(value&&current()){alert.textContent='';show(value);}
  }
  // The provider's configured ceiling wins; otherwise the owner's usual 100-unit ceiling.
  const cap=()=>Number(context.provider?.max_estimated_capacity_units||(context.brief.sprite_inputs?(target.expression==='kezben'?8.4:10.8):100));
  async function make(count,local=false){
    const choices=[...body.querySelectorAll('[data-alternative]:checked')].map(input=>{
      const {character_id,revision_id,alternative}=context.visual_inputs[Number(input.dataset.alternative)];
      return {character_id,revision_id,ids:alternative.ids};
    });
    record=null;userOpen=false;working();
    if(key?.count!==count||key.local!==local||JSON.stringify(key.choices)!==JSON.stringify(choices))
      key={count,local,id:'picture_'+crypto.randomUUID(),choices};
    const started=performance.now();
    const prepared=await write('',{...target,request_key:key.id,output_count:count,...(local?{gpu_quote:context.gpu.hash}:{max_estimated_capacity_units:cap()}),
      ...(!local&&key.choices.length?{reference_choices:key.choices}:{})});
    if(snapshot&&!local)startPictureClock(prepared.run_id,started);
    record=prepared;await advance(prepared);
  }
  let choice='sogni';
  function picker(){
    const form=q('[data-form]'),gpu=q('[data-gpu-panel]'),sogni=document.createElement('section'),video=document.createElement('section');
    form.before(sogni);
    const inputs=q('[data-visual-inputs]');if(inputs)sogni.append(inputs);
    sogni.append(form,form.nextElementSibling);
    const model=context.provider?.model==='seedream-5-5-uncensored'?'Seedream 5.5':context.provider?.model_label||context.provider?.model||'Sogni';
    const select=document.createElement('select');select.dataset.snapshotModel='';
    for(const [id,label] of [['sogni',model+' · Sogni · kép'],['video','Seedance 2.5 · Sogni · videó']]){
      const opt=new Option(label,id);select.add(opt);
    }
    const label=document.createElement('label');label.append('Modell és kimenet ',select);body.prepend(label);body.append(video);
    const v=context.video;
    video.innerHTML='<h3>Seedance 2.5</h3><p>5 másodperces, néma videó egy korábbi pillanatképből. A szereplők finoman mozognak beszélgetés közben.</p>';
    if(v.reason){const reason=document.createElement('p');reason.textContent=v.reason;video.append(reason)}
    else{
      const frame=document.createElement('select'),preview=document.createElement('img'),button=document.createElement('button');
      frame.setAttribute('aria-label','Kezdőkép');preview.alt='Kezdőkép';preview.style.cssText='display:block;max-width:100%;max-height:32vh;margin:12px 0';
      v.frames.forEach((f,i)=>frame.add(new Option('Kezdőkép '+(i+1),f.run_id)));
      frame.onchange=()=>{preview.src='/media/'+v.frames[frame.selectedIndex].media_id};frame.onchange();
      button.type='button';button.className='primary';button.dataset.action='';button.textContent='Ár és előnézet · még nincs feltöltés';
      button.onclick=act(async()=>{
        const id=frame.value;
        if(key?.frame!==id)key={frame:id,id:'video_'+crypto.randomUUID()};
        record=null;working(false);show(await write('',{...target,request_key:key.id,output_count:1,video_frame:id}));
      });
      video.append(frame,preview,button);
    }
    select.value=choice;
    select.onchange=()=>{choice=select.value;if(gpu)gpu.hidden=choice!=='gpu';sogni.hidden=choice!=='sogni';video.hidden=choice!=='video'};
    select.onchange();
  }
  function start(){
    if(!alive)return;
    if(!small)updateProgress(null);
    savePolls=0;
    clearTimeout(timer);
    body.innerHTML=`<form class="picture-quick" data-form><label>${t('gen.outputCount')} <select data-count>${[1,2,3,4].map(n=>`<option value="${n}">${n}${snapshot?(n===1?' · automatikus választás':' · kézi választás'):''}</option>`).join('')}</select></label>
      <button class="primary" data-action ${context.provider?.available?'':'disabled'}>${makeLabel}</button></form>
      <p class="muted"><small>${esc(context.provider?.model_label||context.provider?.model||'')} · ${t('picture.makeAck')}</small></p>${context.brief?.content_expected==='sexual_activity'&&context.brief.composition!=='cutout'&&(context.brief.character_ids?.length||2)===2?`<p class="muted"><small>${t('picture.repair.ack')}</small></p>`:''}`;
    const capture=context.brief.capture;
    if(capture){
      const details=document.createElement('details'),label=document.createElement('summary'),text=document.createElement('p');
      label.textContent=['A kiválasztott pillanat',capture.place,capture.day,capture.slot,capture.time].filter(Boolean).join(' · ');
      text.style.whiteSpace='pre-line';text.textContent=capture.description||'Nem maradt fenn részletes képleírás.';
      details.open=observation;details.append(label,text);body.prepend(details);
      if(capture.note){const warning=document.createElement('p');warning.textContent=capture.note;body.prepend(warning);}
    }
    const warning=context.visual_inputs?.some(p=>p.track?.face_errors||p.track?.body_errors);
    if(context.visual_inputs?.length)q('[data-form]').insertAdjacentHTML('beforebegin','<section data-visual-inputs>'+(warning?'<p role="status">Ennél a referencia-összeállításnál korábban eltérést jelöltél. Nézd meg az értékeléseket.</p>':'')+evidenceHtml(context.visual_inputs,esc,{preview:true})+'</section>');
    if(key?.count){
      q('[data-count]').value=String(key.count);
      for(const input of body.querySelectorAll('[data-alternative]')){
        const cid=context.visual_inputs[Number(input.dataset.alternative)].character_id;
        input.checked=key.choices?.some(c=>c.character_id===cid)===true;
      }
    }
    if(context.video&&context.brief.content_expected==='non_intimate')picker();
    if(context.runs?.length){
      const recent=document.createElement('details'),label=document.createElement('summary');label.textContent=t('picture.recent');recent.append(label);
      for(const run of context.runs){
        const button=document.createElement('button');button.type='button';button.dataset.action='';
        button.textContent=new Date(run.created_at).toLocaleString('hu-HU');
        button.onclick=act(async()=>{const order=await api(base+'/'+run.run_id);notified=['placed','catalogued'].includes(order.status);show(order);});recent.append(button);
      }
      body.append(recent);
    }
    q('[data-form]').onsubmit=e=>{e.preventDefault();if(!context.provider?.available)return;const count=Number(q('[data-count]').value);return act(()=>make(count))();};
    const sprites=(context.characters||[]).flatMap(c=>c.sprite_references||[]);
    if(sprites.length)q('[data-form]').insertAdjacentHTML('afterbegin','<details><summary>Alakreferenciák a Sogni-képhez ('+sprites.length+')</summary>'+sprites.map(s=>'<img class="picture-order-reference" alt="Alakreferencia" src="/api/sprites/'+encodeURIComponent(s.sprite_id)+'?sha256='+encodeURIComponent(s.sha256)+'">').join('')+'</details>');
    q('[data-form] button').focus();
  }
  start();dialog.showModal();(q('[data-snapshot-model]')||q('[data-gpu-order]')||q('[data-form] button'))?.focus();return finished;
}
