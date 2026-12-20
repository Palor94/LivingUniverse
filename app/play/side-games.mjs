import {createHash} from 'node:crypto';
import {isPassage,isRegion,isSettlement,kindOf} from '../place-network.mjs';
import {placeChain} from './solo-activities.mjs';
import {spoken} from './encounters.mjs';

// Each move is a normal, attributable line. The memo is saved in the same
// transaction as the reply, so taking back a turn also takes back its score.
const name=node=>String(node?.short_name||node?.name||'').trim();
const usable=node=>node?.location_id&&!node.archived&&node.placed!==false&&
  (node.kind||'place')==='place'&&!isPassage(node)&&!isSettlement(node)&&!isRegion(node)&&kindOf(node)!=='vehicle';
const house=/(?:^|[\s-])(?:családi ház|ház(?:a)?)$/iu;
export function sideGameVenue(node,byId,style=null){
  if(!usable(node))return null;
  const label=name(node),chain=placeChain(node,byId);
  if(chain.some(p=>p.archived||p.placed===false||/iskola|kollégium|óvoda|kórház/iu.test(name(p))))return null;
  if(chain.some(p=>/romos ház|elhagyott ház/iu.test(name(p))))return null;
  if(/öltöző|mosdó|vécé|zuhany|fürdő|garázs|mellékhelyiség|folyosó|előszoba|szertár|raktár|recepció|benzinkút/iu.test(label))return null;
  if(style==='reeds'||/(?:^|[\s-])nádas$/iu.test(label)&&!style)return 'reeds';
  if(style==='truck_stop')return 'truck';
  if(style)return null;
  if(/(?:edzőterem|konditerem|fitnesz|fitness)(?: terem)?$/iu.test(label))return 'gym';
  if(/kamion[ -]?(?:parkoló|pihenő)(?:hely)?$/iu.test(label))return 'truck';
  if(/parkoló|járda|utca|bejárat|hálószoba|dolgozószoba|udvar/iu.test(label))return null;
  if(house.test(label)||/nappali|társalgó|terasz/iu.test(label)&&
    chain.some(p=>house.test(name(p))||house.test(p.name)))return 'home';
  return null;
}

const info={
  gym:['Szkander','Két pontig megy. Olvasd le a rivális mozdulatát. A gyors rajt veri az erőt, az erő a kivárást, a kivárás a gyors rajtot.'],
  truck:['Pihenői jelbeszéd','Ki emlékszik jobban a másik mozdulataira? Két jel után már háromra, majd négyre kell figyelned.'],
  home:['Meghívásos házibuli','Csak a mostani beszélgetőtársakat hívod. Mindenki külön felel. Ha mindenki benne van, körbejár a szó.'],
  reeds:['Titkos ösvény','Két elágazáson át, a keskeny földutakon. Olvass a nyomokból. Ha elvéted, visszaléphetsz.']
};
export const sideGameTitle=venue=>info[venue]?.[0];
const action=(key,label,text)=>({key,label,text});
const invitations={
  gym:[
    action('flirt','Tét egy vallomás','Szkanderezzünk két pontig! A vesztes elárulja, mivel csábítaná el a győztest. Áll az alku?'),
    action('reverse','Tét a kezdeményezés','Szkanderezzünk két pontig! A vesztesnek kell felajánlania az első randit. Benne vagy?')
  ],
  truck:[
    action('repeat','Visszhang','Játsszunk jelbeszédet itt a pihenőben! Ugyanúgy megismétlem a jeleket. A nyertes kérdezhet egy merészet. Mehet?'),
    action('reverse','Visszafelé','Játsszunk jelbeszédet itt a pihenőben! Visszafelé ismétlem a jeleket. A nyertes kérdezhet egy merészet. Mehet?')
  ],
  home:[
    action('truth','Forró szék','Meghívlak egy zárt házibulira, csak azokkal, akik most itt beszélgetünk. A forró székben egy őszinte flörtkérdést kapsz. Passzolni szabad. Benne vagy?'),
    action('look','Szavak nélkül','Meghívlak egy zárt házibulira, csak azokkal, akik most itt beszélgetünk. Egyetlen mozdulattal mutatjuk meg, ki tetszik. Passzolni szabad. Játszol?')
  ],
  reeds:[action('trail','Keressük meg a zugot','Keressünk egy eldugott zugot a nád közt! Velem tartasz az ösvényeken?')]
};
const leave=action('leave','Kiszállok','Most kiszállok a játékból. A tétet is hagyjuk.');
const answer=action('ask','Rákérdezek','Aki még nem mondta, elárulja, hogy benne van-e a játékban?');
const choose=(seed,n)=>createHash('sha256').update(seed).digest().readUInt32LE()%n;
const yes=/(?:^|[\s,])(?:igen|benne vagyok|játszom|játszok|mehet|jöhet|áll az alku|áll a fogadás|tartom|elfogadom|csináljuk|rendben|belemegyek|számíthatsz rám|veled tartok|megyek veled|beszállok)(?=$|[\s,.!])/iu;
const no=/(?:^|[\s,])(?:nem|most ne|mégsem|inkább ne|kihagyom|kiszállok|hagyjuk|passzolok|állj|megállok|elég volt)(?=$|[\s,.!?])/iu;
const quit=/(?:^|[\s,])(?:kiszállok|hagyjuk a játékot|ne játsszunk|inkább abbahagyom|elég volt|állj|mégsem játszom)(?=$|[\s,.!?])/iu;
function assent(text){
  const line=spoken(text);
  if(no.test(line))return -1;
  return line.split(/(?<=[.!?])\s+/u).some(sentence=>!/[?]|(?:^|\s)(?:ha|talán|majd|csak akkor|lehet|szerinte)(?=$|[\s,])/iu.test(sentence)&&yes.test(sentence))?1:0;
}
const gymMoves=[
  action('rush','Gyors rajt','*Ahogy indul a menet, rögtön beleadok mindent.*'),
  action('power','Egyenletes erő','*Egyenletes erővel nyomom a kezed.*'),
  action('wait','Kivárok','*Kivárom az első rántást, aztán fordítok.*')
];
const tells=['Már a jel előtt megfeszül a csuklója.','Lassan, egyenletesen szorít rá a kezedre.','Lazán tartja a karját, téged figyel.'];
const signals=['kacsintás','biccentés','félmosoly'];
const paths=[
  action('left','Bal ösvény','*A balra kanyarodó földösvényt választom.*'),
  action('right','Jobb ösvény','*A jobbra kanyarodó földösvényt választom.*')
];
function challenge(s,opponent){
  const seed=s.seed+'|'+s.turn;
  if(s.venue==='gym'){
    const rival=choose(seed,3);
    return {cue:opponent+' · '+tells[rival],moves:gymMoves,rival};
  }
  if(s.venue==='truck'){
    const n=s.turn+2;
    const first=choose(seed,3),sequence=[first];
    for(let i=1;i<n;i++)sequence.push((sequence.at(-1)+1+choose(seed+'|'+i,2))%3);
    const reverse=s.rule==='reverse';
    const pattern=sequence.map(i=>signals[i]).join(' → ');
    const target=reverse?sequence.reverse():sequence;
    const slot=choose(seed+'|cards',3);
    const moves=[0,1,2].map(i=>{
      const option=[...target],index=choose(seed+'|miss',n);
      option[index]=(option[index]+i-slot+3)%3;
      const label=option.map(j=>signals[j]).join(' → ');
      return action('echo'+i,label,'*Visszajelzek. '+label+'.*');
    });
    return {cue:opponent+' jelei · '+(reverse?'Fordított sorrendben válaszolj.':'Mutasd ugyanazt.'),pattern,moves,slot};
  }
  if(s.venue==='reeds'){
    const path=choose(s.seed+'|fork'+s.palor,2),side=path?'jobbra':'balra';
    return {cue:s.palor===0?'A nád tövénél '+side+' látszik egy keskeny csapás.':'A széles út visszakanyarodik. A hajladozó nádszálak között '+side+' van egy alig látható rés.',moves:paths,path};
  }
  const truth=s.rule==='truth';
  return {cue:'Most ő következik · '+opponent,moves:truth?[
    action('desire','Vágy',opponent+', melyik pillanatban szerettél volna ma közelebb jönni hozzám?'),
    action('bold','Kihívás',opponent+', mi az első dolog, amit kettesben megkérdeznél tőlem?')
  ]:[
    action('look','Egy pillantás',opponent+', egy pillantással mutasd meg, ki tetszik!'),
    action('move','Egy lépés',opponent+', szavak nélkül, egy lépéssel mutasd meg, kihez húzol!')
  ]};
}

function finish(s){
  if(s.venue==='reeds')return 'Megtaláltátok az eldugott részt. A továbbindulást külön beszélitek meg.';
  if(s.venue==='home')return 'A kör véget ért. Most te ajánlhatsz közös folytatást.';
  return (s.palor>s.others?'Te nyertél. ':'A másik oldal nyert. ')+
    (s.venue==='gym'?(s.rule==='flirt'?'A tét egy csábító vallomás.':'A vesztes ajánl fel egy randit.'):'A nyertes feltehet egy merész kérdést.');
}
function after(s,next){
  if(s.venue==='reeds')return [
    ...(next?[{...action('travel','Tovább a zugba','Menjünk beljebb a rejtett zugba, együtt?'),destination:next}]:[]),
    action('secret','Csak köztünk','Mi lenne, ha ezt a helyet megtartanánk magunknak?')
  ];
  if(s.venue==='home')return [action('host','Átadom a házigazda szerepét','Ki szeretné most átvenni a házigazda szerepét?')];
  const won=s.palor>s.others;
  if(s.venue==='truck')return [won?action('prize','Merészet kérdezek','Ha most kettesben maradnánk, mire lennél a leginkább kíváncsi?')
    :action('prize','Kérdezz bátran','Te nyertél. Most jöhet a legmerészebb kérdésed.')];
  if(s.rule==='flirt')return [won?action('prize','Kérem a vallomást','Én nyertem! Áruld el, mivel csábítanál el!')
    :action('prize','Bevallom','Vesztettem. Először is újra megfognám a kezed, és most én húználak magamhoz.')];
  return [won?action('prize','Kérem a meghívást','Én nyertem! Hová hívnál el randizni?')
    :action('prize','Randira hívlak','Vesztettem. Eljössz velem egy esti sétára?')];
}

// No event, appointment, relationship level or clothing change is manufactured
// here. Each consequence beyond the round goes through ordinary Play dialogue.
export function sideGame({venue,locationId,conversationId,people,saved,next=null}){
  if(!venue||!info[venue]||!conversationId||!locationId||!people.length)return null;
  const members=people.map(p=>p.id),scope=JSON.stringify([venue,locationId,...members]);
  const s=saved?.scope===scope?saved:null;
  const [title,description]=info[venue],stage=s?.stage||'start';
  const opponent=people[(s?.turn||0)%people.length];
  const round=stage==='play'?challenge(s,opponent.name):null;
  const invited=stage==='waiting'?people.filter(p=>!s.accepted.includes(p.id)):[];
  const score=s?.venue==='home'?s.turn+' / '+people.length:s?.venue==='reeds'?s.palor+' / 2':s?s.palor+' – '+s.others:'';
  const wager=venue==='gym'&&s?.rule==='reverse'&&people.length===1&&['finish','date'].includes(stage);
  const cue=round?.cue||(stage==='waiting'?'Még várjuk a választ · '+invited.map(p=>p.name).join(', '):stage==='date'?'Hol és mikor találkoznátok?':stage==='finish'?finish(s):description);
  const actions=stage==='play'?[...round.moves,leave]:stage==='waiting'?[answer,leave]:stage==='date'?[leave]:stage==='finish'?[...after(s,next),action('again','Visszavágó',invitations[venue].find(a=>a.key===s.rule).text),leave]:invitations[venue];
  const card={venue,title,stage,cue,description,actions,pattern:round?.pattern,
    ...(venue==='home'&&stage==='start'?{guests:people.map(p=>p.name).join(', ')}:{}),
    ...(wager?{date_winner:s.palor>s.others?'palor':'partner'}:{}),...(s?.booked?{booked:true}:{}),
    result:s?.result||'',score:s&&['play','finish','date'].includes(stage)?score:'',rule:s&&invitations[venue].find(a=>a.key===s.rule)?.label};
  const stop=(result,base=s)=>({...base,stage:'start',accepted:[],result});
  const turn=(text,{stop:halt=false}={})=>{
    const i=actions.findIndex(a=>a.text===text),picked=actions[i];
    const say=prompt=>'HELYSZÍNI JÁTÉK · '+title+'. A kijelzés Palornak szól. A „te” Palor, a másik oldal a többi játékos. '+prompt+' Csak a mostani beszélgetőtársak nevében felelj, a saját hangotokon. Palor következő cselekvéséről ne dönts.';
    if(halt||s&&(quit.test(spoken(text))||picked?.key==='leave'))return {prompt:'',commit:()=>null};
    if(!picked)return {prompt:'',commit:replies=>s&&['play','waiting','finish','date'].includes(stage)&&replies.some(r=>quit.test(spoken(r.text)))?stop('Valaki kiszállt. A kör lezárult.'):s};
    if(['start','waiting'].includes(stage)||picked.key==='again'){
      const series=(s?.series||0)+1;
      const base=stage==='waiting'?s:{scope,venue,stage:'waiting',series,rule:picked.key==='again'?s.rule:picked.key,accepted:[],palor:0,others:0,turn:0,seed:conversationId+'|'+scope+'|'+series};
      const asking=stage==='waiting'?invited:people;
      return {prompt:say('Meghívás egy játékra. '+asking.map(p=>p.name).join(', ')+' külön-külön válaszoljon. Aki játszik, a saját szavaival mondja ki egyértelműen, például „benne vagyok” vagy „mehet”. Aki nem, jelezze. Még ne kezdjétek el a játékot.'),commit:replies=>{
        const accepted=new Set(base.accepted);
        for(const p of people){
          const votes=replies.filter(r=>r.id===p.id).map(r=>assent(r.text));
          if(votes.includes(-1))return stop('Ez a meghívás most elmarad.',base);
          if(votes.includes(1))accepted.add(p.id);
        }
        return {...base,accepted:[...accepted],stage:accepted.size===members.length?'play':'waiting'};
      }};
    }
    if(wager&&picked.key==='prize')return {prompt:say(finish(s)+' Felelj a randira vonatkozó kérdésre. Ha te hívod el, javasolj helyet a saját szavaiddal. A pontos helyet és időt még külön egyeztetitek.'),commit:replies=>{
      if(replies.some(r=>assent(r.text)<0))return stop('Most nem beszéltetek meg randit.');
      return {...s,stage:'date',result:'A pontos hely és idő még nyitott.'};
    }};
    if(stage==='finish')return {prompt:say(finish(s)+' Most a játék utáni ajánlatra felelj. A tétet még nem teljesítettétek.'),commit:()=>stop('A kör lezárult. Jöhet egy új játék.')};
    let a=s.palor,b=s.others,result,turn=s.turn+1;
    if(venue==='gym'){
      const delta=(i-round.rival+3)%3;
      if(delta===2)a++;else if(delta===1)b++;
      result=opponent.name+' · '+gymMoves[round.rival].label+'. '+['Döntetlen.', 'Ez az ő pontja.', 'A pont a tiéd.'][delta];
    }else if(venue==='truck'){
      if(i===round.slot)a++;else b++;
      result=(i===round.slot?'Eltaláltad! ':'Mellé. ')+'A helyes sor · '+round.moves[round.slot].label;
    }else if(venue==='reeds'){
      if(i===round.path)a++;else b++;
      result=i===round.path?'Jó irány, továbbvezet a csapás.':'A földút itt elfogy. Vissza az elágazáshoz.';
    }else{
      result=opponent.name+' került sorra. Csak az ő válaszát várjátok. Passzolhat is.';
    }
    const done=venue==='home'?turn>=people.length:venue==='reeds'?a>=2:Math.max(a,b)>=2;
    const state={...s,palor:a,others:b,turn,result,stage:done?'finish':'play'};
    return {prompt:say(result+' '+(done?finish(state):'Még tart a játék.')+' A mostani mozzanatra reagálj, az eredményt ne változtasd meg. A tétet ne tekintsd teljesítettnek.'),commit:replies=>{
      if(replies.some(r=>quit.test(spoken(r.text))))return stop('Valaki kiszállt. A kör lezárult.');
      if(venue==='home'){
        const response=replies.find(r=>r.id===opponent.id);
        if(!response)return {...s,result:'Még nem válaszolt · '+opponent.name};
        state.result=opponent.name+(/passzol|kihagyom/iu.test(spoken(response.text))?' passzolt.':' válaszolt.');
      }
      return state;
    }};
  };
  return {card,turn};
}
