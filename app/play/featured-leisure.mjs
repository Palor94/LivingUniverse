// Brief, in-place choices during an existing occupation. These are possible
// actions, never biography or evidence that another person accepted a plan.
import {SLOTS,slotIndexAt,worldDayAt} from '../world-common.mjs';
import {draw,shortWantDetail} from '../wants.mjs';
import {featuredKey} from '../public/play-featured-cast.js';
import {dormObservation} from '../public/play-dorm.js';
import {observedRoutine} from './home-scenes.mjs';
import {weatherAt} from './daily-life.mjs';
import {sleepingActivity} from './sleep.mjs';
import {timedHomeHobby} from './featured-places.mjs';

// Each pair gives a real activity and the next step on the game clock.
// The choice changes the activity itself, while the occupied furniture,
// clothing and prop must all still agree with the original calibrated cut.
const activities={
  pakozdi:{
    pose:'napi-szobanoveny',
    quiet:['A levelek alját nézi át, egyenként, komótosan.','A hüvelykujjával letöröl egy porszemet az egyik levélről.'],
    company:['Két hajtást mér össze az ujjával.','Óvatosan különválasztja a két hajtást. „Ebből egyet már oda lehetne adni valakinek.”'],
    active:['Negyed fordulatonként vizsgálja, merre dől a növény.','Megkeresi azt az oldalt, ahol a kisebb levelek is fényt kapnak.']
  },
  attila:{
    pose:'napi-barkacsol-az-udvaron',
    quiet:['A ceruzája hegyével szálkát piszkál ki a deszkából.','Végignéz a fa élén, aztán csak a két érdes részt jelöli meg.'],
    company:['Két különböző magasságban húz vonalat a tartónak.','Hol az egyik, hol a másik vonalhoz bök. „Na, melyik a kényelmesebb?”'],
    active:['Arasszal méri ki a szerszámok közti helyet.','Az utolsó két jelet beljebb teszi, így még egy fogónak marad hely.']
  },
  dani:{
    pose:'napi-uzeneteket-olvas-az-agyan',
    quiet:['A telefonján elnémítja a futárcsoportot.','A térképen kinagyít egy rövid mellékutcát, lassan végigköveti az ujjával.'],
    company:['Hangüzenetet próbál felmondani, de a végén mindig elneveti magát.','Új felvételbe kezd. „Na jó, a kapucsengős sztorit az elejétől mondom.”'],
    active:['Két útvonal között váltogat a kijelzőn.','Kivesz egy kerülőt. A rövidebb út menetidejét nézve elégedetten bólint.']
  },
  dezso:{
    pose:'napi-edzes-utan-nyujt',
    quiet:['Lassan kifújja a levegőt, megvárja, míg a válla is leereszkedik.','A kezét lazán a combján tartja, és már egészen egyenletesen lélegzik.'],
    company:['Két ujjal mutatja a nyújtás ütemét.','A térdén dobolva hol gyorsít, hol lassít. „Na, ki bírja nevetés nélkül?”'],
    active:['Megnézi, meddig ér el nyújtott térddel.','Ugyanazt megpróbálja egy hosszú kilégzéssel. A bokájánál áll meg.']
  },
  marko:{
    pose:'ulo-telefon',
    quiet:['A telefonján lehalkít egy videót, és képkockánként lépteti.','A legérdekesebb résznél megállítja a felvételt, nagyít rajta egyet.'],
    company:['Egy rövid videóhoz szöveget diktál. „Na ezt csináljátok utánam!”','Visszahallgatja magát, a végét kitörli, aztán egy rövid nevetést vesz fel helyette.'],
    active:['Két edzésfelvételen hasonlítja össze a fogást.','A kijelző felé hajol. Az egyik részletet fél sebességgel is visszanézi.']
  },
  norbi:{
    pose:'napi-focilabda',
    quiet:['A labda varrását követi végig az ujjával.','Megáll egy kopott résznél, a két tenyerével lassan összenyomja a labdát.'],
    company:['Jobbra-balra forgatja a labdát. „Kinek van kedve egy kapufázáshoz?”','A labda fölött két ujjával mutatja, milyen szűkre venné a kaput.'],
    active:['Az egyik kezéből a másikba pörgeti a labdát.','Már csak az ujjbegyeivel igazít rajta, hogy minél tovább forogjon.']
  },
  nicolas:{
    pose:'napi-halozati-kabel',
    quiet:['Kisimítja a legkisebb hurkot a kábelen.','A két végét egymás mellé igazítja, és még egyszer végignézi a burkolatot.'],
    company:['Felemeli a csatlakozót. „Mi a furcsa ezen?”','Az ujjával eltakarja a reteszt, aztán vigyorogva újra megmutatja.'],
    active:['Egy kézzel próbál egyforma hurkokat szedni a kábelből.','Az utolsó hurok kisebbre sikerül. Visszaenged egy keveset és újratekeri.']
  },
  peter:{
    pose:'napi-reggeli-kave',
    quiet:['A bögre fölött egy ideig csak a kávé illatát szívja be.','A kis kortyok között a tenyerét melengeti a bögrén.'],
    company:['A bögréjével a pult szabad része felé int. „Főzzek még egyet?”','A kávéját kortyolgatja, a pultnál maga mellett is hagy helyet.'],
    active:['Kóstolás után egy kis vizet tölt a kávéjához.','Még egy kortyot iszik, és bólint. „Így már ki lehet érezni a pörkölést.”']
  },
  domi:{
    pose:'napi-piritos',
    quiet:['Kiválasztja a legvilágosabb szeletet, épp csak megnyomja a szélét.','Apró darabot tör le a sarkából és lassan elrágja.'],
    company:['Kétfelé osztja a pirítóst a tányéron.','A világosabbat előrecsúsztatja. „A ropogósabbat hagyjátok nekem!”'],
    active:['Két különböző barnára pirult szeletet tart egymás mellett.','Mindkét szeletből tör egy falatot, összehasonlítja, melyik roppan nagyobbat.']
  },
  mark:{
    pose:'napi-zene-kanapen',
    quiet:['Halkabb zenére vált, a fejét alig észrevehetően ringatja.','A szám végén még egy kicsit kivár, mielőtt másikat indít.'],
    company:['Egy refrént dúdol, aztán hirtelen elhallgat a legkönnyebb résznél.','Mosolyogva újrakezdi a dallamot. „Ebből már rájössz?”'],
    active:['Két szám elejét hallgatja meg egymás után.','A térdén kopogja, hol lehetne az egyik számból átváltani a másikba.']
  },
  jiwan:{
    quiet:['Egy magyar szó hosszú magánhangzóját próbálgatja halkan.','Most már egy egész mondatot is kimond vele, lassan, szótagolás nélkül.'],
    company:['Egy magyar szót a kezével próbál elmutogatni.','A szó elejét is megsúgja, aztán kíváncsian vár. „Így már könnyebb?”'],
    active:['Tíz magyar szóból próbál egyetlen történetet összerakni.','Nevetve visszalép két mondatot. A tizedik szónak még helyet keres.']
  },
  kornel:{
    quiet:['Szemmagasságból nézi a bejáratot, majd az ablak felől is megnézi az árnyékát.','A ceruza hegyével követi, hol ér véget az árnyék a falon.'],
    company:['A ceruza végével két ember helyét jelöli ki a bejárat mellett.','A makett másik oldalát is szemügyre veszi. „Te hol várnál meg valakit?”'],
    active:['Két különböző útvonalat próbál ki a bejárat és az udvar között.','A rövidebb út mentén apró jelöléseket tesz egy papírcsíkra.']
  },
  zoli:{
    quiet:['A kávéskanállal összetereli a habot a csésze szélén.','A kanalat óvatosan leteszi. Néhány percig csak a kávéjára figyel.'],
    company:['Egy műszak végi elköszönést próbál el ünnepélyes hangon.','Most ugyanazt mondja unottan. A mondat végére már alig bírja nevetés nélkül.'],
    active:['Egyetlen mondatban próbálja összefoglalni a napját.','A csésze fölött megint nekifut. „Három szóban is megy. Kávé. Végre. Csend.”']
  },
  barni:{
    quiet:['A bevásárlólistáról kihúz mindent, ami ráér holnapig.','Még egyszer végigszámolja a tételeket, aztán a legrövidebb sor felé fordul.'],
    company:['Kétféle tésztát nézeget, az egyiket gondosan visszateszi.','A telefonján kérdést fogalmaz. „Ha kettőre főzök, átjössz?”'],
    active:['A kosara tartalmából fejben összeállít egy vacsorát, az ujjain számol.','Visszafordul még egy hozzávalóért, majd kipipálja a lista utolsó tételét.']
  },
  abel:{
    quiet:['Félreteszi a telefonját, és lassan megforgatja a csészét a fülénél.','Az első korty után elnyújtva csak annyit mond, hogy „na végre”.'],
    company:['Maga mellé húz egy széket, az asztal túlsó szélén is helyet csinál.','A másik székre pillant. „Közgazdaságilag ez már majdnem egy randi.”'],
    active:['A kávé árát osztogatja a telefonján.','Az órájára pillant, aztán a csészére. „Kortyonként már egész megfizethető.”']
  },
  gabor:{
    quiet:['A megszokott hosszú lépéseit rövidebbre fogja.','Megáll egy percre, megmozgatja a vállát, aztán ráérősen továbbindul.'],
    company:['A szélesebb útszakaszon lassít, helyet hagy maga mellett.','Egy kanyar előtt visszafordul. „Még egy kör? Most ráérek.”'],
    active:['Kinéz magának egy távolabbi pontot, és megszaporázza a lépteit.','A fordulónál az órájára néz, a visszautat még gyorsabb léptekkel kezdi.']
  }
};

const cafe='Leül egy kávéra, és megáll egy kis időre.';
const walk='Sétál egyet, kiszellőzteti a fejét.';
const coffeeMusic={
  quiet:['A csészéjét fogva halkan dúdol néhány ütemet.','Visszavesz a tempóból, csak az ujjaival követi a dallamot.'],
  company:['Három hangot dúdol egy ismerős dalból.','Még két hangot hozzátesz. „Most már megvan?”'],
  active:['A kiskanállal halkan ritmust üt a csészealj szélén.','Megfordítja a ritmust, és hozzáfütyüli a dallamot.']
};
const extraWalk={
  quiet:['Az út csendesebb szélén sétál, a telefonját zsebre teszi.','Egy ideig a felhőket nézi, aztán lassan visszafordul.'],
  company:['A séta közben előveszi a telefonját és hangüzenetbe kezd.','Megáll, újrafogalmazza a meghívást. „Van kedved csatlakozni?”'],
  active:['Egy hosszabb kerülőt választ, közben az óráját nézi.','A kanyar után gyorsít, a végén elégedetten nyugtázza az időt.']
};
const cafePause={
  quiet:['Megvárja, amíg egy kicsit kihűl a kávéja.','A kanalat a csésze mellé teszi, lassan kortyol.'],
  company:['Az asztal túlsó felére is odahúz egy széket.','A szabad székre mutat. „Ha leülnél, itt van hely.”'],
  active:['A kávé mellé rejtvényt keres a telefonján.','A harmadik próbálkozásra talál megoldást, mosolyogva zsebre teszi a telefont.']
};
const parkSketch={
  quiet:['Ceruzával besatírozza az árnyékos részt.','Elmaszatolja a satírozás szélét, és a lap mellől újra a padra néz.'],
  company:['Egy-egy alakot rajzol a pad két végére.','Középen bejelöl még egy helyet. „Vajon ide leülne valaki?”'],
  active:['Két szögből is lerajzolja ugyanazt a padot.','A két rajz között vonallal köti össze az árnyék határait.']
};
const balcony={
  quiet:['Az erkély korlátjára támasztja a könyökét.','A lent sietők után néz. „Nekem mára ennyi volt a sport.”'],
  company:['Kihajol egy kicsit, int egyet az utca felé.','A fejét csóválja. „Innen fentről mindenki ismerős.”'],
  active:['Az ujjain számolja, hányan sietnek el alatta egy perc alatt.','Megismétli a számolást a másik irányban. „Onnan olcsóbb jönni.”']
};
const shopWindows={
  quiet:['Félrehúzódik a kirakat mellé, kiengedi a vállát.','Megmozgatja a lábát, mielőtt újra beállna a tömegbe.'],
  company:['A kirakatban rámutat két rikító színű cipőre. „Ki merné?”','A saját cipőjét a kirakatüvegben látszó pár mellé illeszti.'],
  active:['Két kirakat között járkál, az árakat nézi.','A másodiknál megáll, a telefonján kiszámolja, mennyit engedtek az árból.']
};

// A private cell can only contribute a known pose. Free-form prose, names,
// wishes, fatigue estimates and other hidden data never go into the detail.
function context(actor,entry,location){
  const key=featuredKey(actor.id),own=activities[key];
  if(!own)return null;
  const pose=observedRoutine(actor.id,entry,location);
  if(own.pose&&pose?.pose?.expression===own.pose)return [own,pose.visible];
  const dorm=dormObservation(actor.id,entry);
  if(dorm&&(key==='kornel'||key==='jiwan'&&dorm.includes('szókárty')))return [own,dorm];
  if(entry.privacy!=='public')return null;
  const text=entry.activity;
  if(key==='abel'&&/^Az erkélyen ül, száraz humorral/u.test(text))return [balcony,'Az erkélyen ül.'];
  if(!entry.flexible)return null;
  if(text===cafe)return [key==='mark'?coffeeMusic:['zoli','abel'].includes(key)?own:cafePause,'Kávé mellett ül.'];
  if(text===walk)return [key==='gabor'?own:extraWalk,'Sétál.'];
  if(['dani','nicolas','domi'].includes(key)&&/Alba Plázában (?:lófrál|kószál)|lógnak az Alba Plázában/u.test(text))
    return [shopWindows,'Kirakatokat nézeget.'];
  if(key==='barni'&&/^(?:Bevásárol a következő napokra\.|Hazafelé betér a boltba, pontos lista alapján vásárol\.|Munka után bevásárol, főzéshez valót vesz|Szombat reggel piacozik és bevásárol)/u.test(text))return [own,'Bevásárol.'];
  if(key==='jiwan'&&/^(?:A közös térben a mai tíz szóhoz|Letakarja a jegyzet magyar felét|Leül egy kávéra\.)/u.test(text))
    return [own,text.startsWith('Leül')?'Kávé mellett ül.':'Magyar szavakat gyakorol.'];
  if(key==='kornel'&&/^A (?:Város)?Ligetben .*padokról .*vázlatot/iu.test(text))return [parkSketch,'Egy padról készít vázlatot.'];
  return null;
}

const clock=m=>[Math.floor(m/60),m%60].map(n=>String(n).padStart(2,'0')).join(':');

export function leisureMoment({actor,entry,location,at,bounds={},life}){
  if(entry?.kind!=='schedule'||!location||entry.location_id!==location||!entry.activity||
    !['public','private'].includes(entry.privacy)||entry.work||entry.hygiene||entry.fixed||entry.cycle||
    entry.role==='work'||entry.cycle_state||entry.months||entry.short_visit&&!timedHomeHobby(actor.id,entry)||entry.localPause||entry.fixedVenue||entry.street_walk)return null;
  const scene=context(actor,entry,location);
  if(!scene||sleepingActivity(entry.activity)||
    /ügyelet|szolgálat|járőr|műszakban|műszakot|dolgozik|szünetet tart|vizit|vizsgáz|randevú|találkozó|megbeszélés|elindul|lefekszik|felébred|zuhany|mosakszik/iu.test(entry.activity))return null;
  const minute=at.getHours()*60+at.getMinutes(),base=120*Math.floor(minute/120);
  if(base<360||base>=1320)return null;
  const day=worldDayAt(at),slot=SLOTS[slotIndexAt(at)].id;
  const seed=[actor.id,day,base,location,'leisure'].join('|');
  const start=Math.max(bounds.from??base,base+15+5*Math.floor(4*draw(seed)));
  const end=Math.min(bounds.until??base+120,start+35+5*Math.floor(4*draw(seed+'|span')));
  if(end-start<15||minute<start||minute>=end)return null;
  const middle=start+5*Math.floor((end-start)/10);
  const state=life?.(actor)||{},wish=shortWantDetail({id:actor.id,profile:actor.profile,day,slot}).wish;
  const [choices,anchor]=scene;
  const outside=entry.activity===walk||choices===parkSketch;
  const rest=state.fatigue>=75||state.stress>=78||wish==='rest'||(outside&&weatherAt(at).rain);
  const social=state.socialNeed>=75||['again','company','close','pleasure'].includes(wish);
  const steps=rest?choices.quiet:social?choices.company:choices.active;
  const detail=(i,from,until)=>({leisure:true,kind:rest?'rest':'hobby',text:anchor+' '+steps[i],
    from:clock(from),until:clock(until),personal:entry.privacy==='private',room:null});
  const second=detail(1,middle,end);
  return minute<middle?{...detail(0,start,middle),next:[second]}:{...second,next:[]};
}
