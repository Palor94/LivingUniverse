import {addDays,localDay} from '../world-common.mjs';
import {ROOM,dormProject} from '../public/play-room-objects.js';
import {encounterFor} from './personal-encounters.mjs';
import {otherHomePaths} from './other-home-returns.mjs';
import {desireRefusal} from './pair-memory.mjs';
import {draw,shortWantDetail} from '../wants.mjs';
import {homeProject} from './home-scenes.mjs';

// Each small scene starts with something Palor actually said in this room.
// The two follow-ups are invitations. Never infer that the invited act happened.
const paths={
  ...otherHomePaths,
  plant:{
    topic:'a növény hajtása és gondozása',
    subject:/hajtás|virágcserép|cserepet/iu,
    cue:'a szekrény napos szélére pillant, aztán vissza rád.',
    routes:[
      ['Megmutatná, miből látja, hogy gyökeret eresztett egy hajtás?',
        'megáll egy pillanatra, mintha valamit mutatni akarna.',
        'Megnézhetem közelebbről is?', 'a gyökereken látható első jelek'],
      ['Kijönne velem a kertbe? Kiválaszthatnánk egy helyet a növénynek.',
        'a kert felé fordul, aztán kérdőn rád néz.',
        'Van ma ideje arra a kerti sétára?', 'a kert egyik napos vagy árnyékos sarka']
    ]
  },
  tools:{
    topic:'a falra szerelhető szerszámtartó',
    subject:/szerszámtart|szerszámfal|kéziszerszám/iu,
    cue:'végigméri a falat, majd a te szemed magasságában is megnézi.',
    routes:[
      ['Mutass egy fogást, amitől nem csúszik el a fúró.',
        'a mutatóujjával egy pontot jelöl ki a levegőben.',
        'Most én próbálnám. Hol kezdjem?', 'egy pontos jelölés a fúrás előtt'],
      ['Cseréljünk szerepet. Én mondom, hova tenném, te szólj, ha ferde.',
        'hátrébb húzza a fejét, és hunyorítva nézi a falat.',
        'Na, most melyikünknek van jobb szeme?', 'melyikőtök tud egyenesebben jelölni']
    ]
  },
  map:{
    topic:'a futárútvonal és az érdekes megállók',
    subject:/útvonal|kapucsengő|futártásk/iu,
    cue:'az íróasztal felé biccent. Az ujjával egy kanyart rajzol a levegőbe.',
    routes:[
      ['Mutasd meg a legrövidebb utat, ha nagyon szorít az idő.',
        'két gyors mozdulattal mutatja, merre kanyarodna.',
        'Mennyit nyernénk azzal a rövidítéssel?', 'egy futárnak fontos rövidítés'],
      ['Most olyan helyet válassz, ahol kettesben megállnál velem.',
        'egy ponton megállítja a kezét, és rád mosolyog.',
        'Lenne kedved ma megmutatni azt a megállót?', 'egy nyugodt megálló kettőtöknek']
    ]
  },
  notebook:{
    topic:'magyar szavak gyakorlása a füzetből',
    subject:/szókárty|magyar szó|füzeted|füzetből/iu,
    cue:'a nyitott füzetre sandít, majd csendben megformál egy szót a szájával.',
    routes:[
      ['Ma te kérdezz ki engem. Mondj egy szót, én körülírom.',
        'a füzetre nézve visszafojt egy mosolyt.',
        'Jöhet a következő szó. Ma ne könnyíts a kedvemért!', 'szerepcsere a szókikérdezésnél'],
      ['Próbáljuk ki, hányféleképp lehet mondani azt, hogy „maradj”.',
        'halkan megismétli magának, hogy „maradj”.',
        'És ha most nekem mondanád?', 'a „maradj” szó más-más hangsúllyal']
    ]
  },
  model:{
    topic:'az épületmakett részletei',
    subject:/makett|előtető/iu,
    cue:'félrebillenti a fejét, és a makett bejáratát nézi.',
    routes:[
      ['Játsszunk a fénnyel. Merre fordítsam a lámpát?',
        'a makett árnyékát követi a tekintetével.',
        'Most nézzük meg, milyen lenne alkonyatkor.', 'a lámpával kipróbálható esti fény'],
      ['Mutasd, hol férne el egy kis pad két embernek.',
        'két ujjával kimér egy tenyérnyi helyet.',
        'Te melyik oldalra ülnél mellém?', 'egy pad helye két ember számára']
    ]
  }
};

const pause='Most inkább hagyjuk ezt. Beszélgessünk másról.';
function sceneFor(id,location){
  const item=location===ROOM?dormProject(id):homeProject(id,location);
  if(!item)return encounterFor(id);
  const path=paths[item.project||item.id];
  return path?{...item,path}:null;
}

function knownLine(item,text){
  return [item,item.done,item.canopy].some(view=>view?.lines?.includes(text));
}

// Exact authored questions can contain a negative word ("Miért nem…?").
// A typed refusal about this topic, a deliberate pause or the final option
// closes the thread instead of letting an older seed bring it back.
function closed(item,text){
  const {path}=item;
  if(text===pause||path.routes.some(route=>text===route[2]))return true;
  if(knownLine(item,text)||path.routes.some(route=>text===route[0]))return false;
  return desireRefusal(text)||/^(?:most |inkább )*(?:hagyjuk(?: ezt)?|beszéljünk másról|elég volt|állj|ne folytasd|nem kérem)[,.! ]*$/iu.test(text)||
    path.subject.test(text)&&/(?:^|\s)(?:ne|nem|hagyjuk|elég|állj|soha)(?:\s|[,.!?]|$)/iu.test(text);
}

function nextStep(item,text){
  const {path}=item,route=path.routes.find(r=>r[0]===text);
  if(route)return {stage:3,cue:route[1],lines:[route[2],pause],topic:route[3]};
  const authored=knownLine(item,text);
  if(!authored&&(!path.subject.test(text)||!/[?]|mutas|nézzük|próbál|segítek|tegyük|rajzolj/iu.test(text)))return null;
  // Only an authored option can be quoted here. Typed input never supplies instructions.
  const topic=authored?path.topic+'. Ezt mondta akkor: „'+text+'”':path.topic;
  return {stage:2,cue:path.cue,lines:[...path.routes.map(r=>r[0]),pause],topic};
}

// One bounded query per occupied scene, including crowded venues. The frame
// records the actual audience and location at the instant Palor spoke.
// Rewinding, retracting or editing a line cannot leave a separate flag behind.
export function personalDecisions(all,ids,location,at,{openings=true,current=''}={}){
  const moments=new Map(),items=new Map();
  if(!location)return moments;
  for(const id of ids){
    const item=sceneFor(id,location);
    if(item&&!closed(item,String(current||'').trim()))items.set(id,item);
  }
  if(!items.size)return moments;
  const day=localDay(at),start=new Date(addDays(day,-7)+'T00:00:00').toISOString();
  const midnight=new Date(day+'T00:00:00').toISOString();
  const rows=all(`SELECT * FROM (
    SELECT c.character_id AS actor,l.text,l.created_at,
      row_number() OVER (PARTITION BY c.character_id ORDER BY l.rowid DESC) AS seq
    FROM active_play_lines l JOIN play_conversations c ON c.id=l.conversation_id
    JOIN play_line_frames f ON f.line_id=l.id
    WHERE c.character_id IN (${[...items.keys()].map(()=>'?').join(',')})
      AND c.channel='in_person' AND c.mode='normal' AND c.rewound_at IS NULL
      AND l.speaker='palor' AND l.created_at BETWEEN ? AND ?
      AND json_extract(f.state_json,'$.location_id')=? AND json_array_length(f.state_json,'$.guests')=0
      AND json_array_length(f.state_json,'$.members')=1 AND json_extract(f.state_json,'$.members[0]')=c.character_id
    ) WHERE seq<=48 ORDER BY seq`,...items.keys(),start,at.toISOString(),location);
  const spokeToday=new Set();
  for(const {actor,text,created_at} of rows){
    const item=items.get(actor);
    if(!item)continue;
    const line=text.trim();
    if(closed(item,line)){items.delete(actor);continue;}
    if(created_at>=midnight)spokeToday.add(actor);
    const next=nextStep(item,line);
    if(!next)continue;
    items.delete(actor);
    if(created_at<midnight)moments.set(actor,{...next,...(item.id?{object:item.id}:{})});
  }
  if(openings)for(const [id,item] of items){
    if(item.opening&&!spokeToday.has(id))moments.set(id,{stage:1,cue:item.opening,lines:item.lines,topic:item.path.topic});
  }
  return moments;
}

export function personalReturn(all,id,location,at,current='',openings=false){
  return personalDecisions(all,[id],location,at,{openings,current}).get(id)||null;
}

// A man can notice Palor quietly without interrupting the room. One eager
// actor can step forward. Resolve ties consistently for this day and time.
export function choosePersonalLead(candidates,{day,slot,rate}){
  if(rate==='off')return null;
  let best=-Infinity,lead=null;
  for(const {id,profile,moment,reason,mood} of candidates){
    if(!moment||reason?.work||reason?.hygiene||reason?.localPause||reason?.street_walk)continue;
    const {wish}=shortWantDetail({id,profile,day,slot});
    const returning=moment.stage>1;
    if(wish==='rest'||!returning&&(wish==='finish'||mood==='bad'))continue;
    const push=['lead','again','game','company','close'].includes(wish);
    const roll=draw(id+'|'+day+'|'+slot+'|personal');
    const chance=rate==='rare'?0.18:rate==='frequent'?0.85:0.46;
    if(!returning&&(!push||roll>chance))continue;
    const score=moment.stage*3+(push?1:0)+(mood==='good'?0.2:0)+roll;
    if(score>best){best=score;lead=id;}
  }
  return lead;
}

export function returnHint(moment){
  if(!moment)return [];
  if(moment.stage===1)return ['Egy saját ötleted, ha illik a helyzethez: '+moment.topic+
    '. Az első, látható gesztusod: '+moment.cue+' Ne feltételezz közös előzményt.'];
  return ['Legutóbb Palor felvetette ezt a témát itt — '+moment.topic+
    '. A mostani gesztusod: '+moment.cue+' Ha illik, térj rá vissza egy saját ötlettel. Amit felvetett, attól még nem biztos, hogy megtörtént.'];
}
