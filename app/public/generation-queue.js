import {t} from './i18n.js';
import {requestJson} from './api-json.js';
import {attachFigureReview} from './picture-order.js';

// One finite queue, using the existing orders, estimates and immutable grants.
export async function openGenerationQueue({needs,api,esc}){
  const dialog=document.createElement('dialog');dialog.className='play-dialog';
  dialog.innerHTML=`<header><h2>${t('queue.title')}</h2><button type="button" data-close>${t('common.close')}</button></header><p role="alert" data-error></p><div data-body></div>`;
  let queue=await api('/api/play/picture-queue'),sessions=await api('/api/generation-sessions'),draft=null,busy=false,timer=null;document.body.append(dialog);
  const selected=new Set(),candidates=needs.filter(n=>['figure','background'].includes(n.target)).slice(0,50),q=selector=>dialog.querySelector(selector);
  const write=(base,suffix,body,csrf,header)=>requestJson(base+suffix,{method:'POST',headers:{'Content-Type':'application/json',[header]:csrf},body:JSON.stringify(body)});
  const orderWrite=(suffix,body)=>write('/api/play/picture-orders',suffix,body,queue.csrf,'X-LU-Asset-CSRF');
  const sessionWrite=(suffix,body)=>write('/api/generation-sessions',suffix,body,sessions.csrf,'X-LU-Generation-CSRF');
  const act=fn=>async event=>{event?.preventDefault();if(busy)return;busy=true;q('[data-error]').textContent='';try{await fn();}catch(error){q('[data-error]').textContent=error.message;}finally{busy=false;}};
  const quote=plan=>plan.manifest.sogni_estimate||plan.manifest.estimate;
  const title=order=>order.plan.manifest.characters?.map(c=>c.name).join(', ')||order.plan.manifest.target?.name||order.brief.name||order.request.target;
  async function load(){queue=await api('/api/play/picture-queue');sessions=await api('/api/generation-sessions');paint();}
  function paint(){
    const orders=queue.orders,chosen=orders.filter(o=>selected.has(o.run_id)),priced=chosen.length&&chosen.every(o=>Number.isFinite(quote(o.plan)?.usd)),images=chosen.reduce((n,o)=>n+o.plan.manifest.n,0),capacity=chosen.reduce((n,o)=>n+(quote(o.plan)?.capacity_units||0),0);
    q('[data-body]').innerHTML=`${draft?`<h3>${t('session.review')}</h3><pre class="generation-prompt">${esc(JSON.stringify(draft.scope,null,2))}</pre><label class="play-check"><input type="checkbox" data-grant-ack>${t('session.ack')}</label><button type="button" data-grant>${t('session.approve')}</button><button type="button" data-cancel>${t('common.cancel')}</button>`:`<form data-prepare class="form-grid"><details><summary>${t('queue.add')}</summary>${candidates.map((n,i)=>`<label class="play-check"><input type="checkbox" name="need" value="${i}">${esc(n.name||'')} · ${t('we.gen.'+n.target)} · ${esc(n.expression||n.time_of_day||'')}</label>`).join('')}</details><label>${t('gen.capacity')}<input name="capacity" type="number" min="0.001" step="any" required></label><button>${t('asset.prepare')}</button></form>
      <div>${orders.map(o=>{const p=o.plan,pending=['pending','approved'].includes(p.status);return `<article class="iw-need"><label class="play-check"><input type="checkbox" data-run="${o.run_id}" ${selected.has(o.run_id)?'checked':''} ${pending?'':'disabled'}><b>${esc(title(o))}</b> · ${esc(t('queue.status.'+(o.status==='prepared'?p.status:o.status)))}</label><details><summary>${t('session.review')}</summary><pre class="generation-prompt">${esc(JSON.stringify(p.manifest,null,2))}</pre></details><p>${quote(p)?esc(t('gen.estimateCost',{units:quote(p).capacity_units,cap:p.manifest.max_estimated_capacity_units})):''} · ${Number.isFinite(quote(p)?.usd)?esc(String(quote(p).usd))+' USD':t('gen.moneyUnknown')}</p>${p.status==='generated'&&o.status!=='placed'?`<div class="generation-contact-sheet">${p.outputs.map((out,index)=>`<div><img src="${esc(out.preview_url)}" alt="${esc(t('gen.variant',{number:index+1}))}"><button type="button" data-select="${o.run_id}" data-index="${index}">${t('picture.choose')}</button></div>`).join('')}</div>`:''}</article>`;}).join('')}</div>
      ${chosen.length?`<label class="play-check"><input type="checkbox" data-upload>${t('queue.estimateAck')}</label><button type="button" data-estimate>${t('gen.estimate')}</button><form class="form-grid" data-session><label>${t('session.minutes')}<input name="minutes" type="number" min="1" max="1440" value="30" required></label><label>${t('session.images')}<input name="images" type="number" min="1" value="${images}" required></label><label>${t('gen.capacity')}<input name="capacity" type="number" min="0.001" step="any" value="${capacity||''}" required></label><label>${t('session.usd')}<input name="usd" type="number" min="0.000001" step="any" required></label><button ${priced?'':'disabled'}>${t('session.prepare')}</button></form>`:''}`}
      <div>${sessions.sessions.filter(s=>['approved','revoked'].includes(s.status)&&s.scope.jobs.every(job=>orders.some(o=>o.run_id===job.run_id))).slice(0,10).map(s=>`<article class="iw-need"><b>${esc(new Date(s.scope.expires_at).toLocaleString('hu-HU'))}</b> · ${t('session.images')}: ${s.scope.max_images} · ${s.scope.max_micro_usd/1e6} USD${s.status==='approved'?`<button type="button" data-start="${s.id}" ${queue.workers.length?'disabled':''}>${t(queue.workers.includes(s.id)?'session.workerRunning':'session.worker')}</button><button type="button" data-revoke="${s.id}">${t('session.revoke')}</button>`:`<span>${t('session.revoked')}</span>`}</article>`).join('')}</div><button type="button" data-refresh>${t('picture.refresh')}</button>`;
    if(q('[data-prepare]'))q('[data-prepare]').onsubmit=act(async event=>{const form=new FormData(event.target),indices=form.getAll('need');if(!indices.length||indices.length>10)throw Error(t('queue.choose'));for(const i of indices){const n=candidates[Number(i)],target=n.target==='figure'?{target:n.target,character_id:n.character_id,expression:n.expression||'alap',outfit:n.outfit||'dressed'}:{target:n.target,location_id:n.location_id,time_of_day:n.time_of_day||'nappal'};const order=await orderWrite('',{...target,request_key:'queue_'+crypto.randomUUID(),output_count:n.target==='background'?2:1,max_estimated_capacity_units:Number(form.get('capacity'))});selected.add(order.run_id);}await load();});
    for(const checkbox of dialog.querySelectorAll('[data-run]')){
      checkbox.onchange=()=>{checkbox.checked?selected.add(checkbox.dataset.run):selected.delete(checkbox.dataset.run);paint();};
      const order=orders.find(o=>o.run_id===checkbox.dataset.run);
      if(order?.brief?.target!=='figure'||order.plan.status!=='succeeded'||order.status==='placed')continue;
      const sheet=document.createElement('div');sheet.className='generation-contact-sheet';
      for(const [index,output] of order.plan.outputs.entries()){
        if(!output.active)continue;
        const card=document.createElement('div'),image=document.createElement('img'),select=document.createElement('button');
        image.src='/media/'+encodeURIComponent(output.media_id);image.alt=title(order);image.loading='lazy';
        select.type='button';select.textContent='Ezt a figurát választom';select.dataset.select=order.run_id;select.dataset.index=index;
        card.append(image,select);attachFigureReview(card,order,index,api);sheet.append(card);
      }
      checkbox.closest('article').append(sheet);
    }
    if(q('[data-estimate]'))q('[data-estimate]').onclick=act(async()=>{if(!q('[data-upload]').checked)throw Error(t('picture.ackRequired'));for(const o of chosen){if(o.plan.status!=='pending')continue;await orderWrite('/'+o.run_id+'/estimate',{manifest_hash:o.plan.manifest_hash,...(o.request.target==='background'?{acknowledge_external_text:true}:{acknowledge_external_upload:true})});}await load();});
    if(q('[data-session]'))q('[data-session]').onsubmit=act(async event=>{const f=new FormData(event.target);draft=await sessionWrite('',{run_ids:chosen.map(o=>o.run_id),expires_at:new Date(Date.now()+Number(f.get('minutes'))*60000).toISOString(),max_images:Number(f.get('images')),max_capacity_units:Number(f.get('capacity')),max_usd:Number(f.get('usd'))});paint();});
    if(q('[data-grant]'))q('[data-grant]').onclick=act(async()=>{if(!q('[data-grant-ack]').checked)throw Error(t('picture.ackRequired'));await sessionWrite('/'+draft.id+'/approve',{scope_hash:draft.scope_hash,acknowledge_external_upload_and_cost:true});draft=null;selected.clear();await load();});
    if(q('[data-cancel]'))q('[data-cancel]').onclick=()=>{draft=null;paint();};
    for(const b of dialog.querySelectorAll('[data-start]'))b.onclick=act(async()=>{await write('/api/play/picture-worker/',''+b.dataset.start,{},queue.csrf,'X-LU-Asset-CSRF');await load();});
    for(const b of dialog.querySelectorAll('[data-revoke]'))b.onclick=act(async()=>{await sessionWrite('/'+b.dataset.revoke+'/revoke',{});await load();});
    for(const b of dialog.querySelectorAll('[data-select]'))b.onclick=act(async()=>{const o=orders.find(o=>o.run_id===b.dataset.select);await orderWrite('/'+o.run_id+'/select',{manifest_hash:o.plan.manifest_hash,index:Number(b.dataset.index)});await load();});
    q('[data-refresh]').onclick=act(load);clearTimeout(timer);if(queue.workers.length&&!draft)timer=setTimeout(()=>{if(dialog.open&&!busy)load().catch(error=>{q('[data-error]').textContent=error.message;});},3000);
  }
  q('[data-close]').onclick=()=>dialog.close();dialog.addEventListener('close',()=>{clearTimeout(timer);dialog.remove();},{once:true});paint();dialog.showModal();return dialog;
}
