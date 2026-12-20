import {renderActivitiesEditor,renderOccasionalVisitsEditor} from './activities-editor.js';
import {openPictureOrder} from './picture-order.js';
import {openAssetGeneration} from './asset-generation.js';
import {sortNames} from './name-picker.js';
import {renderFactProposals} from './fact-proposals.js';
import {renderStoryThreads} from './story-threads-ui.js';
// "Élő világ" screen: world-engine switch and cost cap, what happened while away,
// serious events to accept/refuse, messages to Palor, place links and relationship levels.
import {t} from './i18n.js';

export function installWorldEngineUI({$,$$,esc,api,toast,heading,openPlay=()=>{},openProfile=()=>{}}){
  let levelsOpen=false,worldTab='today',selectedPlaceCharacter=null,onlyMissing=true;const tabs=['today','readiness','where','schedule','threads','activities','hidden','places','relations','settings'];let scheduleWho=null;
  const missing=c=>[!c.figures,!c.has_home,!c.places,!c.references].filter(Boolean).length;
  const usd=v=>Number(v||0).toFixed(v<0.1?4:2);
  // The last world round, step by step (2026-11-13): finished, still running, or stopped half-way
  // and why. A round that did not finish stays due and runs again at the next check.
  const roundLine=r=>{
    if(!r)return '';const when=new Date(r.started_at).toLocaleString('hu-HU');
    const step=t('we.roundStep.'+r.step),agents=`${r.agents_done||0}/${r.agents_total||0}`;
    const text=r.step==='done'?t('we.roundDone',{when,events:r.events??0,agents}):r.error?t('we.roundStopped',{when,step,agents,message:r.error.message}):t('we.roundRunning',{when,step,agents});
    return `<p class="we-round${r.error?' we-round-bad':''}">${esc(text)}${r.truncated?` <em>${esc(t('we.roundTruncated',{count:r.salvaged??0}))}</em>`:''}</p>`;
  };
  const roleOptions=sel=>['home','work','routine','other'].map(r=>`<option value="${r}"${r===sel?' selected':''}>${t('we.role.'+r)}</option>`).join('');
  const eventCard=(e,actions='')=>`<article class="we-event we-${e.kind}"><div class="we-event-head"><b>${esc(e.title)}</b><small>${esc(e.world_day)}${e.slot?' '+esc(e.slot):''} · ${t('we.kind.'+e.kind)}${e.location?' · '+esc(e.location):''}</small></div><p>${esc(e.summary)}</p><small class="we-people">${e.characters.map(c=>esc(c.name)).join(', ')}</small>${e.level_changes.length?`<small class="we-levels">${e.level_changes.map(l=>esc(t('we.levelChange',{source:l.source_name,target:l.target_name,delta:(l.delta>0?'+':'')+l.delta}))).join(' · ')}</small>`:''}${actions}</article>`;

  async function render(root){
    const s=await api('/api/world-engine');const [ready,ins,gen,social]=await Promise.all([worldTab==='readiness'?api('/api/play/readiness').catch(()=>null):null,worldTab==='readiness'?api('/api/play/inserts').catch(()=>({inserts:[]})):{inserts:[]},worldTab==='readiness'?api('/api/play/generation').catch(()=>null):null,worldTab==='relations'?api('/api/world-engine/social').catch(()=>null):null]);
    const st=s.settings;
    // Owner only: what the characters think of people, and who heard what from whom.
    const socialHtml=social?`<section class="we-section" data-we-section="relations"><h2>${t('we.socialTitle')}</h2><p class="muted">${t('we.socialLead')}</p>
      <h3>Önálló magánélet</h3><p class="muted">Alkotói nézet. Páronként a legutóbbi fejlemény látható. Palor ezeket nem tudja automatikusan.</p>
      ${(social.private_life||[]).map(p=>`<details class="we-log"><summary>${esc(p.day)} · ${esc(p.title)} · ${esc(p.summary)}</summary><p>Korábbi és mostani együttlétek száma ebben a szimulációban: ${Number(p.count)||0}</p>${(p.timeline||[]).map(e=>'<p><b>'+esc(e.day)+'</b> '+(e.location?esc(e.location)+' · ':'')+esc(e.summary)+'</p><ul>'+e.memories.map(m=>'<li><b>'+esc(m.name||'')+'</b> · '+esc(m.text)+'</li>').join('')+'</ul>').join('')}</details>`).join('')||'<p>Még nincs közös történet.</p>'}
      ${social.dimensions?.length?`<h3>${t('we.npcDimensions')}</h3>${social.dimensions.map(p=>`<details class="we-log"><summary>${esc(p.source_name)} → ${esc(p.target_name)}</summary><p>${Object.entries(p.scores).map(([key,value])=>`${esc(social.dimension_labels[key])}: ${value>0?'+':''}${esc(value)}`).join(' · ')}</p>${p.evidence.map(e=>`<p><small>${esc(new Date(e.created_at).toLocaleDateString('hu-HU'))}</small> ${esc(e.quote)}</p>`).join('')}</details>`).join('')}`:''}
      ${social.beliefs.length?`<table class="we-table"><tbody>${social.beliefs.map(b=>`<tr><td><b>${esc(b.character_name)}</b> → ${esc(b.about_name)}</td><td>${esc(b.text)}</td><td class="muted">${esc(b.world_day)} · ${t('we.socialMemories',{count:b.memory_count})}</td></tr>`).join('')}</tbody></table>`:`<p class="muted">${t('we.socialNoBeliefs')}</p>`}
      ${social.told.length?`<details class="we-log"><summary>${t('we.socialTold',{count:social.told.length})}</summary><table class="we-table"><tbody>${social.told.map(k=>`<tr><td>${esc(k.world_day)}</td><td>${esc(k.via_name)} → ${esc(k.character_name)}</td><td>${esc(k.title)}</td></tr>`).join('')}</tbody></table></details>`:''}
      ${social.leaks?.length?`<details class="we-log"><summary>${t('we.socialLeaks',{count:social.leaks.length})}</summary><table class="we-table"><tbody>${social.leaks.map(l=>`<tr><td>${esc(l.world_day)}</td><td>${esc(l.teller_name)} → ${esc(l.listener_name)}</td><td>${esc(l.title)} <span class="muted">(${esc(l.event_day)})</span></td><td class="muted">${t(l.revealed_at?'we.leakRevealed':'we.leakHidden')}</td></tr>`).join('')}</tbody></table></details>`:''}
    </section>`:'';
    // Grok picture pipeline: what is missing, and jobs (refused ones can be offered again by the owner).
    const targetLabel=n=>t('we.gen.'+n.target)+(n.expression?' · '+n.expression:'')+(n.time_of_day?' · '+n.time_of_day:'');
    const genHtml=gen?`<section class="we-section"><h2>${t('we.genTitle')}</h2><p class="muted">${t('we.genLead')}</p>
        <p>${t('we.genCounts',{needs:gen.total,done:gen.counts.done||0,refused:gen.counts.refused||0,open:gen.counts.open||0})}</p>
        <div class="we-row"><button class="subtle" id="gen-task">📋 ${t('we.genCopyTask')}</button><button class="subtle" id="gen-find">🔎 ${t('we.genFind')}</button></div><div id="gen-candidates"></div>
        ${gen.needs.length?`<details class="we-log"><summary>${t('we.genNeeds')}</summary><table class="we-table"><tbody>${gen.needs.slice(0,15).map(n=>`<tr><td>${esc(targetLabel(n))}</td><td>${esc(n.name||'')}</td><td class="muted">${esc(n.why)}${n.reference_policy==='text_only'?' · '+esc(t('we.genTextOnly')):''}</td></tr>`).join('')}</tbody></table></details>`:''}
        ${gen.jobs.filter(j=>['refused','failed'].includes(j.status)).length?`<details class="we-log" open><summary>${t('we.genRefused')}</summary><table class="we-table"><tbody>${gen.jobs.filter(j=>['refused','failed'].includes(j.status)).map(j=>`<tr><td>${esc(t('we.gen.'+j.target))}</td><td>${esc(j.character||j.location||'')}</td><td class="muted">${esc(j.status)}${j.note?': '+esc(j.note):''}</td><td><button class="subtle" data-gen-clear="${esc(j.id)}">↺ ${t('we.genRetry')}</button></td></tr>`).join('')}</tbody></table></details>`:''}</section>`:'';
    // What the world still needs to feel alive, per character and for the places.
    const noRefs=ready?ready.cast.filter(c=>!c.references):[];
    const readyHtml=ready?`<section class="we-section"><h2>${t('we.readiness')}</h2>
        ${noRefs.length?`<p><b>${t('we.noRefsList',{count:noRefs.length})}</b> ${noRefs.map(c=>`<button class="vn-link" data-open-profile="${esc(c.id)}">${esc(c.name)}</button>`).join(', ')}</p>`:`<p class="muted">${t('we.allHaveRefs')}</p>`}
        <label class="play-check"><input type="checkbox" id="we-only-missing" ${onlyMissing?'checked':''}>${t('we.onlyMissing')}</label><div class="we-ready-grid">${sortNames(ready.cast).sort((a,b)=>missing(b)-missing(a)).filter(c=>!onlyMissing||missing(c)>0).map(c=>`<div class="we-ready"><button class="vn-link" data-open-profile="${esc(c.id)}">${esc(c.name)}</button>
          <span class="${c.figures?'ok':'todo'}">${c.figures?'✓':c.stand_in?'◐':'○'} ${c.figures||!c.stand_in?t('we.readyFigures',{count:c.figures}):t('we.readyStandIn')}</span>
          <button type="button" data-ready-place="${esc(c.id)}" class="${c.has_home?'ok':'todo'}">${c.has_home?'✓':'○'} ${c.has_home?t('we.readyHome'):t('we.readyNoHome')}</button>
          <button type="button" data-ready-place="${esc(c.id)}" class="${c.places?'ok':'todo'}">${c.places?'✓':'○'} ${t('we.readyPlaces',{count:c.places})}</button>
          <span class="${c.photos?'ok':'todo'}">${c.photos?'✓':'○'} ${t('we.readyPhotos',{count:c.photos})}</span>
          <button type="button" data-ready-reference="${esc(c.id)}" class="${c.references?'ok':'todo'}">${c.references?'✓':'○'} ${c.references?t('we.readyRefs',{count:c.references,faces:c.reference_faces,bodies:c.reference_bodies}):t('we.readyNoRefs')}</button>
          <button type="button" data-figure-order="${esc(c.id)}">${t('picture.figure')}</button>${c.figures?`<button type="button" data-figure-order="${esc(c.id)}" data-outfit="nude">${t('picture.nudeFigure')}</button><button type="button" data-figure-order="${esc(c.id)}" data-outfit="nude" data-expression="kezben">${t('picture.nudeHandPose')}</button>`:''}<button class="subtle" data-figure-prompt="${esc(c.id)}">📋 ${t('we.figurePrompt')}</button></div>`).join('')}</div>
        ${ready.next_profiles?.length?`<p><b>${t('we.nextProfiles')}</b> ${ready.next_profiles.map(c=>`<button class="vn-link" data-open-profile="${esc(c.id)}">${esc(c.name)}</button> <small class="muted">(${c.photos})</small>`).join(', ')}</p>`:''}<div id="we-prompt"></div>${ins.inserts.length?`<details class="we-log"><summary>${t('we.inserts')}</summary><table class="we-table"><tbody>${ins.inserts.map(i=>`<tr><td>${esc(new Date(i.created_at).toLocaleString('hu-HU'))}</td><td>${esc(i.character||'')}</td><td>${esc(i.source)}</td><td class="muted">${esc(i.relative_path.split(/[\\/]/).slice(-2).join(' / '))}</td></tr>`).join('')}</tbody></table></details>`:''}
        <p class="muted">${t('we.readyCast',{cast:ready.cast.length,total:ready.characters_total})}</p>
        ${ready.cast.some(c=>!c.figures)?`<div class="we-row"><button class="subtle" id="we-missing-figures">📋 ${t('we.copyMissingFigures',{count:ready.cast.filter(c=>!c.figures).length})}</button></div>`:''}
        <p>${t('we.readyBackgrounds',{done:ready.places_with_background,total:ready.places_on_map})}${ready.missing_backgrounds.length?` <details class="we-missing"><summary>${t('we.readyMissing',{count:ready.missing_backgrounds.length})}</summary><p class="muted">${t('we.bgPromptLead')}</p><div class="we-chips">${ready.missing_backgrounds.map(b=>`<button class="we-chip" data-bg-prompt="${esc(b.location_id)}" title="${esc(t('we.bgPromptCopy'))}">📋 ${esc(b.name)}</button>`).join('')}</div></details>`:''}</p></section>`:'';
    const statusLines=[s.provider?t('we.provider',{model:s.provider.model}):t('we.noProvider'),t('we.spent',{spent:usd(s.spent_today_usd),cap:usd(st.daily_cap_usd)}),t('we.estimate',{value:usd(s.estimate_per_day_usd)}),...(s.uncertain_today_usd>0?[t('we.uncertain',{value:usd(s.uncertain_today_usd)})]:[]),t('we.lastDay',{day:st.last_day?st.last_day+' '+(st.last_slot||''):t('we.never')}),...(st.paused_at?[t('we.pausedSince',{at:new Date(st.paused_at).toLocaleString('hu-HU')})]:[]),...(st.enabled&&st.resumed?[t('we.resumedFrom',{day:st.resumed.from_day})]:[]),...(st.last_error?[t('we.lastError',{message:st.last_error.message})]:[])];
    // Media director test bench: what Play would show for these people, here, in this mood.
    const labHtml=worldTab==='relations'?`<section class="we-section"><details id="ml-box"><summary><b>${t('ml.title')}</b></summary><p class="muted">${t('ml.lead')}</p>
      <form id="ml-form" class="ml-form"><label>${t('ml.panel')}<select name="panel">${['journal','scene','phone','portrait','memory'].map(p=>`<option value="${p}">${t('ml.panel.'+p)}</option>`).join('')}</select></label>
        <label>${t('ml.mood')}<select name="mood">${['everyday','flirt','intimate'].map(m=>`<option value="${m}">${t('ml.mood.'+m)}</option>`).join('')}</select></label>
        <label class="ml-wide">${t('ml.characters')}<select name="characters" multiple size="6"></select></label>
        <label>${t('ml.place')}<select name="location"><option value="">${t('ml.anywhere')}</option></select></label>
        <label>${t('ml.progress')}<select name="progress"><option value="">—</option><option value="0">${t('ml.progress.start')}</option><option value="1">${t('ml.progress.late')}</option></select></label>
        <label>${t('ml.daypart')}<select name="daypart"><option value="">—</option><option value="day">${t('ml.daypart.day')}</option><option value="night">${t('ml.daypart.night')}</option></select></label>
        <label class="ml-wide">${t('ml.context')}<input name="context" maxlength="300" placeholder="${esc(t('ml.contextHint'))}"></label>
        <button class="primary">${t('ml.run')}</button></form><div id="ml-result"></div></details></section>`:'';
    root.innerHTML=heading(t('world.kicker'),t('world.title'),t('world.lead'),`<button id="we-play" class="primary">▶ ${t('we.openPlay')}</button>`)+`<nav class="tabs we-tabs">${tabs.map(tab=>`<button type="button" data-world-tab="${tab}" class="${worldTab===tab?'active':''}">${t('we.tab.'+tab)}</button>`).join('')}</nav>`+readyHtml+genHtml+labHtml+
      `<section class="we-section we-today" data-we-section="today"><div><b>${t('we.todayTitle')}</b> ${t('we.todayLine',{events:s.today.events,messages:s.today.messages})}</div><p>${t('we.spent',{spent:usd(s.spent_today_usd),cap:usd(st.daily_cap_usd)})}</p>
        <div class="we-bar" title="${esc(t('we.spent',{spent:usd(s.spent_today_usd),cap:usd(st.daily_cap_usd)}))}"><span id="we-bar-fill" data-pct="${Math.min(100,Math.round(100*s.spent_today_usd/Math.max(st.daily_cap_usd,0.0001)))}"></span></div>
        <small class="muted">${s.due.length?t('we.dueNow',{list:s.due.map(d=>d.day+' '+d.slot).join(', ')}):t('we.nextSlot',{slot:s.next_slot})}</small>
        <button class="subtle" id="we-export">⬇ ${t('we.export')}</button></section>
      <section class="we-section" data-we-section="status"><h2>${t('we.status')}</h2><div ${worldTab==='today'?'hidden':''}>
        <label class="we-toggle"><input type="checkbox" id="we-enabled"${st.enabled?' checked':''}> ${t('we.enabled')}</label>
        <label class="we-toggle"><input type="checkbox" id="we-while-playing"${st.while_playing?' checked':''}${st.enabled?' disabled':''}> ${t('we.whilePlaying')}</label>
        <p class="muted">${t(st.enabled?'we.whilePlayingOverridden':s.playing&&st.while_playing?'we.whilePlayingNow':'we.whilePlayingLead')}</p>
        <div class="we-row"><label>${t('we.cap')} <input id="we-cap" type="number" min="0" max="20" step="0.1" value="${esc(st.daily_cap_usd)}"></label><button id="we-save-cap" class="subtle">${t('we.saveCap')}</button></div>
        <label>${t('we.everydayProvider')} <select id="we-everyday-provider"><option value="xai">Grok</option><option value="openai"${st.everyday_provider==='openai'?' selected':''}>OpenAI · GPT-5.4 mini</option></select></label>
        ${s.models?.length?`<div class="we-row"><label>${t('we.model')} <select id="we-model">${s.models.map(m=>`<option value="${esc(m.id)}"${st.model===m.id?' selected':''}>${esc(m.label)} · ${esc(t('we.modelPrice',{input:m.prices.input,output:m.prices.output}))}</option>`).join('')}</select></label></div><p class="muted">${t('we.modelHint')}</p>`:''}
        <label>${t('we.backgroundProvider')}<select id="we-world-provider"><option value="xai">Grok</option><option value="ollama">${t('we.ollama')}</option></select></label><p class="muted">${t('we.ollamaHelp')}</p>${st.world_provider==='ollama'?`<p>${st.world_provider_status?esc(st.world_provider_status.model):t('we.localUnavailable')}</p>`:''}
        ${s.models?.length?`<div class="we-row"><label>${t('we.worldModel')} <select id="we-world-model">${s.models.map(m=>`<option value="${esc(m.id)}"${st.world_model===m.id?' selected':''}>${esc(m.label)} · ${esc(t('we.modelPrice',{input:m.prices.input,output:m.prices.output}))}</option>`).join('')}</select></label></div><p class="muted">${t('we.worldModelHint')}</p>`:''}
        </div>${roundLine(s.round)}
        <div class="we-row" ${worldTab==='today'?'hidden':''}><label>${t('we.tempo')} <select id="we-tempo">${['calm','normal','lively'].map(x=>`<option value="${x}"${st.tempo===x?' selected':''}>${t('we.tempo.'+x)}</option>`).join('')}</select></label></div>
        <details ${worldTab==='settings'?'open':''}><summary>${t('we.costAndStatus')}</summary><ul class="we-status">${statusLines.map(l=>`<li>${esc(l)}</li>`).join('')}</ul></details>
        ${s.usage_history?.length?`<details class="we-log"><summary>${t('we.costHistory')}</summary><table class="we-table"><tbody>${s.usage_history.map(u=>`<tr><td>${esc(u.day)}</td><td>${u.calls} ${t('we.calls')}</td><td>$${Number(u.cost_usd).toFixed(4)}</td><td>${u.input_tokens>0?t('we.cachedShare',{percent:Math.round(100*(u.cached_tokens||0)/u.input_tokens)}):''}</td></tr>`).join('')}</tbody></table></details>`:''}
        ${s.runs?.length?`<details class="we-log"><summary>${t('we.runLog')}</summary><table class="we-table"><tbody>${s.runs.map(r=>`<tr><td>${esc(r.world_day)} ${esc(r.slot||'')}</td><td>${t('we.runLine',{events:r.events,messages:r.messages,dropped:r.dropped})}</td><td>$${Number(r.cost_usd).toFixed(4)}</td></tr>`).join('')}</tbody></table></details>`:''}
        <div class="we-row"><button id="we-run" class="primary"${st.enabled&&s.provider&&!s.running?'':' disabled'}>${t('we.run')}</button><button id="we-extra" class="subtle"${st.enabled&&s.provider&&!s.running?'':' disabled'}>${t('we.extra')}</button>${s.running?`<span>${t('we.running')}</span>`:''}</div></section>`+
      (s.proposed.length?`<section class="we-section" data-we-section="today"><details><summary>${t('we.proposed')} · ${s.proposed.length}</summary><p class="muted">${t('we.proposedLead')}</p>${s.proposed.map(e=>eventCard(e,`<div class="we-row"><button class="primary" data-we-accept="${e.id}">${t('we.accept')}</button><button class="subtle" data-we-refuse="${e.id}">${t('we.refuse')}</button></div>`)).join('')}</details></section>`:'')+
      `<section class="we-section" data-we-section="today"><h2>${t('we.away')}</h2>${s.unseen.length?[...new Set(s.unseen.map(e=>e.world_day))].map(d=>`<details class="we-log"><summary>${esc(d)} · ${s.unseen.filter(e=>e.world_day===d).length}</summary>`+s.unseen.filter(e=>e.world_day===d).map(e=>eventCard(e)).join('')+'</details>').join('')+`<button id="we-seen" class="subtle">${t('we.markSeen')}</button>`:`<p class="muted">${t('we.nothing')}</p>`}</section>`+
      `<section class="we-section" data-we-section="today"><details><summary>${t('we.messages')} · ${s.messages.length}</summary>${s.messages.length?s.messages.map(m=>`<article class="we-message"><b>${esc(m.from)}</b> <small>${esc(m.world_day)}</small><p>${esc(m.text)}</p></article>`).join(''):`<p class="muted">${t('we.noMessages')}</p>`}</details></section>`+
      `<section class="we-section" data-we-section="places"><h2>${t('we.places')}</h2><p class="muted">${t('we.placesLead')}</p><button id="we-suggest" class="subtle">${t('we.suggestPlaces')}</button>
        ${s.characters.length?s.characters.map(c=>`<details class="we-character" data-world-character="${esc(c.id)}" ${selectedPlaceCharacter===c.id?'open':''}><summary>${esc(c.name)}</summary><div class="we-chips">${c.places.length?c.places.map(p=>`<span class="we-chip">${esc(p.location_name)} <select class="we-role" aria-label="${esc(t('we.roleLabel'))}" data-we-role-of="${p.id}">${['home','work','routine','other'].map(r=>`<option value="${r}"${r===p.role?' selected':''}>${t('we.role.'+r)}</option>`).join('')}</select><button class="subtle" data-we-remove="${p.id}" aria-label="✕">✕</button></span>`).join(''):`<small class="muted">${t('we.noPlaces')}</small>`}</div>
          <div class="we-row"><select data-we-loc="${c.id}" aria-label="${esc(t('we.placeLabel'))}">${s.locations.map(l=>`<option value="${l.id}">${esc(l.name)}</option>`).join('')}</select><select data-we-role="${c.id}" aria-label="${esc(t('we.roleLabel'))}">${roleOptions('routine')}</select><button class="subtle" data-we-add="${c.id}">${t('we.addPlace')}</button></div></details>`).join(''):`<p class="muted">${t('we.noCast')}</p>`}</section>`+
      `<section class="we-section" data-we-section="schedule"><h2>${t('we.schedule')}</h2><p class="muted">${t('we.scheduleLead')}</p><div id="we-schedule"><p class="muted">${t('we.whereLoading')}</p></div></section>`+
      `<section class="we-section" data-we-section="activities"><h2>${t('visit.title')}</h2><div id="we-occasional-visits"><p class="muted">${t('we.whereLoading')}</p></div></section>`+
      `<section class="we-section" data-we-section="activities"><h2>${t('act.title')}</h2><div id="we-activities"></div></section>`+
      `<section class="we-section" data-we-section="threads"><h2>${t('st.heading')}</h2><p class="muted">${t('st.lead')}</p><div id="we-threads"><p class="muted">${t('we.whereLoading')}</p></div></section>`+
      `<section class="we-section" data-we-section="hidden"><h2>${t('we.hidden')}</h2><p class="muted">${t('we.hiddenLead')}</p><div id="we-hidden"><p class="muted">${t('we.whereLoading')}</p></div></section>`+
      `<section class="we-section" data-we-section="where"><h2>${t('we.where')}</h2><p class="muted">${t('we.whereLead')}</p><div id="we-where"><p class="muted">${t('we.whereLoading')}</p></div></section>`+
      socialHtml+`<section class="we-section" data-we-section="relations"><h2>${t('we.levels')}</h2><p class="muted">${t('we.levelsLead')}</p><div class="we-row"><button id="we-propose-levels" class="subtle"${s.provider?'':' disabled'}>${t('we.proposeLevels')}</button><button id="we-show-levels" class="subtle">${t('we.showLevels')}</button></div><div id="we-levels"></div></section>`;
    for(const section of root.querySelectorAll('[data-we-section]'))if(section.dataset.weSection!==worldTab&&!(section.dataset.weSection==='status'&&['today','settings'].includes(worldTab)))section.remove();
    for(const button of root.querySelectorAll('[data-world-tab]'))button.onclick=()=>{worldTab=button.dataset.worldTab;levelsOpen=false;render(root).catch(error=>toast(error.message,true));};
    bind(root,s);bindLab();
    if(worldTab==='where')await renderWhere(root);
    if(worldTab==='schedule')await renderSchedule();
    if(worldTab==='hidden')await renderHidden();
    if(worldTab==='threads')await renderThreads();
    if(worldTab==='activities')await Promise.all([
      renderActivitiesEditor($('#we-activities'),{api,esc,toast}),
      renderOccasionalVisitsEditor($('#we-occasional-visits'),{api,esc,toast})
    ]);
    if(levelsOpen&&worldTab==='relations')await renderLevels(s.level_labels);
  }
  // Who is where today, in each part of the day, and why (S1, 2026-11-21); gaps open the person's places.
  async function renderWhere(root){
    const box=$('#we-where');if(!box)return;const r=await api('/api/play/whereabouts?week=1');
    const gaps=r.gaps.length?`<div class="we-where-gaps"><b>${t('we.whereGaps',{count:r.gaps.length})}</b><ul>${r.gaps.map(g=>`<li><button class="vn-link" data-where-fix="${esc(g.id)}">${esc(g.name)}</button>: ${esc(g.text)}</li>`).join('')}</ul></div>`:`<p class="muted">${t('we.whereNoGaps')}</p>`;
    const names=r.slots[0]?.people||[];
    box.innerHTML=gaps+`<table class="we-table we-where"><thead><tr><th>${esc(r.day)} ${esc(r.weekday||'')}</th>${r.slots.map(s=>`<th${s.current?' class="we-now"':''}>${esc(s.label)}</th>`).join('')}</tr></thead><tbody>${names.map((p,i)=>`<tr><td>${esc(p.name)}</td>${r.slots.map(s=>{const x=s.people[i];return `<td${s.current?' class="we-now"':''}>${x.location?esc(x.location):'—'}${x.reason_label?`<br><small class="muted">${x.activity?esc(PRIV_ICON[x.privacy]||'')+' '+esc(x.activity)+' · ':''}${esc(x.reason_label)}</small>`:''}</td>`;}).join('')}</tr>`).join('')}</tbody></table>`;
    const week=r.routine_week;
    if(week?.people.length){
      const onSite=week.people.filter(p=>p.programs?.length).sort((a,b)=>a.name.localeCompare(b.name,'hu'));
      const periods=onSite.reduce((n,p)=>n+p.programs.length,0);
      const rows=week.people.sort((a,b)=>Number(b.detailed)-Number(a.detailed)).map(p=>`<tr>
        <td><button class="vn-link" data-where-fix="${esc(p.id)}">${esc(p.name)}</button></td>
        <td>${p.detailed?'Részletes':p.programs?.length?'Alkalmi':'Hiányos'}</td><td>${p.fixed}</td><td>${p.flexible}</td><td>${p.unknown}</td>
        <td>${p.candidates}</td><td>${p.links}</td><td>${esc(p.venues.join(', ')||'—')}</td></tr>`).join('');
      box.insertAdjacentHTML('afterbegin',`<details class="we-whisper"><summary><b>Vendégek heti beosztása</b> · ${esc(week.start)} – ${esc(week.end)}</summary>
        <p>A világkörön kívül ${week.detailed} szereplőnek van teljes heti beosztása. A többieknél csak a beírt időszakokkal számolunk.</p>
        ${onSite.length?`<details class="we-whisper"><summary><b>Helyszíni programok</b> · ${onSite.length} vendég · ${periods} időszak</summary>
          <p>Az alkalmi vendégek a megadott helyen maradnak. A saját programjukat megszakíthatja egy találkozó vagy beszélgetés. Csendes pihenőben nem kezdeményeznek.</p>
          <label>Vendég <select id="we-guest-programs">${onSite.map((p,i)=>`<option value="${i}">${esc(p.name)} (${p.programs.length})</option>`).join('')}</select></label>
          <div class="we-week-scroll" id="we-guest-days"></div></details>`:''}
        <p>Az első három időoszlop összesen 84 kétórás időszakot fed le. A hiányzó hely vagy program ismeretlen marad. A kitérőhöz még járható út és legalább húsz perc helyszíni idő kell.</p>
        <div class="we-week-scroll"><table class="we-table"><thead><tr><th>Szereplő</th><th>Beosztás</th><th>Kötött</th><th>Rugalmas</th><th>Ismeretlen</th>
        <th>Kitérőre vizsgálható</th><th>Helykapcsolatok</th><th>Ismert nyilvános célok</th></tr></thead><tbody>${rows}</tbody></table></div></details>`);
      const select=box.querySelector('#we-guest-programs'), days=box.querySelector('#we-guest-days');
      if(onSite.length && select && days){
        const stamp=ms=>new Date(ms).toLocaleTimeString('hu-HU',{hour:'2-digit',minute:'2-digit'});
        const renderDays=()=>{
          const person=onSite[Number(select.value)];
          days.innerHTML=`<table class="we-table"><thead><tr><th>Idő</th><th>Hely</th><th>Program</th></tr></thead>
            <tbody>${person.programs.map(p=>`<tr><td>${new Date(p.from).toLocaleDateString('hu-HU',{weekday:'short',month:'short',day:'numeric'})}
              <br>${stamp(p.from)}–${stamp(p.until)}</td><td>${esc(p.location)}</td><td>${esc(p.activity)}
              ${p.pause?'<small class="muted"> · Csendes pihenő</small>':''}
              ${p.requiresSetup?'<br><small>Csak akkor, ha már leült a hokedlire.</small>':''}</td></tr>`).join('')}</tbody></table>`;
        };
        select.onchange=renderDays;
        renderDays();
      }
    }
    const trace=r.initiative_check;
    if(trace){
      const entries=trace.checks.map(x=>{
        const picked=x.id===trace.actor;
        const result=picked?[x.decision,trace.targetName&&'→ '+trace.targetName,trace.answer].filter(Boolean).join(' · '):
          x.reason||'Másik szereplő kezdeményezett előbb.';
        const wish=x.wish?(x.wish+(x.scales?'':' · hiányzó indítékskálák')):'—';
        return `<tr><td>${esc(x.name||'—')}</td><td>${esc(wish)}</td><td>${esc(x.possible?.join(', ')||'—')}</td>
          <td>${picked?'<b>':''}${esc(result)}${picked?'</b>':''}</td></tr>`;
      });
      box.insertAdjacentHTML('afterbegin',`<details class="we-whisper"><summary><b>Ki miért kezdeményezett?</b> · ${esc(trace.place||'—')} · ${esc(trace.day)} ${esc(trace.slot)}</summary>
        <p>Legutóbbi döntés ${trace.trigger==='travel'?'érkezéskor':'várakozás után'}.</p>
        <table class="we-table"><thead><tr><th>Szereplő</th><th>Szándék</th><th>Lehetőségek</th><th>Eredmény</th></tr></thead><tbody>${entries.join('')}</tbody></table>
        ${trace.eventId?'<small class="muted">Eseményazonosító · '+esc(trace.eventId)+'</small>':''}</details>`);
    }
    // Whisper (2026-11-22): plant a thought in a character; it becomes his own thought.
    box.insertAdjacentHTML('beforeend',`<details class="we-whisper"><summary><b>${t('we.whisper')}</b></summary><p class="muted">${t('we.whisperLead')}</p>
      <div class="we-row"><select id="we-whisper-who" aria-label="${esc(t('we.whisperWho'))}">${names.map(p=>`<option value="${esc(p.id)}">${esc(p.name)}</option>`).join('')}</select>
      <input id="we-whisper-text" maxlength="400" placeholder="${esc(t('we.whisperPlaceholder'))}"><button id="we-whisper-send" class="primary">${t('we.whisperSend')}</button></div><div id="we-whisper-list"></div></details>`);
    const listWhispers=async()=>{const who=$('#we-whisper-who').value,r=await api('/api/play/characters/'+encodeURIComponent(who)+'/whispers');
      $('#we-whisper-list').innerHTML=r.whispers.length?`<ul>${r.whispers.map(x=>`<li>${esc(x.world_day)}: ${esc(x.text)} <button class="subtle" data-whisper-withdraw="${esc(x.id)}">${t('we.whisperWithdraw')}</button></li>`).join('')}</ul>`:`<p class="muted">${t('we.whisperNone')}</p>`;
      const listEl=$('#we-whisper-list');for(const b of listEl.querySelectorAll('[data-whisper-withdraw]'))b.onclick=wrap(async()=>{await api('/api/play/whispers/'+encodeURIComponent(b.dataset.whisperWithdraw)+'/withdraw',{});await listWhispers();});};
    $('#we-whisper-who').onchange=wrap(listWhispers);
    $('#we-whisper-send').onclick=wrap(async()=>{const text=$('#we-whisper-text').value.trim();if(!text)return;await api('/api/play/characters/'+encodeURIComponent($('#we-whisper-who').value)+'/whispers',{text});$('#we-whisper-text').value='';toast(t('we.whisperDone'));await listWhispers();});
    if(names.length)await listWhispers();
    for(const b of box.querySelectorAll('[data-where-fix]'))b.onclick=()=>{selectedPlaceCharacter=b.dataset.whereFix;worldTab='places';render(root).catch(error=>toast(error.message,true));};
  }
  // S2 (2026-11-22): week × day-part grid per character; proposal from his own routine text, owner accepts.
  const PRIV_ICON={public:'',private:'🔒',secret:'🤫'};
  async function renderSchedule(){
    const box=$('#we-schedule');if(!box)return;
    const {people}=await api('/api/play/schedules');if(!people.length){box.innerHTML=`<p class="muted">${t('we.scheduleNobody')}</p>`;return;}
    if(!people.some(p=>p.id===scheduleWho))scheduleWho=people[0].id;
    const r=await api('/api/play/schedules/'+encodeURIComponent(scheduleWho)+'?trips=1'),days=[1,2,3,4,5,6,0];
    const hours={...r.hours};
    const opts=sel=>`<option value="">—</option>`+r.places.map(p=>`<option value="${esc(p.id)}"${p.id===sel?' selected':''}>${esc(p.name)}</option>`).join('');
    const name=id=>r.places.find(p=>p.id===id)?.name||id;
    const timeLabel=m=>String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0');
    const tripTime=stamp=>new Date(stamp).toTimeString().slice(0,5);
    const life=r.travel,metric=key=>t('we.life.'+key);
    const inclinations={pace:['early','punctual','late'],overtime:['never','often'],transport:['foot','bike','bus','car'],budget:['limited','regular','comfortable']};
    const daily=life?.state?`<details class="we-life"><summary>${t('we.life',{day:life.day})}
      <small>${esc(life.weather.label)} · ${life.weather.temperature} °C · ${metric(life.pace)}</small></summary>
      <div class="we-life-grid">${['fatigue','sleepDebt','hunger','socialNeed','desire','stress','budget'].map(key=>
        `<div><b>${life.state[key]}</b>${metric(key)}<progress value="${life.state[key]}" max="100" aria-label="${esc(metric(key))}"></progress></div>`).join('')}</div>
      <p>${t('we.lifeCounts',life.state)}</p>
      ${life.habits.length?`<h3>${t('we.lifeHabits')}</h3><ul>${life.habits.map(x=>`<li>${esc(x.place||name(x.location_id))} · ${x.weekday==null?'':t('we.day.'+x.weekday)+' '}${esc(r.slots.find(s=>s.id===x.slot)?.label||'')} · ${t('we.lifeVisits',{count:x.visits})}</li>`).join('')}</ul>`:''}
      <div class="we-life-grid">${Object.entries(inclinations).map(([key,choices])=>`<label>${metric(key)}
        <select data-life="${key}">${['auto',...choices].map(x=>`<option value="${x}"${r.preferences?.[key]===x?' selected':''}>${metric(x)}</option>`).join('')}</select></label>`).join('')}</div>
      <p class="muted">${t('we.lifeHelp')}</p>
      </details>`:'';
    const travel=r.travel?.trips.length?`<details id="we-routine-trips"><summary>${t('we.tripDay',{day:r.travel.day,count:r.travel.trips.length})}</summary>
      <p class="muted">${t('we.tripHelp')}</p><table class="we-table">
      <thead><tr><th>${t('we.shortVisitWhen')}</th><th>${t('we.tripRoute')}</th><th>${t('we.tripStreet')}</th></tr></thead>
      <tbody>${r.travel.trips.map(x=>`<tr><th scope="row">${tripTime(x.start)}–${tripTime(x.end)}<br>
        <small>${t('we.tripMinutes',{count:Math.round((x.end-x.start)/60000)})}</small></th>
        <td>${esc(x.from)} → ${esc(x.to)}${x.offset?`<br><small>${t('we.lifeOffset',{why:t('we.shift.'+x.reason),offset:(x.offset>0?'+':'')+x.offset})}</small>`:''}</td>
        <td>${metric(x.mode)}<br><small>${esc(x.areas.join(' → ')||'—')}</small></td></tr>`).join('')}</tbody></table></details>`:'';
    const changes=(life?.changes||[]).filter(c=>['budget','afterWork','tired','rain'].includes(c.reason));
    const changed=changes.length?`<ul>${changes.map(c=>`<li>${tripTime(c.start)}–${tripTime(c.end)} · ${metric(c.reason==='budget'?'economy':c.reason)}</li>`).join('')}</ul>`:'';
    const visits=(r.windows||[]).slice().sort((a,b)=>a.start-b.start||a.end-b.end);
    const shortVisits=visits.length?`<details id="we-short-visits"><summary>${t('we.shortVisits',{count:visits.length})}</summary>
      <p class="muted">${t('we.shortVisitHelp')}</p><table class="we-table"><thead><tr>
      <th>${t('we.shortVisitWhen')}</th><th>${t('we.shortVisitPlace')}</th><th>${t('we.shortVisitAction')}</th>
      </tr></thead><tbody>${visits.map(v=>{
        const when=v.days?days.filter(d=>v.days.includes(d)).map(d=>t('we.day.'+d)):
          v.states.map(i=>t('we.shortVisitCycle',{day:i+1,name:r.cycle?.states[i]?.name||'—'}));
        return `<tr><th scope="row">${timeLabel(v.start)}–${timeLabel(v.end)}<br><small>${esc(when.join(', '))}</small></th>
          <td>${esc(name(v.from))} → ${esc(name(v.location_id))}</td>
          <td>${PRIV_ICON[v.privacy]||''} ${esc(v.activity)}</td></tr>`;
      }).join('')}</tbody></table></details>`:'';
    const cellText=c=>c?(c.proposed_place||name(c.location_id))+(c.activity?' – '+c.activity:'')+(c.privacy&&c.privacy!=='public'?' '+PRIV_ICON[c.privacy]:''):'—';
    const cellEdit=(key,c)=>`<select data-sch-cell="${esc(key)}">${opts(c?.location_id)}</select><input data-sch-act="${esc(key)}" maxlength="200" value="${esc(c?.activity||'')}" placeholder="${esc(t('we.scheduleActivity'))}"><select data-sch-priv="${esc(key)}" aria-label="${esc(t('we.schedulePrivacy'))}">${['public','private','secret'].map(v=>`<option value="${v}"${(c?.privacy||'public')===v?' selected':''}>${esc(t('we.privacy.'+v))}</option>`).join('')}</select>
      ${life?`<label class="we-flexible" title="${esc(t('we.lifeFlexibleHint'))}"><input type="checkbox" data-free${c?.flexible?' checked':''}> ${t('we.lifeFlexible')}</label>`:''}`;
    const prop=r.proposal?`<div class="we-where-gaps"><b>${t('we.scheduleProposal')}</b><ul>${Object.entries(r.proposal.grid).map(([k,v])=>{const [d,sl]=k.split('|');return `<li>${esc(t('we.day.'+d))} ${esc(r.slots.find(x=>x.id===sl)?.label||sl)}: ${esc(cellText(v))}${r.proposal.why?.[k]?` <span class="muted">(${esc(r.proposal.why[k])})</span>`:''}</li>`;}).join('')}</ul>
      <div class="we-row"><button id="we-sch-accept" class="primary">${t('we.scheduleAccept')}</button><button id="we-sch-reject" class="subtle">${t('we.scheduleReject')}</button></div></div>`:'';
    box.innerHTML=`<div class="we-row"><select id="we-sch-who" aria-label="${esc(t('we.whisperWho'))}">${people.map(p=>`<option value="${esc(p.id)}"${p.id===scheduleWho?' selected':''}>${esc(p.name)}</option>`).join('')}</select><button id="we-sch-accept-all" class="subtle">${t('we.scheduleAcceptAll')}</button></div>`
      +(r.flexible?`<p><b>${t('we.scheduleFlexible')}</b></p>`:'')
      +(r.routine?`<p><b>${t('we.scheduleRoutine')}</b> ${esc(r.routine)}</p>`:`<p class="muted">${t('we.scheduleNoRoutine')}</p>`)
      +(r.advisory?`<p class="muted">${t('we.schedulePalorAdvisory')}</p>`:'')
      +(r.hygiene?`<details><summary>${t('we.hygiene')}</summary><ul>
        <li>${esc(t('we.hygieneBath',{place:r.hygiene.bath_place||t('we.hygieneOffMap')}))}</li>
        <li>${esc(t('we.hygieneToilet',{place:r.hygiene.toilet_place||t('we.hygieneOffMap')}))}</li>
        ${r.hygiene.outdoor_place?`<li>${esc(t('we.hygieneOutdoor',{place:r.hygiene.outdoor_place}))}</li>`:''}
        ${r.hygiene.shift_place?`<li>${esc(t('we.hygieneShift',{place:r.hygiene.shift_place}))}</li>`:''}
        </ul>${r.hygiene.emergency_place?`<label><input type="checkbox" id="we-sch-emergency-shower"${r.hygiene.emergency.enabled?' checked':''}> ${esc(t('we.hygieneEmergency',{place:r.hygiene.emergency_place}))}</label>`:''}</details>`:'')
      +daily+travel+changed+shortVisits
      +(r.places.length?'':`<p class="muted">${t('we.scheduleNoPlaces')}</p>`)
      +`<table class="we-table"><thead><tr><th></th>${r.slots.map(x=>`<th>${esc(x.label)}</th>`).join('')}</tr></thead><tbody>${days.map(d=>`<tr><td>${esc(t('we.day.'+d))}</td>${r.slots.map(x=>`<td class="we-sch-cell">${cellEdit(d+'|'+x.id,r.grid[d+'|'+x.id])}</td>`).join('')}</tr>`).join('')}</tbody></table>`
      +`<details><summary>${t('we.scheduleHours')}</summary><p class="muted">${t('we.scheduleHoursHelp')}</p><label>${t('we.scheduleHoursDay')} <select id="we-sch-hour-day">${days.map(d=>`<option value="${d}">${esc(t('we.day.'+d))}</option>`).join('')}</select></label><div id="we-sch-hours"></div></details>`
      +(r.seasonal.length?`<p class="muted">${t('we.scheduleSeasonal',{count:r.seasonal.length})}</p>`:'')
      +`<div class="we-row"><button id="we-sch-save" class="primary">${t('we.scheduleSave')}</button><button id="we-sch-propose" class="subtle"${r.routine?'':' disabled'}>${t('we.schedulePropose')}</button>${r.has_previous?`<button id="we-sch-undo" class="subtle">${t('we.scheduleUndo')}</button>`:''}</div>`+prop;
    const base='/api/play/schedules/'+encodeURIComponent(scheduleWho);
    const hourBox=$('#we-sch-hours'),hourDay=$('#we-sch-hour-day');
    function readCells(container){
      const cells={};
      for(const sel of container.querySelectorAll('[data-sch-cell]'))if(sel.value){
        const k=sel.dataset.schCell,act=container.querySelector(`[data-sch-act="${CSS.escape(k)}"]`),priv=container.querySelector(`[data-sch-priv="${CSS.escape(k)}"]`);
        const proposed=sel.value==='off-map',free=sel.closest('td').querySelector('[data-free]')?.checked??(sel.dataset.flexible==='true');
        cells[k]={location_id:proposed?null:sel.value,activity:act?.value.trim()||'',privacy:priv?.value||'public',
          ...(proposed?{proposed_place:sel.selectedOptions[0].dataset.place,...(sel.selectedOptions[0].dataset.suggest==='false'?{suggest:false}:{})}:{}),...(free?{flexible:true}:{})};
      }
      return cells;
    }
    function keepHours(){
      for(const input of hourBox.querySelectorAll('[data-sch-cell]'))delete hours[input.dataset.schCell];
      Object.assign(hours,readCells(hourBox));
    }
    function drawHours(){
      const day=Number(hourDay.value);
      hourBox.innerHTML=`<table class="we-table"><tbody>${(r.hour_slots||[]).map(x=>{
        const key=day+'|'+x.id,weeklyDay=x.hour<6?(day+6)%7:day;
        const part=x.hour<6||x.hour>=22?'ejszaka':x.hour<12?'reggel':x.hour<18?'delutan':'este';
        const inherited=r.grid[weeklyDay+'|'+part];
        const cell=hours[key],editor=cellEdit(key,cell).replace('<select data-sch-cell',`<select data-flexible="${cell?.flexible===true}" data-sch-cell`)
          .replace('</select>',(cell?.proposed_place?`<option value="off-map" data-place="${esc(cell.proposed_place)}" data-suggest="${cell.suggest!==false}" selected>${esc(cell.proposed_place)}</option>`:'')+'</select>');
        return `<tr><th scope="row">${esc(x.label)}${inherited&&!cell?`<br><small class="muted">${esc(cellText(inherited))}</small>`:''}</th><td class="we-sch-cell">${editor}</td></tr>`;
      }).join('')}</tbody></table>`;
    }
    drawHours();hourDay.onchange=()=>{keepHours();drawHours();};
    $('#we-sch-who').onchange=wrap(async e=>{scheduleWho=e.target.value;await renderSchedule();});
    // Accept every pending proposal at once (2026-11-22); each person's previous schedule stays undoable.
    $('#we-sch-accept-all').onclick=wrap(async()=>{
      const pending=[];for(const p of people){const x=await api('/api/play/schedules/'+encodeURIComponent(p.id));if(x.proposal)pending.push({id:p.id,version:x.proposal.version});}
      if(!pending.length){toast(t('we.scheduleAcceptAllNone'));return;}
      if(!confirm(t('we.scheduleAcceptAllConfirm',{count:pending.length})))return;
      let ok=0,bad=0;for(const p of pending){try{await api('/api/play/schedules/'+encodeURIComponent(p.id)+'/proposal/accept',{expected_proposal:p.version});ok++;}catch{bad++;}}
      toast(t('we.scheduleAcceptAllDone',{ok,bad}),bad>0);await renderSchedule();});
    $('#we-sch-save').onclick=wrap(async()=>{
      keepHours();
      const emergency=$('#we-sch-emergency-shower');
      const preferences=Object.fromEntries([...box.querySelectorAll('[data-life]')].map(el=>[el.dataset.life,el.value]));
      const grid=readCells(box.querySelector('[data-sch-cell]').closest('table'));
      await api(base,{grid,hours,preferences,expected_version:r.version,...(emergency?{emergency_shower:emergency.checked}:{})});
      toast(t('play.saved'));await renderSchedule();
    });
    $('#we-sch-propose').onclick=wrap(async()=>{await api(base+'/propose',{});await renderSchedule();});
    if($('#we-sch-undo'))$('#we-sch-undo').onclick=wrap(async()=>{await api(base+'/undo',{});await renderSchedule();});
    if($('#we-sch-accept'))$('#we-sch-accept').onclick=wrap(async()=>{await api(base+'/proposal/accept',{expected_proposal:r.proposal.version});toast(t('play.saved'));await renderSchedule();});
    if($('#we-sch-reject'))$('#we-sch-reject').onclick=wrap(async()=>{await api(base+'/proposal/reject',{expected_proposal:r.proposal.version});await renderSchedule();});
  }
  // Story threads (3.4, T2, 2026-11-24): the cast list comes from the same whereabouts read as hidden events.
  async function renderThreads(){
    const box=$('#we-threads');if(!box)return;
    const wh=await api('/api/play/whereabouts'),pid=wh.palor_id||null;
    const people=sortNames((wh.slots[0]?.people||[]).filter(p=>p.id!==pid&&p.name!=='Palor'));
    await renderStoryThreads(box,{api,esc,toast,wrap,people});
  }
  // N1 (2026-11-22): hidden events – owner writes a brief and the conditions; drafts open only once approved.
  async function renderHidden(){
    const box=$('#we-hidden');if(!box)return;
    const [{events},wh]=await Promise.all([api('/api/play/hidden-events'),api('/api/play/whereabouts')]),people=wh.slots[0]?.people||[];
    const who=ids=>ids.map(id=>people.find(p=>p.id===id)?.name||id).join(', ')||t('we.hiddenAnyone');
    box.innerHTML=(events.length?`<table class="we-table"><thead><tr><th>${t('we.hiddenTitle')}</th><th>${t('we.hiddenWho')}</th><th>${t('we.hiddenStatus')}</th><th></th></tr></thead><tbody>${events.map(e=>`<tr><td><b>${esc(e.title)}</b><br><small class="muted">${esc(e.brief)}</small><br><code>${esc(JSON.stringify(e.condition))}</code></td><td>${esc(who(e.character_ids))}</td>
      <td>${esc(t('we.hiddenStatus.'+e.status))}${e.revealed?`<br><small>${esc(t('we.hiddenOpened',{day:e.revealed.world_day,slot:e.revealed.slot}))}</small>`:''}</td>
      <td>${e.status!=='approved'?`<button class="subtle" data-he="${esc(e.id)}" data-he-act="approve">${t('we.hiddenApprove')}</button>`:''}${e.status!=='archived'?`<button class="subtle" data-he="${esc(e.id)}" data-he-act="archive">${t('we.hiddenArchive')}</button>`:''}</td></tr>`).join('')}</tbody></table>`:`<p class="muted">${t('we.hiddenNone')}</p>`)
      +`<details class="we-whisper"><summary><b>${t('we.hiddenNew')}</b></summary><form id="we-he-form" class="ml-form">
        <label class="ml-wide">${t('we.hiddenTitle')}<input name="title" maxlength="120" required></label>
        <label class="ml-wide">${t('we.hiddenBrief')}<textarea name="brief" maxlength="1200" rows="3" required placeholder="${esc(t('we.hiddenBriefHint'))}"></textarea></label>
        <label><input type="checkbox" name="private"> ${t('we.hiddenPrivate')}</label>
        <label class="ml-wide">${t('we.hiddenWho')}<select name="who" multiple size="5">${people.map(p=>`<option value="${esc(p.id)}">${esc(p.name)}</option>`).join('')}</select></label>
        <label class="ml-wide">${t('we.hiddenCondition')}<textarea name="condition" rows="3">{"day_gte":"${esc(wh.day)}"}</textarea></label>
        <small class="muted ml-wide">${t('we.hiddenConditionHelp')}</small>
        <label>${t('we.hiddenPriority')}<input name="priority" type="number" min="-10" max="10" value="0"></label>
        <button class="primary">${t('we.hiddenSave')}</button></form></details>`;
    await renderFactProposals(box,{api,esc,toast});
    const actions=box.querySelectorAll('[data-he]');
    for(const b of actions)b.onclick=wrap(async()=>{await api('/api/play/hidden-events/'+encodeURIComponent(b.dataset.he)+'/'+b.dataset.heAct,{});await renderHidden();});
    $('#we-he-form').onsubmit=wrap(async e=>{e.preventDefault();const f=e.target;let condition;try{condition=JSON.parse(f.condition.value);}catch{toast(t('we.hiddenBadJson'),true);return;}
      await api('/api/play/hidden-events',{title:f.title.value,brief:f.brief.value,private:f.elements.namedItem('private').checked,condition,character_ids:[...f.who.selectedOptions].map(o=>o.value),priority:Number(f.priority.value)||0});toast(t('play.saved'));await renderHidden();});
  }
  function bindLab(){
    const box=$('#ml-box');if(!box)return;let loaded=false;
    box.addEventListener('toggle',wrap(async()=>{if(!box.open||loaded)return;loaded=true;
      const [st,places]=await Promise.all([api('/api/state'),api('/api/quick-tag/locations?untagged=0&q=__none__')]);
      const form=$('#ml-form');
      form.characters.innerHTML=sortNames(st.characters).map(c=>`<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('');
      form.location.insertAdjacentHTML('beforeend',places.places.map(p=>`<option value="${esc(p.id)}">${esc(p.name)}</option>`).join(''));
    }));
    if($('#ml-form'))$('#ml-form').onsubmit=wrap(async e=>{e.preventDefault();const f=e.target,characters=[...f.characters.selectedOptions].map(o=>o.value);
      if(!characters.length){toast(t('ml.pickSomeone'),true);return;}
      const q=new URLSearchParams({panel:f.panel.value,mood:f.mood.value,characters:characters.join(','),location:f.location.value,context:f.context.value,progress:f.progress.value,daypart:f.daypart.value,limit:'8'});
      const r=await api('/api/play/media/pick?'+q);const out=$('#ml-result');
      out.innerHTML=`<p class="muted">${t('ml.summary',{total:r.total,level:t('ml.level.'+(r.max_level||'non_intimate'))})}</p>`+(r.items.length?`<div class="ml-grid">${r.items.map((m,i)=>`<article class="ml-card"><div class="ml-thumb${m.level!=='non_intimate'?' ml-blur':''}" data-ml-reveal>${m.kind==='video'?`<video src="/media/${encodeURIComponent(m.media_id)}" muted preload="metadata"></video>`:`<img src="/thumb/${encodeURIComponent(m.media_id)}" alt="" loading="lazy">`}<span class="ml-rank">${i+1}</span></div>
        <small><b>${t('ml.level.'+m.level)}</b> · ${t('ml.score',{score:m.score})}${m.kind==='video'?' · '+t('ml.video'):''}${m.complete?'':' · '+t('ml.partial')} · ${t('ml.confidence.'+m.confidence)}</small><small class="muted">${esc(m.reasons.join(' · '))}</small>
        <div class="we-row"><button class="subtle" data-ml-verdict="1" data-ml-media="${esc(m.media_id)}">👍 ${t('play.mediaFits')}</button><button class="subtle" data-ml-verdict="-1" data-ml-media="${esc(m.media_id)}" aria-label="${esc(t('play.mediaWrong'))}">👎</button></div>
        <label class="ml-level">${t('ml.setLevel')}<select data-ml-level="${esc(m.media_id)}"><option value="">—</option>${['non_intimate','shirtless','nudity','sexual_activity'].map(l=>`<option value="${l}">${t('ml.level.'+l)}</option>`).join('')}</select></label></article>`).join('')}</div>`:`<p>${t('ml.nothing')}</p>`);
      // The creator's own label beats the AI analysis (and the "unknown counts as intimate" rule).
      for(const s of out.querySelectorAll('[data-ml-level]'))s.onchange=wrap(async()=>{if(!s.value)return;await api('/api/play/content',{media_id:s.dataset.mlLevel,level:s.value});toast(t('ml.levelSaved'));});
      for(const th of out.querySelectorAll('[data-ml-reveal]'))th.onclick=()=>th.classList.remove('ml-blur');
      for(const b of out.querySelectorAll('[data-ml-verdict]'))b.onclick=wrap(async()=>{await api('/api/play/media/feedback',{media_id:b.dataset.mlMedia,panel:f.panel.value,characters,verdict:Number(b.dataset.mlVerdict)});toast(t('ml.saved'));if(b.dataset.mlVerdict==='-1')b.closest('.ml-card').remove();});
    });
  }
  async function renderLevels(labels){
    const {levels}=await api('/api/world-engine/levels');
    const options=v=>`<option value=""${v===null?' selected':''}>${t('we.noLevel')}</option>`+Object.entries(labels).sort((a,b)=>a[0]-b[0]).map(([k,l])=>`<option value="${k}"${String(v)===k?' selected':''}>${esc(l)}</option>`).join('');
    $('#we-levels').innerHTML=`<div class="we-row"><input id="we-level-q" type="search" aria-label="${esc(t('we.levelSearch'))}" placeholder="${esc(t('we.levelSearch'))}"></div><table class="we-table"><tbody>${levels.map(r=>`<tr><td>${esc(r.source_name)} → ${esc(r.target_name)}</td><td><select data-we-level="${r.source_id}|${r.target_id}">${options(r.level)}</select></td><td class="muted">${esc(r.note)}</td></tr>`).join('')}</tbody></table>`;
    $('#we-level-q').oninput=e=>{const q=e.target.value.toLocaleLowerCase('hu');for(const tr of $$('#we-levels tr'))tr.hidden=q&&!tr.textContent.toLocaleLowerCase('hu').includes(q);};
    for(const sel of $$('[data-we-level]'))sel.onchange=wrap(async()=>{if(sel.value==='')return;const [source_id,target_id]=sel.dataset.weLevel.split('|');await api('/api/world-engine/levels',{source_id,target_id,level:Number(sel.value)});});
  }
  const wrap=fn=>async e=>{try{await fn(e);}catch(err){toast(err.message,true);}};
  let refreshTimer=null;
  function bind(root,s){
    if($('#we-only-missing'))$('#we-only-missing').onchange=e=>{onlyMissing=e.target.checked;render(root).catch(error=>toast(error.message,true));};
    for(const button of $$('[data-ready-reference]'))button.onclick=()=>openProfile(button.dataset.readyReference,'canon');
    for(const button of $$('[data-ready-place]'))button.onclick=()=>{selectedPlaceCharacter=button.dataset.readyPlace;worldTab='places';render(root).then(()=>root.querySelector('[open][data-world-character]')?.scrollIntoView({block:'center'})).catch(error=>toast(error.message,true));};
    for(const button of $$('[data-figure-order]'))button.onclick=wrap(()=>openPictureOrder({target:{target:'figure',character_id:button.dataset.figureOrder,expression:button.dataset.expression||'alap',outfit:button.dataset.outfit||'dressed'},api}));
    const fill=$('#we-bar-fill');if(fill)fill.style.width=fill.dataset.pct+'%';
    for(const b of $$('[data-open-profile]'))b.onclick=()=>openProfile(b.dataset.openProfile);
    for(const sel of $$('[data-we-role-of]'))sel.onchange=wrap(async()=>{await api('/api/world-engine/places/'+sel.dataset.weRoleOf,{role:sel.value});toast(t('play.saved'));});
    if($('#we-export'))$('#we-export').onclick=wrap(async()=>{const r=await api('/api/play/export?view=creator');const a=document.createElement('a');a.href='data:text/markdown;charset=utf-8,'+encodeURIComponent(r.markdown);a.download=r.filename;a.click();});
    // While this page is open and the engine is on, it refreshes itself once a minute.
    clearInterval(refreshTimer);if(s.settings.enabled)refreshTimer=setInterval(()=>{if(!document.body.contains(root)||!root.querySelector('.we-tabs')){clearInterval(refreshTimer);return;}if(!document.hidden&&!root.contains(document.activeElement))render(root).catch(()=>{});},60_000);
    if($('#we-play'))$('#we-play').onclick=()=>openPlay();
    if($('#we-tempo'))$('#we-tempo').onchange=wrap(async e=>{await api('/api/world-engine/settings',{tempo:e.target.value});toast(t('play.saved'));});
    if($('#we-everyday-provider'))$('#we-everyday-provider').onchange=wrap(async e=>{await api('/api/world-engine/settings',{everyday_provider:e.target.value});await render(root);});
    if($('#we-model'))if($('#we-model'))$('#we-model').onchange=wrap(async e=>{await api('/api/world-engine/settings',{model:e.target.value});toast(t('we.modelSaved'));await again();});
    if($('#we-world-provider')){$('#we-world-provider').value=s.settings.world_provider||'xai';$('#we-world-provider').onchange=wrap(async e=>{await api('/api/world-engine/settings',{world_provider:e.target.value});await render(root);});}
    if($('#we-world-model'))if($('#we-world-model'))$('#we-world-model').onchange=wrap(async e=>{await api('/api/world-engine/settings',{world_model:e.target.value});toast(t('we.modelSaved'));await again();});
    // Figure prompt for Grok Imagine: base + expression follow-ups, with copy buttons.
    // One place background prompt (base + evening + night + where to save) to the clipboard.
    for(const b of $$('[data-bg-prompt]'))b.onclick=wrap(async()=>{const r=await api('/api/play/prompts?'+new URLSearchParams({location_id:b.dataset.bgPrompt}));
      await navigator.clipboard.writeText([r.background.base,r.background.evening,r.background.night,'Mentés: '+r.background.save_as].join('\n\n'));toast(t('we.copied'));});
    // Every character without a figure: one ChatGPT order (owner, 2026-11-15: ChatGPT makes the figures).
    if($('#we-missing-figures'))if($('#we-missing-figures'))$('#we-missing-figures').onclick=wrap(async()=>{const r=await api('/api/sprites/missing');
      const ready=r.characters.filter(c=>c.chatgpt_order),blocked=r.characters.filter(c=>!c.chatgpt_order);
      await navigator.clipboard.writeText([t('we.missingFiguresHead'),...ready.map(c=>`### ${c.name}\n\n${c.chatgpt_order}`),
        ...(blocked.length?[t('we.missingFiguresBlocked',{names:blocked.map(c=>c.name).join(', ')})]:[])].join('\n\n'));toast(t('we.copiedCount',{count:ready.length}));});
    for(const b of $$('[data-figure-prompt]'))b.onclick=wrap(async()=>{
      const p=await api('/api/sprites/prompt/'+b.dataset.figurePrompt);
      const promptBox=$('#we-prompt');if(!promptBox)return;
      promptBox.innerHTML=`<div class="we-prompt"><h3>${esc(t('we.figurePromptFor',{name:p.name}))}</h3>
        <p class="muted">${esc(p.reference_count?t('we.figureRefs',{count:p.reference_count}):t('we.figureNoRefs'))} ${esc(t('we.figureSaveTo',{folder:p.folder}))}</p>
        <p>Alsónemű: ${esc((p.missing?.underwear||[]).length)} hiányzó arckifejezés · Úszónadrág: ${esc((p.missing?.swimwear||[]).length)} hiányzó arckifejezés</p>
        ${p.chatgpt?`<label>${t('we.figureChatgpt')}<textarea readonly rows="10" id="we-prompt-chatgpt">${esc(p.chatgpt)}</textarea></label><button class="primary" data-copy="we-prompt-chatgpt">${t('we.copy')}</button>`:''}
        <details><summary>${t('we.figureManual')}</summary>
        <label>${t('we.figureBase')}<textarea readonly rows="9" id="we-prompt-base">${esc(p.base)}</textarea></label><button class="primary" data-copy="we-prompt-base">${t('we.copy')}</button>
        <label>${t('we.figureVariants')}<textarea readonly rows="7" id="we-prompt-variants">${esc(p.variants)}</textarea></label><button class="subtle" data-copy="we-prompt-variants">${t('we.copy')}</button></details>
        <p class="muted">${esc(p.howto)}</p></div>`;
      for(const c of $$('[data-copy]'))c.onclick=wrap(async()=>{await navigator.clipboard.writeText($('#'+c.dataset.copy).value);toast(t('we.copied'));});
      promptBox.scrollIntoView({behavior:'smooth',block:'start'});
    });
    const again=()=>render(root);
    if($('#we-enabled'))$('#we-enabled').onchange=wrap(async e=>{await api('/api/world-engine/settings',{enabled:e.target.checked});await again();});
    if($('#we-while-playing'))$('#we-while-playing').onchange=wrap(async e=>{await api('/api/world-engine/settings',{while_playing:e.target.checked});await again();});
    if($('#we-save-cap'))$('#we-save-cap').onclick=wrap(async()=>{await api('/api/world-engine/settings',{daily_cap_usd:Number($('#we-cap').value)});await again();});
    const run=extra=>wrap(async()=>{toast(t('we.running'));const r=await api('/api/world-engine/run',{extra});const sum=k=>r.days.reduce((n,d)=>n+(d[k]||0),0);toast(r.stopped?t('we.stopped',{message:r.stopped.message}):t('we.ran',{days:r.days.length,events:sum('events'),messages:sum('messages')}),!!r.stopped);await again();});
    if($('#we-run'))$('#we-run').onclick=run(false);if($('#we-extra'))$('#we-extra').onclick=run(true);
    for(const b of $$('[data-we-accept]'))b.onclick=wrap(async()=>{await api('/api/world-engine/events/'+b.dataset.weAccept,{accept:true});toast(t('we.accepted'));await again();});
    for(const b of $$('[data-we-refuse]'))b.onclick=wrap(async()=>{await api('/api/world-engine/events/'+b.dataset.weRefuse,{accept:false});toast(t('we.refused'));await again();});
    if($('#we-seen'))if($('#we-seen'))$('#we-seen').onclick=wrap(async()=>{await api('/api/world-engine/seen',{});await again();});
    if($('#we-suggest'))$('#we-suggest').onclick=wrap(async()=>{const r=await api('/api/world-engine/places/suggest',{});toast(t('we.suggested',{count:r.added}));await again();});
    for(const b of $$('[data-we-add]'))b.onclick=wrap(async()=>{const cid=b.dataset.weAdd;await api('/api/world-engine/places',{character_id:cid,location_id:$(`[data-we-loc="${cid}"]`).value,role:$(`[data-we-role="${cid}"]`).value});await again();});
    // A ready instruction for Grok: work through the next batch with the MCP picture tools.
    if($('#gen-task'))if($('#gen-task'))$('#gen-task').onclick=wrap(async()=>{const g=await api('/api/play/generation');
      const top=g.needs.slice(0,10).map((n,i)=>`${i+1}. ${t('we.gen.'+n.target)}${n.name?' – '+n.name:''}${n.expression?' ('+n.expression+')':''}${n.time_of_day?' ('+n.time_of_day+')':''}`).join('\n');
      await navigator.clipboard.writeText(t('we.genTaskText',{count:Math.min(10,g.needs.length)})+'\n\n'+top);toast(t('we.genCopied'));});
    // Credentialed pictures that could become approved references (approval stays in the profile editor).
    if($('#gen-find'))if($('#gen-find'))$('#gen-find').onclick=wrap(async()=>{const box=$('#gen-candidates');box.textContent=t('we.genSearching');
      const r=await api('/api/play/generation/candidates');
      box.innerHTML=r.characters.length?r.characters.map(c=>`<div class="we-cand"><button class="vn-link" data-open-profile="${esc(c.character_id)}">${esc(c.name)}</button> <small class="muted">${t('we.genCandCount',{count:c.count,approved:c.approved_references})}</small><div class="we-cand-row">${c.media_ids.map(id=>`<img src="/thumb/${encodeURIComponent(id)}" alt="" loading="lazy">`).join('')}</div></div>`).join(''):`<p class="muted">${t('we.genNoCandidates')}</p>`;
      for(const b of box.querySelectorAll('[data-open-profile]'))b.onclick=()=>openProfile(b.dataset.openProfile);});
    for(const b of $$('[data-gen-clear]'))b.onclick=wrap(async()=>{await api('/api/play/generation/jobs/'+b.dataset.genClear+'/clear',{});await again();});
    for(const b of $$('[data-we-remove]'))b.onclick=wrap(async()=>{await api('/api/world-engine/places/'+b.dataset.weRemove,null,'DELETE');await again();});
    if($('#we-propose-levels'))$('#we-propose-levels').onclick=wrap(async()=>{const r=await api('/api/world-engine/levels/propose',{});toast(t('we.levelsSet',{count:r.set}));levelsOpen=true;await again();});
    if($('#we-show-levels'))$('#we-show-levels').onclick=wrap(async()=>{levelsOpen=true;await renderLevels(s.level_labels);});
  }
  return {render};
}
