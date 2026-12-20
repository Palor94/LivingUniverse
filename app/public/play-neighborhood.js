// The desktop entry point supplies this controller to Play. Only Play can move
// Palor, send a message or start a conversation. Selecting a pin is read-only.
import {icon} from './play-icons.js';
import {neighborhoodGraph} from './play-neighborhood-graph.js';

const fold=s=>String(s??'').normalize('NFD').replace(/\p{M}/gu,'').toLocaleLowerCase('hu');
const label=n=>n?.short_name||n?.name||'';
const duration=n=>n<60?n+' perc':Math.floor(n/60)+' ó'+(n%60?' '+n%60+' p':'');
export function arrivalTime(clock,minutes){
  const m=/^(\d\d?):(\d\d)$/.exec(clock||'');
  if(!m||!Number.isFinite(minutes))return '';
  const t=Number(m[1])*60+Number(m[2])+minutes;
  return (t>=1440?'másnap ':'')+[Math.floor(t/60)%24,t%60].map(v=>String(v).padStart(2,'0')).join(':');
}
export function neighborhoodResults({nodes,people,locate,query,edges,here,towns=[],scope='near',faces=[]}){
  const q=fold(query).trim(),local=new Set(edges.flatMap(e=>[e.from,e.to]));
  const townIds=new Set(towns.map(n=>n.id));
  const results=[];
  const fresh=new Map(faces.map(r=>[r.id,r.location_id]));
  for(const p of people){
    const n=locate(p);
    if(!n||n.archived||n.placed===false)continue;
    if(scope==='fresh'&&(!p.location_id||p.street_node_id||fresh.get(p.id)!==p.location_id))continue;
    if(scope!=='near'||q||local.has(n.id)||n.id===here)results.push({name:p.name,place:n,person:p});
  }
  if(scope==='near')for(const n of nodes){
    if(n.archived||n.placed===false||n.passage||n.place_kind==='vehicle'||(n.kind&&n.kind!=='place'))continue;
    if(local.has(n.id)||q&&(n.location_id||n.origin_id||n.street_stop||n.region||townIds.has(n.id)))results.push({name:label(n),place:n});
  }
  const rank=r=>(q&&!fold(r.name).startsWith(q)?4:0)+(r.place.id===here?0:scope!=='near'&&!local.has(r.place.id)?2:1)+(r.person?0:2);
  return results.filter(r=>!q||fold(r.name+' '+(r.place.path||label(r.place))).includes(q))
    .sort((a,b)=>rank(a)-rank(b)||a.name.localeCompare(b.name,'hu'));
}

export function travelOverview({from,to,transport,clock,esc}){
  const modes={car:'Autó',bike:'Kerékpár',train:'Vonat'};
  const times=transport.map(({mode,minutes})=>`<li><strong>${esc(modes[mode]||mode)}</strong>
    <span>${esc(duration(minutes))}</span><b>${esc(arrivalTime(clock,minutes))}</b></li>`).join('');
  return `<div class="road-towns"><div><span>${esc(label(from))}</span> → <span>${esc(label(to))}</span></div>
    <ul><li><span>Utazás</span><span>Menetidő</span><span>Érkezés</span></li>${times}</ul></div>`;
}

export function createNeighborhood(o){
  const {esc,lookup,view,api,portrait}=o;
  const graphSeats=new Map();
  let live=false,button,panel,version=0,plan=null,goal=null,personId=null,working=false;
  let list=false,query='',scope='near',lastFrom=null,previous=null,routeStamp='',frame;
  const person=()=>view().people.find(p=>p.id===personId);
  const action=(key,text,primary=false)=>`<button type="button" class="road-action${primary?' road-primary':''}" data-road="${key}">${text}</button>`;
  const head=()=>panel.querySelector('.road-head');
  const output=()=>panel.querySelector('.road-body');
  function resetMarks(){
    panel?.parentElement?.querySelectorAll('.road-mark-active').forEach(el=>el.classList.remove('road-mark-active'));
  }
  function layout(){
    cancelAnimationFrame(frame);
    frame=requestAnimationFrame(()=>{
      if(panel?.isConnected){
        const top=panel.parentElement.querySelector('#play-body').getBoundingClientRect().top;
        const base=panel.parentElement.getBoundingClientRect().top;
        panel.style.top=Math.round(top-base)+'px';
        panel.style.height=Math.max(310,innerHeight-top-16)+'px';
      }
      o.fit();
    });
  }
  function toggleLabel(){
    if(!button)return;
    button.setAttribute('aria-expanded',String(live));
    button.innerHTML=icon('map')+' '+(live?'Csak a jelenet':goal&&goal!==view().from?'Útiterv':'Környék');
    button.title=live?'Környék bezárása (Esc)':goal&&goal!==view().from?'Útiterv folytatása · '+label(lookup(goal)):'Környék, útvonalak és szereplők';
    button.setAttribute('aria-label',button.title);
  }
  function close({forget=false,focus=false}={}){
    ++version;
    live=false;list=false;query='';scope='near';plan=null;
    if(forget){goal=null;personId=null;previous=null;lastFrom=null;graphSeats.clear();}
    resetMarks();
    panel?.parentElement?.classList.remove('has-neighborhood');
    panel?.remove();panel=null;
    window.removeEventListener('resize',layout);
    if(button?.isConnected){toggleLabel();if(focus)button.focus({preventScroll:true});layout();}
  }
  function mount(shell){
    if(!o.enabled()||!shell||!['place','town','map'].includes(view().mode)||!view().from){
      button?.remove();button=null;
      if(live)close();
      return;
    }
    const actions=shell.querySelector('.play-top-actions');
    if(!actions)return;
    if(!actions.contains(button||null)){
      button=document.createElement('button');button.type='button';button.id='play-neighborhood-open';
      button.setAttribute('aria-controls','play-neighborhood');
      button.onclick=()=>live?close({focus:true}):open();
      actions.prepend(button);
    }
    toggleLabel();
    if(live)void open();
  }
  function shellForPanel(){
    const shell=button?.closest('.play');
    if(!shell)return false;
    if(!panel?.isConnected){
      panel=document.createElement('aside');panel.id='play-neighborhood';panel.className='lu-neighborhood';
      panel.setAttribute('aria-label','Környék és útvonalak');
      panel.innerHTML=`<div class="road-head"></div><div class="road-body"></div>`;
      panel.onclick=e=>{void click(e).catch(o.error);};
      panel.oninput=e=>{if(e.target.matches('.road-search')){query=e.target.value;results();}};
      const markExit=e=>{
        const stop=e.target.closest('[data-neighbor-id]');
        if(!stop||stop.contains(e.relatedTarget))return;
        const on=e.type==='pointerover'||e.type==='focusin';
        for(const door of shell.querySelectorAll('[data-road-node]')){
          if(door.dataset.roadNode===stop.dataset.neighborId)door.classList.toggle('road-mark-active',on);
        }
      };
      for(const type of ['pointerover','pointerout','focusin','focusout'])panel.addEventListener(type,markExit);
      panel.onkeydown=e=>{
        if(e.key==='Enter'&&e.target.matches('.road-search')){e.preventDefault();panel.querySelector('.road-result')?.click();}
      };
      shell.append(panel);
    }
    shell.classList.add('has-neighborhood');
    window.addEventListener('resize',layout);
    layout();return true;
  }
  function header(){
    const here=lookup(view().from);
    head().innerHTML=`<div class="road-heading"><b>${list?'Helyek és szereplők':'Környék'}</b>
      <button type="button" class="road-link" data-road="list">${list?'← Útvonalak':'Keresés'}</button>
      <button type="button" class="road-link" data-road="close" aria-label="Környék bezárása" title="Környék bezárása (Esc)">${icon('close')}</button></div>
      <div class="road-here">${icon('pin')}<span>${esc(here?.path||label(here))}</span></div>`;
  }
  function results(){
    resetMarks();
    const v=view();
    const items=neighborhoodResults({...v,here:v.from,locate:o.locate,query,edges:plan?.edges||[],scope,faces:plan?.new_faces});
    for(const b of panel.querySelectorAll('[data-road-scope]'))b.setAttribute('aria-pressed',String(b.dataset.roadScope===scope));
    panel.querySelector('.road-count').textContent=items.length+' találat'+(scope==='fresh'?' · Nyilvános helyen vannak, még nem beszéltetek személyesen.':scope==='people'?' · Ismert helyszínen vannak.':'');
    const dest=panel.querySelector('.road-results');
    dest.innerHTML=items.map(({place:n,person:p,name})=>`<button type="button" class="road-result" ${p?'data-road-person="'+esc(p.id)+'"':'data-neighbor-id="'+esc(n.id)+'"'}>
      ${p?portrait(p,'road-face'):icon('pin')}<span><b>${esc(name)}</b><small>${esc(n.path||label(n))}</small></span></button>`).join('')||'<p>Nincs találat.</p>';
    dest.scrollTop=0;o.paint(dest);
  }
  function directory(){
    list=true;header();
    output().innerHTML=`<input type="search" class="road-search" placeholder="Hely vagy szereplő a világban…" aria-label="Hely vagy szereplő keresése">
      <div class="road-filters" role="group" aria-label="Találatok szűrése">
        <button type="button" data-road-scope="near">Környék</button>
        <button type="button" data-road-scope="fresh">Új arcok</button>
        <button type="button" data-road-scope="people">Mindenki</button>
      </div><div class="road-count" role="status"></div><div class="road-results"></div>`;
    const input=panel.querySelector('.road-search');input.value=query;results();input.focus({preventScroll:true});
  }
  function describe(){
    if(!panel?.isConnected||!plan||list)return;
    const {from,clock,active,canInvite,locked}=view(),p=person(),to=plan.target_id;
    const local=to===from,room=lookup(to),where=label(room);
    const at=p&&o.locate(p)?.id,missed=personId&&(!p||at!==to);
    const path=plan.steps.map(s=>esc(label(lookup(s.id))||s.name)).join(' → ');
    const when=arrivalTime(clock,plan.minutes);
    let detail=plan.cross_town?'Utazás másik településre':!plan.reachable?'Nincs járható út.':local?'Itt vagy':duration(plan.minutes)+(when?' · Érkezés '+when:'');
    const buttons=[];
    if(missed){
      detail='Már nincs itt.';if(at)buttons.push(action('find','Új helye',true));
    }else if(local){
      if(p&&!active)buttons.push(action('talk','Megszólítom',true));
      if(!p&&o.peopleAt(from).length>=2&&!active&&o.canGroup())buttons.push(action('group','Többeket megszólítok',true));
      const prev=lookup(previous);
      if(!p&&prev&&previous!==from&&(prev.place_kind!=='vehicle'||plan.edges.some(e=>e.to===previous)))
        buttons.push(action('back',icon('back')+' Vissza · '+esc(label(prev))));
      if(!p&&view().mode!=='place')buttons.push(action('here','Palorhoz'));
    }else if(plan.reachable){
      if(canInvite&&room?.location_id&&!plan.cross_town)buttons.push(action('together','Menjünk együtt',true));
      if(!active&&plan.steps.length>2)buttons.push(action('step','Egy lépés · '+duration(plan.steps[1].minutes)));
      buttons.push(action('go',active?'Egyedül indulok':p?'Odamegyek és megszólítom':'Odamegyek',!buttons.length||!active));
    }
    if(p){buttons.push(action('message','Írok neki'));buttons.push(action('invite','Találkozóra hívom'));buttons.push(action('card','Adatlap'));}
    if(goal&&(!local||p))buttons.push(action('clear','Mégse'));
    const occupants=o.peopleAt(to);
    const people=!p&&occupants.length?`<div class="road-cast">${occupants.map(x=>`<button type="button" data-road-person="${esc(x.id)}">${portrait(x,'road-face')}${esc(x.name)}</button>`).join('')}</div>`:'';
    const dest=panel.querySelector('.road-destination');if(!dest)return;
    dest.innerHTML=`<div class="road-intent" aria-live="polite">${p?portrait(p,'road-face'):''}<div><small>${esc(detail)}</small><b>${p?esc(p.name)+' · ':''}${esc(where)}</b></div></div>
      ${local?'':'<div class="road-path">'+(path||esc(room?.path||where))+'</div>'}
      ${p&&o.observe?'<section data-road-observe></section>':''}
      ${people}<div class="road-actions">${buttons.join('')}</div>`;
    if(p&&o.observe)o.observe(dest.querySelector('[data-road-observe]'),p);
    if(locked||working)for(const b of dest.querySelectorAll('button'))b.disabled=true;
    o.paint(dest);
  }
  async function open(id,who){
    if(!o.enabled()||!button?.isConnected)return;
    if(id){goal=id===view().from&&!who?null:id;personId=who||null;list=false;query='';}
    live=true;toggleLabel();
    if(!shellForPanel())return;
    const ticket=++version,v=view(),from=v.from;
    if(from!==lastFrom){
      const index=plan?.steps.findIndex(s=>s.id===from);
      previous=index>0?plan.steps[index-1].id:v.previous;
      lastFrom=from;
    }
    const wanted=goal||from;
    const search=new URLSearchParams({target:wanted,discover:'1'});
    if(v.car)search.set('vehicle_id',v.car);
    resetMarks();header();
    output().innerHTML='<div class="road-pending" role="status">Útvonalak betöltése…</div>';
    try{
      const next=await api('/api/play/neighborhood?'+search);
      if(ticket!==version||!panel?.isConnected)return;
      if(next.from_id!==view().from)throw Error('Palor helye megváltozott. Nyisd meg újra a Játékot.');
      plan=next;
      if(list)return directory();
      const diagram=plan.cross_town&&plan.transport?.length
        ?travelOverview({from:o.townOf(from),to:o.townOf(plan.target_id),transport:plan.transport,clock:v.clock,esc})
        :neighborhoodGraph({layout:graphSeats,fromId:from,goalId:plan.target_id,previousId:previous,
          edges:plan.edges,steps:plan.steps,lookup,peopleAt:o.peopleAt,esc});
      output().innerHTML=`<div class="lu-neighborhood-graph">${diagram}</div><div class="road-destination"></div>`;
      describe();
    }catch(error){
      if(ticket!==version||!panel?.isConnected)return;
      plan=null;output().innerHTML=`<div class="road-pending" role="alert">${esc(error.message)} ${action('clear','Vissza Palorhoz')}</div>`;
    }
  }
  async function click(e){
    const b=e.target.closest('button');
    if(!b||working)return;
    const k=b.dataset.road,id=b.dataset.neighborId,pid=b.dataset.roadPerson;
    if(k==='close')return close({focus:true});
    if(b.dataset.roadScope){scope=b.dataset.roadScope;results();return;}
    if(k==='list'){if(!list)return directory();list=false;return open();}
    if(k==='clear')return open(view().from);
    if(id||k==='back'){
      const target=id||previous;
      if(view().locked||!target)return;
      if(view().active&&target!==view().from)return open(target);
      close({forget:true});
      return target===view().from?o.here():o.move(target);
    }
    if(pid||k==='find'){
      const who=view().people.find(x=>x.id===(pid||personId)),at=who&&o.locate(who);
      if(at)return open(at.id,who.id);
      return o.error(Error('A szereplő jelenlegi helye ismeretlen.'));
    }
    if(!plan||plan.from_id!==view().from||view().locked)return;
    const to=plan.target_id,p=person();
    if(k==='card'&&p)return o.card(p);
    if(k==='message'||k==='invite'){if(p){close();await o.message(p,k==='invite');}return;}
    if(k==='group'){close();return o.group();}
    if(k==='here'){close();return o.here();}
    working=true;
    try{
      if(k==='talk'&&p){close();await o.address(p,to);return;}
      if(k==='together'){
        if(!view().canInvite)return;
        close();await o.together(to);return;
      }
      if(!['step','go'].includes(k)||!plan.reachable)return;
      const step=k==='step',dest=step?plan.steps[1]?.id:to;
      if(!dest)return;
      const from=view().from;
      const route=plan.steps;
      const changed=await o.move(dest);
      if(!changed||view().from===from)return;
      const pos=route.findIndex(s=>s.id===view().from);
      if(pos>0)previous=route[pos-1].id;
      if(view().from!==to){
        if(view().active){close();return;}
        return await open();
      }
      goal=null;personId=null;close();
      if(p&&!view().active)await o.address(p,to);
    }finally{working=false;describe();}
  }
  function sync(){
    if(!live||!plan||!panel?.isConnected)return;
    const v=view(),stamp=[v.active,v.canInvite,v.locked,v.clock].join('|');
    if(stamp!==routeStamp){routeStamp=stamp;describe();}
  }
  return {mount,open,close,sync,get visible(){return live;},selectPerson(p){const n=o.locate(p);return n?open(n.id,p.id):o.card(p);}};
}
