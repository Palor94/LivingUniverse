// Use the accepted turn's scene label when the coarse beat lags behind it.
// References to a planned, discussed or finished act do not establish the current scene.
const fold=text=>String(text||'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
export function sexActivityChange(label,beat,stopped=false,reply=''){
 const text=fold(label);
 if(stopped||beat==='after'||/\b(?:aftercare|afterglow|utogondoskodas|feloltozes|leallitas|megszakitas)\b|\b(?:szex|egyuttlet|aktus|szeretkezes)\s+(?:utan\w*|vege|veget er\w*|befejezese|megszakitasa)\b/.test(text))return false;
 if(beat==='talk'&&/^\s*\*(?:megallok|abbahagyom|leallunk)[.!]?\*\s*$/.test(fold(reply)))return false;
 if(beat==='sex')return true;
 if(!/\b(?:nem|nincs|nincsen|nelkul|elott\w*|utan\w*|majd|ha|stop|szunet|vege|pihenes|beszel\w*|tervez\w*|keres\w*|ajanl\w*|vagyakoz\w*|elokesz\w*|emlek\w*|abbahagy\w*)\b/.test(text)&&
    /\b(?:baszas|kuras|dugas|szeretkezes|behatolas|kozosules|kutyapoz(?:ban)?|szex|sex|penetration|intercourse)\b/.test(text))return true;
 // A completed or ongoing action in the speaker's own narration can start the scene
 // even when the model supplies a generic label. An invitation or plan cannot.
 for(const action of fold(reply).split(/[.!*\n]+/)){
  if(!/\?|\b(?:nem|ne|ha|majd|mintha|szeretne\w*)\b/.test(action)&&/^\s*(?:behatolok|szeretkezunk|kozosulunk|kozosulok|duglak|kurlak|baszlak|oralisan kenyeztetlek)\b/.test(action))return true;
 }
 return null;
}

// The last decisive accepted reply wins. A neutral turn carries the previous state.
export function sexSceneState(lines,label,movedAt){
 let latest=true;
 for(let i=lines.length-1;i>=0;i--){
  const line=lines[i];
  if(movedAt&&line.created_at<=movedAt)continue;
  if(line.speaker==='palor'||(!line.beat&&line.sex_active==null))continue;
  if(line.sex_active!=null)return Boolean(line.sex_active);
  const change=sexActivityChange(latest?label:null,line.beat,false,line.text);
  if(change!==null)return change;
  latest=false;
 }
 return null;
}

export function knownUpper(talk,id){
 const p=talk?.clothing?.people?.find(p=>p.id===id);if(!p)return null;
 return p.coverage?.whole_body==='bare'?'bare':['covered','bare'].includes(p.coverage?.upper_body)?p.coverage.upper_body:p.items?.some(i=>['top','under_top','outer','full_body'].includes(i.slot)&&i.state!=='removed')?'covered':null;
}
// The sprite depicts the visible outer layer. A tracked shirt coming off can
// switch rows even when the story has left underlying coverage unspecified.
export function upperForSprite(talk,id){
 const known=knownUpper(talk,id);
 if(known)return known;
 const person=talk?.clothing?.people?.find(p=>p.id===id);
 return person?.items?.some(i=>['top','full_body'].includes(i.slot)&&i.state==='removed')?'bare':null;
}
// Testhelyzet (2026-11-30): the tracked body position of a physical scene, with the owner's
// correction field. Shown above the clothing panel in an intimate scene, or once there is a state.
export function bodyPanelHTML(talk,t,esc){
 if(talk?.channel!=='in_person'||talk?.status!=='open')return '';
 const partner=talk.character,roles=talk.scene_roles;
 const pair=talk.mode!=='group'&&!talk.guests?.length&&partner?.id&&(talk.mode==='intimate'||roles);
 if(!talk.body&&talk.mode!=='intimate'&&!pair)return '';
 const summary=pair&&roles?' · '+esc(t('play.body.roles',{active:roles.active_name,passive:roles.passive_name})):'';
 const choice=(role,name,selected)=>`<button type="button" data-palor-role="${role}" aria-pressed="${selected}"${selected?' disabled':''}>${esc(name)}</button>`;
 const picker=pair?`<div class="vn-body-roles" role="group" aria-labelledby="vn-active-label"><b id="vn-active-label">${t('play.body.pickActive')}</b>
   ${choice('active','Palor',roles?.passive_id===partner.id)}${choice('passive',partner.name,roles?.active_id===partner.id)}</div>`:'';
 const b=talk.body||{};
 const people=(b.people||[]).map(p=>`<li><b>${esc(p.name)}</b>: ${esc(p.posture)}${p.where?' ('+esc(p.where)+')':''}${p.relative?', '+esc(p.relative):''}${p.legs?' · '+t('play.body.legs')+': '+esc(p.legs):''}${p.hands?' · '+t('play.body.hands')+': '+esc(p.hands):''}${[p.facing,p.distance,p.condition].filter(Boolean).map(x=>' · '+esc(x)).join('')}</li>`).join('');
 const acts=(b.acts||[]).map(a=>`<li>${esc(a)}</li>`).join('');
 return `<details class="vn-clothing vn-body"><summary>${t('play.body.title')}${b.position?' · '+esc(b.position):''}${summary}</summary>${picker}<p class="muted">${t('play.body.lead')}</p>${people||acts?`<ul>${people}${acts}</ul>`:talk.body_scene?`<p>${t('play.body.fromScene')} ${esc(talk.body_scene)}</p>`:`<p>${t('play.body.empty')}</p>`}${!b.owner&&b.changes?.length?`<details><summary>Az utolsó testhelyzet-frissítés alapja</summary><p>${b.changes.map(esc).join(' · ')}</p></details>`:''}${b.owner?`<p><b>${t('play.body.owner')}</b> ${esc(b.owner)}</p>`:''}<div class="vn-body-fix"><input id="vn-body-text" maxlength="400" autocomplete="off" aria-label="${esc(t('play.body.fix'))}" placeholder="${esc(t('play.body.placeholder'))}"><button type="button" id="vn-body-save">${t('play.body.save')}</button></div></details>`;
}

// Only the server knows which roles and actions have actually been established.
// In particular, initiative and pace say nothing about the active partner.
export function sceneStateHTML(talk,t,esc){
 const state=talk?.scene_state;
 if(!state||talk.channel!=='in_person'||talk.status!=='open')return '';
 const {cast=[],individual={},requests=[],actions=[]}=state,roles=talk.scene_roles;
 const unknown=t('play.sceneState.unknown'),names=new Map(cast.map(p=>[p.id,esc(p.name||unknown)]));
 const name=id=>names.get(id)||unknown;
 const editable=state.can_correct&&talk.mode!=='group'&&!talk.guests?.length&&names.size===2&&
   names.has(state.player_id)&&names.has(talk.character?.id);
 const phase=value=>['opening','building','near_peak','peak','resting','settled','left'].includes(value)?t('play.sceneState.phase.'+value):unknown;
 const status=value=>['open','accepted','declined','fulfilled','withdrawn'].includes(value)?t('play.sceneState.status.'+value):unknown;
 const pace=['slower','faster','continue','stop'].includes(state.pace)?t('play.sceneState.pace.'+state.pace):unknown;
 const people=cast.map(({id})=>{
   const role=roles?.active_id===id?t('play.sceneState.active'):roles?.passive_id===id?t('play.sceneState.passive'):
     talk.mode==='intimate'&&cast.length===2?t('play.sceneState.noRole'):'';
   const where=talk.body?.people?.find(p=>p.id===id)?.where||talk.room_move?.label;
   const undressing=talk.clothing?.people?.some(p=>p.id===id&&p.undressing===true);
   return `<div><b>${name(id)}</b>${role?' · '+role:''} · ${phase(individual[id]?.phase)}${where?' · '+esc(where):''}${undressing?' · vetkőzik':''}</div>`;
 }).join('');
 function picker(field,label){
   if(!editable)return `<div><b>${label}</b> ${name(state[field])}</div>`;
   const choice=(id,text)=>{
     const selected=(state[field]||'')===id;
     return `<button type="button" data-scene-field="${field}" data-person-id="${esc(id)}" aria-pressed="${selected}"${selected?' disabled':''}>${text}</button>`;
   };
   return `<div class="vn-body-roles" role="group" aria-labelledby="vn-${field}"><b id="vn-${field}">${label}</b>
     ${cast.map(({id})=>choice(id,name(id))).join('')}${choice('',t('play.sceneState.clear'))}</div>`;
 }
 const path=entry=>`<b>${name(entry.by)} → ${name(entry.to)}</b>`;
 const section=(title,rows)=>rows?.length?`<section><strong>${t('play.sceneState.'+title)}</strong><ul>${rows.map(s=>'<li>'+s+'</li>').join('')}</ul></section>`:'';
 const detail=[
   section('motives',state.motives?.map(s=>esc(s))),
   section('emotions',state.emotions?.map(s=>esc(s))),
   section('reactions',state.reactions?.map(s=>esc(s))),
   section('motion',state.motion?.map(m=>path(m)+' · '+[m.act,m.target,m.label].filter(Boolean).map(s=>esc(s)).join(' · '))),
   section('spatial',state.spatial?.map(p=>'<b>'+name(p.id)+'</b> · '+esc(p.text)))
 ].join('');
 const acts=actions.map(a=>`<li>${path(a)} · ${[a.act||unknown,a.with,a.target].filter(Boolean).map(esc).join(' · ')}${a.quote?' „'+esc(a.quote)+'”':''}</li>`).join('');
 const asks=requests.map(r=>`<li>${path(r)} · „${esc(r.text||unknown)}” <span>${status(r.status)}</span></li>`).join('');
 return `<details class="vn-clothing vn-scene-state"><summary>${t('play.sceneState.title')} · ${t('play.sceneState.pace')} · ${pace}</summary>
   <div class="vn-scene-people">${people||unknown}</div>
   <div class="vn-scene-grid">${picker('leader_id',t('play.sceneState.leader'))}${picker('tempo_id',t('play.sceneState.tempo'))}
     <section><strong>${t('play.sceneState.actions')}</strong>${acts?'<ul>'+acts+'</ul>':t('play.sceneState.noActions')}</section>
     <section><strong>${t('play.sceneState.requests')}</strong>${asks?'<ul>'+asks+'</ul>':t('play.sceneState.noRequests')}</section>
     ${detail}
   </div></details>`;
}

// A supplemental stream belongs to the unedited reply. Mark corrections as
// soon as the user clicks, including while the save request is still in flight.
const editedReplies=new WeakMap();
export function applySceneSupplement(talk,tail){
 if(talk?.status!=='open'||!tail?.reply_id||talk.id!==tail.conversation_id||
    talk.lines?.at(-1)?.id!==tail.reply_id||editedReplies.get(talk)===tail.reply_id||!Array.isArray(tail.choices))return false;
 talk.choices=tail.choices;
 talk.more_choices=tail.more_choices||[];
 for(const key of ['scene_state','scene_roles'])if(Object.hasOwn(tail,key))talk[key]=tail[key];
 return true;
}

// A correction belongs to the displayed exchange. A single-field correction
// must never submit a half-written pose or overwrite the next turn's buttons.
export function bindBodyCorrections(panel,{talk,api,wrap,current,saved}){
 if(!panel||!talk?.id)return;
 const reply=talk.lines?.at(-1)?.id,field=panel.querySelector('#vn-body-text');
 const buttons=[...panel.querySelectorAll('#vn-body-save,[data-palor-role],[data-scene-field]')].filter(b=>!b.disabled);
 const sameTurn=()=>current()===talk&&talk.lines?.at(-1)?.id===reply;
 for(const button of buttons){
   const {palorRole:role,sceneField:key,personId}=button.dataset;
   if(!sameTurn()||(role||key)&&!reply||key&&!['leader_id','tempo_id'].includes(key)){button.disabled=true;continue;}
   button.onclick=wrap(async()=>{
     if(button.disabled||!sameTurn())return;
     const draft=field?.value||'';
     if(!role&&!key&&!draft.trim())return;
     const body=key?{[key]:personId||null,reply_id:reply}:role?{palor_role:role,reply_id:reply}:{text:draft.trim()};
     const edited=editedReplies.get(talk)===reply;
     editedReplies.set(talk,reply);
     for(const b of buttons)b.disabled=true;
     let update;
     try{
       update=await api(`/api/play/conversations/${talk.id}/body`,body);
     }catch(error){
       if(!edited)editedReplies.delete(talk);
       throw error;
     }finally{for(const b of buttons)b.disabled=false;}
     if(!sameTurn())return;
     Object.assign(talk,update);
     saved(key||Boolean(role),key||role||field?.value!==draft?field?.value||'':'');
   });
 }
}
export function clothingPanelHTML(talk,t,esc){
 if(talk?.channel!=='in_person')return '';
 const people=talk.clothing?.people||[];
 const picture=talk.picture_description?`<details class="vn-clothing vn-picture-description"><summary>Aktuális képleírás</summary><p class="vn-picture-text">${esc(talk.picture_description)}</p><small>A jelenettel együtt frissül. A kép elkészítése külön indítható.</small><button type="button" id="vn-copy-description">Képleírás másolása</button></details>`:'';
 const gallery=talk.status==='open'&&talk.mode!=='group'&&!talk.guests?.length?'<details class="vn-clothing vn-poses"><summary>Vizuális póztár</summary><div id="vn-pose-list"></div></details>':'';
 const tools=`<div class="vn-scene-tools">${sceneStateHTML(talk,t,esc)}${bodyPanelHTML(talk,t,esc)}</div>`;
 return picture+gallery+tools+`<details class="vn-clothing vn-wardrobe"><summary>${t('play.clothing.title')}</summary><p class="muted">${t('play.clothing.lead')}</p>${people.length?people.map(p=>`<section><b>${esc(p.name)}</b>${p.undressing===true?' · vetkőzik':''}<ul>${(p.items||[]).map(i=>`<li>${esc(i.name)} · ${t('play.clothing.state.'+i.state)}${i.where?' · '+esc(i.where):''}</li>`).join('')}${(p.coverage?.whole_body==='bare'?['whole_body']:['upper_body','lower_body']).filter(r=>p.coverage?.[r]==='bare').map(r=>`<li>${t('play.clothing.region.'+r)} · ${t('play.clothing.bare')}</li>`).join('')}</ul></section>`).join(''):`<p>${t('play.clothing.unknown')}</p>`}</details>`;
}
