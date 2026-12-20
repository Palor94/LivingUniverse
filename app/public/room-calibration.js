import {isCabin,cabinPoseCandidate,seatConflict} from './play-seating.js';
import {lightPreview} from './play-lighting.js';
import {furnitureConflict} from './play-scene.js';
const clamp=(v,lo=0,hi=1)=>Math.max(lo,Math.min(hi,v));
const percent=x=>Math.round(x*10000)/100;
export function movedPose(start,dx,dy,resizing){
  return resizing?{...start,width:clamp(start.width+dx,.015,1)}:
    {...start,x:clamp(start.x+dx),y:clamp(start.y+dy)};
}

// Creator-only presentation editor. Preview is local; Save appends a server revision.
export async function openRoomCalibration({place,room,people,api,imageUrl,onSaved}){
  const cabin=isCabin(place);
  if(cabin)people=people.map(person=>({...person,room_poses:(person.room_poses||[]).filter(cabinPoseCandidate)}));
  const state=await api('/api/play/room-calibration/'+encodeURIComponent(place.node.id));
  if(state.image_id!==place.image_id||state.image_sha256!==place.image_sha256)throw Error('Közben megváltozott a háttér. Nyisd meg újra a helyszínt.');
  const current=state.record?.image_sha256===state.image_sha256?state.record.calibration:null;
  const initial=current||{floor:room?.floor?.map(([x,y,d])=>[x,y,d??.65])||[[.5,.9,.65]],views:room?.views||{},actorPoses:room?.actorPoses||{},foreground:room?.foreground||[],photoScale:room?.photoScale!==false,panorama:!!room?.panorama};
  let draft=structuredClone(initial);const dialog=document.createElement('dialog');dialog.className='room-calibration-editor';
  const node=(tag,text)=>{const n=document.createElement(tag);if(text)n.textContent=text;return n;};
  const heading=node('h2','Figurák illesztése a háttérhez');heading.id='room-calibration-title';dialog.setAttribute('aria-labelledby',heading.id);
  const help=node('p','Az alakot húzással helyezheted el, a sarokfogantyúval méretezheted. A többi beállított figura a képen marad. Csak ennek a háttérnek az illesztése változik.');
  if(cabin)help.textContent='Válassz ülő alakot és ülést. A csípőt igazítsd az ülőlaphoz, a szemet a fejtámlához. Rajzold körbe a takaró kormányt, műszerfalat vagy ajtót. Megfelelő póz nélkül külön portré látszik.';
  const preview=node('div'),bg=node('img'),tools=node('div');
  preview.className='room-calibration-preview';tools.className='room-fit-tools';
  bg.alt='Helyszín';bg.draggable=false;preview.append(bg);
  const controls=node('div');controls.className='room-calibration-controls';
  const labelled=(label,input)=>{const el=node('label',label);input.setAttribute('aria-label',label);el.append(input);controls.append(el);return input;};
  const actor=labelled('Szereplő',node('select')),expression=labelled('Póz',node('select')),kind=labelled('Mikor jelenjen meg?',node('select'));
  for(const p of people.filter(p=>p.room_poses?.length)){const o=node('option',p.name);o.value=p.id;actor.append(o);}
  for(const [value,label]of cabin?[['driver_seat','Vezetőülés'],['passenger_seat','Utasülés'],['rear_left','Bal hátsó ülés'],['rear_right','Jobb hátsó ülés']]:[['bedrest','Alvás / fekvő pihenés'],['bed','Ágyon pihenés'],['bench','Padon ülés'],['living','Nappali pihenés'],['towel','Törölközés'],['shower','Zuhanyzás'],['duty','Műszak'],['paperwork','Dokumentálás'],['meeting','Referáló'],['hospital','Kórházi munka'],['gym','Edzés'],['cafe_social','Kávézói társaság'],['sauna_towel','Szauna, törölközőben'],['coffee','Kávézás'],['shopping','Vásárlás'],['garden','Kerti tevékenység']]){const o=node('option',label);o.value=value;kind.append(o);}
  const inputs={};for(const [key,label,min,max]of [['x','Bal széle (%)',0,100],['y','Teteje (%)',0,100],['width','Szélessége (%)',1,100]]){const input=node('input');input.type='number';input.min=min;input.max=max;input.step='any';input.required=true;inputs[key]=labelled(label,input);}
  const flip=node('input');flip.type='checkbox';labelled('Vízszintes tükrözés',flip);
  if(!cabin)for(const [value,title] of [['bedseat','Ágy szélén ülés'],['seated_rest','Széken ülés'],['sofa','Kanapén ülés'],
    ['table_seat','Asztalnál ülés'],['sauna_bench','Szaunapadon ülés'],['sunbed','Napágyon fekvés']]){
    const option=node('option',title);option.value=value;kind.append(option);
  }
  const details=node('details'),summary=node('summary','Nézőpontok, padlópontok és előtértakarás');details.append(summary);
  const advanced=node('textarea');advanced.rows=8;advanced.setAttribute('aria-label','Nézőpontok, padló és előtértakaró sokszögek – 0 és 1 közötti képarányok');advanced.value=JSON.stringify({views:draft.views,floor:draft.floor,foreground:draft.foreground||[],photoScale:!!draft.photoScale},null,2);details.append(advanced,node('p','Az előtértakarás sokszögei a háttér eredeti részleteit rajzolják a figura elé (például ágykeret vagy asztallap).'));
  const status=node('p');status.setAttribute('role','status');const actions=node('div');actions.className='room-calibration-controls';
  const poseWarning=node('p','Ehhez a bútorhoz a kiválasztott póz nem illik. Válassz másik pózt vagy tevékenységet.');
  poseWarning.setAttribute('role','status');poseWarning.hidden=true;controls.append(poseWarning);
  const button=(text,fn,where=actions)=>{const b=node('button',text);b.type='button';b.onclick=fn;where.append(b);return b;};
  let mode='pose',polygon=[],drag=null;
  const figures=new Map(),history=[],personById=new Map(people.map(p=>[p.id,p]));
  const settings=()=>JSON.stringify({views:draft.views,floor:draft.floor,foreground:draft.foreground||[],photoScale:!!draft.photoScale},null,2);
  const remember=()=>{history.push(structuredClone(draft));if(history.length>50)history.shift();};
  const point=e=>{const r=preview.getBoundingClientRect();return [clamp((e.clientX-r.left)/r.width),clamp((e.clientY-r.top)/r.height)];};
  const cssPolygon=points=>'polygon('+points.map(([x,y])=>x*100+'% '+y*100+'%').join(',')+')';
  function renderGeometry(){
    for(const mark of preview.querySelectorAll('.room-fit-mark,.room-fit-mask,.room-fit-outline'))mark.remove();
    for(const poly of draft.foreground||[]){
      const mask=node('img');mask.src=bg.src;mask.alt='';mask.className='room-fit-mask';mask.style.clipPath=cssPolygon(poly);preview.append(mask);
    }
    if(mode==='mask'&&polygon.length>2){const outline=node('div');outline.className='room-fit-outline';outline.style.clipPath=cssPolygon(polygon);preview.append(outline);}
    const marks=mode==='mask'?polygon:mode==='floor'?draft.floor:[];
    for(const [i,[x,y]] of marks.entries()){
      const mark=node('span',String(i+1));mark.className='room-fit-mark';mark.style.left=x*100+'%';mark.style.top=y*100+'%';preview.append(mark);
    }
  }
  const choose=node('select');
  for(const [value,title] of [['pose','Alakok mozgatása'],['floor','Padló jelölése'],['mask','Bútor körberajzolása']]){const opt=node('option',title);opt.value=value;choose.append(opt);}
  choose.setAttribute('aria-label','Szerkesztési mód');tools.append(choose);
  const floorIndex=node('select'),scale=node('input');floorIndex.setAttribute('aria-label','Padlópont');
  scale.type='number';scale.min=1;scale.max=100;scale.step='any';scale.value=65;scale.setAttribute('aria-label','Álló alak magassága a kép százalékában');
  const scaleLabel=node('label','Magasság (%) ');scaleLabel.append(scale);tools.append(floorIndex,scaleLabel);
  function floorOptions(index=draft.floor.length){
    floorIndex.replaceChildren();
    for(let i=0;i<=draft.floor.length;i++){const opt=node('option',i===draft.floor.length?'Új padlópont':'Padlópont '+(i+1));opt.value=i;floorIndex.append(opt);}
    floorIndex.value=String(Math.min(index,draft.floor.length));scale.value=percent(draft.floor[Number(floorIndex.value)]?.[2]??.65);
  }
  floorIndex.onchange=()=>floorOptions(Number(floorIndex.value));
  function syncGeometry(){advanced.value=settings();renderGeometry();}
  const finish=button('Takarás rögzítése',()=>{
    if(polygon.length<3){status.textContent='Legalább három sarokpont szükséges.';return;}
    if((draft.foreground?.length||0)>=12){status.textContent='Legfeljebb 12 takarás rögzíthető.';return;}
    remember();(draft.foreground??=[]).push(polygon);polygon=[];syncGeometry();status.textContent='Takarás az előnézeten. A Mentés rögzíti a változást.';
  },tools);
  const removeMask=button('Utolsó takarás törlése',()=>{if(draft.foreground?.length){remember();draft.foreground.pop();syncGeometry();}},tools);
  const removePoint=button('Padlópont törlése',()=>{const i=Number(floorIndex.value);if(i<draft.floor.length&&draft.floor.length>1){remember();draft.floor.splice(i,1);floorOptions();syncGeometry();}},tools);
  button('Visszalépés',()=>{
    if(polygon.length){polygon.pop();renderGeometry();return;}
    if(!history.length)return;
    draft=history.pop();floorOptions();syncGeometry();loadActor();status.textContent='Visszavontam az utolsó szerkesztést.';
  },tools);
  choose.onchange=()=>{
    if(polygon.length){choose.value=mode;status.textContent='Előbb rögzítsd a takarást vagy vond vissza a pontjait.';return;}
    mode=choose.value;preview.dataset.mode=mode;finish.hidden=removeMask.hidden=mode!=='mask';floorIndex.hidden=scaleLabel.hidden=removePoint.hidden=mode!=='floor';
    status.textContent=mode==='floor'?'Kattints oda, ahová a talp kerül. A magasság az álló alak mérete a képhez képest.':mode==='mask'?'Kattintásokkal rajzold körbe a figura elé kerülő bútort. Utána rögzítsd a takarást.':'';
    renderGeometry();
  };
  preview.onclick=e=>{
    if(mode==='pose')return;
    const [x,y]=point(e);
    if(mode==='mask'){
      if(polygon.length>=30){status.textContent='Legfeljebb 30 sarokpont lehet.';return;}
      polygon.push([x,y]);renderGeometry();
    }else{
      const i=Number(floorIndex.value);
      if(!scale.reportValidity()||!Number(scale.value))return;
      if(i>=20){status.textContent='Legfeljebb 20 padlópont lehet.';return;}
      remember();draft.floor[i]=[x,y,Number(scale.value)/100];floorOptions(i);syncGeometry();
    }
  };
  advanced.onchange=()=>{
    try{
      const s=JSON.parse(advanced.value);
      if(!Array.isArray(s.floor)||!s.floor.length||!s.floor.every(p=>Array.isArray(p)&&p.length===3&&p.every(Number.isFinite))||!Array.isArray(s.foreground)||!s.foreground.every(poly=>Array.isArray(poly)&&poly.every(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite))))throw Error('Ellenőrizd a padló és a takarások pontjait.');
      remember();Object.assign(draft,{views:s.views,floor:s.floor,foreground:s.foreground,photoScale:s.photoScale});floorOptions();renderGeometry();status.textContent='';
    }catch(error){status.textContent=error.message;}
  };

  function draw(id,pose){
    const person=personById.get(id),sprite=person?.room_poses?.find(p=>p.expression===pose?.expression);
    let figure=figures.get(id);
    if(!sprite){if(figure)figure.hidden=true;return;}
    if(!figure){
      figure=node('div');figure.className='room-calibration-figure';figures.set(id,figure);figure.dataset.actor=id;
      const image=node('img'),handle=node('button','↔');image.alt=person.name;image.draggable=false;
      handle.type='button';handle.className='room-fit-handle';handle.setAttribute('aria-label',person.name+' méretezése');
      figure.append(image,handle);preview.append(figure);
      figure.onpointerdown=e=>{
        if(mode!=='pose'||e.button!==0||drag)return;e.preventDefault();
        if(id!==actor.value){actor.value=id;loadActor();}
        const [x,y]=point(e);drag={id,pointer:e.pointerId,x,y,start:figure.pose,resizing:e.target===handle,moved:false};
        figure.setPointerCapture(e.pointerId);
      };
      figure.onpointermove=e=>{
        if(!drag||drag.pointer!==e.pointerId||drag.id!==id)return;
        if(!drag.moved){remember();drag.moved=true;}
        const [x,y]=point(e),next=movedPose(drag.start,x-drag.x,y-drag.y,drag.resizing);
        for(const [key,input] of Object.entries(inputs))input.value=percent(next[key]);
        update(true);
      };
      figure.onpointercancel=figure.onlostpointercapture=figure.onpointerup=e=>{if(drag?.pointer===e.pointerId)drag=null;};
      handle.onkeydown=e=>{
        if(!['ArrowLeft','ArrowRight'].includes(e.key))return;e.preventDefault();
        actor.value=id;loadActor();remember();inputs.width.value=percent(clamp(figure.pose.width+(e.key==='ArrowRight'?.01:-.01),.015,1));update(true);
      };
    }
    const image=figure.querySelector('img'),src='/api/sprites/'+encodeURIComponent(sprite.id)+'?v='+encodeURIComponent(sprite.updated_at||'');
    if(image.getAttribute('src')!==src)image.src=src;
    figure.hidden=false;figure.pose=pose;figure.dataset.selected=id===actor.value?'yes':'no';
    image.style.transform=pose.flip?'scaleX(-1)':'';
    Object.assign(figure.style,{left:pose.x*100+'%',top:pose.y*100+'%',width:pose.width*100+'%'});
    if(!cabin)lightPreview(figure,bg,pose);
  }
  function update(commit=false){
    if(!actor.value)return;
    const pose={...draft.actorPoses[actor.value],expression:expression.value,kind:kind.value,x:Number(inputs.x.value)/100,y:Number(inputs.y.value)/100,width:Number(inputs.width.value)/100,flip:flip.checked,frameFit:true};
    const occupied=cabin&&Object.entries(draft.actorPoses).some(([id,p])=>id!==actor.value&&p.kind===pose.kind);
    poseWarning.hidden=cabin?!occupied&&!seatConflict(pose):!furnitureConflict(pose);
    if(cabin)poseWarning.textContent=occupied?'Az üléshez másik szereplő is tartozik. Ha egyszerre utaznak, mindkettő külön portrén jelenik meg.':'A sofőr és az utas póza eltér. Válassz hozzá illő ülést.';
    if(!Object.values(inputs).every(input=>input.value!==''&&input.validity.valid)||!pose.width||!pose.kind)return;
    if(commit)draft.actorPoses[actor.value]=pose;
    draw(actor.value,pose);
  }
  function loadActor(){
    for(const id of figures.keys())draw(id,draft.actorPoses[id]);
    for(const [id,pose] of Object.entries(draft.actorPoses))if(!figures.has(id))draw(id,pose);
    const person=personById.get(actor.value);expression.replaceChildren();
    for(const pose of person?.room_poses||[]){const option=node('option',pose.expression);option.value=pose.expression;expression.append(option);}
    const stored=draft.actorPoses[actor.value];
    const pose=stored&&(!cabin||cabinPoseCandidate(stored)&&Array.from(kind.options).some(o=>o.value===stored.kind))?stored:{x:clamp(.17+.37*(actor.selectedIndex%2)),y:.2,width:.28,kind:cabin?(actor.selectedIndex===0?'driver_seat':'passenger_seat'):'bedrest'};
    if(pose.expression&&!Array.from(expression.options).some(o=>o.value===pose.expression)){
      const retained=node('option',pose.expression+' (nincs kép)');retained.value=pose.expression;expression.append(retained);
    }
    if(pose.expression)expression.value=pose.expression;
    if(!Array.from(kind.options).some(o=>o.value===pose.kind)){const option=node('option',pose.kind);option.value=pose.kind;kind.append(option);}
    kind.value=pose.kind;for(const key of Object.keys(inputs))inputs[key].value=pose[key]*100;flip.checked=!!pose.flip;update();
  }
  inputs.width.min=.01;
  actor.onchange=loadActor;
  for(const input of [expression,kind,flip,...Object.values(inputs)])input.oninput=()=>{remember();update(true);};
  button('Alak hozzáadása',()=>{if(actor.value){remember();update(true);status.textContent='Az alak az előnézeten marad, választhatsz másik szereplőt.';}},controls);
  const close=()=>{dialog.close();dialog.remove();};button('Mégse',close);
  const save=button('Illesztés mentése',async()=>{
    save.disabled=true;
    try{
      if(polygon.length){status.textContent='Előbb rögzítsd a takarást vagy vond vissza a pontjait.';return;}
      for(const input of Object.values(inputs))if(actor.value&&!input.reportValidity())return;
      if(actor.value&&(!kind.value||!expression.value)){status.textContent='Válassz pózt és tevékenységet.';return;}
      const s=JSON.parse(advanced.value);
      const calibration={...draft,views:s.views,floor:s.floor,foreground:s.foreground,photoScale:s.photoScale};
      await api('/api/play/room-calibration/'+encodeURIComponent(place.node.id),{image_id:state.image_id,image_sha256:state.image_sha256,expected_revision:state.record?.revision||0,calibration});
      close();await onSaved();
    }catch(error){status.textContent=error.message;}finally{save.disabled=false;}
  });
  if(state.record?.previous?.image_sha256===state.image_sha256)button('Előző illesztés visszaállítása',()=>{
    remember();draft=structuredClone(state.record.previous.calibration);polygon=[];floorOptions();syncGeometry();loadActor();status.textContent='Az előző változat előnézete. A Mentés rögzíti.';
  });
  dialog.append(heading,help,tools,preview,controls,details,status,actions);document.body.append(dialog);
  dialog.addEventListener('cancel',()=>dialog.remove());dialog.showModal();
  if(!cabin)bg.onload=()=>{for(const figure of figures.values())if(figure.pose&&!figure.hidden)lightPreview(figure,bg,figure.pose);};
  if(imageUrl)bg.src=imageUrl;
  floorOptions();choose.onchange();loadActor();
  if(!actor.options.length)status.textContent=cabin?'Jelenleg nincs illeszthető ülő alak. A játékban a szereplők portréval látszanak.':'Jelenleg nincs itt szerkeszthető pózzal rendelkező szereplő. A korábbi illesztések megmaradnak.';
}
