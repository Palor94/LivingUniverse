import {replyPages} from './play-reply-options.js';
import {replyApproaches} from './play-approaches.js';
import {actionHtml} from './play-dialog.js';

// Keep the original tied to this reply. A draft can be edited before it is
// sent. The server independently checks it against the actual offer list.
export function choiceOrigin(input,text,talk){
  const offered=input?.dataset?.offered;
  if(!offered)return {};
  if(offered===text)return {selected_offer:true};
  const reply_id=talk?.lines?.at(-1)?.id;
  return reply_id&&talk.channel==='in_person'&&talk.mode!=='group'&&!talk.guests?.length?
    {edited_offer:{reply_id,text:offered}}:{};
}

// Keep only the page number for the current turn. No transcript or
// suggestions are saved in the browser. Navigating here never submits a line.
export function createReplyPanel({esc,t,readImmediate,saveImmediate,notify}){
  const views=new Map();
  let saving=false;

  // The host can be redrawn while the setting is being saved. Apply the
  // actual saved mode to the current controls without replacing a draft.
  function syncMode(host){
    const mode=readImmediate(),hint=t(mode?'play.quickImmediate':'play.quickEdit');
    const toggle=host.querySelector('[data-reply-mode]');
    if(!toggle)return;
    toggle.disabled=saving;
    toggle.setAttribute('aria-checked',String(mode));
    toggle.title=hint;
    for(const choice of host.querySelectorAll('.vn-choice')){
      choice.disabled=saving;
      if(choice.dataset.modeHint)choice.title=hint;
    }
  }

  function show(host,talk,{phone=false,group=false,thread,bind,resize}){
    if(!host)return;
    const channel=host.dataset.replyPanel;
    const last=talk?.lines?.at(-1);
    const key=JSON.stringify([thread,talk?.id,last?.id??last?.text,talk?.lines?.length]);
    let view=views.get(channel);
    if(view?.key!==key){view={key,page:0};views.set(channel,view);}
    const readPages=()=>replyPages(talk||{lines:[]},{group,phone});
    let pages=readPages();
    const approaches=group||phone?[]:replyApproaches(talk);
    if(!approaches.length)view.approaches=false;
    host.hidden=!pages.length;
    if(host.hidden){host.replaceChildren();return;}
    if(!pages[view.page])view.page=0;
    const render=()=>{
      const current=view.approaches?approaches.map(a=>a.text):pages[view.page],other=pages.length>1;
      host.innerHTML=`<div class="reply-grid" role="group" aria-label="${esc(t('play.replyOptions'))}">
        ${current.map((text,i)=>`<button type="button" class="vn-choice vn-choice-${i}" ${channel==='phone'?'data-phone-choice':'data-quick'}="${esc(text)}" aria-keyshortcuts="Alt+${i+1}" ${view.approaches?'data-approach="'+approaches[i].kind+'"':''}>
          <span class="reply-number" aria-hidden="true">${i+1}</span><span>${view.approaches?'<span class="reply-tone">'+t('play.approach.'+approaches[i].kind)+'</span>':''}${actionHtml(text,esc)}</span></button>`).join('')}
        </div><div class="reply-tools">
        ${other?`<button type="button" data-reply-more aria-keyshortcuts="Alt+4"><span class="reply-number" aria-hidden="true">4</span> ${t(view.page?'play.replyBack':'play.replyMore')}</button>`:''}
        ${approaches.length?`<button type="button" data-reply-approaches aria-keyshortcuts="Alt+5" aria-pressed="${!!view.approaches}" title="${esc(t('play.approachHint'))}"><span class="reply-number" aria-hidden="true">5</span> ${t(view.approaches?'play.approachBack':'play.approach')}</button>`:''}
        <button type="button" data-reply-mode role="switch" aria-label="${esc(t('play.replySwitch'))}">
          <span class="reply-switch" aria-hidden="true"></span>${t('play.replySingle')}</button></div>`;
      const toggle=host.querySelector('[data-reply-mode]');
      for(const button of host.querySelectorAll('[data-reply-more],[data-reply-approaches]'))button.onclick=e=>{
        if(!host.isConnected||views.get(channel)!==view)return;
        const tones=button.hasAttribute('data-reply-approaches');
        // Pick up suggestions that arrived while the player was hovering.
        pages=readPages();
        if(!pages.length){host.hidden=true;host.replaceChildren();return;}
        if(tones)view.approaches=!view.approaches;
        else{view.approaches=false;view.page=(view.page+1)%pages.length;}
        render();resize?.();
        if(e.detail===0)host.querySelector(tones?'[data-reply-approaches]':'[data-reply-more]')?.focus({preventScroll:true});
      };
      toggle.onclick=async()=>{
        if(saving||!host.isConnected)return;
        saving=true;syncMode(host);
        try{await saveImmediate(!readImmediate());}
        catch(error){notify(error.message,true);}
        finally{
          saving=false;
          document.querySelectorAll('[data-reply-panel]').forEach(syncMode);
          if(toggle.isConnected&&document.activeElement===document.body)toggle.focus({preventScroll:true});
        }
      };
      bind();
      syncMode(host);
    };
    render();
  }
  return show;
}

// The server marks the end of one visible reply before its scene metadata is
// ready. Only reconstruct what Palor has heard, never the previous offer list.
export function draftReplies(talk,msg){
  if(msg?.reply_complete!==true||typeof msg.reply!=='string'||!msg.reply.trim()||msg.speaker||
     talk?.status==='closed'||talk?.mode&&talk.mode!=='normal'||talk?.channel&&talk.channel!=='in_person'||
     talk?.guests?.length||talk?.leaving)return [];
  const lines=(talk?.lines||[]).map(line=>line.pending&&line.speaker==='palor'?
    {speaker:'palor',text:line.text}:line);
  lines.push({speaker:'character',text:msg.reply});
  return replyPages({lines,scene_state:talk?.scene_state})[0]||[];
}

export function confirmedDraft(result,{conversation,actor,reply}){
  const last=result?.lines?.at(-1);
  return result?.status==='open'&&result.channel==='in_person'&&result.mode==='normal'&&
    result.character?.id===actor&&(!conversation||conversation===result.id)&&
    !result.guests?.length&&!result.leaving&&last?.speaker==='character'&&
    (!last.speaker_id||last.speaker_id===actor)&&typeof last.text==='string'&&last.text.trim()===reply.trim();
}

// Never bind the quick-send handler to a provisional line. A click edits the
// composer only. The existing send button remains disabled until turn commit.
export function previewDrafts({esc,t,readInput,isCurrent,resize,ready,notify,actor,conversation,frame=requestAnimationFrame}){
  let host,reply,selected,settled=false;
  function offer(talk,msg){
    if(settled||reply||!isCurrent())return;
    const options=draftReplies(talk,msg);
    if(!options.length)return;
    reply=msg.reply;
    frame(()=>{
      if(settled||!isCurrent())return;
      const input=readInput();
      if(!input?.form||input.value.trim())return;
      host=input.ownerDocument.createElement('div');
      host.className='reply-panel';
      host.dataset.replyPreview='1';
      const hint=esc(t('play.previewHint'));
      host.innerHTML=`<div class="reply-grid" role="group" aria-label="${hint}">${options.map((text,i)=>
        `<button type="button" class="vn-choice vn-choice-${i}" data-preview-choice aria-keyshortcuts="Alt+${i+1}" title="${hint}"><span class="reply-number" aria-hidden="true">${i+1}</span><span>${actionHtml(text,esc)}</span></button>`).join('')}</div>
        <div class="reply-tools"><small title="${hint}">${esc(t('play.previewDraft'))}</small></div>`;
      host.querySelectorAll('[data-preview-choice]').forEach((button,i)=>{
        button.onclick=()=>{
          if(settled||!host.isConnected||!isCurrent()||input!==readInput())return;
          if(input.value.trim()&&input.value!==selected){
            notify(t('play.replyDraft'));input.focus();return;
          }
          input.value=selected=options[i];
          input.dispatchEvent(new Event('input',{bubbles:true}));
          input.focus();input.setSelectionRange(selected.length,selected.length);
        };
      });
      input.form.before(host);
      resize();ready();
    });
  }
  function finish(result){
    settled=true;
    host?.remove();
    if(!selected)return;
    const input=readInput();
    // A rewritten or interrupted reply invalidates only an untouched
    // suggestion. Preserve any changes the player made while waiting.
    const keep=confirmedDraft(result,{conversation,actor,reply})&&!result.scene_state?.blocked?.includes(selected);
    if(input?.value===selected){
      if(keep)input.dataset.offered=selected;
      else input.value='';
    }
    return keep?null:selected;
  }
  return {offer,finish};
}
