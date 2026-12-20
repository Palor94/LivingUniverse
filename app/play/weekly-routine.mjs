import {createHash} from 'node:crypto';
import {kindOf,isPassage,isRegion,isSettlement,townOf} from '../place-network.mjs';
import {SCHEDULE_HOURS,cellOf} from './schedules.mjs';

const fold=value=>String(value||'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
const keyOf=node=>node?.location_id;
const label=node=>node?.short_name||node?.name||'';
const workTypes=[
  [/pszichiatr|orvos|apolo|noverkepz/,'Átveszi az eseteket, végigveszi a teendőket és dokumentál.','Egészségügyi munkahely'],
  [/epit|komuves|villanyszerel|zsaluz|beton|hegeszto|allvany/,'Előkészíti a szerszámokat, majd halad a napi szerelési vagy építési feladatokkal.','Építési munkaterület'],
  [/kamion|futar|sofor|fuvar|szallito/,'Ellenőrzi a rakományt és az útvonalat, majd folytatja a fuvart.','Fuvarút és rakodóhely'],
  [/egyetem|hallgato|diak/,'Órákra jár, jegyzetel és készül a következő beadandóra.','Egyetemi tantermek'],
  [/tanar|oktat/,'Megtartja az óráit, és előkészíti a következő foglalkozást.','Iskolai tantermek'],
  [/edzo/,'Előkészíti a felszerelést, végigvezeti az edzést és megbeszéli a következő alkalmat.','Edzőterem'],
  [/rendor|biztonsagi|orzo|felugyel/,'Átveszi a szolgálatot, ellenőrzi a területet és vezeti a nyilvántartást.','Szolgálati hely'],
  [/barista|vendeglat|pult/,'Előkészíti a pultot, kiszolgál és rendbe teszi a felszerelést.','Kávézó'],
  [/szinesz|sztar|zene|hangtech|fotozas|modell/,'Próbára vagy felvételre készül, majd egyezteti a következő feladatokat.','Próba- és felvételi hely'],
  [/szerelo|muhely|targonca|gepsor|uzem/,'Ellenőrzi a felszerelést, elvégzi a soron lévő feladatokat, rendet rak.','Műhely'],
  [/grafikus|reklamugynok/,'Előkészíti a vizuális terveket, majd feldolgozza a visszajelzéseket.','Grafikai stúdió'],
  [/kozgazdasz|marketing|iroda|munkaszervezo|ugyintez|ingatlan/,'Átnézi a feladatokat, egyeztet és elintézi a soron lévő irodai munkát.','Irodai munkahely'],
];
const homeActivities={
  0:['Alszik, pihen.'],2:['Alszik.'],4:['Még alszik.'],
  6:['Felkel, megmosakszik, reggelizik.','Lassan felkel, kávét készít és átgondolja, mi vár rá.'],
  8:['Rendet rak és elintézi a reggeli teendőit.','Reggelizik és előkészíti a napját.'],
  10:['Elintéz pár félretett teendőt.','Otthoni teendőkkel foglalkozik, közben tart egy szünetet.'],
  12:['Ebédel és lepihen egy kicsit.','Összedob valami ebédet és szusszan egyet.'],
  14:['Otthon pihen, olvas vagy néz valamit.','Behozza az elmaradt otthoni teendőit.'],
  16:['Rendet rak, majd magának való időt tart.','Otthon tesz-vesz, aztán leül pihenni.'],
  18:['Vacsorát készít és elpakol.','Vacsorázik, utána lelassít.'],
  20:['Lezuhanyozik és lazít egy ideig.','Fürdik, majd olvas vagy zenét hallgat.'],
  22:['Lefekvéshez készül és elalszik.','Kikapcsolódik, aztán lefekszik.'],
};
const errands={
  shop:{pattern:/supermarket|szupermarket|bolt|piac|plaza|tesco|spar|lidl|aldi|elelmiszer/,name:'Élelmiszerbolt',activity:'Bevásárol a következő napokra.'},
  café:{pattern:/kavezo|presszo|cukraszda/,name:'Kávézó',activity:'Leül egy kávéra, és megáll egy kis időre.'},
  walk:{pattern:/\bpark\b|liget|\bter\b|setany/,name:'Park és sétaút',activity:'Sétál egyet, kiszellőzteti a fejét.'},
  hike:{pattern:/kirandulo|hegy|erdo|tanösvény|tanosveny/,name:'Környékbeli tanösvény',activity:'Rövid kirándulást tesz, közben meg-megáll pihenni.'},
  gym:{pattern:/edzoterem|konditerem|fitness|fitnesz/,name:'Edzőterem',activity:'Edz, utána lenyújt és összepakol.'},
  reading:{pattern:/konyvtar|olvasoterem/,name:'Könyvtár',activity:'Válogat a könyvek között, és leül olvasni.'},
  music:{pattern:/koncert|klub|mozi/,name:'Kis klub és zenei programhely',activity:'Elmegy zenét hallgatni vagy megnézni egy helyi programot.'},
  drink:{pattern:/kocsma|\bpub\b|\bbar\b/,name:'Kis környékbeli kocsma',activity:'Megiszik valamit, és elidőzik egy kicsit.'},
};
const hourPart=hour=>hour<6||hour>=22?'ejszaka':hour<12?'reggel':hour<18?'delutan':'este';
const towardWork=value=>/(muszak|ugyelet|dolgoz|szolgalat|rakod|fuvar|eloadas|gyakorlat)/.test(fold(value));

export function buildWeeklyRoutine({id,name,race,profile,linked,current={},tree}){
  const hash=createHash('sha256').update(id).digest();
  const {nodes,byId,byLocation}=tree;
  const allowed=current.allowed_location_ids;
  const fantasy=race&&race!=='human'&&!/fenevad/i.test(name);
  const field=key=>String(profile[key]||'');
  const occupation=field('occupation');
  const synthesis=fold([field('habits'),field('weekly_routine'),field('interests'),field('personality'),field('biography')].join(' '));
  const humans=node=>!fold(node.path).includes('szekreny');
  const playable=node=>node&&node.location_id&&(!Array.isArray(allowed)||allowed.includes(node.location_id))&&node.placed!==false&&!isPassage(node)&&!isRegion(node)&&!isSettlement(node)
    &&(fantasy?!humans(node):humans(node));
  const actual=id=>{const node=byLocation.get(id);return playable(node)?node:null;};
  const roles=role=>linked.filter(p=>p.role===role).map(p=>actual(p.location_id)).filter(Boolean);
  const home=roles('home').filter(n=>!/furdo|mosdo|wc|terasz|garazs|udvar/.test(fold(label(n))))
    .sort((a,b)=>Number(/haloszoba/.test(fold(label(b))))-Number(/haloszoba/.test(fold(label(a))))||a.path.length-b.path.length)[0];
  const routine=roles('routine'),work=roles('work');
  if(!work.length&&occupation){
    const exact=routine.find(n=>fold(label(n)).length>=6&&fold(occupation).includes(fold(label(n))));
    if(exact)work.push(exact);
  }
  const inherited=(current.entries||[]).map(e=>actual(e.location_id)).filter(Boolean);
  const town=node=>node&&townOf(byId,node.id);
  const knownTowns=nodes.filter(n=>isSettlement(n)&&!/autopalya/.test(fold(label(n))));
  const profileTown=knownTowns.find(n=>fold(field('residence')).includes(fold(label(n))));
  const fallbackTown=knownTowns.find(n=>fold(label(n))==='szekesfehervar')||knownTowns[0]||null;
  const settlement=node=>{const parent=town(node);return knownTowns.some(n=>n.id===parent?.id)?parent:null;};
  const baseTown=settlement(home)||profileTown||settlement(routine[0])||settlement(inherited[0])||settlement(work[0])||fallbackTown;
  const nearby=nodes.filter(n=>playable(n)&&town(n)?.id===baseTown?.id);
  const publicNodes=nearby.filter(n=>['shop','leisure','nature','public'].includes(kindOf(n)));
  const fantasySite=[...roles('home'),...routine,...inherited,...nodes.filter(playable)][0];
  const fallback=[home,...routine,...inherited,...work,...publicNodes, ...(fantasy?[fantasySite]:[])].find(Boolean);
  const city=baseTown?label(baseTown):'Helyi környék';
  const assign=(node,activity,privacy='public',flexible=false)=>({location_id:keyOf(node),activity,privacy,...(flexible?{flexible:true}:{})});
  const unplaced=(place,activity,privacy='public',flexible=false,suggest=true)=>({
    location_id:null,proposed_place:suggest?city+' – '+place:place,activity,privacy,...(flexible?{flexible:true}:{}),...(suggest?{}:{suggest:false}),
  });
  const profileWork=workTypes.find(([pattern])=>pattern.test(fold(occupation)));
  const hasOccupation=occupation.trim()&&!/^(?:\[[^\]]+\]\s*)?(?:foglalkozas\.?$|nincs|ismeretlen|a tulajdonos nem|jelenlegi munkaja nincs)/.test(fold(occupation));
  const offWork=profileWork?.[2]||'Munkahely';
  const workNote=profileWork?.[1]||'Elvégzi a soron lévő munkát és egyezteti a további teendőket.';
  const categories=['walk','shop','café'];
  if(/edz|kond|testepit|sport|futni/.test(synthesis))categories.push('gym','gym');
  if(/kirandul|turaz|erdoben|termeszet/.test(synthesis))categories.push('hike');
  if(/olvas|konyv|tanul/.test(synthesis)||/hallgato/.test(fold(occupation)))categories.push('reading');
  if(/zene|koncert|mozi|klub/.test(synthesis))categories.push('music');
  if(/kocsma|soroz|iszogat|presszo/.test(synthesis))categories.push('drink');
  const isPalor=/^palor$/i.test(name);
  const offHome=()=>field('residence')?'Megadott lakókörnyezet · a lakóhely nincs a térképen':'Térképen kívüli pihenőhely';
  function homeNote(hour,day,pick){
    if(hour===20&&day===5&&/\b(?:fuvezik|fuvezes|jointot sziv)\b/.test(synthesis))return 'Megfürdik, aztán nyugodtan tölti az estét. Rágyújt egy jointra.';
    if(hour===18&&day%2===0&&/fozni|fozes|szakacs|kenyeret sut/.test(synthesis))return 'Vacsorát főz, félretesz holnapra is, majd rendbe rakja a konyhát.';
    if(hour===20&&day%2===1&&/olvas|konyv/.test(synthesis))return 'Lezuhanyozik, előveszi a könyvét, és olvas lefekvés előtt.';
    if(hour===16&&day===6&&/kert|palant|vetemeny/.test(synthesis))return 'Kimegy a kertbe, körülnéz és elvégzi a soron lévő apró munkákat.';
    if(hour===20&&day%2===0&&/zene|gitar|lemezek/.test(synthesis))return 'Lezuhanyozik, majd zenét tesz be és lazít egy ideig.';
    return pick(homeActivities[hour]);
  }
  function leisure(category,day,hour){
    const rule=errands[category],candidates=[...routine,...publicNodes].filter(n=>town(n)?.id===baseTown?.id&&rule.pattern.test(fold(label(n))));
    const target=candidates[(hash[7]+day+hour)%Math.max(1,candidates.length)];
    return target?assign(target,rule.activity,'public',true):unplaced(rule.name,rule.activity,'public',true);
  }
  function fantasyActivity(hour){
    const activity=hour<6||hour>=22?'Pihen a saját körzetében.':hour<10?'Enni készít és átnézi a felszerelését.':hour<18
      ?(/ork|harcos|orseg/.test(fold(occupation))?'Járőrözik és gyakorol a felszerelésével.':'Gyűjtöget és körülnéz a településen.'):'Tüzet rak, eszik és rendbe teszi a felszerelését.';
    return assign(fantasySite,activity,hour<6||hour>=22?'private':'public',hour>=10&&hour<18);
  }
  const hours={};
  for(let day=0;day<7;day++)for(const {id:block,hour} of SCHEDULE_HOURS){
    const key=day+'|'+block,rawPrior=cellOf(current.hours?.[key]);
    const prior=rawPrior&&(!rawPrior.location_id||!Array.isArray(allowed)||allowed.includes(rawPrior.location_id))?rawPrior:null;
    if(prior?.activity){hours[key]=prior;continue;}
    const part=hourPart(hour),routineDay=hour<6?(day+6)%7:day;
    const inheritedCell=(current.entries||[]).find(e=>!e.months&&e.slot===part&&e.days?.includes(routineDay)&&actual(e.location_id));
    const weekend=day===0||day===6;
    const pick=(items,dist=0)=>items[(hash[0]+day+hour+dist)%items.length];
    const atHome=hour<8||hour>=20;
    let next;
    if(prior?.location_id)next={...prior,activity:pick(homeActivities[hour])};
    else if(fantasy)next=fantasyActivity(hour);
    else if(inheritedCell){
      const place=actual(inheritedCell.location_id),atWork=work.some(x=>x.location_id===place.location_id)||towardWork(inheritedCell.activity);
      const placeKind=kindOf(place),sameHome=roles('home').some(x=>x.location_id===place.location_id);
      const note=inheritedCell.activity||(atWork?workNote:sameHome?homeNote(hour,day,pick):placeKind==='leisure'?'A szokásos helyén időzik, közben megpihen.':'Elintézi az itteni teendőit.');
      next=assign(place,note,inheritedCell.privacy||'public',!atWork&&!sameHome&&['leisure','shop','nature','public'].includes(placeKind)&&!inheritedCell.privacy);
    }else if((work.length||hasOccupation)&&(!weekend||isPalor&&day===6)&&hour>=(hash[1]%2?8:10)&&hour<18){
      const primary=work.find(n=>/szekesfehervar/.test(fold(n.path)))||work[0],secondary=work.find(n=>/^budapest/.test(fold(n.path)));
      const place=isPalor?(day===6?secondary||primary:primary):work[0];
      const activity=hour===12?'Szünetet tart és eszik, utána folytatja a munkát.':workNote;
      next=place?assign(place,activity):profileWork?unplaced(offWork,activity,'private'):unplaced('A térképen nem jelölt munkahely',activity,'private',false,false);
    }else if(!atHome&&(weekend?(hour===10||hour===14||hour===16||hour===18):(hour===16||hour===18)&&((day+hash[3])%3!==0))){
      let category=pick(categories,hash[2]);
      if(hour===10&&weekend)category='shop';
      if(hour===14&&weekend&&categories.includes('hike'))category='hike';
      next=leisure(category,day,hour);
    }else{
      const activity=homeNote(hour,day,pick);
      const flexible=hour>=6&&hour<22;
      next=home?assign(home,activity,'private',flexible):unplaced(offHome(),activity,'private',flexible,false);
    }
    hours[key]=next;
  }
  // At least one real, recurring venue is needed even for a character with sparse records.
  // Use public errands when the profile supplied no usable home, work or routine on the map.
  const mapped=()=>Object.values(hours).filter(c=>c.location_id).length;
  if(!fantasy&&mapped()<8){
    const venue=publicNodes.find(n=>kindOf(n)==='shop')||publicNodes[0]||fallback;
    if(venue)for(const day of [0,1,2,3,4,5,6])for(const hour of [16,18]){
      if(mapped()>=8)break;
      const key=day+'|h'+hour;
      if(!current.hours?.[key]&&!hours[key].location_id&&hours[key].flexible)
        hours[key]=assign(venue,kindOf(venue)==='shop'?errands.shop.activity:'Útba ejti a környék egyik nyilvános helyét.','public',true);
    }
  }
  return hours;
}

// Keep the approved framework from the first pass. Move daytime blocks to real venues
// and spend private at-home blocks at an established home when one exists in the tree.
export function raiseMappedCoverage({id,name,race,profile,linked,tree,hours,allowed_location_ids},minimum=42){
  const hash=createHash('sha256').update(id).digest();
  const result=Object.fromEntries(Object.entries(hours).map(([key,cell])=>[key,cell.location_id&&Array.isArray(allowed_location_ids)&&!allowed_location_ids.includes(cell.location_id)
    ?{location_id:null,proposed_place:'Térképen kívüli tartózkodás',activity:'Most nincs a kijelölt helyszínén.',privacy:'private',suggest:false,flexible:true}:cell]));
  const count=()=>Object.values(result).filter(c=>c.location_id).length;
  if(count()>=minimum)return result;
  const nodes=tree.nodes.filter(n=>n.location_id&&(!Array.isArray(allowed_location_ids)||allowed_location_ids.includes(n.location_id))&&n.placed!==false&&!n.archived&&!isPassage(n)&&!isRegion(n)&&!isSettlement(n));
  const inWardrobe=n=>/szekreny/.test(fold(n.path));
  const fantasy=race&&race!=='human'&&!/fenevad/i.test(name);
  const playable=nodes.filter(n=>fantasy===inWardrobe(n));
  const nodeOf=id=>playable.find(n=>n.location_id===id);
  const townOfNode=n=>townOf(tree.byId,n?.id);
  const named=(town,pattern)=>playable.find(n=>fold(label(townOfNode(n)))===town&&pattern.test(fold(label(n))));
  const fehervar='szekesfehervar';
  const establishedHomes=linked.filter(p=>p.role==='home').map(p=>nodeOf(p.location_id)).filter(Boolean);
  if(/^palor$/i.test(name))establishedHomes.push(...playable.filter(n=>/palor lakasa/.test(fold(n.path))&&/haloszoba|nappali|furdoszoba/.test(fold(label(n)))));
  const homeFor=activity=>{
    const room=/alszik|lefekszik|lefekves/i.test(activity)?/halo|szobaja/:/fur|zuhany|megmos/i.test(fold(activity))?/furdo|zuhany/:/nappali|konyha/;
    return establishedHomes.find(n=>room.test(fold(label(n))))||establishedHomes.find(n=>!/wc|mosdo|garazs/.test(fold(label(n))));
  };
  const put=(key,node,activity,privacy='public',flexible=true)=>{
    result[key]={location_id:node.location_id,activity,privacy,...(flexible?{flexible:true}:{})};
  };
  for(const [key,cell] of Object.entries(result)){
    if(count()>=minimum)break;
    if(cell.location_id||!/(pihenohely|lakokornyezet)/.test(fold(cell.proposed_place)))continue;
    const home=homeFor(cell.activity);
    if(home)put(key,home,cell.activity,'private',!!cell.flexible);
  }
  const sightings=Object.values(result).map(c=>nodeOf(c.location_id)).filter(Boolean);
  const townVotes=new Map();
  for(const n of sightings){
    const t=townOfNode(n);
    if(t&&!/autopalya/.test(fold(label(t))))townVotes.set(t.id,(townVotes.get(t.id)||0)+1);
  }
  const homeTown=establishedHomes.map(townOfNode).find(Boolean);
  const residence=fold(profile.residence);
  const statedTown=tree.nodes.find(n=>isSettlement(n)&&residence.includes(fold(label(n))));
  const busiest=[...townVotes].sort((a,b)=>b[1]-a[1])[0]?.[0];
  const local=fold(label(homeTown||statedTown||tree.byId.get(busiest)))||fehervar;
  const occupation=fold(profile.occupation);

  function workPlacement(cell,day,hour){
    if(cell.flexible||/(pihenohely|lakokornyezet)/.test(fold(cell.proposed_place)))return null;
    if(fantasy)return null;
    const match=(pattern,town=local)=>named(town,pattern);
    const café=match(/kavezo|konyvtar/);
    if(/moon ihan/i.test(name)){
      const set=(day+hour)%3===0?match(/plaza elotti ter/):match(/^park$/);
      if(set)return [set,'A külső forgatáson próbál, egyeztet a stábbal és felveszi a jelenetét.'];
    }
    if(/diszpecser|fuvar|kamion/.test(occupation)){
      const rest=playable.find(n=>/kamion.piheno/.test(fold(label(n))));
      if(rest)return [rest,/diszpecser/.test(occupation)?'A pihenőn átadja a fuvarpapírokat és egyeztet a sofőrökkel.':'Ellenőrzi a fuvarpapírokat, rendezi a következő megállót és szünetet tart.'];
    }
    if(/villanyszerel/.test(occupation)){
      const site=match(day%2?/alba plaza/:/supermarket|gyar/);
      if(site)return [site,'Egy külső kiszálláson felméri a javítást, egyeztet és átnézi az elektromos szerelvényeket.'];
    }
    if(café&&/grafikus|irodai|kliensekkel|ugyfelekkel|kozgazdasz/.test(occupation)){
      return [café,/grafikus/.test(occupation)?'Előveszi a vázlatfüzetét és átdolgozza a grafikai terveit.':'Átnézi a beosztását, előkészíti a jegyzeteit és válaszol az üzeneteire.'];
    }
    return null;
  }

  const publicProgram=[
    [/^park$|varosliget|setany|plaza elotti ter/,'Sétál, megmozgatja magát, és megáll egy kis szünetre.'],
    [/kavezo|presszo|cukraszda/,'Leül egy italra, átnézi az aznapi teendőit és pihen egy keveset.'],
    [/supermarket|^bolt$|piac|alba plaza/,'Elintéz pár beszerzést és a környékbeli teendőit.'],
    [/konyvtar|olvasoterem/,'Csendes helyen olvas, böngész és elintéz néhány ügyet.'],
    [/etterem|langosozo|bufe/,'Eszik valamit, és szünetet tart útközben.'],
    [/^nudi$|^strand$|kilato/,'A partnál időzik, sétál és megpihen.'],
    [/edzoterem/,'Átmozgatja magát, utána nyújt és rendet rak maga után.'],
    [/muvelodesi|kulturalis/,'Körülnéz a közösségi programoknál, és elidőzik a helyszínen.'],
  ];
  const area=local==='gardony'||local==='balaton'?[local,fehervar]:[local];
  const publicSpots=area.flatMap(town=>publicProgram.flatMap(([pattern,activity],index)=>{
    if(index===6&&!/edz|sport|sulyzo/.test(fold(profile.habits+' '+profile.weekly_routine)))return [];
    const node=named(town,pattern);
    return node?[{node,activity,index}]:[];
  }));
  for(let offset=0;offset<7&&count()<minimum;offset++){
    const hour=[10,14,16,12,8,18,20][offset];
    for(let i=0;i<7&&count()<minimum;i++){
      const day=(i+hash[2])%7,key=day+'|h'+hour,cell=result[key];
      if(!cell||cell.location_id)continue;
      if(!cell.flexible&&!/(pihenohely|lakokornyezet)/.test(fold(cell.proposed_place))){
        const work=workPlacement(cell,day,hour);
        if(work)put(key,...work,work[1].includes('forgatáson')?'public':'private',false);
        continue;
      }
      if(fantasy){
        const site=sightings[0]||playable[0];
        if(site)put(key,site,cell.activity,cell.privacy);
        continue;
      }
      const options=publicSpots.filter(p=>
        (hour!==20||p.index!==3&&p.index!==6)&&(hour!==8||p.index!==4)
        &&(p.index!==5||hour>=10&&hour<=16));
      const pick=options[(hash[0]+day*3+offset)%options.length];
      if(pick)put(key,pick.node,pick.activity);
    }
  }
  return result;
}
