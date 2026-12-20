import {projectArt} from './play-project-art.js';
import {ROOM,JIWAN,KORNEL,CANOPY_LINE} from './play-dorm.js';
export {ROOM,JIWAN,KORNEL,CANOPY_LINE};

// Coordinates belong to the photograph. Project through the same camera as the exits.
const objects=[
  {id:'notebook',x:.302,y:.511,detailX:.355,title:'Nyitott füzet',owner:JIWAN,
    detail:'Az ablak melletti asztalon egy füzet hever nyitva. A szélénél épp elfér a fonendoszkóp.',
    lines:[
      '*A füzetre mutatok.* Melyik magyar szón akadtál fenn legutóbb?',
      'Kikérdezzelek a füzetből? Te választod az oldalt.',
      'Van egy jó szavam a füzetedbe. „Hazakísérlek.” Kipróbáljuk?'
    ]},
  {id:'model',x:.91,y:.51,title:'Épületmakett',owner:KORNEL,
    detail:'A vágólapon apró, törtfehér épület áll. Ha szemmagasságig lehajolok, belátok az ablakain.',
    lines:[
      CANOPY_LINE,
      'Ha most besétálnék ebbe a házba, mi lenne az első, amit meglátnék?',
      '*Leguggolok a maketthez.* Hol lenne itt egy jó hely kettőnknek?'
    ],
    canopy:{
      detail:'A törtfehér falak mellett rögtön feltűnik a piros előtető. Apró fák keretezik.',
      lines:[
        '*Lehajolok a makett mellé.* A piros előtető rögtön odavonzza a szemem. Neked hogy tetszik?',
        'Honnan éri a nap a fákat? Megmutatod a lámpával?',
        'Én már tudom, hova ülnék le egy kávéval. Te melyik fát választanád?'
      ]}},
  {id:'lamp',x:.896,y:.33,title:'Sárga asztali lámpa',owner:KORNEL,
    detail:'A sárga lámpa hosszú, csuklós karja egészen a makett fölé ér.',
    lines:[
      '*A lámpára mutatok.* Ezzel szoktad kipróbálni, hova esik majd az árnyék?',
      'Mutatsz egy naplementét a maketten? Tartom a lámpát, te szólj, merre vigyem.'
    ],
    alternate:{owner:JIWAN,lines:[
      'Idáig is elér a sárga lámpa fénye, amikor este tanulsz?',
      '*A lámpára pillantok.* Neked mi segít jobban tanulni, a csend vagy egy kis társaság?'
    ]}},
  {id:'left-bed',x:.15,y:.8,title:'Ágy az ablaknál',owner:JIWAN,
    detail:'A kék takaró egészen a radiátorig ér. A párna mellől pont a szemközti házra látni.',
    lines:[
      '*Az ablak felé biccentek.* Leülhetek egy percre az ágy szélére?',
      'Innen reggel a fényre ébredsz, vagy előbb ébreszt fel az utca?'
    ]},
  {id:'right-bed',x:.9,y:.8,title:'Ágy az ajtónál',owner:KORNEL,
    detail:'A bordó ágytakarón összegyűrt szürke felső. Az ágy végéből épp rálátni a makettre.',
    lines:[
      '*Az ágy szélére mutatok.* Megnézhetem innen is a makettedet?',
      'Van kedved félretenni egy kicsit a munkát? Leülhetnénk ide beszélgetni.'
    ]}
];

export const dormProject=id=>objects.find(item=>item.owner===id&&['notebook','model'].includes(item.id));

function present(place,id){
  return id&&place.people?.find(p=>p.id===id&&p.can_talk!==false&&p.posture!=='sleep'&&
    !/(?:^|[^\p{L}])(?:elalszik|alszik|aluszik|alvás|szundít)(?!\p{L})/iu.test(p.activity||''));
}

// Never reuse a previous visit's targets, including the same place with a new photograph.
function currentRoom(place){
  const scene=place?.room_scene;
  if(!scene?.owner||!scene.key||!Array.isArray(scene.objects)||!place.node?.location_id||place.image_busy||
    scene.image_id&&scene.image_id!==place.image_id||scene.image_sha256&&scene.image_sha256!==place.image_sha256||
    scene.location_id&&scene.location_id!==place.node.location_id)return null;
  return scene;
}

// Only the visible cast can receive lines. The building roster and private schedules
// are deliberately ignored, including when a roommate is elsewhere in the dorm.
export function roomObjects({place,here,blocked,draft},box){
  if(blocked||draft||!place?.node?.id||here!==place.node.id||!box||place.image_busy)return [];
  const scene=currentRoom(place);
  if(!scene&&place.node.location_id!==ROOM)return [];
  const prop=roomProp(place);
  const {W,H,iw,ih,dx,dy,s}=box;
  const result=[];
  for(const item of scene?.objects??objects){
    const x=dx+iw*s*item.x,y=dy+ih*s*item.y;
    if(!(x>=20&&x<=W-20&&y>=20&&y<=H-20))continue;
    const canopy=!scene&&item.canopy&&place.room_project?.stage==='canopy';
    const view=canopy?item.canopy:scene?.stage==='done'&&item.done||item;
    const owner=scene?.owner??item.owner;
    const person=present(place,owner)||(!scene&&item.alternate&&present(place,item.alternate.owner));
    const focus=prop?.objectId===item.id?prop:null;
    const lines=person?.id===owner?view.lines??item.lines:item.alternate?.lines;
    const follow=person?.room_return?.object===item.id&&person.id===owner?person.room_return:null;
    const main=scene?scene.objects[0]:dormProject(owner);
    const project=person&&person.id===owner&&main?.id===item.id?person.personal_decision?.story:null;
    result.push({id:item.id,x,y,title:view.title??item.title,detail:view.detail??item.detail,
      ...(project?{project}:{}),
      detailX:focus?.x??item.detailX??item.x,detailY:focus?.y??item.detailY??item.y,
      recipient:person?.id,name:person?.name,prop:focus,sceneKey:scene?.key,
      image:canopy?place.room_project.url:null,
      ...(follow?{cue:follow.cue}:{}),
      lines:person&&Array.isArray(lines)?[...new Set([...(follow?.lines||[]),...lines])]:[]});
  }
  return result;
}

// A clock tick, scene change or restored draft can invalidate a previously offered line.
export function roomChoice(state,box,offer,text){
  if(state.busy||!text)return null;
  const item=roomObjects(state,box).find(o=>o.id===offer.id);
  if(!item||item.sceneKey!==offer.sceneKey||item.recipient!==offer.recipient||!item.lines.includes(text))return null;
  return {person:present(state.place,item.recipient),objectId:item.id,text};
}

function element(tag,label){
  const el=document.createElement(tag);
  if(tag==='button')el.type='button';
  if(label)el.textContent=label;
  return el;
}

// Original tabletop miniatures. The visible dimensions are relative to the
// photographed surface, not the screen. Each view shares the same drawing.
// Only these literal paths enter the SVG markup.
const drawings={
  tools:{height:63,ink:'#9f7045',body:`
    <rect x="1" y="1" width="98" height="59" rx="1" fill="#573926"/>
    <rect x="1" y="1" width="96" height="56" rx="1" fill="currentColor"/>
    <rect x="1" y="1" width="96" height="56" fill="url(#paper)"/>
    <path d="M2 5Q64 2 96 5M1 22Q20 21 44 24T97 23M4 35L96 36M4 51Q19 50 42 51T96 51" stroke="#57361b" stroke-width=".8" opacity=".48" fill="none"/>
    <g fill="#4a3324"><circle cx="6" cy="6" r="1.8"/><circle cx="92" cy="6" r="1.8"/><circle cx="6" cy="52" r="1.8"/><circle cx="92" cy="52" r="1.8"/></g>
    <path d="M15 16H76M22 18V50M42 20V47M55 19V49M77 21V42" stroke="#432508" opacity=".54" stroke-width="5"/>
    <path d="M12 16H84" stroke="#40362b" stroke-width="4"/><path d="M12 14H84" stroke="#e1cfad" stroke-width="1"/>
    <rect x="18" y="9" width="5" height="41" rx="2" fill="#dfad69"/>
    <path d="M10 7H30L35 13 27 11H10Z" fill="#394144" stroke="#23201a"/>
    <path d="M38 47L40 25 55 9M56 47L53 24 40 9" stroke="#404040" stroke-width="4" fill="none"/>
    <path d="M37 48L41 27M57 48L53 27" stroke="#8d2718" stroke-linecap="round" stroke-width="6"/>
    <circle cx="47" cy="18" r="4" fill="url(#metal)"/>
    <path d="M69 7V45M81 11V48" stroke="#c0b9a2" stroke-width="2"/>
    <path d="M69 8V23M81 11V26" stroke="#212321" stroke-linecap="round" stroke-width="7"/>
    <path d="M66 20H72M78 24H84" stroke="#d7a646" stroke-width="2"/>`},
  cable:{height:63,ink:'#313738',body:`
    <g fill="none" stroke-width="5">
      <ellipse cx="46" cy="36" rx="43" ry="23" stroke="#191d20"/>
      <ellipse cx="47" cy="30" rx="43" ry="24" stroke="currentColor"/>
      <ellipse cx="48" cy="26" rx="43" ry="23" stroke="#171919"/>
      <ellipse cx="48" cy="24" rx="39" ry="21" stroke="currentColor"/>
      <ellipse cx="46" cy="26" rx="34" ry="18" stroke="#282b2a"/>
      <ellipse cx="46" cy="24" rx="30" ry="16" stroke="currentColor"/>
      <path d="M26 41Q58 47 94 13M34 57Q59 62 95 43" stroke="currentColor"/>
    </g>
    <g fill="none" stroke="#fffae7" opacity=".47">
      <path d="M11 19Q20 6 46 5M3 32C0 49 36 62 72 52M15 32Q39 63 94 11M32 54Q61 61 95 41"/>
      <ellipse cx="49" cy="23" rx="39" ry="20"/>
    </g>
    <g fill="#d2a92d" stroke="#644915"><path d="M31 3L39 2 42 11 34 14Z"/><path d="M38 40L46 41 44 61 36 60Z"/></g>
    <path d="M80 20L88 13M81 48L90 44" stroke="#e7e0c3" stroke-width="7"/>
    <path d="M93 14L99 9M94 43L99 40" stroke="#c58144" stroke-width="2"/>`},
  toast:{height:60,ink:'#dedacd',body:`
    <ellipse cx="50" cy="31" rx="49" ry="28" fill="#867566"/>
    <ellipse cx="50" cy="28" rx="49" ry="27" fill="currentColor"/>
    <ellipse cx="50" cy="28" rx="43" ry="23" fill="none" stroke="#bca987"/>
    <ellipse cx="50" cy="28" rx="36" ry="18" fill="#746651" opacity=".32"/>
    <ellipse cx="50" cy="30" rx="34" ry="17" fill="#eee7d9"/>
    <g fill="#a4571d" stroke="#6b3514" stroke-width="2">
      <path d="M11 30L23 14Q23 3 39 8L61 15 44 43Z"/>
      <path d="M37 38L49 18Q44 11 57 11L81 14Q97 17 85 25L71 46Z"/>
    </g>
    <path d="M16 28L27 14Q26 8 37 10L55 15 42 37Z" fill="#e2aa5c"/>
    <path d="M41 35L54 19Q50 12 59 14L80 17Q90 17 81 24L69 41Z" fill="#dda45d"/>
    <path d="M27 21L41 25M32 16L45 20M58 19L77 23M54 24L73 28M51 29L69 33" stroke="#a0541d" stroke-linecap="round" opacity=".72" stroke-width="2"/>
    <path d="M51 16L63 18 58 24 46 21Z" fill="#f3d996"/>`},
  record:{height:83,ink:'#8c4334',body:`
    <circle cx="63" cy="41" r="36" fill="#161819"/>
    <g stroke="#3b3b39" fill="none">
      <circle cx="63" cy="41" r="32"/><circle cx="63" cy="41" r="29"/><circle cx="63" cy="41" r="26"/>
      <circle cx="63" cy="41" r="23"/><circle cx="63" cy="41" r="20"/><circle cx="63" cy="41" r="17"/>
    </g>
    <path d="M63 41L82 12 89 18ZM63 41L85 67 77 73Z" fill="#fff7cd" opacity=".13"/>
    <circle cx="63" cy="41" r="12" fill="#d8ae5b"/>
    <path d="M1 5L61 1 66 77 5 82Z" fill="currentColor" stroke="#513e2c"/>
    <circle cx="33" cy="37" r="17" fill="#e0b367"/>
    <path d="M4 46L15 34 28 44 34 41 51 24 63 38 66 77 5 81Z" fill="#35464a"/>
    <path d="M3 56L21 48 32 52 49 42 64 50 66 77 5 81Z" fill="#16292f"/>
    <path d="M8 13L38 11M8 16L30 15M36 72L59 70" stroke="#f1debb" stroke-width="1.3"/>
    <path d="M1 5L61 1 66 77 5 82Z" fill="url(#paper)"/>`},
  map:{height:68,ink:'#c94833',body:`
    <path d="M1 2L33 5 64 1 99 5V67L65 63 33 67 1 64Z" fill="#e0dcca"/>
    <path d="M2 19L27 12 32 26 19 36 2 32ZM61 38L77 39 85 64 65 61 48 52Z" fill="#96a970"/>
    <path d="M2 61Q41 55 38 38T65 2" stroke="#7798ac" stroke-width="5" fill="none"/>
    <path d="M5 8L40 55 96 17M13 57L38 19 89 9 87 56M24 37L74 17 95 54" stroke="#8f8577" fill="none" stroke-width=".92"/>
    <path d="M33 5L64 1 65 63 33 67Z" fill="#695a32" opacity=".18"/>
    <path d="M33 6V67M64 1L65 63" stroke="#fff9df" opacity=".7"/>
    <path d="M11 45L33 33 51 39 62 25 79 21M71 17C78 7 92 19 84 27S64 24 74 14" stroke="currentColor" fill="none" stroke-width="2.8" stroke-linecap="round"/>
    <circle cx="11" cy="45" r="3" fill="currentColor"/>`},
  towel:{height:49,ink:'#557277',body:`
    <path id="cloth" d="M3 16Q3 13 9 12L37 1 96 9Q101 11 97 25Q101 32 96 35L72 48 6 38Q0 37 4 27Q0 21 3 16Z" fill="currentColor"/>
    <path d="M3 16L36 1 97 9 72 25Z" fill="#ffffee" opacity=".2"/>
    <path d="M97 10L72 25 72 48 96 35Q100 30 97 25Q100 15 97 10" opacity=".27"/>
    <path d="M4 27Q11 25 72 36L97 24M72 26V43" stroke="#1b1511" stroke-width="2" fill="none" opacity=".54"/>
    <path d="M5 17L70 26M7 29L69 38M76 26L95 14M75 38L95 28" stroke="#fff6d2" fill="none" opacity=".36"/>
    <path d="M83 8L56 22V45M77 7L49 21V44" stroke="#ebe4cf" stroke-width="3" fill="none" opacity=".84"/>
    <use href="#cloth" fill="url(#paper)" opacity=".08"/>`},
  mug:{height:83,ink:'#476472',body:`
    <ellipse cx="46" cy="76" rx="40" ry="6" fill="#25130c" opacity=".45"/>
    <path d="M69 25C107 10 101 66 66 58" stroke="currentColor" stroke-width="9" fill="none"/>
    <path d="M71 22C104 12 100 59 69 55" stroke="#fff4e3" opacity=".52" stroke-width="2" fill="none"/>
    <path d="M3 13H76L71 67C69 82 10 82 8 67Z" fill="currentColor"/>
    <path d="M3 13H76L71 67C69 82 10 82 8 67Z" fill="url(#glaze)"/>
    <ellipse cx="39.5" cy="13" rx="36" ry="11.5" fill="#dbd0b6" stroke="#f6eee1" stroke-width="2"/>
    <ellipse cx="39.5" cy="15" rx="32" ry="7.5" fill="#432914"/>
    <path d="M14 15Q21 10 37 12M14 29L18 60" fill="none" stroke="#fff3c9" stroke-width="2" opacity=".45"/>`},
  bottle:{height:245,ink:'#536b68',body:`
    <ellipse cx="50" cy="237" rx="49" ry="8" opacity=".5"/>
    <path d="M25 29H75V45C75 59 94 60 94 84V226C94 243 6 243 6 226V84C6 60 25 59 25 45Z" fill="currentColor"/>
    <path d="M25 29H75V45C75 59 94 60 94 84V226C94 243 6 243 6 226V84C6 60 25 59 25 45Z" fill="url(#glaze)"/>
    <rect x="20" y="6" width="60" height="29" rx="6" fill="#2f3230"/><rect x="20" y="6" width="60" height="29" rx="6" fill="url(#glaze)"/>
    <ellipse cx="50" cy="7" rx="29" ry="5" fill="#545653"/>
    <path d="M25 47Q55 52 75 47M6 93Q50 102 94 93M9 220Q49 231 92 220" fill="none" stroke="#eadabb" opacity=".45" stroke-width="3"/>
    <path d="M22 90V192M17 81Q19 68 28 62" fill="none" stroke="#fff" opacity=".3" stroke-width="4"/>
    <path d="M50 104V203" stroke="#171a19" opacity=".3" stroke-width="5"/>`},
  plant:{height:118,ink:'#ad6244',body:`
    <ellipse cx="51" cy="111" rx="35" ry="6" opacity=".39"/>
    <path d="M13 63H87L77 106C76 117 25 117 24 106Z" fill="currentColor"/>
    <path d="M13 63H87L77 106C76 117 25 117 24 106Z" fill="url(#glaze)"/>
    <path d="M11 59V71Q50 84 89 71V59" fill="currentColor"/>
    <ellipse cx="50" cy="59" rx="37" ry="9" stroke="#d89170" stroke-width="3" fill="#39271c"/>
    <path d="M49 60Q55 25 43 12M52 56L24 25M54 38L71 22" fill="none" stroke="#455729" stroke-width="3"/>
    <path d="M43 40Q5 43 1 20Q27 12 43 40M52 43Q62 14 95 14Q80 49 52 43M49 28Q24 12 33 1Q52 0 49 28M56 36Q78 25 99 55Q68 57 56 36" fill="#496129"/>
    <path d="M45 42Q28 14 16 19Q33 41 45 42M54 34Q48 6 73 4Q68 27 54 34M49 53Q25 37 13 56Q38 63 49 53M50 53Q74 37 87 64Q66 67 50 53" fill="#81924b"/>`},
  frame:{height:82,ink:'#70513a',body:`
    <path d="M2 4L98 1V80L2 81Z" fill="currentColor" stroke="#472b17" stroke-width="2"/>
    <path d="M4 6L94 3 88 10 10 13Z" fill="#fff5c3" opacity=".4"/>
    <path d="M10 12L90 10V70L10 73Z" fill="#e8dcc1" stroke="#38231b" stroke-width="1.5"/>
    <path d="M16 17L84 15V65L16 68Z" fill="#97afbf"/>
    <path d="M16 39L32 31 39 35 62 24 84 37V44H16Z" fill="#405443"/>
    <path d="M16 43L84 41V65L16 68Z" fill="#517981"/>
    <path d="M17 55L45 54M27 60L52 58M54 47L82 46" stroke="#d6dbcd" stroke-width="1.6"/>
    <path d="M55 49L63 37 63 49H55" fill="#f3eee1"/>
    <path d="M16 17L84 15 16 59Z" fill="#fff" opacity=".16"/>`}
};

const relative=n=>Number.isFinite(n)&&n>=0&&n<=1;
export function roomProp(place){
  const scene=currentRoom(place),p=scene?.prop;
  if(scene?.stage!=='done'||!p||!Object.hasOwn(drawings,p.kind)||!relative(p.x)||!relative(p.y)||
     !Number.isFinite(p.width)||p.width<=0||p.width>.4)return null;
  const objectId=p.objectId??scene.objects[0]?.id;
  if(!objectId||!scene.objects.some(o=>o.id===objectId))return null;
  return {x:p.x,y:p.y,width:p.width,kind:p.kind,objectId,
    angle:Number.isFinite(p.angle)?p.angle:0,tilt:Number.isFinite(p.tilt)?p.tilt:0,
    color:/^#[0-9a-f]{6}$/i.test(p.color)?p.color:drawings[p.kind].ink};
}

let drawingId=0;
const svgNS='http://www.w3.org/2000/svg';
function miniature(p){
  const art=drawings[p.kind],svg=document.createElementNS(svgNS,'svg'),prefix='lu-prop-'+(++drawingId)+'-';
  svg.setAttribute('viewBox','0 0 100 '+art.height);
  svg.classList.add('vn-miniature');
  svg.setAttribute('aria-hidden','true');
  svg.dataset.prop=p.kind;
  Object.assign(svg.style,{left:p.x*100+'%',top:p.y*100+'%',width:p.width*100+'%',color:p.color,
    transform:'translate(-50%,-50%) rotate('+p.angle+'deg) rotateX('+p.tilt+'deg)'});
  const shades=`<defs>
    <linearGradient id="glaze">
      <stop stop-opacity=".38"/><stop offset=".23" stop-color="#fff5cb" stop-opacity=".28"/>
      <stop offset=".46" stop-opacity="0"/><stop offset=".88" stop-opacity=".45"/><stop offset="1" stop-opacity=".19"/>
    </linearGradient>
    <linearGradient id="paper" x2="70%" y2="100%">
      <stop stop-color="#fff5cd" stop-opacity=".24"/><stop offset=".62" stop-opacity="0"/><stop offset="1" stop-opacity=".22"/>
    </linearGradient>
    <linearGradient id="metal" x2="0" y2="100%">
      <stop stop-color="#9d794d"/><stop offset=".34" stop-color="#f9da97"/><stop offset=".7" stop-color="#8f6835"/><stop offset="1" stop-color="#c1a05f"/>
    </linearGradient>
  </defs>`;
  // A scene and one or more detail crops can be displayed simultaneously.
  svg.innerHTML=(shades+art.body).replace(/(id="|href="#|url\(#)/g,'$1'+prefix);
  return svg;
}

export function syncRoomProp(scene,place,enabled){
  const old=scene?.querySelector(':scope > .vn-room-prop');
  const prop=enabled&&roomProp(place);
  if(!scene||!prop){old?.remove();return;}
  const key=JSON.stringify([place.room_scene.key,place.image_id,prop]);
  if(old?.dataset.signature===key)return;
  old?.remove();
  const layer=element('div');
  layer.className='vn-room-prop';layer.dataset.signature=key;
  layer.setAttribute('aria-hidden','true');
  layer.append(miniature(prop));
  scene.querySelector(':scope > .vn-bg-current')?.after(layer);
}

// Inspect the very same photograph, even when nobody is here to talk.
function closeup(photo,item){
  const clip=element('div'),view=element('div'),image=element('img');
  clip.className='vn-object-detail';
  view.className='vn-object-crop';
  image.alt='';
  const original=photo.currentSrc||photo.src;
  if(item.image){
    image.className='vn-object-canopy';
    image.onerror=()=>{image.onerror=null;image.className='';image.src=original;};
  }
  image.src=item.image||original;
  view.append(image);
  const prop=item.prop;
  if(prop)view.append(miniature(prop));
  const aspect=photo.naturalWidth/photo.naturalHeight;
  const height=prop&&drawings[prop.kind].height*prop.width/100;
  const zoom=prop?Math.max(1,aspect/3,Math.min(10,.76/(3*height),.78/prop.width)):5;
  const clamp=(v,edge)=>Math.max(edge,Math.min(1-edge,v));
  const x=clamp(item.detailX,.5/zoom),y=clamp(item.detailY,aspect/(6*zoom));
  view.style.width=zoom*100+'%';
  view.style.transform='translate('+(-100*x)+'%,'+(-100*y)+'%)';
  clip.append(view);return clip;
}

function lineLabel(text){
  const label=element('span'),gesture=text.match(/^\*([^*]+)\*\s*/u);
  if(gesture)label.append(element('em',gesture[1]),' ',text.slice(gesture[0].length));
  else label.textContent=text;
  return label;
}

// Keep the panel beside the object when possible, sliding it into the gap
// between people instead of covering the person Palor is about to address.
export function panelLeft(W,width,x,actors){
  const preferred=x>=width+36?x-width-24:x+24;
  const occupied=[...actors,{left:x-24,right:x+24}];
  const clamp=v=>Math.max(12,Math.min(W-width-12,v));
  const score=left=>{
    const cover=occupied.reduce((sum,r)=>sum+Math.max(0,Math.min(r.right,left+width)-Math.max(r.left,left)),0);
    return cover*W+Math.abs(left-preferred);
  };
  const options=[preferred,12,W-width-12,...occupied.flatMap(r=>[r.left-width,r.right])];
  return options.map(clamp).reduce((best,v)=>score(v)<score(best)?v:best);
}

export function paintRoomObjects({scene,box,read,choose}){
  const old=scene.querySelector(':scope > .vn-room-objects');
  const state=read(),items=roomObjects(state,box);
  const photo=items.length&&scene.querySelector(':scope > img.vn-bg-current:not([hidden])');
  if(!photo?.naturalWidth){old?.remove();return;}
  const signature=JSON.stringify([items,state.immediate,photo.currentSrc,box.W,box.H]);
  // Loading a sprite can repaint the door layer while the player is choosing a line.
  if(old?.dataset.signature===signature)return;
  old?.remove();
  const layer=element('div');
  layer.className='vn-room-objects';layer.dataset.signature=signature;
  layer.setAttribute('role','group');layer.setAttribute('aria-label','Tárgyak a szobában');
  scene.append(layer);
  let trigger,panel;
  function close(restore=false){
    if(!panel)return;
    trigger.setAttribute('aria-expanded','false');
    const previous=trigger,oldPanel=panel;
    panel=trigger=null;oldPanel.remove();
    if(restore)previous.focus({preventScroll:true});
  }
  function inspect(pin,id){
    if(trigger===pin)return close(true);
    close();
    const now=read(),item=roomObjects(now,box).find(o=>o.id===id);
    if(now.busy||!item)return;
    panel=element('section');trigger=pin;
    pin.setAttribute('aria-expanded','true');
    panel.className='vn-object-panel';panel.tabIndex=-1;
    panel.setAttribute('role','dialog');panel.setAttribute('aria-label',item.title);
    const head=element('div'),exit=element('button','×');
    exit.setAttribute('aria-label','Bezárás');exit.onclick=()=>close(true);
    head.append(element('strong',item.title),exit);
    panel.append(head,closeup(photo,item));
    if(item.project){
      const note=element('div');note.className='play-project-note';
      note.innerHTML=projectArt(item.project);
      const text=element('div');
      text.append(element('strong',item.project.title),element('p',item.project.detail));
      note.append(text);panel.append(note);
    }
    if(item.cue)panel.append(element('p',item.name+' '+item.cue));
    if(!item.lines.length||item.prop)panel.append(element('p',item.detail));
    if(item.lines.length){
      panel.append(element('p',item.name+(now.immediate?' · Megszólítom':' · Szerkesztés küldés előtt')));
      item.lines.forEach((text,i)=>{
        const button=element('button');
        button.dataset.roomChoice=String(i+1);
        button.append(element('kbd',String(i+1)),lineLabel(text));
        button.onclick=()=>{
          if(!button.isConnected||!panel?.contains(button))return;
          const current=read(),action=roomChoice(current,box,item,text);
          if(!action||current.immediate!==now.immediate)return close(true);
          close();choose(action);
        };
        panel.append(button);
      });
    }
    layer.append(panel);
    const width=panel.offsetWidth,height=panel.offsetHeight;
    const origin=scene.getBoundingClientRect().left;
    const actors=Array.from(scene.querySelectorAll('.vn-figure:not([inert]) :is(.vn-sprite,.vn-standin,.vn-card)'))
      .map(el=>el.getBoundingClientRect()).filter(r=>r.width&&r.height)
      .map(r=>({left:r.left-origin-8,right:r.right-origin+8}));
    panel.style.left=panelLeft(box.W,width,item.x,actors)+'px';
    panel.style.top=Math.max(12,Math.min(box.H-height-12,item.y-height/2))+'px';
    panel.focus({preventScroll:true});
  }
  for(const item of items){
    const pin=element('button');
    pin.dataset.roomObject=item.id;
    if(item.cue)pin.dataset.followup='1';
    pin.style.left=item.x+'px';pin.style.top=item.y+'px';
    pin.setAttribute('aria-label',item.cue?item.title+' · '+item.name+' '+item.cue:item.title);pin.setAttribute('aria-expanded','false');
    pin.setAttribute('aria-haspopup','dialog');
    const label=element('span',item.cue?item.name+' · '+item.title:item.title);
    label.style.transform='translateX(clamp('+(8-item.x)+'px,-50%,calc('+(box.W-item.x-8)+'px - 100%)))';
    if(item.y<64){label.style.top='100%';label.style.bottom='auto';}
    pin.append(label);
    pin.onclick=()=>inspect(pin,item.id);
    layer.append(pin);
  }
  layer.onfocusout=e=>{if(panel&&!layer.contains(e.relatedTarget))close();};
  layer.onkeydown=e=>{
    if(!panel||e.isComposing||e.altKey||e.ctrlKey||e.metaKey)return;
    if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close(true);}
    else if(/^[1-9]$/.test(e.key)){
      // Play normally maps number keys to exits. Don't travel out while choosing.
      e.preventDefault();e.stopPropagation();
      if(!e.repeat)panel.querySelector('[data-room-choice="'+e.key+'"]')?.click();
    }
  };
}
