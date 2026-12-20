import {ask} from './interactions.js';
import {t,translateServerMessage} from './i18n.js';
import {requestJson,appendStatusRetry} from './api-json.js';
import {scanPictures,openMissingBackdrops,importBackgroundZip} from './place-tools.js';
import {WORLD_ROOT,fitCanvasCamera,groupCanvasSources,copy,normalizeCanvas,catalogueCanvas,canvasChildren,descendants,reparentCanvas,retireCanvas,canvasLayout,moveCanvasBranch,zoomCanvas,cleanupSuggestions,applyTidy,pickDuplicateKeeper,mergeDuplicates} from './location-canvas-model.js';
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
const button=(text,fn,cls)=>{const b=el('button',text,cls);b.type='button';b.onclick=fn;return b;};
const label=(text,control)=>{const l=el('label',text);l.append(control);return l;};
const select=(values,value)=>{const s=el('select');for(const [id,name]of values){const o=el('option',name);o.value=id;s.append(o);}s.value=value;return s;};
const textKey=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLocaleLowerCase('hu');
const svg=tag=>document.createElementNS('http://www.w3.org/2000/svg',tag);
const uid=()=>crypto.randomUUID();

export async function mountLocationCanvas({host,onInspect=null,embedded=false,initialSelection=null}){
  const abort=new AbortController(),signal=abort.signal;
  let context=await request('/api/location-canvas'),base=normalizeCanvas(context.state),state=copy(base),selected=WORLD_ROOT,layout,camera={x:0,y:20,z:1},collapsed=new Set(),carry=null,linkParent=null,busy=false,pending=null,undo=[],redo=[],destroyed=false,dirty=false,focusMode=false,nativeFullscreen=false;
  const storageKey='lu-location-canvas-v1:'+context.catalogue_id;
  if(!host.isConnected)return {destroy(){}};
  let local=null;try{local=JSON.parse(localStorage.getItem(storageKey)||'null');}catch{}
  if(local){try{state=normalizeCanvas(local.state);camera=local.camera||camera;collapsed=new Set(local.collapsed||[]);}catch{local=null;}}
  if(local&&(local.head!==context.head||local.catalogue_version!==context.catalogue_version)){
    try{sessionStorage.setItem(storageKey+':recovery',JSON.stringify(local));}catch{}
    const choice=await ask({title:t('places.draftConflict'),message:t('places.draftConflictLead'),cancellable:false,fields:[{name:'choice',label:t('places.chooseVersion'),required:true,options:[['',t('common.choose')],['server',t('places.useServer')],['local',t('places.useLocal')]]}],accept:t('places.useVersion')});
    if(!choice)return {destroy(){}};if(choice.choice==='server')state=copy(base);local=null;camera={x:0,y:20,z:1};collapsed=new Set();
  }
  if(!local)for(const child of canvasChildren(state,WORLD_ROOT))if(canvasChildren(state,child.id).length)collapsed.add(child.id);
  const shell=el('section',undefined,'lc-shell'),heading=el('div',undefined,'lc-heading'),titles=el('div'),actions=el('div',undefined,'actions'),status=el('span',undefined,'lc-status');
  titles.append(el('div','A VILÁGOD HELYSZÍNEI','eyebrow'),el('h1',t('places.title')),el('p','Egy világ, egyre több hely. Nagyíts rá egy ágra, és építsd tovább.'));
  const saveButton=button(t('places.save'),()=>attempt(()=>save('draft','Helyszínterv mentése.')),'primary'),approveButton=button(t('places.review'),review),historyButton=button('Előzmények',history),exportButton=button('Terv letöltése',download);
  const importFile=el('input');importFile.type='file';importFile.accept='application/json';importFile.hidden=true;const importButton=button('Terv betöltése…',()=>importFile.click());
  // Tidy-up: suggested parents applied to the unsaved plan; saving and approving stay with the owner.
  const tidyButton=button('Rendrakási javaslatok',()=>attempt(tidy));
  // Picture tools moved here from Play (2026-11-14).
  const scanButton=button('🖼 Képek beolvasása',()=>attempt(()=>scanPictures(tell)));scanButton.title='Beolvassa a kézzel mentett képeket: helyszín-háttereket (Helyszín hátterek\\<hely>), szereplőalakokat (Szereplő-alakok\\<név>) és közös jelenetképeket.';
  const missingButton=button('Hiányzó hátterek',()=>attempt(()=>openMissingBackdrops(tell)));
  // Background package (2026-11-14): one ZIP with a folder per place.
  const zipButton=button('📦 Háttércsomag (ZIP) betöltése',()=>importBackgroundZip(tell));zipButton.title='Egy ZIP, benne helyenként egy mappa (a hely katalógusneve) a képekkel. A program minden képet a helyére tesz; amit nem tud biztosan elhelyezni, félreteszi átnézésre.';
  const more=el('details',undefined,'lc-more'),moreMenu=el('div',undefined,'lc-more-menu');more.append(el('summary',t('places.more')),moreMenu);moreMenu.append(historyButton,exportButton,importButton,tidyButton,scanButton,zipButton,missingButton);more.addEventListener('click',event=>{if(event.target.closest('button'))more.open=false;});
  if(embedded){scanButton.remove();zipButton.remove();missingButton.remove();}
  const recovery=button(t('places.recoverDraft'),()=>attempt(()=>{const saved=JSON.parse(sessionStorage.getItem(storageKey+':recovery')||'null');if(!saved)return;change(next=>{const restored=normalizeCanvas(saved.state);next.nodes=restored.nodes;next.types=restored.types;});local=null;pending=null;cache();renderGraph();renderPalette();fit();}));try{recovery.hidden=!sessionStorage.getItem(storageKey+':recovery');}catch{recovery.hidden=true;}moreMenu.append(recovery);
  actions.append(status,saveButton,approveButton,more,importFile);if(!embedded)heading.append(titles);heading.append(actions);
  const message=el('div',undefined,'lc-toast');message.setAttribute('role','status');message.setAttribute('aria-live','polite');
  const wrapper=el('div',undefined,'lc-layout'),palette=el('aside',undefined,'lc-palette'),main=el('div',undefined,'lc-main'),tools=el('div',undefined,'lc-tools');
  palette.setAttribute('aria-label','Helyszíncímkék és típusok');const search=el('input');search.type='search';search.placeholder='Helyszíncímke keresése…';search.setAttribute('aria-label','Helyszíncímke keresése');const sourceList=el('div',undefined,'lc-source-list'),typeDetails=el('details'),typeList=el('div'),archiveDetails=el('details'),archiveList=el('div');
  typeDetails.append(el('summary','Helyszíntípusok'),typeList,button('+ Új típus',addType));archiveDetails.append(el('summary','Archivált helyek'),archiveList);palette.append(el('h3','Címkék a katalógusból'),search,el('p','Húzd a helyre, vagy válaszd ki, majd kattints a célhelyre.'),sourceList,typeDetails,archiveDetails);
  const zoomOut=button('−',()=>zoomAt(camera.z/1.2)),zoomIn=button('+',()=>zoomAt(camera.z*1.2)),zoomReadout=el('output'),fitButton=button('Összkép',fit),rootButton=button('Gyökér',()=>focusNode(WORLD_ROOT)),arrangeButton=button('Ágak elrendezése',arrange),undoButton=button('↶',()=>undoStep()),redoButton=button('↷',()=>redoStep()),fullButton=button('Teljes képernyő',fullscreen),allButton=button('Ágak kibontása',()=>{collapsed.clear();renderGraph();fit();});
  zoomOut.setAttribute('aria-label','Kicsinyítés');zoomIn.setAttribute('aria-label','Nagyítás');undoButton.setAttribute('aria-label','Tervművelet visszavonása');redoButton.setAttribute('aria-label','Tervművelet újraalkalmazása');zoomReadout.setAttribute('aria-label','Nagyítás mértéke');
  const paletteButton=button('Címkék',()=>togglePanel('palette'), 'lc-focus-control'),inspectorButton=button('Részletek',()=>togglePanel('inspector'), 'lc-focus-control');
  paletteButton.setAttribute('aria-expanded','false');inspectorButton.setAttribute('aria-expanded','false');fullButton.setAttribute('aria-pressed','false');
  const refreshButton=button('Címkék frissítése',()=>attempt(refreshLabels));
  const spacer=el('span',undefined,'lc-spacer');const toolsMore=el('details',undefined,'lc-more'),toolsMenu=el('div',undefined,'lc-more-menu');toolsMore.append(el('summary',t('places.more')),toolsMenu);toolsMenu.append(rootButton,arrangeButton,allButton,refreshButton,redoButton);toolsMore.addEventListener('click',event=>{if(event.target.closest('button'))toolsMore.open=false;});tools.append(zoomOut,zoomReadout,zoomIn,fitButton,toolsMore,spacer,paletteButton,inspectorButton,fullButton);undoButton.textContent=t('places.undo');actions.insertBefore(undoButton,more);
  const board=el('div',undefined,'lc-board');board.tabIndex=0;board.setAttribute('role','region');board.setAttribute('aria-label','Living Universe nagyítható helyszínvászon');
  const world=el('div',undefined,'lc-world'),lines=svg('svg');lines.classList.add('lc-edges');lines.setAttribute('aria-hidden','true');world.append(lines);board.append(world);
  const help=el('div',undefined,'lc-help'),inspector=el('div',undefined,'lc-inspector');const inspectorPanel=el('details',undefined,'lc-inspector-panel');inspectorPanel.append(el('summary',t('places.details')),inspector);main.append(tools,board,help,inspectorPanel);wrapper.append(palette,main);shell.append(heading,message,wrapper);host.replaceChildren(shell);
  const dialog=el('dialog',undefined,'lc-dialog');document.body.append(dialog);
  async function request(url,body){return requestJson(url,{method:body?'POST':'GET',headers:body?{'Content-Type':'application/json','X-LU-Location-CSRF':context.csrf}:{},body:body?JSON.stringify(body):undefined});}
  function requestError(error,out=message){if(destroyed)return;out.textContent=error.message;out.dataset.error='true';if(error.transport)appendStatusRetry(out,async()=>{try{await request('/api/location-canvas');out.textContent=t('api.responding');out.dataset.error='false';}catch(next){requestError(next,out);}});}
  function tell(text,error=false){if(destroyed)return;message.textContent=text;message.dataset.error=String(error);}
  async function refreshLabels(){
    if(busy)return;busy=true;refreshButton.disabled=true;updateStatus();
    try{
      const [fresh,vocabulary]=await Promise.all([request('/api/location-canvas'),request('/api/taxonomy')]);if(destroyed)return;
      const tagNames=new Map(vocabulary.tags.map(tag=>[tag.id,tag.name]));
      fresh.catalogue=fresh.catalogue.map(source=>({...source,name:tagNames.get(source.tag_id)||source.name}));
      if(fresh.head!==(local?local.head:context.head))throw Object.assign(new Error('A mentett terv másik ablakban megváltozott. Előbb hasonlítsd össze a változatokat.'),{status:409});
      const next=copy(state),sources=new Map(fresh.catalogue.map(n=>[n.id,n]));let renamed=0,added=0;
      for(const n of next.nodes){const source=sources.get(n.source_id);if(source&&n.name!==source.name){n.name=source.name;renamed++;}}
      const known=new Set(next.nodes.map(n=>n.id));
      for(const source of fresh.catalogue)if(!known.has(source.id)){next.nodes.push({id:source.id,name:source.name,parent_id:null,kind:'place',source_id:source.id,type_ids:[],placed:false,archived:false,order:next.nodes.length,note:'',x:null,y:null});added++;}
      const normalized=normalizeCanvas(next);busy=false;
      change(s=>{s.nodes=normalized.nodes;s.types=normalized.types;});
      context.catalogue=fresh.catalogue;context.catalogue_version=fresh.catalogue_version;context.csrf=fresh.csrf;
      if(local)local.catalogue_version=fresh.catalogue_version;
      cache();renderPalette();refreshButton.textContent='Frissítve ✓';
      tell('Címkék frissítve: '+renamed+' átnevezés, '+added+' új címke. A hierarchia és a pozíciók megmaradtak. A változást piszkozatként mentheted.');
    }finally{busy=false;refreshButton.disabled=false;updateStatus();}
  }
  async function attempt(fn){try{await fn();}catch(e){requestError(e);if(e.status===409&&!e.transport)help.replaceChildren(el('span','A saját piszkozatod megmaradt.'),button('Friss változat összehasonlítása',conflict));}}
  function cache(){try{localStorage.setItem(storageKey,JSON.stringify({head:local?local.head:context.head,catalogue_version:local?.catalogue_version||context.catalogue_version,state,camera,collapsed:[...collapsed]}));}catch{tell('A böngésző nem tudja megőrizni a piszkozatot. Mentsd a tervet vagy töltsd le.',true);}}
  // Each undo step holds a full plan copy, so the history is capped.
  const UNDO_LIMIT=100;
  function pushUndo(snapshot){undo.push(snapshot);if(undo.length>UNDO_LIMIT)undo.shift();}
  // Camera moves fire many times a second; persist them after a pause instead of on every event.
  let cacheTimer=0;
  function cacheSoon(){clearTimeout(cacheTimer);cacheTimer=setTimeout(cache,400);}
  function change(fn){if(busy)throw Error('Várd meg a folyamatban lévő mentést.');const next=copy(state);fn(next);const normalized=normalizeCanvas(next);pushUndo(state);redo=[];state=normalized;pending=null;dirty=JSON.stringify(state)!==JSON.stringify(base);cache();renderGraph();renderPalette();updateStatus();}
  function undoStep(){if(!undo.length||busy)return;redo.push(state);state=undo.pop();pending=null;dirty=JSON.stringify(state)!==JSON.stringify(base);cache();renderGraph();renderPalette();updateStatus();}
  // Tidy-up dialog: suggested parents (ticked by default) and possible duplicates (info only).
  function tidy(){
    const {suggestions,duplicates}=cleanupSuggestions(state);
    if(!suggestions.length&&!duplicates.length){tell('Nincs rendrakási javaslat: a nevek alapján minden hely a helyén van.');return;}
    const dialog=el('dialog',undefined,'lc-tidy'),list=el('div');
    dialog.append(el('h3','Rendrakási javaslatok'),el('p','A kötőjellel elválasztott név minden része egy szint: „Káloz - Szomszéd ház - Nappali” a Káloz › Szomszéd ház alá kerül. A hiányzó szintet (jelölés: új) a program létrehozza. Csak a mentetlen tervet módosítja: utána mentsd piszkozatként vagy hagyd jóvá.'));
    suggestions.forEach((s,i)=>{const row=el('label');const box=el('input');box.type='checkbox';box.checked=s.recommended;box.dataset.index=String(i);
      row.append(box,el('span',` ${s.name} → ${s.to}${s.unplaced?' (még nincs a fában)':s.from?` (most: ${s.from})`:''}`));list.append(row);});
    dialog.append(list);
    const close=()=>{dialog.close();dialog.remove();};
    // Duplicates (2026-11-11): one click merges them. The kept place is the one still in the
    // catalogue (then the one with more sub-places); the rest are archived, nothing is deleted.
    if(duplicates.length){
      const inCatalogue=new Set((context.catalogue||[]).map(c=>c.id));
      dialog.append(el('h4','Lehetséges ismétlődések'));
      for(const d of duplicates){
        const keep=pickDuplicateKeeper(state,d.node_ids,inCatalogue),ghosts=d.node_ids.filter(id=>{const n=state.nodes.find(x=>x.id===id);return n?.source_id&&!inCatalogue.has(n.source_id);}).length;
        const row=el('div',undefined,'lc-duplicate');
        row.append(el('span',`${d.name} ×${d.node_ids.length}${d.parent?' · '+d.parent+' alatt':''}${ghosts?` (${ghosts} közülük a katalógusból már törölt hely)`:''} `),
          button('Összevonás',()=>attempt(()=>{let r={moved:0,archived:0};change(next=>{r=mergeDuplicates(next,d.node_ids,keep);});close();tell(`„${d.name}”: ${r.archived} ismétlődés archiválva${r.moved?`, ${r.moved} alhely átkerült a megtartott helyhez`:''}. Semmi nem törlődött; ellenőrizd, majd mentsd.`);})));
        dialog.append(row);
      }
    }
    dialog.append(el('div',undefined,'actions'));dialog.lastChild.append(button('Kijelöltek alkalmazása',()=>attempt(()=>{const chosen=[...list.querySelectorAll('input:checked')].map(b=>suggestions[Number(b.dataset.index)]);let r={created:0,moved:0};change(next=>{r=applyTidy(next,chosen);});close();tell(`${r.moved} hely áthelyezve${r.created?`, ${r.created} új szint létrehozva`:''} a mentetlen tervben. Ellenőrizd, majd mentsd.`);}),'primary'),button('Mégse',close));
    document.body.append(dialog);dialog.showModal();
  }
  function redoStep(){if(!redo.length||busy)return;pushUndo(state);state=redo.pop();pending=null;dirty=JSON.stringify(state)!==JSON.stringify(base);cache();renderGraph();renderPalette();updateStatus();}
  function updateStatus(){status.textContent=dirty?'Nem mentett piszkozat':context.head?context.head===context.approved_head?'Jóváhagyott terv':'Mentett piszkozat':'Előrendezett piszkozat';saveButton.disabled=busy;approveButton.disabled=busy;undoButton.disabled=!undo.length||busy;redoButton.disabled=!redo.length||busy;}
  const typeName=id=>state.types.find(t=>t.id===id)?.name||'';
  const nodeName=id=>state.nodes.find(n=>n.id===id)?.name||context.catalogue.find(n=>n.id===id)?.name||'Living Universe';
  function pathTo(id){const parts=[];let n=state.nodes.find(n=>n.id===id);while(n){parts.unshift(n.name);n=n.parent_id?state.nodes.find(p=>p.id===n.parent_id):null;}return parts.join(' › ');}
  function applyCamera(){world.style.transform=`translate(${camera.x}px,${camera.y}px) scale(${camera.z})`;zoomReadout.textContent=Math.round(camera.z*100)+'%';}
  function zoomAt(z,point={x:board.clientWidth/2,y:board.clientHeight/2}){camera=zoomCanvas(camera,z,point);applyCamera();cacheSoon();}
  function fit(){camera=fitCanvasCamera(layout.positions,board.clientWidth,board.clientHeight);applyCamera();cache();}
  function focusNode(id){let n=state.nodes.find(n=>n.id===id);while(n?.parent_id){collapsed.delete(n.parent_id);n=state.nodes.find(p=>p.id===n.parent_id);}selected=id;renderGraph();const p=layout.positions.get(id);if(p){camera={x:board.clientWidth/2-(p.x+p.width/2)*1.05,y:board.clientHeight/2-(p.y+p.height/2)*1.05,z:1.05};applyCamera();cache();}}
  function updateLines(preview=null){lines.replaceChildren();for(const edge of layout.edges){const a=layout.positions.get(edge.parent),b=layout.positions.get(edge.child),path=svg('path'),x=a.x+a.width/2,y=a.y+a.height,bx=b.x+b.width/2,by=b.y;path.setAttribute('d',`M ${x} ${y} C ${x} ${(y+by)/2}, ${bx} ${(y+by)/2}, ${bx} ${by}`);lines.append(path);}if(preview){const p=svg('path');p.classList.add('lc-link-preview');p.setAttribute('d',`M ${preview.x} ${preview.y} L ${preview.toX} ${preview.toY}`);lines.append(p);}}
  function showHelp(){help.replaceChildren();if(carry){help.append(el('span',(carry.type?'Új hely ebből a típusból: ':'Elhelyezendő címke: ')+(carry.type?typeName(carry.id):nodeName(carry.id))),button('Mégse',()=>{carry=null;showHelp();}));}else if(linkParent){help.append(el('span','Szülő: '+nodeName(linkParent)+' · kattints a gyermekhelyre.'),button('Kapcsolás megszakítása',()=>{linkParent=null;showHelp();}));}else help.append(el('span','Háttér húzása: mozgatás · Ctrl + görgő / két ujj: nagyítás · hely neve: ág mozgatása · alsó kör: gyermekkapcsolat.'));}
  function renderGraph(){
    layout=canvasLayout(state,collapsed);world.querySelectorAll('.lc-node').forEach(n=>n.remove());world.style.width=layout.bounds.width+'px';world.style.height=layout.bounds.height+'px';lines.setAttribute('width',layout.bounds.width);lines.setAttribute('height',layout.bounds.height);updateLines();
    for(const n of layout.visible){const p=layout.positions.get(n.id),card=el('div',undefined,'lc-node'+(n.id===selected?' lc-selected':''));card.dataset.node=n.id;card.dataset.kind=n.kind;card.style.left=p.x+'px';card.style.top=p.y+'px';
      const title=button(n.name,()=>selectNode(n.id),'lc-node-title');title.setAttribute('aria-label','Helyszín: '+n.name);title.title=n.name;
      card.append(title,el('small',n.kind==='world'?'A teljes világ gyökere':n.kind==='collection'?'Rendezési gyűjtő':n.type_ids.map(typeName).join(' · ')||'Helyszín'));
      const row=el('div',undefined,'lc-node-actions'),kids=canvasChildren(state,n.id);
      if(kids.length){const fold=button(collapsed.has(n.id)?'▸ '+kids.length:'▾',()=>{collapsed.has(n.id)?collapsed.delete(n.id):collapsed.add(n.id);renderGraph();cache();});fold.setAttribute('aria-label',(collapsed.has(n.id)?'Ág kibontása: ':'Ág összecsukása: ')+n.name);fold.setAttribute('aria-expanded',String(!collapsed.has(n.id)));row.append(fold);}
      const plus=button('+',()=>addNodeDialog(n.id));plus.setAttribute('aria-label','Új gyermekhelyszín: '+n.name);row.append(plus,el('span',n.source_id?'címkéhez kapcsolva':'helyszínterv'));card.append(row);
      if(n.id!==WORLD_ROOT){const port=button('',()=>selectNode(n.id),'lc-port lc-port-in');port.setAttribute('aria-label','Gyermekkapcsolat célja: '+n.name);card.append(port);}
      const port=button('',()=>{linkParent=n.id;carry=null;showHelp();},'lc-port lc-port-out');port.setAttribute('aria-label','Gyermekkapcsolat indítása: '+n.name);card.append(port);world.append(card);
    }applyCamera();showHelp();renderInspector();
  }
  function selectNode(id){attempt(async()=>{if(carry){if(carry.type){const type=carry.id;carry=null;showHelp();addNodeDialog(id,type);}else{const child=carry.id;carry=null;change(s=>{if(!s.nodes.some(n=>n.id===child)){const source=context.catalogue.find(n=>n.id===child);if(!source)throw Error('A forráscímke közben eltűnt.');s.nodes.push({id:child,name:source.name,source_id:child,parent_id:null,kind:'place',placed:false,archived:false,order:s.nodes.length,type_ids:[],note:'',x:null,y:null});}reparentCanvas(s,child,id);});tell('A címke az új szülő alá került a tervben.');}return;}if(linkParent){const parent=linkParent;linkParent=null;change(s=>reparentCanvas(s,id,parent));tell('A szülő–gyermek kapcsolat frissült.');return;}selected=id;renderGraph();});}
  function renderPalette(){
    const q=textKey(search.value),choices=[...context.catalogue.map(n=>({...n,name:state.nodes.find(p=>p.id===n.id)?.name||n.name})),...state.nodes.filter(n=>!n.source_id&&!n.archived).map(n=>({id:n.id,name:n.name,planned:true}))],matches=choices.filter(n=>textKey(n.name).includes(q)).toSorted((a,b)=>a.name.localeCompare(b.name,'hu'));
    const oldOpen=new Set([...sourceList.querySelectorAll('details[open]')].map(group=>group.dataset.group));sourceList.replaceChildren();for(const group of groupCanvasSources(matches,state)){const details=el('details',undefined,'lc-source-group');details.dataset.group=group.key;details.open=!!q||oldOpen.has(group.key);details.append(el('summary',(group.label||t(group.key==='types'?'places.typeGroup':'places.unplacedGroup'))+' · '+group.items.length));sourceList.append(details);
    for(const item of group.items){const n=state.nodes.find(n=>n.id===item.id),isType=n?.kind==='type-source',b=button(item.name,()=>{if(n?.placed&&!n.archived)focusNode(n.id);else if(n?.archived){selected=n.id;renderInspector();}else if(isType){selected=n.id;renderInspector();tell('Ez általános típus. Új konkrét helyhez használd a Típusok palettát.');}else{carry={id:item.id};showHelp();}});b.append(el('small',isType?'általános típus':n?.archived?'archivált a tervben':item.planned?'helyszínterv · fókuszálás':n?.placed?'elhelyezve · fókuszálás':'húzd a szülőre'));if(!isType&&!n?.archived&&n?.id!==WORLD_ROOT)paletteDrag(b,{id:item.id});details.append(b);}}
    if(!matches.length)sourceList.append(el('p','Nincs ilyen címke. Új helyet a csomópont + gombjával hozhatsz létre.'));
    typeList.replaceChildren();for(const t of state.types.toSorted((a,b)=>a.name.localeCompare(b.name,'hu'))){const b=button(t.name,()=>{carry={id:t.id,type:true};linkParent=null;showHelp();});b.setAttribute('aria-label','Új hely típusa: '+t.name);paletteDrag(b,{id:t.id,type:true});typeList.append(b);}
    archiveList.replaceChildren();const retired=state.nodes.filter(n=>n.archived);archiveDetails.hidden=!retired.length;for(const n of retired)archiveList.append(button(n.name,()=>{selected=n.id;renderInspector();}));
  }
  function renderInspector(){const n=state.nodes.find(n=>n.id===selected)||state.nodes.find(n=>n.id===WORLD_ROOT);inspector.replaceChildren(el('h3',n.name),el('p',n.placed?pathTo(n.id):'Még nincs konkrét helyként a fában.'));if(n.note)inspector.append(el('p',n.note));if(n.source_id)inspector.append(el('p','Az eredeti címkéhez kapcsolva · a képkapcsolatok megmaradnak.'));const buttons=el('div',undefined,'actions');
    if(n.archived)buttons.append(button('Visszahozás…',()=>parentDialog(n,true)));else{buttons.append(button('Adatok és típus…',()=>editNode(n)),button('+ Gyermekhely',()=>addNodeDialog(n.id)));if(n.id!==WORLD_ROOT&&n.kind!=='type-source')buttons.append(button('Új szülő…',()=>parentDialog(n)),button('Archiválás…',()=>archiveDialog(n)));if(n.kind==='type-source')buttons.replaceChildren(button('Típus megtekintése',()=>{typeDetails.open=true;tell('A helyszíntípus új konkrét hely létrehozásához húzható a fába.');}));}inspector.append(buttons);if(onInspect)Promise.resolve(onInspect(n,inspector)).catch(error=>tell(error.message,true));}
  function modal(title,build,onSubmit,submit='Rendben'){
    dialog.replaceChildren();const form=el('form'),heading=el('h2',title),body=el('div'),error=el('p',undefined,'lc-errors'),footer=el('div',undefined,'lc-actions'),cancel=button('Mégse',()=>dialog.close()),confirm=el('button',submit,'primary');error.setAttribute('role','alert');confirm.type='submit';footer.append(cancel,confirm);form.append(heading,body,error,footer);dialog.append(form);const read=build(body,confirm);form.onsubmit=async e=>{e.preventDefault();confirm.disabled=true;try{await onSubmit(read?.());dialog.close();}catch(err){requestError(err,error);}finally{confirm.disabled=false;}};dialog.showModal();
  }
  function typeSelect(value=''){return select([['','Nincs megadva'],...state.types.toSorted((a,b)=>a.name.localeCompare(b.name,'hu')).map(t=>[t.id,t.name])],value);}
  function addNodeDialog(parentId,typeId=''){modal('Új gyermekhelyszín',body=>{const name=el('input');name.required=true;name.maxLength=100;const kind=select([['place','Konkrét hely'],['collection','Rendezési gyűjtő']], 'place'),type=typeSelect(typeId);body.append(el('p','Szülő: '+nodeName(parentId)),label('Helyszín neve',name),label('Jellege',kind),label('Helyszíntípus',type));return()=>({name:name.value,kind:kind.value,type_ids:type.value?[type.value]:[]});},value=>{const id='draft:'+uid();change(s=>s.nodes.push({id,...value,parent_id:parentId,source_id:null,placed:true,archived:false,order:s.nodes.length,note:'',x:null,y:null}));collapsed.delete(parentId);selected=id;renderGraph();focusNode(id);tell('Az új hely a tervhez hozzáadva.');},'Hozzáadás a tervhez');}
  function editNode(n){modal('Helyszín adatai',body=>{const name=el('input');name.required=true;name.maxLength=100;name.value=n.name;name.disabled=n.id===WORLD_ROOT;const type=typeSelect(n.type_ids[0]||''),note=el('textarea');note.maxLength=3000;note.value=n.note;body.append(label('Név a helyszíntervben',name),label('Helyszíntípus',type),label('Leírás / pontosítás',note));return()=>({name:name.value,type_ids:type.value?[type.value]:[],note:note.value});},value=>change(s=>Object.assign(s.nodes.find(x=>x.id===n.id),value)),'Módosítás a tervben');}
  function parentDialog(n,restoring=false){const forbidden=descendants(state,n.id),options=state.nodes.filter(p=>!p.archived&&p.placed&&p.kind!=='type-source'&&!forbidden.has(p.id));modal(restoring?'Helyszín visszahozása':'Új szülőkapcsolat',body=>{const parent=select(options.map(p=>[p.id,pathTo(p.id)]),options.some(p=>p.id===n.parent_id)?n.parent_id:WORLD_ROOT);body.append(label('Szülőhelyszín',parent));return()=>parent.value;},parent=>{change(s=>{const current=s.nodes.find(x=>x.id===n.id);if(restoring)current.archived=false;reparentCanvas(s,n.id,parent);});collapsed.delete(parent);selected=n.id;renderGraph();focusNode(n.id);},'Kapcsolat mentése a tervben');}
  function archiveDialog(n){modal('Helyszín archiválása',body=>{const kids=canvasChildren(state,n.id),check=el('input');check.type='checkbox';check.required=true;body.append(el('p',n.name),el('p',kids.length?kids.length+' gyermek tartozik ide. Előbb helyezd át őket.':'A hely visszahozható marad. A katalógus címkéjét, képeit és történeti kapcsolatait nem törli.'),label('Archiválom ezt a tervcsomópontot.',check));return()=>check.checked;},checked=>{if(!checked)throw Error('Jelöld be a megerősítést.');change(s=>retireCanvas(s,n.id));selected=n.parent_id||WORLD_ROOT;renderGraph();renderPalette();},'Archiválás a tervben');}
  function addType(){modal('Új helyszíntípus',body=>{const name=el('input');name.required=true;name.maxLength=100;body.append(label('Típus neve',name));return()=>name.value;},name=>change(s=>s.types.push({id:'type:'+uid(),name})),'Típus hozzáadása');}
  function arrange(){attempt(()=>{change(s=>{for(const n of s.nodes){n.x=null;n.y=null;}});fit();tell('A fa ágai automatikusan elrendezve.');});}
  async function save(kind,reason){
    if(busy)return;busy=true;updateStatus();
    try{const expectedHead=local?local.head:context.head,catVersion=local?.catalogue_version||context.catalogue_version,signature=JSON.stringify({state,kind,expectedHead,catVersion,reason});if(!pending||pending.signature!==signature)pending={signature,body:{expected_head:expectedHead,catalogue_version:catVersion,request_key:uid(),state:copy(state),reason}};
      const route='/api/location-canvas/'+(kind==='approved'?'approve':'draft');let result;
      try{result=await request(route,pending.body);}
      catch(e){
        if(e.status!==409||e.transport)throw e;
        // 2026-11-11: when only the location catalogue moved on (a new, renamed or tidied place) and
        // the saved plan is still the one this draft started from, carry the draft over to the fresh
        // catalogue and save once more. If the plan itself changed elsewhere, the owner chooses.
        const fresh=await request('/api/location-canvas');
        if(fresh.head!==expectedHead||fresh.catalogue_version===catVersion)throw e;
        context.catalogue=fresh.catalogue;context.catalogue_version=fresh.catalogue_version;context.csrf=fresh.csrf;if(local)local.catalogue_version=fresh.catalogue_version;
        pending={signature:JSON.stringify({state,kind,expectedHead,catVersion:fresh.catalogue_version,reason}),body:{...pending.body,catalogue_version:fresh.catalogue_version,request_key:uid()}};
        result=await request(route,pending.body);
      }
      context=await request('/api/location-canvas');base=normalizeCanvas(result.state);state=copy(base);local=null;pending=null;dirty=false;undo=[];redo=[];cache();renderGraph();renderPalette();tell(kind==='approved'?'A helyszínterv külön jóváhagyott változata elmentve.':'A helyszínterv elmentve az alkalmazásban.');
    }finally{busy=false;updateStatus();}
  }
  function changes(){const old=new Map(base.nodes.map(n=>[n.id,n]));return state.nodes.filter(n=>JSON.stringify(n)!==JSON.stringify(old.get(n.id))).map(n=>({n,old:old.get(n.id)}));}
  function review(){modal('Helyszínterv áttekintése',body=>{const diff=changes();body.append(el('p',diff.length?diff.length+' változott csomópont a legutóbb betöltött tervhez képest.':'A jelenlegi teljes helyszínterv jóváhagyása.'));for(const {n,old}of diff.slice(0,50))body.append(el('div',n.name+' · '+(old?nodeName(old.parent_id)+' → '+nodeName(n.parent_id):'új hely'),'lc-change'));if(diff.length>50)body.append(el('p','További '+(diff.length-50)+' változtatás a letölthető tervben.'));const reason=el('textarea');reason.required=true;reason.maxLength=1000;const check=el('input');check.type='checkbox';check.required=true;body.append(label('Indoklás',reason),label('Jóváhagyom ezt a helyszíntervet.',check),el('p','A korábbi változatok megmaradnak. Ez a helyszínterv döntése; a karakterek vizuális kánonja és a képek címkéi nem változnak.'));return()=>({reason:reason.value,confirmed:check.checked});},async value=>{if(!value.confirmed)throw Error('Jelöld be a jóváhagyást.');await save('approved',value.reason);},'Terv jóváhagyása');}
  async function history(){await attempt(async()=>{const fresh=await request('/api/location-canvas');modal('Helyszínterv előzményei',body=>{const list=el('div',undefined,'lc-history');if(!fresh.history.length)list.append(el('p','Még nincs szerverre mentett változat.'));for(const rev of fresh.history)list.append(button(new Date(rev.created_at).toLocaleString('hu-HU',{timeZone:'Europe/Budapest'})+' · '+(rev.kind==='approved'?'jóváhagyott terv':'piszkozat')+' · '+rev.reason,()=>attempt(async()=>{const old=await request('/api/location-canvas/revisions/'+rev.id),adopted=copy(old.state),known=new Set(adopted.nodes.map(n=>n.id));for(const n of state.nodes)if(n.source_id&&!known.has(n.id)){adopted.nodes.push({...copy(n),placed:false,parent_id:null});for(const tid of n.type_ids)if(!adopted.types.some(t=>t.id===tid))adopted.types.push(copy(state.types.find(t=>t.id===tid)));}const restored=normalizeCanvas(adopted);change(s=>{s.nodes=restored.nodes;s.types=restored.types;});dialog.close();tell('Korábbi változat új piszkozatként betöltve. A történet megmaradt.');})));body.append(list);return()=>null;},()=>{},'Bezárás');});}
  async function conflict(){await attempt(async()=>{const fresh=await request('/api/location-canvas');modal('A terv másik változata is változott',body=>{body.append(el('p','A saját piszkozatod a böngészőben maradt. A másik változatot nem írjuk felül automatikusan. A saját változatot előbb le is töltheted.'));const choice=select([['load','A szerver újabb változatát töltöm be'],['keep','A saját tervemet viszem tovább új piszkozatként']], 'load');body.append(label('Melyikkel folytatod?',choice));return()=>choice.value;},choice=>{context=fresh;base=normalizeCanvas(fresh.state);if(choice==='load')state=copy(base);local=null;pending=null;dirty=JSON.stringify(state)!==JSON.stringify(base);cache();renderGraph();renderPalette();updateStatus();tell('A kiválasztott változat betöltve.');},'Kiválasztott változat használata');});}
  async function download(){await attempt(async()=>{const history=await request('/api/location-canvas/export'),url=URL.createObjectURL(new Blob([JSON.stringify({schema:'lu-location-canvas-export-v1',catalogue_id:context.catalogue_id,current_draft:state,archive:history},null,2)],{type:'application/json'})),a=el('a');a.href=url;a.download='Living-Universe-helyszinterv.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);});}
  importFile.onchange=()=>attempt(async()=>{const file=importFile.files?.[0];importFile.value='';if(!file)return;if(file.size>128*1024*1024)throw Error('A tervfájl túl nagy.');const value=JSON.parse(await file.text());let candidate;if(value.schema==='lu-location-canvas-export-v1')candidate=normalizeCanvas(value.current_draft);else if(['lu-location-layout-user-draft-v1','lu-location-layout-proposal-v1'].includes(value.schema))candidate=catalogueCanvas(context.catalogue,{initial:value.state||value.initial});else throw Error('Nem támogatott helyszínterv-formátum.');
    const ids=new Set(candidate.nodes.map(n=>n.id));for(const n of state.nodes)if(n.source_id&&!ids.has(n.id)){candidate.nodes.push({...copy(n),placed:false,parent_id:null});for(const tid of n.type_ids)if(!candidate.types.some(t=>t.id===tid))candidate.types.push(copy(state.types.find(t=>t.id===tid)));}candidate=normalizeCanvas(candidate);
    modal('Betöltött helyszínterv áttekintése',body=>{body.append(el('p',file.name+' · '+candidate.nodes.length+' csomópont. A fájlból csak új piszkozat készül; a szerver előzménye és a jóváhagyásai nem lesznek felülírva.'));return()=>null;},()=>{change(s=>{s.nodes=candidate.nodes;s.types=candidate.types;});collapsed=new Set(canvasChildren(state,WORLD_ROOT).filter(n=>canvasChildren(state,n.id).length).map(n=>n.id));selected=WORLD_ROOT;renderGraph();fit();tell('A betöltött terv új piszkozatként előkészítve.');},'Betöltés piszkozatként');});
  function togglePanel(panel){const visible=shell.classList.toggle('lc-show-'+panel);(panel==='palette'?paletteButton:inspectorButton).setAttribute('aria-expanded',String(visible));}
  function setFocusMode(active){
    focusMode=active;shell.classList.toggle('lc-focus-mode',active);document.body.classList.toggle('lu-location-focus',active);
    shell.classList.remove('lc-show-palette','lc-show-inspector');paletteButton.setAttribute('aria-expanded','false');inspectorButton.setAttribute('aria-expanded','false');
    fullButton.textContent=active?'Kilépés a teljes képernyőből':'Teljes képernyő';fullButton.setAttribute('aria-pressed',String(active));fullButton.title=active?'Kilépés: Esc':'Minden menü elrejtése, csak a tervezővászon';
    if(!active)fullButton.focus({preventScroll:true});
  }
  async function exitFullscreen(){if(document.fullscreenElement===shell)try{await document.exitFullscreen();}catch{}nativeFullscreen=false;setFocusMode(false);}
  async function fullscreen(){
    if(focusMode){await exitFullscreen();return;}
    setFocusMode(true);board.focus({preventScroll:true});
    // The edge-to-edge workspace also works where native fullscreen is unavailable.
    if(document.fullscreenEnabled&&shell.requestFullscreen)try{await shell.requestFullscreen();}catch{}
  }
  document.addEventListener('fullscreenchange',()=>{if(document.fullscreenElement===shell)nativeFullscreen=true;else if(nativeFullscreen){nativeFullscreen=false;setFocusMode(false);}},{signal});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&focusMode&&!dialog.open){e.preventDefault();exitFullscreen();}},{signal});
  function paletteDrag(control,value){let start=null,ghost=null,moved=false;control.addEventListener('pointerdown',e=>{if(e.button!==0||e.pointerType==='touch')return;start={x:e.clientX,y:e.clientY};control.setPointerCapture(e.pointerId);},{signal});control.addEventListener('pointermove',e=>{if(!start)return;if(!moved&&Math.hypot(e.clientX-start.x,e.clientY-start.y)<6)return;e.preventDefault();moved=true;if(!ghost){ghost=el('div',value.type?typeName(value.id):nodeName(value.id),'lc-ghost');document.body.append(ghost);}ghost.style.left=e.clientX+12+'px';ghost.style.top=e.clientY+12+'px';},{signal});control.addEventListener('pointerup',e=>{start=null;if(!moved)return;moved=false;ghost?.remove();ghost=null;const target=document.elementFromPoint(e.clientX,e.clientY)?.closest('.lc-node')?.dataset.node;if(target){carry=value;selectNode(target);}},{signal});control.addEventListener('pointercancel',()=>{start=null;moved=false;ghost?.remove();ghost=null;},{signal});control.addEventListener('dragstart',e=>e.preventDefault(),{signal});}
  const pointers=new Map();let gesture=null,suppressClick=false;
  const relative=e=>{const r=board.getBoundingClientRect();return{x:e.clientX-r.left,y:e.clientY-r.top};};
  const midpoint=()=>{const [a,b]=[...pointers.values()];return{x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.hypot(a.x-b.x,a.y-b.y)};};
  board.addEventListener('pointerdown',e=>{
    if(e.button!==0)return;const p=relative(e);pointers.set(e.pointerId,p);
    if(pointers.size===2){board.setPointerCapture(e.pointerId);const mid=midpoint();gesture={kind:'pinch',camera:{...camera},mid};suppressClick=true;return;}
    const card=e.target.closest('.lc-node'),port=e.target.closest('.lc-port-out');
    if(port){port.setPointerCapture(e.pointerId);gesture={kind:'link',id:card.dataset.node,start:p,moved:false};return;}
    const title=e.target.closest('.lc-node-title');if(title){title.setPointerCapture(e.pointerId);gesture={kind:'node',id:card.dataset.node,ids:descendants(state,card.dataset.node),start:p,moved:false,layout:{...layout,positions:new Map([...layout.positions].map(([id,p])=>[id,{...p}]))}};return;}
    if(card)return;board.setPointerCapture(e.pointerId);gesture={kind:'pan',start:p,camera:{...camera}};board.classList.add('lc-panning');
  },{signal});
  board.addEventListener('pointermove',e=>{
    if(!pointers.has(e.pointerId)||!gesture)return;const p=relative(e);pointers.set(e.pointerId,p);e.preventDefault();
    if(gesture.kind==='pinch'&&pointers.size===2){const mid=midpoint(),origin=gesture.mid;camera=zoomCanvas(gesture.camera,gesture.camera.z*mid.d/Math.max(1,origin.d),origin);camera.x+=mid.x-origin.x;camera.y+=mid.y-origin.y;applyCamera();return;}
    if(gesture.kind==='pan'){camera={...gesture.camera,x:gesture.camera.x+p.x-gesture.start.x,y:gesture.camera.y+p.y-gesture.start.y};applyCamera();return;}
    if(gesture.kind==='node'){const dx=(p.x-gesture.start.x)/camera.z,dy=(p.y-gesture.start.y)/camera.z;if(Math.hypot(dx,dy)<5&&!gesture.moved)return;gesture.moved=true;for(const id of gesture.ids){const box=gesture.layout.positions.get(id);if(!box)continue;const next={...box,x:Math.max(0,box.x+dx),y:Math.max(0,box.y+dy)};layout.positions.set(id,next);const card=world.querySelector('[data-node="'+id+'"]');if(card){card.style.left=next.x+'px';card.style.top=next.y+'px';}}updateLines();return;}
    if(gesture.kind==='link'){if(Math.hypot(p.x-gesture.start.x,p.y-gesture.start.y)>5)gesture.moved=true;const start=layout.positions.get(gesture.id);updateLines({x:start.x+start.width/2,y:start.y+start.height,toX:(p.x-camera.x)/camera.z,toY:(p.y-camera.y)/camera.z});}
  },{signal});
  board.addEventListener('pointerup',e=>{
    const p=relative(e),g=gesture;pointers.delete(e.pointerId);if(pointers.size){gesture=null;return;}gesture=null;board.classList.remove('lc-panning');
    if(g?.kind==='node'&&g.moved){suppressClick=true;attempt(()=>change(s=>moveCanvasBranch(s,g.id,g.layout,(p.x-g.start.x)/camera.z,(p.y-g.start.y)/camera.z)));}
    if(g?.kind==='link'&&g.moved){suppressClick=true;const child=document.elementFromPoint(e.clientX,e.clientY)?.closest('.lc-node')?.dataset.node;attempt(()=>{if(!child)throw Error('A kapcsolat végét húzd a gyermekhely kártyájára.');change(s=>reparentCanvas(s,child,g.id));});}updateLines();cache();
  },{signal});
  board.addEventListener('pointercancel',()=>{pointers.clear();gesture=null;board.classList.remove('lc-panning');renderGraph();},{signal});board.addEventListener('click',e=>{if(suppressClick){suppressClick=false;e.preventDefault();e.stopImmediatePropagation();}}, {capture:true,signal});
  board.addEventListener('wheel',e=>{if(!e.ctrlKey&&!e.metaKey)return;e.preventDefault();zoomAt(camera.z*Math.exp(-e.deltaY*.0015),relative(e));},{passive:false,signal});
  board.addEventListener('keydown',e=>{if(e.target!==board)return;if(['+','=','-','0','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Escape'].includes(e.key))e.preventDefault();if(e.key==='+'||e.key==='=')zoomAt(camera.z*1.2);else if(e.key==='-')zoomAt(camera.z/1.2);else if(e.key==='0')fit();else if(e.key==='Escape'){carry=null;linkParent=null;showHelp();}else{const dx=e.key==='ArrowLeft'?60:e.key==='ArrowRight'?-60:0,dy=e.key==='ArrowUp'?60:e.key==='ArrowDown'?-60:0;camera.x+=dx;camera.y+=dy;applyCamera();cacheSoon();}},{signal});
  let boardSize={width:board.clientWidth,height:board.clientHeight};
  search.oninput=renderPalette;const resize=new ResizeObserver(()=>{if(destroyed)return;const next={width:board.clientWidth,height:board.clientHeight};camera.x+=(next.width-boardSize.width)/2;camera.y+=(next.height-boardSize.height)/2;boardSize=next;if(layout){applyCamera();cacheSoon();}});resize.observe(board);
  if(initialSelection&&state.nodes.some(node=>node.id===initialSelection)){selected=initialSelection;let node=state.nodes.find(node=>node.id===selected);while(node?.parent_id){collapsed.delete(node.parent_id);node=state.nodes.find(parent=>parent.id===node.parent_id);}}
  dirty=JSON.stringify(state)!==JSON.stringify(base);renderGraph();renderPalette();updateStatus();
  if(local&&Number.isFinite(camera.x)&&Number.isFinite(camera.y)&&camera.z>0)applyCamera();else if(board.clientWidth<650)focusNode(selected);else fit();if(!local)tell(t('places.startHint'));
  return{destroy(){clearTimeout(cacheTimer);cache();destroyed=true;abort.abort();resize.disconnect();if(document.fullscreenElement===shell)document.exitFullscreen().catch(()=>{});document.body.classList.remove('lu-location-focus');dialog.close();dialog.remove();document.querySelectorAll('.lc-ghost').forEach(n=>n.remove());}};
}
