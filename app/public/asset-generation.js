import {t} from './i18n.js';
import {requestJson,appendStatusRetry} from './api-json.js';
const esc=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
export async function openAssetGeneration({kind='background',targetId,time='nappal',api,onSaved=async()=>{}}){
  const base=kind==='guest'?'/api/play/guest-generation':'/api/background-generation',context=await api(base+'?'+new URLSearchParams({target_id:targetId,time_of_day:time}));
  if(!document.querySelector('link[data-interactions]')){const link=document.createElement('link');link.rel='stylesheet';link.href='/interactions.css';link.dataset.interactions='';document.head.append(link);}
  const previous=document.activeElement,dialog=document.createElement('dialog');dialog.className='lu-modal asset-generation-dialog';dialog.setAttribute('aria-labelledby','asset-generation-title');dialog.innerHTML=`<header class="dialog-head"><h2 id="asset-generation-title">${esc(t(kind==='guest'?'asset.guestTitle':'asset.title',{name:context.target.name}))}</h2><button type="button" data-asset-close aria-label="${esc(t('common.closeDialog'))}">✕</button></header><div data-asset-body></div><p data-asset-error role="alert"></p>`;document.body.append(dialog);const q=selector=>dialog.querySelector(selector),body=q('[data-asset-body]'),error=q('[data-asset-error]');let timer,alive=true,busy=false,record=null,request=null,version=0,defaultPrompt=context.target.prompt;
  const write=(suffix,payload)=>requestJson(base+suffix,{method:'POST',headers:{'Content-Type':'application/json','X-LU-Asset-CSRF':context.csrf},body:JSON.stringify(payload)});
  const showError=problem=>{if(!alive)return;error.textContent=problem.message;if(problem.transport&&record)appendStatusRetry(error,()=>load(record.id).catch(showError));};
  const act=fn=>async()=>{if(busy||!alive)return;busy=true;version++;clearTimeout(timer);error.textContent='';try{await fn();}catch(problem){showError(problem);}finally{busy=false;if(alive)for(const button of dialog.querySelectorAll('[data-asset-submit]'))button.disabled=!q('[data-asset-ack]')?.checked||!!(record?.estimate&&record.estimate.capacity_units>record.manifest.max_estimated_capacity_units);}};
  let resolve;const done=new Promise(finish=>{resolve=finish;}),close=()=>{if(!alive)return;alive=false;clearTimeout(timer);dialog.close();dialog.remove();if(previous?.isConnected)previous.focus({preventScroll:true});resolve(record);};q('[data-asset-close]').onclick=close;dialog.addEventListener('cancel',event=>{event.preventDefault();close();});
  function composer(){
    version++;record=null;defaultPrompt=context.target.prompt;error.textContent='';
    body.innerHTML=`<p>${t('asset.noReferences')}</p>${!context.provider.available?`<p class="note">${t('asset.unavailable')}</p>`:''}<form data-asset-form class="form-grid"><label>${t('asset.prompt')}<textarea data-asset-prompt maxlength="12000" rows="6" required>${esc(context.target.prompt)}</textarea></label>${kind==='background'?`<label>${t('asset.time')}<select data-asset-time>${['nappal','este','ejjel'].map(value=>`<option value="${value}"${value===time?' selected':''}>${t('asset.time.'+value)}</option>`).join('')}</select></label><label>${t('asset.count')}<select data-asset-count><option>2</option><option>3</option><option>4</option></select></label>`:''}<label>${t('gen.capacity')}<input data-asset-cap type="number" min="0.001" max="1000000000" step="any" required value="${esc(context.provider.max_estimated_capacity_units||'')}"><small>${t('gen.capacityHelp')}</small></label><p>${esc(context.provider.model||'')} · ${t('asset.local')}</p><button class="primary" data-asset-prepare ${context.provider.available?'':'disabled'}>${t('asset.prepare')}</button></form><div data-asset-history>${context.runs.map(run=>`<button type="button" data-asset-run="${run.id}">${esc(t('asset.status.'+run.status))} · ${esc(new Date(run.created_at).toLocaleString('hu-HU'))}</button>`).join('')}</div>`;
    if(kind==='background')q('[data-asset-time]').onchange=async event=>{
      const select=event.currentTarget,field=q('[data-asset-prompt]'),prepare=q('[data-asset-prepare]');
      const selected=select.value,promptBefore=field.value,loadId=++version;
      prepare.disabled=true;error.textContent='';
      try{
        const fresh=await api(base+'?'+new URLSearchParams({target_id:targetId,time_of_day:selected}));
        if(!alive||version!==loadId||!field.isConnected)return;
        if(field.value===promptBefore&&promptBefore===defaultPrompt)field.value=fresh.target.prompt;
        defaultPrompt=fresh.target.prompt;
        time=selected;prepare.disabled=!context.provider.available;
      }catch(problem){
        if(!alive||version!==loadId||!field.isConnected)return;
        select.value=time;prepare.disabled=!context.provider.available;showError(problem);
      }
    };
    q('[data-asset-form]').onsubmit=event=>{event.preventDefault();if(q('[data-asset-prepare]').disabled)return;return act(async()=>{const payload={target_id:targetId,prompt:q('[data-asset-prompt]').value,count:kind==='guest'?1:Number(q('[data-asset-count]').value),time_of_day:kind==='guest'?undefined:q('[data-asset-time]').value,max_estimated_capacity_units:Number(q('[data-asset-cap]').value)},signature=JSON.stringify(payload);if(!request||request.signature!==signature)request={signature,key:'asset_'+crypto.randomUUID()};show(await write('',{...payload,request_key:request.key}));})();};
    for(const button of dialog.querySelectorAll('[data-asset-run]'))button.onclick=act(()=>load(button.dataset.assetRun));
  }
  async function load(id){const loadId=++version,value=await api(base+'/'+id);if(alive&&version===loadId)show(value);}
  function show(value){
    if(!alive)return;record=value;clearTimeout(timer);const estimate=value.estimate,over=estimate&&estimate.capacity_units>value.manifest.max_estimated_capacity_units;
    body.innerHTML=`<div class="eyebrow">${esc(t('asset.status.'+value.status))}</div><p class="generation-scene-preview">${esc(value.manifest.prompt)}</p><p>${esc(value.manifest.model)} · ${t('asset.outputs',{count:value.manifest.n})}</p><p>${t('asset.noReferences')}</p>${estimate?`<p class="note">${esc(t('gen.estimateCost',{units:estimate.capacity_units,cap:value.manifest.max_estimated_capacity_units}))}</p><p>${Number.isFinite(estimate.usd)?esc(new Intl.NumberFormat('hu-HU',{style:'currency',currency:'USD',maximumFractionDigits:6}).format(estimate.usd)):t('gen.moneyUnknown')}</p>${over?`<p class="error">${t('gen.overCap')}</p>`:''}`:''}
      ${value.status==='pending'?`<label class="generation-ack"><input type="checkbox" data-asset-ack>${t(estimate?'asset.costAck':'asset.textAck')}</label><button class="primary" data-asset-submit disabled>${t(estimate?'asset.start':'gen.estimate')}</button>`:''}
      ${value.status==='approved'?`<button type="button" class="primary" data-asset-execute>${t('asset.execute')}</button>`:''}
      ${value.status==='running'?`<p role="status">${t('gen.running')}</p><progress aria-label="${esc(t('gen.running'))}"></progress>`:''}
      ${value.status==='uncertain'?`<p class="error">${t('asset.uncertain')}</p>`:''}
      ${value.status==='generated'?`<div class="asset-variants">${value.outputs.map(output=>`<article><img src="${esc(output.preview_url)}" alt="${esc(t('asset.variant',{index:output.index+1}))}"><button type="button" data-asset-select="${output.index}">${t('asset.choose',{index:output.index+1})}</button></article>`).join('')}</div>`:''}
      ${value.status==='selected'?`<p>${t('asset.selected')}</p>`:''}<div class="actions"><button type="button" data-asset-refresh>${t('asset.refresh')}</button>${!['running','selected','discarded'].includes(value.status)?`<button type="button" data-asset-discard>${t('asset.discard')}</button>`:''}<button type="button" data-asset-back>${t('asset.new')}</button></div>`;
    if(value.status==='pending'){q('[data-asset-ack]').onchange=event=>{q('[data-asset-submit]').disabled=!event.target.checked||!!over;};q('[data-asset-submit]').onclick=act(async()=>{if(!q('[data-asset-ack]').checked||over)return;if(!estimate)show(await write('/'+value.id+'/estimate',{manifest_hash:value.manifest_hash,acknowledge_external_text:true}));else{const approved=await write('/'+value.id+'/approve',{manifest_hash:value.manifest_hash,acknowledge_external_text_and_cost:true});record=approved;show(await write('/'+value.id+'/execute',{manifest_hash:approved.manifest_hash}));}});}
    if(q('[data-asset-execute]'))q('[data-asset-execute]').onclick=act(async()=>show(await write('/'+value.id+'/execute',{manifest_hash:value.manifest_hash})));
    for(const button of dialog.querySelectorAll('[data-asset-select]'))button.onclick=act(async()=>{const selected=await write('/'+value.id+'/select',{manifest_hash:value.manifest_hash,index:Number(button.dataset.assetSelect)});record=selected;close();await onSaved(selected);});
    q('[data-asset-refresh]').onclick=act(()=>load(value.id));q('[data-asset-back]').onclick=()=>{if(busy)return;clearTimeout(timer);request=null;time=context.target.time_of_day||'nappal';composer();};if(q('[data-asset-discard]'))q('[data-asset-discard]').onclick=act(async()=>show(await write('/'+value.id+'/discard',{manifest_hash:value.manifest_hash})));
    if(value.status==='running')timer=setTimeout(()=>{if(alive)load(value.id).catch(showError);},3000);
  }
  composer();dialog.showModal();q('[data-asset-prompt]')?.focus();if(context.runs.length)await load(context.runs[0].id).catch(showError);return done;
}
