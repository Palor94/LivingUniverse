// Detail a broad routine on the game clock. Looking at a card never rolls a new
// action, writes a schedule or needs a simulation loop. Windows are half-open.
import {draw} from '../offscreen-life.mjs';
import {localDay} from '../world-common.mjs';
import {kindOf,isSettlement,isRegion} from '../place-network.mjs';
import {placeChain} from './solo-activities.mjs';
import {lostSleep} from './daily-life.mjs';
import {leisureMoment} from './featured-leisure.mjs';

const clock=m=>[Math.floor(m/60)%24,m%60].map(n=>String(n).padStart(2,'0')).join(':');
const fixed=/alsz|alvás|ébreszt|fürd|zuhany|mosdó|vécé|\bwc\b|tisztálkod|szex|maszturb|szeretkez|ügyelet|szolgálat|őrség|vezet[ ,.]|járőr|műtét|órát tart|előadás|vizsg|edzés|tárgyal|értekez|találkoz|randevú|utaz|indul|ebédel|reggeliz|vacsoráz|vendég|szünet|párjával|barátjával|barátnőjével|család|feleség/iu;
const homeFree=/^(?:otthon(?: van|i (?:teendők|pihenés|szabadidő))?|a nappaliban van|semmi különös)[. !]*$|szabadidő|szabad (?:délután|este)|lazít|kikapcsolód|pihen/iu;
const workFree=/munka|műszak|dolgoz|műhely|szerel|iroda|építkezés|számítógép/iu;

export function dailyRhythm({id,at,role,activity='',privacy='public',hygiene=false,alone=false,traits={},bounds={},state}){
  if(hygiene||fixed.test(activity)||privacy==='secret'||!['home','work'].includes(role))return null;
  const work=role==='work';
  if(activity&&!(work?workFree:homeFree).test(activity))return null;
  const minute=at.getHours()*60+at.getMinutes(),base=120*Math.floor(minute/120);
  const key=id+'|'+localDay(at)+'|',roll=tag=>draw(key+base+'|'+tag);
  const scale=name=>Number.isFinite(traits[name]?.value)?Math.min(10,Math.max(0,traits[name].value)):5;
  const windows=[];
  function until(end,kind,text,room=null,personal=false){
    const start=windows.at(-1)?.end??base;
    if(base+end>start)windows.push({start,end:base+end,kind,text,room,personal});
  }
  const pick=(tag,variants)=>variants[Math.floor(roll(tag)*variants.length)];
  const wc=end=>until(end,'toilet','Kimegy a mosdóba. A csapnál kezet mos, majd megtörli a kezét.','toilet',true);
  const bath=end=>until(end,'shower','Zuhanyozik. Beállítja a víz hőmérsékletét, aztán hagyja, hogy a víz végigfolyjon a vállán.','bath',true);
  const meal=(end,which)=>until(end,'meal',which+' Két falat között megáll, és iszik egy korty vizet.','kitchen');
  const tv=end=>until(end,'tv',pick('tv',[
    'Végigdől a kanapén. A távirányítót a hasán pihenteti, és nézi a tévét.',
    'Felhúzza a lábát a kanapéra, és csatornát vált. Egy pillanatra megáll a keresgélésben, felhangosítja a tévét.',
    'A kanapé karfájának támaszkodva tévézik. Egy jelenetnél elmosolyodik, aztán kényelmesebben elhelyezkedik.'
  ]),'living');
  const tidy=end=>until(end,'tidy',pick('tidy',['Elpakol maga körül, majd egy nedves ronggyal áttörli az asztalt.',
    'Összeszedi a széthagyott holmiját, és egyenként a helyére teszi.','Szellőztet. Az ablaknál állva nézi egy darabig, mi történik odakint.']));
  const phone=end=>until(end,'phone',pick('phone'+end,[
    'Előveszi a telefonját, átfutja az értesítéseket. Az egyiknél megáll, és válaszol pár szóban.',
    'A telefonján nézegeti a képeit. Egyet kinagyít, aztán visszalapoz az előzőhöz.',
    'Fülhallgatót tesz a fülébe. Elindít egy számot a telefonján, az ujjaival dobolja a ritmust.'
  ]));
  const hobby=end=>until(end,'leisure',pick('hobby'+end,[
    'Belemerül az olvasásba. A hüvelykujjával tartja a lapot, miközben a másik kezével a pohara után nyúl.',
    'Leül, és lassan átmozgatja a nyakát és a vállát. Nagyot sóhajt, ahogy kienged a feszültség.',
    'Zenét hallgat. Egy ismerős résznél feljebb tekeri a hangerőt, és halkan együtt dúdol az énekessel.'
  ]));
  const rest=end=>until(end,'rest','Hátradől, lehunyja a szemét és néhány percig csak pihen. Aztán lassan kinyújtóztatja a lábát.');
  const sleep=end=>until(end,'sleep','Már alszik. Néha megmozdul, aztán egyenletesen lélegzik tovább.','bed');
  const offset=5*Math.floor(roll('offset')*4);
  if(work){
    const lunch=base===720,stop=(lunch?10:35)+offset;
    const focus=(end,part)=>until(end,'work',pick(part,[
      'A soron következő feladatán dolgozik. Megáll egy pillanatra, ellenőrzi, hol tart, majd folytatja.',
      'Elmélyül a munkájában. Csak akkor néz fel, amikor végez egy részfeladattal.',
      'Átnézi, mi maradt még hátra. Kiválasztja a következő teendőt, és rögtön belefog.'
    ]));
    if(state?.stress>=72)until(stop,'work','Sűrű a napja. Sorra veszi a sürgős feladatokat, és nekilát az elsőnek.');
    else if(state?.fatigue>=65)until(stop,'work','Nehezen összpontosít, munka közben többször is megdörzsöli a szemét.');
    else focus(stop,'first');
    const pauseEnd=stop+(lunch?25:10);
    if(lunch)until(pauseEnd,'lunch','Ebédszünetet tart. Félreteszi a telefonját, és kényelmesen megebédel.','break');
    else if(state?.hunger>=65)meal(pauseEnd,'A szünetben bekap néhány falatot.');
    else until(pauseEnd,'break',pick('pause',[
      'Megáll egy rövid kávészünetre. Két kézzel fogja a bögrét, és lassan kortyol belőle.',
      'Félreteszi a munkát. Iszik egy pohár vizet, és pár percig átmozgatja a vállát.',
      'Szünetet tart. Előveszi a telefonját, elolvas néhány üzenetet, aztán zsebre teszi.'
    ]),'break');
    focus(85+offset,'second');
    if(roll('wc')<.6)wc(90+offset);
    until(120,'work','Befejezi, amin dolgozott. Még egyszer végigveszi, hogy minden a helyén van-e.');
  }else if(base<360)sleep(120);
  else if(base===360&&lostSleep(state)){
    const leave=Math.min(120,(bounds.until??480)-base);
    const wake=Math.max(1,Math.min(90+offset,leave-12));
    sleep(wake);
    until(wake+10,'wash','Későn ébredt. Kapkodva mosakszik, közben az órát nézi.','bath',true);
    meal(120,'Gyorsan reggelizik.');
  }else if(base===360){
    sleep(10+offset);
    wc(15+offset);
    if(draw(key+'morningBath')<.5)bath(30+offset);
    until(40+offset,'wash','A tükör előtt fogat mos, majd hideg vízzel megmossa az arcát.','bath',true);
    meal(65+offset,'Reggelizik.');
    phone(90+offset);tidy(120);
  }else if(base===1320){
    until(10+offset,'bedtime','Előkészül a lefekvéshez. Elteszi a telefonját és lekapcsolja a nagy lámpát.');
    until(20+offset,'wash','Fogat mos, aztán megtörli az arcát.','bath',true);
    sleep(120);
  }else{
    const dinner=base===1080;
    if((base===480||base===960)&&lostSleep(state)){
      sleep(40+offset);
      until(50+offset,'rest','Ébredezik, az ágy szélén ülve nyújtózik egyet.');
    }else if(dinner||base===720){
      until(20+offset,'cook','Ételt készít. A konyhapultnál állva feldarabolja a hozzávalókat.','kitchen');
      meal(40+offset,dinner?'Vacsorázik.':'Ebédel.');
      until(50+offset,'dishes','Elmosogat, majd szárazra törli a konyhapultot.','kitchen');
    }else if(state?.hunger>=70)meal(50+offset,'Megéhezett, eszik valamit.');
    else if(state?.fatigue>=75||state?.stress>=78)rest(50+offset);
    else if(state?.socialNeed>=65)phone(50+offset);
    else if(base===1200||roll('leisure')<.4)tv(50+offset);
    else {
      if(roll('chores')<.25+.05*scale('conscientiousness'))tidy(25+offset);
      else hobby(25+offset);
      phone(50+offset);
    }
    const evening=base===1200;
    if(evening&&draw(key+'morningBath')>=.5)bath(70+offset);
    else if(roll('wc')<.45)wc(55+offset);
    // A private moment is transient. No partner, preference or biography is inferred.
    const chance=.15+.035*scale('reward')+((state?.desire??50)-50)/160;
    if(evening&&alone&&roll('private')<chance)
      until(90+offset,'solo','Félrevonul, leteszi a telefonját, és egyedül maszturbál.','bed',true);
    else if(windows.at(-1)?.kind==='phone'||roll('relax')<.75-.05*scale('extraversion'))rest(90+offset);
    else phone(90+offset);
    if(dinner)tv(120);
    else if(evening)until(120,'evening','Lehalkítja a telefont, és csendben olvas még egy keveset.');
    else if(windows.some(x=>x.kind==='tidy')||roll('change')<.5)hobby(120);
    else tidy(120);
  }
  const index=windows.findIndex(x=>minute<x.end);
  const describe=({start,end,...x})=>({...x,from:clock(Math.max(start,bounds.from??start)),until:clock(Math.min(end,bounds.until??end))});
  return {...describe(windows[index]),next:windows.slice(index+1,index+3).filter(w=>w.start<(bounds.until??Infinity)).map(describe)};
}

const rooms={
  toilet:/^(?:férfi )?(?:wc|mosdó|illemhely|vécé|fürdő(?:szoba)?)$/iu,
  bath:/^(?:férfi )?(?:fürdő(?:szoba)?|zuhany(?:zó)?)$/iu,
  break:/^(?:pihenő(?:szoba)?|étkező|teakonyha|konyha|ebédlő)$/iu,
  kitchen:/^konyha(?:[- ]étkező)?$/iu,living:/^(?:nappali|nagyszoba)(?:[- ]étkező)?$/iu,
  bed:/^háló(?:szoba)?$/iu
};
const label=n=>(n.short_name||n.name||'').split(/\s+[-–›]\s+/u).at(-1).trim();

// Only descend into a unique, allowed room of this particular home or workplace.
// In particular, never search the town for a bathroom or another man's bedroom.
export function detailPositions({map,at,cast,tree,busy,conversations,links,allowed,life}){
  const count=new Map(),details=new Map();
  for(const loc of map.values())if(loc)count.set(loc,(count.get(loc)||0)+1);
  for(const c of cast){
    const loc=map.get(c.id),r=map.why.get(c.id);
    if(!loc||r?.fixed||!['place','schedule'].includes(r?.kind))continue;
    const node=tree.byLocation.get(loc),chain=placeChain(node,tree.byId);
    const own=links.get(c.id);
    const linked=chain.find(n=>own?.has(n.location_id));
    const role=r.work?'work':r.role||own?.get(linked?.location_id||loc)||(/otthon/iu.test(r.activity)?'home':null);
    // Grocery runs, cafés and walks are not necessarily home/work links.
    // Only specialize an already chosen activity at the actual location.
    if(node&&!node.archived&&node.placed!==false&&role!=='work'&&!busy.has(c.id)){
      const leisure=leisureMoment({actor:c,entry:r,location:loc,at,bounds:map.stopBounds?.get(c.id),life});
      if(leisure){details.set(c.id,leisure);continue;}
    }
    if(!['home','work'].includes(role))continue;
    const site=chain.find(n=>own?.get(n.location_id)===role&&kindOf(n)!=='room')||linked||node;
    if(site&&(isRegion(site)||isSettlement(site)))continue;
    if(role==='home'&&site&&['leisure','nature','vehicle','transit','public','shop'].includes(kindOf(site)))continue;
    const children=tree.children.get(site?.id)||[];
    const canRetire=role==='home'&&count.get(loc)===1&&(kindOf(node)!=='room'||/háló|saját szoba|szobája/iu.test(label(node))||
      children.some(n=>n.location_id&&!n.archived&&n.placed!==false&&rooms.bed.test(label(n))&&allowed(c,n.location_id)));
    const options={id:c.id,at,role,activity:r.activity,privacy:r.privacy,hygiene:r.hygiene,traits:c.profile?.values};
    const m=dailyRhythm({...options,alone:canRetire,bounds:map.stopBounds?.get(c.id),state:life?.(c)});
    if(!m)continue;
    // Keep an ongoing conversation in the room where it began, but only
    // while his underlying assignment is still at this same site.
    if(busy.has(c.id)){
      const held=conversations.get(c.id);
      if(held&&held!==loc&&children.some(n=>n.location_id===held&&n.placed!==false&&!n.archived&&
        Object.values(rooms).some(pattern=>pattern.test(label(n))))&&allowed(c,held)){
        map.set(c.id,held);count.set(held,(count.get(held)||0)+1);
      }
      continue;
    }
    let target=loc;
    if(m.room&&site&&kindOf(site)!=='room'){
      const candidates=children.filter(n=>n.location_id&&!n.archived&&n.placed!==false&&rooms[m.room].test(label(n)));
      const exact=candidates.filter(n=>m.room!=='toilet'||!/fürdő/iu.test(label(n)));
      const choices=exact.length?exact:candidates;
      if(choices.length===1){
        if(!allowed(c,choices[0].location_id))continue;
        target=choices[0].location_id;
      }
    }
    if(m.personal&&(count.get(target)||0)>(target===loc?1:0))continue;
    // A broad home/work location can stand in for an unmapped room, but an
    // explicitly different room cannot stand in for a shower or a kitchen.
    if(m.room&&m.room!=='break'&&target===loc&&kindOf(node)==='room'&&!rooms[m.room].test(label(node))&&
       !(m.room==='bed'&&/saját szoba|szobája/iu.test(label(node))))continue;
    if(target!==loc){
      map.set(c.id,target);
      count.set(target,(count.get(target)||0)+1);
    }
    details.set(c.id,m);
  }
  map.details=details;
}
