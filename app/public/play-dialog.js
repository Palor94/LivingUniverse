import {t} from './i18n.js';
import {projectArt} from './play-project-art.js';
import {showStoryPhoto} from './play-story-photo.js';

const agreementTopics={meet_again:['again','one_time'],discretion:['private','open']};

export function agreementsHTML(view,esc,{disabled=false}={}){
  if(!view)return '';
  const button=(action,topic,label,id='',value='')=>`<button type="button" data-agreement-action="${action}" data-agreement-topic="${topic}" data-agreement-id="${esc(id)}" data-agreement-value="${value}" ${disabled?'disabled':''}>${esc(label)}</button>`;
  const label=value=>t('play.agreement.value.'+value);
  const sections=Object.entries(agreementTopics).map(([topic,values])=>{
    const active=view.active.find(a=>a.topic===topic),pending=view.pending.find(a=>a.topic===topic);
    const state=active?`<p>${esc(t('play.agreement.active',{text:label(active.value)}))}</p>`:'';
    const proposal=pending?`<p>${esc(t(pending.actor==='palor'?'play.agreement.yours':'play.agreement.theirs',{text:label(pending.value)}))}</p>`:'';
    const options=pending?(pending.actor==='npc'?
      [button('accept',topic,t('play.agreement.accept'),pending.id),button('decline',topic,t('play.agreement.decline'),pending.id),
        ...values.filter(v=>v!==pending.value).map(v=>button('counter',topic,label(v),pending.id,v))]:[]):
      values.filter(v=>v!==active?.value).map(v=>button('propose',topic,label(v),'',v));
    if(active)options.push(button('end',topic,t('play.agreement.end'),active.id));
    return `<section><b>${esc(t('play.agreement.topic.'+topic))}</b>${state}${proposal}<div class="vn-quick">${options.join('')}</div></section>`;
  });
  return `<details class="vn-clothing" ${view.pending.some(a=>a.actor==='npc')?'open':''}><summary>${esc(t('play.agreement.title'))}</summary>${sections.join('')}</details>`;
}

export function bindAgreementActions(box,wrap,send){
  for(const button of box.querySelectorAll('[data-agreement-action]'))button.onclick=wrap(()=>{
    const {agreementAction:action,agreementTopic:topic,agreementId:id,agreementValue:value}=button.dataset;
    return send({action,topic,...(id?{id}:{}),...(value?{value}:{})});
  });
}

export function bindGrowingInput(input,{submit,lastLine=()=>'',view=window}){
  if(!input)return;
  const resize=()=>{const css=view.getComputedStyle(input),line=parseFloat(css.lineHeight)||22,padding=(parseFloat(css.paddingTop)||0)+(parseFloat(css.paddingBottom)||0)+2;input.style.height='auto';input.style.height=Math.min(input.scrollHeight,line*5+padding)+'px';input.style.overflowY=input.scrollHeight>line*5+padding?'auto':'hidden';};
  input.addEventListener('input',resize);
  input.onkeydown=e=>{
    if(e.isComposing||e.keyCode===229)return;
    if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();submit();}
    else if(e.key==='ArrowUp'&&!input.value&&!e.shiftKey&&!e.ctrlKey&&!e.metaKey&&!e.altKey){const text=lastLine();if(text){e.preventDefault();input.value=text;input.setSelectionRange(text.length,text.length);resize();}}
  };
  resize();return resize;
}

export function previousConversationHtml(detail,esc){
  if(!detail)return '';
  const talk=detail.talks?.[0],thread=detail.threads?.find(x=>x.status==='open'),appointment=detail.appointments?.find(x=>x.upcoming!==false&&!x.met_at&&!x.passed&&['accepted','invited'].includes(x.status));
  const lines=[talk?[talk.world_day,talk.title,talk.summary].filter(Boolean).join(' · '):'',thread?t('play.cardPromise',{text:thread.text}):'',appointment?t('play.cardAppointment',{day:appointment.world_day,slot:appointment.slot,place:appointment.place}):''].filter(Boolean);
  return lines.length?`<aside class="play-previous"><b>${t('play.previously')}</b>${lines.map(line=>`<p>${esc(line)}</p>`).join('')}</aside>`:'';
}

export function observationHTML(v,esc){
  const interval=x=>x.from&&x.until?esc(x.from)+'–'+esc(x.until):'';
  return `<div class="observe-heading"><span>${t('play.observeView')}</span><time>${esc(v.day)} · ${esc(v.time)}</time></div>
    ${v.place?`<strong>${esc(v.place)}</strong>`:''}
    ${v.source==='event'?`<small>${t('play.observeEvent')}</small>`:''}
    <p class="observe-action">${v.from?`<time>${interval(v)}</time> `:''}${esc(v.action)}</p>
    ${v.next.length?`<details><summary>${t('play.observeNext')}</summary>${v.next.map(x=>`<p><time>${interval(x)}</time> ${esc(x.text)}</p>`).join('')}</details>`:''}
    ${v.source==='chat'?`<small>${t('play.observeChat')}</small>`:''}
    <div class="observe-tools">${v.picture?`<button type="button" class="subtle" data-observe-picture title="${esc(t('play.observePreview'))}">${t(v.closeup?'play.observePortrait':'play.observePhoto')}</button>`:''}
    <button type="button" class="subtle" data-observe-refresh>${t('play.observeRefresh')}</button></div>
    <small>${t('play.observeHint')}</small><div data-observe-note role="status"></div>`;
}

// Both the card and the map use the same read-only projection. Refresh only
// while it is visible. No order, dialogue, travel or time step is ever polled.
export function observePerson(box,{esc,load,picture}){
  let latest=null,busy=false,timer;
  const schedule=()=>{clearTimeout(timer);if(box.isConnected)timer=setTimeout(refresh,20000);};
  box.classList.add('play-observation');
  box.innerHTML=`<p>${t('common.loading')}</p>`;
  box.onclick=async e=>{
    e.stopPropagation();
    if(busy)return;
    if(e.target.closest('[data-observe-refresh]'))return refresh(true);
    const b=e.target.closest('[data-observe-picture]');
    if(!b||!latest?.picture)return;
    const note=box.querySelector('[data-observe-note]');
    busy=b.disabled=true;clearTimeout(timer);note.textContent='';
    try{
      const saved=await picture(latest);
      if(saved?.selected?.media_id)note.textContent=t('play.observeDone');
    }catch(error){note.textContent=error.message;}
    finally{busy=b.disabled=false;schedule();}
  };
  async function refresh(force=false){
    if(!box.isConnected||busy)return;
    if(!force&&(document.hidden||!box.getClientRects().length))return schedule();
    busy=true;
    try{
      const data=await load();
      if(!box.isConnected)return;
      if(data.observation_id!==latest?.observation_id||force){
        const expanded=box.querySelector('details')?.open,focus=box.contains(document.activeElement);
        box.innerHTML=observationHTML(data,esc);
        if(expanded&&box.querySelector('details'))box.querySelector('details').open=true;
        if(focus)box.querySelector('[data-observe-refresh]').focus({preventScroll:true});
      }else box.querySelector('.observe-heading time').textContent=data.day+' · '+data.time;
      latest=data;
    }catch(error){
      latest=null;
      box.innerHTML=`<p role="alert">${esc(error.message)}</p><button type="button" data-observe-refresh>${t('api.retry')}</button>`;
    }finally{busy=false;if(latest)schedule();}
  }
  void refresh(true);
}

// The card can also be opened from the roster. A line is offered only for
// the current scene and must still belong to the same actor after reloading.
export function personalChoice(place,id,expected=null,text=null){
  const actor=place?.people?.find(p=>p.id===id);
  if(!actor||actor.can_talk===false||actor.posture==='sleep'||actor.street_walk||
    /(?:^|[^\p{L}])(?:alszik|alvás|szundít)(?!\p{L})/iu.test(actor.activity||''))return null;
  const offer=actor.personal_decision;
  if(!offer?.cue||!offer.lines?.length)return null;
  if(expected&&(offer.stage!==expected.stage||offer.cue!==expected.cue||!offer.lines.includes(text)||
      offer.story?.phase!==expected.story?.phase||offer.story?.key!==expected.story?.key||
      offer.story?.variant!==expected.story?.variant))return null;
  return actor;
}

export function personalCardHtml(person,esc,quick){
  const offer=person.personal_decision;
  if(!offer?.lines?.length)return '';
  const story=offer.story;
  const notice=story?`<div class="play-project-note">
    ${projectArt(story)}<div><strong>${esc(story.title)}</strong><p>${esc(story.detail)}</p></div>
    </div>`:'';
  return `<section class="play-personal-choice">
    ${notice}
    ${story?.detail===offer.cue?'':`<p><strong>${esc(person.name)}</strong> ${esc(offer.cue)}</p>`}
    <small>${t(quick?'play.personalQuick':'play.personalDraft')}</small>
    ${offer.lines.map((line,i)=>`<button type="button" data-personal-line="${i}">${esc(line)}</button>`).join('')}
  </section>`;
}

export function personalArrivalHtml(actor,esc){
  return `<section class="vn-arrival-gesture vn-personal-gesture">
    <p role="status">${projectArt(actor.personal_decision.story)}<b>${esc(actor.name)}</b>${actor.personal_decision.story&&actor.personal_decision.stage>1?'<br>':' '}${esc(actor.personal_decision.cue)}</p>
    <div><button type="button" data-personal-open>${t('play.personalRespond')}</button>
      <button type="button" data-personal-later>${t('play.personalLater')}</button></div></section>`;
}

export function openPersonCard({person,esc,portrait,load,observe,onTalk,onMessage,onAlbum,onActivity=null,onPersonal=null,quick=false,onError,canTalk=true,talkLabel=t('play.addressPerson')}){
  document.querySelector('.play-person-card')?.close();
  const focused=document.activeElement,box=document.createElement('dialog');box.className='play-person-card';box.setAttribute('aria-label',t('play.personCard',{name:person.name}));
  box.innerHTML=`<header>${portrait(person)}<h2>${esc(person.name)}</h2><button type="button" data-card-close aria-label="${esc(t('common.closeDialog'))}">✕</button></header>${person.activity?`<p class="play-person-activity">${esc(person.activity)}</p>`:''}<footer><button type="button" class="primary" data-card-talk ${canTalk?'':'disabled'}>${esc(talkLabel)}</button><button type="button" data-card-message>${t('play.cardMessage')}</button><button type="button" data-card-album>${t('play.cardAlbum')}</button>${onActivity?`<button type="button" data-card-activity>🎯 ${t('play.activity')}</button>`:''}</footer><details class="play-person-details"><summary>${t('play.cardDetails')}</summary><section data-card-details aria-live="polite"><p>${t('common.loading')}</p></section></details>`;
  const close=()=>box.close();
  let choseLine=false;
  if(!canTalk)box.querySelector('[data-card-talk]').title=t('play.finishCurrentFirst');
  if(canTalk&&onPersonal){
    box.querySelector('footer').insertAdjacentHTML('beforebegin',personalCardHtml(person,esc,quick));
    for(const button of box.querySelectorAll('[data-personal-line]'))button.onclick=()=>{
      if(choseLine)return;
      choseLine=true;
      const offer=person.personal_decision,line=offer.lines[Number(button.dataset.personalLine)];
      close();void onPersonal(offer,line);
    };
  }
  box.addEventListener('close',()=>{box.remove();if(!choseLine&&focused?.isConnected)focused.focus();},{once:true});
  for(const button of box.querySelectorAll('[data-card-close]'))button.onclick=close;
  for(const [selector,action] of [['[data-card-talk]',onTalk],['[data-card-message]',onMessage],['[data-card-album]',onAlbum],['[data-card-activity]',onActivity]]){const b=box.querySelector(selector);if(b&&action)b.onclick=()=>{close();void action();};}
  const details=box.querySelector('[data-card-details]');
  const refresh=async()=>{try{const data=await load();if(!box.isConnected)return;const p=data.person||{},label=value=>data.labels?.[value]||t('play.cardUnknown');
    details.innerHTML=`<p>${esc(t('play.cardTheirLevel',{label:label(p.their_level)}))}</p><p>${esc(t('play.cardPalorLevel',{label:label(p.palor_level)}))}</p>${previousConversationHtml(data,esc)}`;
  }catch(error){if(!box.isConnected)return;details.replaceChildren();const text=document.createElement('p'),retry=document.createElement('button');text.textContent=error.message;retry.type='button';retry.textContent=t('api.retry');retry.onclick=()=>{retry.disabled=true;void refresh();};details.append(text,retry);onError?.(error);}};
  document.body.appendChild(box);box.showModal();
  if(canTalk&&onPersonal)void showStoryPhoto(box,person);
  if(observe){
    box.querySelector('.play-person-activity')?.remove();
    const section=document.createElement('section');section.setAttribute('aria-label',t('play.observeNow'));
    box.querySelector('header').after(section);observe(section,person);
  }
  box.querySelector(canTalk?'[data-card-talk]':'[data-card-close]').focus();void refresh();return box;
}

// Owner 2026-12-01: *narrated actions* show as styled action text, never as raw asterisks. An
// unclosed one (a reply still typing, or a typo) runs to the end of the text.
export function actionHtml(text,esc){
  return esc(String(text??'')).replace(/\*([^*\n]{1,800})\*/g,'<em class="vn-act">$1</em>').replace(/\*([^*\n]{1,800})$/,'<em class="vn-act">$1</em>').replace(/\*/g,'');
}
