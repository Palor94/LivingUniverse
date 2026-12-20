import {t} from './i18n.js';
import {ask,confirmBox} from './interactions.js';
import {requestJson} from './api-json.js';
export function installDevTasksUI({api,esc,toast}){
  let host,state,busy=false,visible=false,epoch=0;let imageDialog=null;const collapsed=new Set();try{for(const id of JSON.parse(localStorage.getItem('lu-task-collapsed')||'[]'))collapsed.add(id);}catch{}
  const flat=nodes=>nodes.flatMap(node=>[node,...flat(node.children)]);
  let observerOpen=false,poll=null,handoffDialog=null;
  async function openHandoff(button){
    button.disabled=true;
    try{
      const preview=await api('/api/dev-tasks/palor-observer/handoff/'+encodeURIComponent(button.dataset.handoff));
      if(!visible||!button.isConnected)return;
      handoffDialog?.close();
      const dialog=document.createElement('dialog');handoffDialog=dialog;
      dialog.className='lu-modal observer-handoff';
      dialog.setAttribute('aria-labelledby','observer-handoff-title');
      dialog.innerHTML=`<h2 id="observer-handoff-title">Játszható ötlet kérése</h2>
        <p>Szerkeszd a szöveget, másold ki, majd illeszd be a kiválasztott beszélgetésbe.</p>
        <label>Átadandó szöveg<textarea data-prompt rows="14"></textarea></label>
        <div data-notes></div><p role="status" data-copy-status></p>
        <div class="handoff-actions"><button type="button" class="primary" data-copy>Szöveg másolása</button>
        <a href="https://chatgpt.com/" target="_blank" rel="noopener noreferrer">ChatGPT megnyitása</a>
        <a href="https://claude.ai/new" target="_blank" rel="noopener noreferrer">Claude megnyitása</a>
        <button type="button" data-close>Bezárás</button></div>`;
      const field=dialog.querySelector('[data-prompt]'),status=dialog.querySelector('[data-copy-status]');
      field.value=preview.text;
      for(const note of preview.notes){
        const add=document.createElement('button');add.type='button';
        add.textContent=note.source+' játékpróba-jegyzetének hozzáadása';
        add.onclick=()=>{field.value+='\n\nJátékosi megjegyzés ('+note.source+'): '+JSON.stringify(note.text);add.disabled=true;status.textContent='A jegyzet bekerült az előnézetbe.';};
        dialog.querySelector('[data-notes]').append(add);
      }
      field.oninput=()=>{status.textContent='';};
      dialog.querySelector('[data-copy]').onclick=async()=>{
        if(!field.value.trim()){status.textContent='Írj vagy illessz be átadandó szöveget.';field.focus();return;}
        try{await navigator.clipboard.writeText(field.value);status.textContent='Vágólapra másolva.';}
        catch{field.focus();field.select();status.textContent='A szöveg kijelölve. Másold ki a Ctrl+C billentyűkkel vagy a Másolás paranccsal.';}
      };
      dialog.querySelector('[data-close]').onclick=()=>dialog.close();
      dialog.addEventListener('close',()=>{dialog.remove();if(handoffDialog===dialog)handoffDialog=null;});
      document.body.append(dialog);dialog.showModal();
    }catch(error){toast(error.message,true);}finally{button.disabled=false;}
  }
  function observerPanel(){
    const panel=document.createElement('details');panel.className='task-note';
    panel.innerHTML='<summary>Palor megfigyelője</summary><div data-observations role="region" aria-label="Helyi játékelemzés"></div>';
    host.querySelector('.task-current').before(panel);
    const body=panel.querySelector('[data-observations]');
    body.addEventListener('click',event=>{const button=event.target.closest('button[data-handoff]');if(button)void openHandoff(button);});
    function eventText(e){
      if(e.kind==='utazás')return [e.from+' → '+e.to,e.with_name?'Útitárs: '+e.with_name:''].filter(Boolean).join(' · ');
      if(e.kind==='tevékenység')return [e.action,e.minutes+' perc',e.place].filter(Boolean).join(' · ');
      return [e.story,e.place,e.partner||e.company?.join(', '),e.words?'Palor: „'+e.words+'”':'',e.action,
        e.activity?e.activity+(e.accepted?' · elfogadva':' · nem fogadták el'):''].filter(Boolean).join(' · ');
    }
    async function refresh(start=false){
      clearTimeout(poll);
      try{
        const url='/api/dev-tasks/palor-observer';
        const s=start?await requestJson(url,{method:'POST',headers:{'Content-Type':'application/json','X-LU-Tasks-CSRF':state.csrf},body:'{}'}):await api(url);
        if(!visible||!panel.open||!panel.isConnected)return;
        const r=s.report;
        const status=s.running?'A helyi modell elemzi az eseményeket…':s.error||(!s.model?'Nincs beállítva helyi modell.':s.model);
        body.innerHTML=`<p role="status">${esc(status)}</p>${r?`<h3>Lehetséges magyarázat</h3><p>${esc(r.hypothesis)}</p>
          <p><b>Másik lehetőség</b> · ${esc(r.alternative)}</p><p><b>Következő játékpróba</b> · ${esc(r.question)}</p>
          <p>Alapul vett események: ${r.evidence.map(i=>`<a href="#palor-evidence-${i}" data-evidence="${i}">E${i}</a>`).join(', ')}</p>
          <button type="button" data-handoff="${esc(s.fingerprint)}">Játszható ötlet kérése</button>`:''}
          <h3>Legutóbbi játékesemények</h3>${s.events.length?`<ol>${s.events.map((e,i)=>`<li id="palor-evidence-${i+1}" tabindex="-1"><b>E${i+1} · ${esc(e.kind)}</b> · ${esc(new Date(e.at).toLocaleString('hu-HU'))}<p>${esc(eventText(e))}</p>
          ${e.offered?.length?`<small>Felajánlott mondatok: ${e.offered.map(esc).join(' / ')}. ${e.selected?'Palor a felajánlott mondatot választotta.':e.matches_offer?'Palor szövege egyezett az egyik ajánlattal.':''}</small>`:''}
          ${e.player_note?`<p>Játékpróba-jegyzet: ${esc(e.player_note)}</p>`:''}</li>`).join('')}</ol>`:'<p>Még nincs megfigyelt játékesemény.</p>'}
          <button type="button" data-observer-read>Frissítés</button><button type="button" data-observer-history>Előző elemzések</button><div data-past></div>
          ${!r&&s.model&&s.events.length&&!s.running?'<button type="button" data-observer-start>Elemzés most</button>':''}`;
        for(const link of body.querySelectorAll('[data-evidence]'))link.onclick=e=>{e.preventDefault();body.querySelector('#palor-evidence-'+link.dataset.evidence)?.focus();};
        body.querySelector('[data-observer-read]').onclick=()=>refresh();
        body.querySelector('[data-observer-history]').onclick=async()=>{
          const past=body.querySelector('[data-past]');
          try{const {reports}=await api(url+'/history');past.innerHTML=reports.length?reports.map(({fingerprint,report:r,events})=>
            `<details><summary>${esc(new Date(r.created_at).toLocaleString('hu-HU'))} · ${esc(r.hypothesis)}</summary><p>${esc(r.alternative)}</p><p>${esc(r.question)}</p>
            <ul>${r.evidence.map(i=>`<li>E${i} · ${esc(eventText(events[i-1]))}</li>`).join('')}</ul>
            <button type="button" data-handoff="${esc(fingerprint)}">Játszható ötlet kérése</button></details>`).join(''):'<p>Még nincs ezen az idővonalon érvényes elemzés.</p>';
          }catch(e){past.textContent=e.message;}
        };
        const startButton=body.querySelector('[data-observer-start]');
        if(startButton)startButton.onclick=()=>{startButton.disabled=true;void refresh(true);};
        if(s.running)poll=setTimeout(()=>refresh(),2500);
      }catch(error){if(panel.isConnected){body.textContent=error.message;const retry=document.createElement('button');retry.textContent='Frissítés';retry.onclick=()=>refresh();body.append(retry);}}
    }
    panel.ontoggle=()=>{observerOpen=panel.open;clearTimeout(poll);if(panel.open)void refresh();};
    panel.open=observerOpen;
  }
  async function render(target){host=target;visible=true;const version=++epoch,value=await api('/api/dev-tasks');if(visible&&version===epoch&&target.isConnected){state=value;paint();}}
  async function write(operation,args){if(busy)return;busy=true;for(const control of host.querySelectorAll('button,input'))control.disabled=true;
    try{state=await requestJson('/api/dev-tasks',{method:'POST',headers:{'Content-Type':'application/json','X-LU-Tasks-CSRF':state.csrf},body:JSON.stringify({operation,arguments:{request_key:'task_'+crypto.randomUUID(),expected_version:state.version,...args}})});}
    catch(error){toast(error.message,true);try{state=await api('/api/dev-tasks');}catch{}/* Read only after an ambiguous write; never replay it. */}
    finally{busy=false;if(host?.isConnected)paint();}
  }
  function screenshots(node){
    imageDialog?.close();const dialog=document.createElement('dialog');imageDialog=dialog;dialog.className='lu-modal task-image-dialog';
    dialog.innerHTML=`<h2>${esc(t('tasks.images'))}: ${esc(node.text)}</h2><p>${t('tasks.pasteHelp')}</p><textarea data-task-paste rows="3" aria-label="${esc(t('tasks.paste'))}" placeholder="${esc(t('tasks.paste'))}"></textarea><label>${t('tasks.pickImage')}<input type="file" accept="image/png,image/jpeg" data-task-file></label><p role="status" data-task-image-status></p><button type="button" data-task-image-close>${t('tasks.close')}</button>`;
    document.body.append(dialog);let uploading=false;
    const status=dialog.querySelector('[data-task-image-status]');
    const upload=async files=>{if(uploading||busy)return;uploading=true;for(const el of dialog.querySelectorAll('input,textarea'))el.disabled=true;
      try{for(const file of files){if(!dialog.open||!visible)break;if(!['image/png','image/jpeg'].includes(file.type)||file.size>4*1024*1024)throw Error(t('tasks.imageLimit'));status.textContent=t('tasks.imageSaving');const data=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result).split(',')[1]);reader.onerror=()=>reject(Error(t('tasks.imageReadError')));reader.readAsDataURL(file);});if(!dialog.open||!visible)break;const version=state.version;await write('attach',{task_id:node.id,name:file.name||'screenshot.png',mime_type:file.type,data});if(state.version===version){status.textContent=t('tasks.imageFailed');break;}status.textContent=t('tasks.imageSaved');}}
      catch(error){status.textContent=error.message;toast(error.message,true);}finally{uploading=false;for(const el of dialog.querySelectorAll('input,textarea'))el.disabled=false;dialog.querySelector('[data-task-file]').value='';}
    };
    dialog.addEventListener('paste',event=>{const files=[...(event.clipboardData?.items||[])].filter(item=>item.kind==='file').map(item=>item.getAsFile()).filter(Boolean);if(files.length){event.preventDefault();void upload(files);}});
    dialog.querySelector('[data-task-file]').onchange=event=>void upload([...event.target.files]);dialog.querySelector('[data-task-image-close]').onclick=()=>dialog.close();dialog.addEventListener('close',()=>{dialog.remove();if(imageDialog===dialog)imageDialog=null;});dialog.showModal();dialog.querySelector('textarea').focus();
  }
  async function edit(node=null,parentId=null){const values=await ask({title:t(node?'tasks.edit':'tasks.add'),fields:[{name:'text',label:t('tasks.text'),value:node?.text||'',required:true,maxLength:300},{name:'note',label:t('tasks.note'),value:node?.note||'',multiline:true,maxLength:2000}],accept:t('tasks.save')});if(values)await write(node?'update':'create',{...(node?{task_id:node.id}:{parent_id:parentId}),...values});}
  async function move(node){const items=flat(state.tree),excluded=new Set(flat([node]).map(item=>item.id)),siblings=items.filter(item=>item.parent_id===node.parent_id&&item.id!==node.id),values=await ask({title:t('tasks.move'),fields:[{name:'parent',label:t('tasks.branch'),value:node.parent_id||'',options:[['',t('tasks.root')],...items.filter(item=>!excluded.has(item.id)).map(item=>[item.id,item.text])]},{name:'index',label:t('tasks.position'),type:'number',value:String(siblings.length+1),required:true}],accept:t('tasks.save')});if(!values)return;const destination=values.parent||null,count=items.filter(item=>item.parent_id===destination&&item.id!==node.id).length;await write('move',{task_id:node.id,parent_id:destination,index:Math.max(0,Math.min(count,Number(values.index)-1))});}
  function paint(){if(!visible||!host?.isConnected)return;const nodes=flat(state.tree),active=state.active_task;
    // Finished tasks show only their title (owner, 2026-11-21): unticking the box reopens one, the
    // title still opens it for reading. Inside an open branch they go after the open ones; finished
    // top-level tasks gather in the "Kész" section at the bottom.
    const brief=node=>`<li data-task-id="${esc(node.id)}" class="task-brief"><div class="task-row"><input type="checkbox" data-task-done="${node.id}" aria-label="${esc(t('tasks.complete',{text:node.text}))}" checked><button type="button" class="task-title task-done" data-task-edit="${node.id}">${esc(node.text)}</button>${node.children.length?`<small>${node.children.length}</small>`:''}</div></li>`;
    const tree=items=>`<ul class="task-tree">${[...items.filter(node=>!node.done).map(full),...items.filter(node=>node.done).map(brief)].join('')}</ul>`;
    const full=node=>`<li data-task-id="${esc(node.id)}" class="${node.id===active?.id?'task-active':''}"><div class="task-row"><button type="button" data-task-fold="${node.id}" aria-label="${esc(t('tasks.expand'))}" aria-expanded="${!collapsed.has(node.id)}" ${node.children.length?'':'disabled'}>${node.children.length?(collapsed.has(node.id)?'▸':'▾'):'·'}</button><input type="checkbox" data-task-done="${node.id}" aria-label="${esc(t('tasks.complete',{text:node.text}))}" ${node.done?'checked':''}><button type="button" class="task-title${node.done?' task-done':''}" data-task-edit="${node.id}">${esc(node.text)}</button>${node.children.length?`<small>${node.children.filter(item=>item.done).length}/${node.children.length}</small>`:''}<button type="button" data-task-active="${node.id}" title="${esc(t('tasks.activate'))}" aria-label="${esc(t('tasks.activate'))}">${node.id===active?.id?'▶':'▷'}</button><button type="button" data-task-add="${node.id}" aria-label="${esc(t('tasks.addChild'))}">＋</button><button type="button" data-task-up="${node.id}" aria-label="${esc(t('tasks.up'))}">↑</button><button type="button" data-task-move="${node.id}" aria-label="${esc(t('tasks.move'))}">↳</button><button type="button" data-task-images="${node.id}" aria-label="${esc(t('tasks.images'))}">📎 ${(node.attachments||[]).length}</button><button type="button" data-task-delete="${node.id}" aria-label="${esc(t('tasks.delete'))}">×</button></div>${node.note?`<p class="task-note">${esc(node.note)}</p>`:''}${node.attachments?.length?`<div class="task-images">${node.attachments.map(image=>`<figure><a href="/api/dev-tasks/${node.id}/images/${image.id}" target="_blank" rel="noopener"><img loading="lazy" src="/api/dev-tasks/${node.id}/images/${image.id}" alt="${esc(image.name)}"></a><figcaption>${esc(image.name)}</figcaption><button type="button" data-task-remove-image="${image.id}" data-task-owner="${node.id}" aria-label="${esc(t('tasks.removeImage'))}">${t('tasks.removeImage')}</button></figure>`).join('')}</div>`:''}${node.children.length?`<div ${collapsed.has(node.id)?'hidden':''}>${tree(node.children)}</div>`:''}</li>`;
    const open=state.tree.filter(node=>!node.done),finished=state.tree.filter(node=>node.done);
    const doneSection=finished.length?`<section class="task-done-section"><h2>${t('tasks.doneSection',{count:finished.length})}</h2><ul class="task-tree">${finished.map(brief).join('')}</ul></section>`:'';
    host.innerHTML=`<section class="dev-tasks"><header class="heading"><div><div class="eyebrow">${t('tasks.kicker')}</div><h1>${t('tasks.title')}</h1><p>${t('tasks.lead')}</p></div><button type="button" data-task-new class="primary">＋ ${t('tasks.add')}</button></header><div class="task-current"><b>${t('tasks.current')}:</b> ${esc(active?.text||t('tasks.none'))}${active?` <button type="button" data-task-clear>${t('tasks.pause')}</button>`:''}<button type="button" data-task-refresh>${t('tasks.refresh')}</button><span role="status">${t('tasks.saved')}</span></div>${state.previous_tasks.length?`<div class="task-return"><b>${t('tasks.return')}:</b> ${state.previous_tasks.map(node=>`<button type="button" data-task-active="${node.id}">${esc(node.text)}</button>`).join('')}</div>`:''}${nodes.length?(open.length?tree(open):'')+doneSection:`<p class="empty">${t('tasks.empty')}</p>`}</section>`;
    observerPanel();
    const find=id=>nodes.find(node=>node.id===id);host.querySelector('[data-task-new]').onclick=()=>edit();host.querySelector('[data-task-refresh]').onclick=()=>render(host).catch(error=>toast(error.message,true));if(active)host.querySelector('[data-task-clear]').onclick=()=>write('set_active',{task_id:null});
    for(const input of host.querySelectorAll('[data-task-done]')){const node=find(input.dataset.taskDone);input.indeterminate=node.partial;input.onchange=()=>write('update',{task_id:node.id,done:input.checked});}
    for(const button of host.querySelectorAll('[data-task-fold]'))button.onclick=()=>{const id=button.dataset.taskFold;collapsed.has(id)?collapsed.delete(id):collapsed.add(id);try{localStorage.setItem('lu-task-collapsed',JSON.stringify([...collapsed]));}catch{}paint();};
    for(const button of host.querySelectorAll('[data-task-edit]'))button.onclick=()=>edit(find(button.dataset.taskEdit));for(const button of host.querySelectorAll('[data-task-add]'))button.onclick=()=>edit(null,button.dataset.taskAdd);
    for(const button of host.querySelectorAll('[data-task-active]'))button.onclick=()=>write('set_active',{task_id:button.dataset.taskActive});for(const button of host.querySelectorAll('[data-task-move]'))button.onclick=()=>move(find(button.dataset.taskMove));
    for(const button of host.querySelectorAll('[data-task-up]'))button.onclick=()=>{const node=find(button.dataset.taskUp),siblings=nodes.filter(item=>item.parent_id===node.parent_id),index=siblings.findIndex(item=>item.id===node.id);if(index>0)write('move',{task_id:node.id,parent_id:node.parent_id,index:index-1});};
    for(const button of host.querySelectorAll('[data-task-images]'))button.onclick=()=>screenshots(find(button.dataset.taskImages));
    for(const button of host.querySelectorAll('[data-task-remove-image]'))button.onclick=async()=>{if(await confirmBox(t('tasks.removeImageConfirm')))await write('remove_attachment',{task_id:button.dataset.taskOwner,attachment_id:button.dataset.taskRemoveImage});};
    for(const button of host.querySelectorAll('[data-task-delete]'))button.onclick=async()=>{const node=find(button.dataset.taskDelete);if(await confirmBox(t('tasks.deleteConfirm',{text:node.text,count:flat([node]).length})))await write('delete',{task_id:node.id});};
  }
  window.addEventListener('focus',()=>{if(visible&&!busy&&host?.isConnected)render(host).catch(error=>toast(error.message,true));});
  return {render,leave(){visible=false;epoch++;clearTimeout(poll);imageDialog?.close();handoffDialog?.close();}};
}
