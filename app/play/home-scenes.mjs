import {localDay} from '../world-common.mjs';
import {isDormRoom,JIWAN,KORNEL} from '../public/play-dorm.js';
import {detailsA} from './home-details-a.mjs';
import {detailsB} from './home-details-b.mjs';
import {positiveAnswer} from './intimate-choices.mjs';

// Each entry pins the actor, place, media and bytes. Never infer identity from a folder.
const bindings=[
  ["1f3927c7-497f-45ae-8940-eb6bbf6785a7","badb866d-7903-4904-ae32-30db3d51f8aa","2e3f0a30-112b-4978-b178-76c71df62ad4","6e4169468d32b3d911d1e0b749953c8d9ea3061eccde2c5668c243548ad81083"],
  ["c12f1678-d524-42b0-b165-f8634ae1d618","3d5d18d7-a722-41fd-99df-9550ad047c09","9da1eba5-56f0-499b-95c8-aa10b6d4f6e5","f878f594f268e9d65b8fc562acdbdd53dd3e7780c5f905b7d2d69ec7d0cc2c57"],
  ["58de666b-a5d3-4a31-8ba1-d2946b522f4f","e640cc93-d649-4d62-ad19-179f8d4e219f","c02faf4e-281d-47d3-9c8c-f9e10bbb514a","ca50b1738ae9d947387124f42bea6a6f38200f8c9a9040be0aaf91951209f125"],
  ["aa0e83d9-5329-4b05-8b40-1418289641d0","3f2ed988-de34-447f-b664-d5731edcefd6","f33c7007-7583-417b-bcc5-3317b485b95d","8e903a72c91c36e9afb15b8d91005a4cf8e4c6bcd28e2055f992b9bd9e84800b"],
  ["a3959a61-2ec4-4ba9-853d-edb2d292496e","78ebeb99-d1ca-43a0-972f-722a46d926de","913059be-c0aa-4b4d-b2a1-b1a7d2e8812f","010664134a2e87e8f1869565ec8b5612b30197055e6c06827ef0c630b5a9da53"],
  ["cfb8e8dc-80d0-4c39-a560-a0bed09255fe","03b5be94-8a31-49ea-8db6-7ec5a25569d6","14cfcb37-181b-451e-9d11-306030fdc134","0b4a4fe6fc8c6aeb9232b36a5606d7807d8e96a920a135472b91e0ff7632819e"],
  ["2cd0be95-2a3e-4807-8ff5-06350a793b17","7420b803-8fe6-4192-ab08-472f34c53144","f0f063c2-37a7-4bfc-b4cc-477552a8f550","67c860e7085abd6fcb62a989c70f1d9184f89671ce5ac5858647acd170a5622d"],
  ["ff7e2d8b-18b9-4787-baf1-542abffb53ab","db2f7ad8-0f91-4cff-b87d-5b64399a076c","e140d5d5-6d8c-4c94-867c-455f74da2b56","5e5ee8ef2fb7e58aad7563ff799a28ef71a658ef49fd06219bf01f1ea67b5749"],
  ["13f4bcea-1b77-42bf-be82-e284922f1fd5","e16b817b-7cf5-4c3a-ac62-dfb22db8598b","9cca5dc7-efb1-426d-a976-eecfb18dfbe8","8561f668a9e2ff287c7e02043cf9632e7a0b987088992046abc27e50315bae0f"],
  ["9fb4f50a-3ffd-4ba3-802e-e4a4e273fa23","beada51d-8903-4bb6-b5d6-4eae820daf31","5ff84238-cdb6-458f-aa7b-c2ae2b456bbd","b9951af805fa22f423bde540261fd4a16a8bbddd46fd1d22ab4954c3cbd0b419"]
];

// Positions in the source photograph. Figures stay on their support at every zoom.
const pose=(expression,kind,x,y,width)=>({expression,kind,x,y,width,routine:true,
  state:kind==='bedseat'||kind==='sofa'||kind==='stretch'?'seated':'standing'});
const scenes=[
  {cue:/szobanövény/u,action:'Cserepes növényt tart a fény felé.',floor:[.212,.722,.578],
    work:pose('napi-szobanoveny','standing',.08,.165,.247),
    rest:pose('ulo-nappali','sofa',.43,.46,.22),gesture:'mosoly'},
  {cue:/deszk|szerszámtart/u,action:'Térdelve ceruzával jelöl egy deszkán.',floor:[.583,.86,.687],
    work:pose('napi-barkacsol-az-udvaron','kneel',.489,.347,.204),
    rest:pose('ulo-pihenes','bedseat',.233,.355,.21),gesture:'meglepett'},
  {cue:/telefonj|futárcsoport/u,action:'Az ágy szélén ül, a telefonján olvas.',floor:[.479,.92,.722],
    work:pose('napi-uzeneteket-olvas-az-agyan','bedseat',.16542,.416,.168),gesture:'mosoly'},
  {cue:/nyújt/u,action:'A földön ülve nyújt, egyik lábát kinyújtja.',floor:[.43,.855,.682],
    work:pose('napi-edzes-utan-nyujt','stretch',.31287,.48,.33426),
    rest:pose('allo-edzes-sulyzo','standing',.385,.201,.242),gesture:'mosoly'},
  {cue:/telefonj/u,action:'Az ágy szélén ül, a telefonját nézi.',floor:[.629,.90,.712],
    work:pose('ulo-telefon','bedseat',.323,.437,.26),
    rest:pose('ulo-ruhas','bedseat',.323,.437,.26),gesture:'nevet'},
  {cue:/focilabd/u,action:'A kezében forgat egy kopott focilabdát.',floor:[.705,.897,.686],
    work:pose('napi-focilabda','standing',.633,.204,.149),gesture:'nevet'},
  {cue:/hálózati kábel/u,action:'Egy feltekert hálózati kábel csatlakozóját vizsgálja.',floor:[.631,.912,.712],
    work:pose('napi-halozati-kabel','standing',.491,.185,.27),gesture:'meglepett'},
  {cue:/kávé/u,action:'Kék bögrét tart maga előtt a pultnál.',floor:[.268,.913,.704],
    work:pose('napi-reggeli-kave','standing',.156,.22,.295),gesture:'mosoly'},
  {cue:/reggelit készít|pirítós/u,action:'Reggelit készít, tányéron hozza a pirítóst.',floor:[.55,.91,.703],
    work:pose('napi-piritos','standing',.389,.197,.285),
    rest:pose('napi-reggelit-keszit-a-konyhaban','standing',.50049,.225,.15902),gesture:'mosoly'},
  {cue:/fejhallgat|zenét hallgat/u,action:'A kanapén ül, egyik kezét a fejhallgatóján tartja.',floor:[.56,.86,.652],
    work:pose('napi-zene-kanapen','sofa',.243,.286,.155),
    rest:pose('ulo-kanape','sofa',.36,.35,.14),gesture:'mosoly'}
];
const catalog=[...detailsA,...detailsB];
const locations=new Map(bindings.map(([owner,location_id,image_id,image_sha256],index)=>
  [location_id,{owner,location_id,image_id,image_sha256,index,...scenes[index],...catalog[index]}]));
const byActor=new Map([...locations.values()].map(s=>[s.owner,s]));
export const featuredActor=id=>byActor.has(id);
export function homeProject(id,location){
  const scene=byActor.get(id);
  if(scene&&scene.location_id===location)return {...scene.objects[0],project:scene.prop.kind};
}

const wash=[
  ['allo-torolkozo',/törölköz/,'Kék törölköző van a derekán.'],
  ['allo-kek-torolkozo',/törölköz/,'Kék törölközővel szárítja a fejét.'],
  ['napi-torolkozes',/törölköz/,'Törölközővel szárítja a haját.'],
  ['allo-muszak-torolkozo',/törölköz/,'Törölköző van a derekán, összehajtott ruhát tart.'],
  ['allo-torolkozes',/törölköz/,'A halántékát törli meg.'],
  ['napi-torolkozes',/törölköz/,'Az arcát törli meg az edzőtörölközővel.'],
  ['napi-borotvalkozas',/borotválkozik/,'Villanyborotvával igazítja a szakállát.'],
  ['napi-borotvalkozas',/borotválkozik/,'Borotválkozik.'],
  ['napi-fogmosas',/fogat mos/,'Fogat mos.'],
  ['napi-polocsere',/száraz pólót/,'A kezében van a váltópólója.']
];

// A private routine can contribute a visible action at the current location, never its prose.
export function observedRoutine(id,task,location){
  const scene=byActor.get(id);
  if(!scene||!location||task?.location_id!==location||!['private','public'].includes(task.privacy))return null;
  const text=(task.activity||'').toLocaleLowerCase('hu');
  if(/alszik|elaludt|szundít|nem félmeztelen/u.test(text))return null;
  const bare=/félmeztelenül/u.test(text),home=scene.location_id===location;
  if(!bare&&[5,7].includes(scene.index)&&location==='24fce352-484a-43a4-928a-cf82d5118da8'&&/bevásár/u.test(text))
    return {outfit:'dressed',prop:'napi-bevasarlas',visible:'Bevásárol.'};
  if(scene.index===7&&!bare&&location==='118dfdb3-ca01-4286-bb28-8009e9bd9d9b'&&/szünet/u.test(text))
    return {outfit:'dressed',outdoor:true,visible:'Rövid szünetet tart az udvaron.'};
  if(!bare&&/szünetet tart|tart (?:rövid )?szünetet|ebédszünet/u.test(text))return {outfit:'dressed',visible:'Rövid szünetet tart.'};
  if(!bare&&!home)return null;
  if(bare){
    const [prop,match,action]=wash[scene.index];
    if(match.test(text))return {outfit:'shirtless',prop,visible:'Félmeztelenül van. '+action};
    const working=home&&scene.cue.test(text);
    const visible=working?scene.action:/törölköz/u.test(text)?'Törölközik.':/borotvál/u.test(text)?'Borotválkozik.':
      /súlyzós edzés/u.test(text)?'Súlyzós edzést végez.':/mosakszik/u.test(text)?'Mosakszik.':'Állva tart egy kis szünetet.';
    return {outfit:'shirtless',pose:working?scene.work:null,visible:'Félmeztelenül van. '+visible};
  }
  if(scene.rest&&(/ágy szélén ül|kanapén ül|kézi súlyzó|reggelit készít/u.test(text))){
    const desc={bedseat:'Az ágy szélén ül.',sofa:'A kanapén ül.'};
    return {outfit:'dressed',pose:scene.rest,visible:desc[scene.rest.kind]||
      (scene.rest.expression==='allo-edzes-sulyzo'?'Kézi súlyzókkal edz.':'Reggelit készít.')};
  }
  if(/állva/u.test(text))return {outfit:'dressed',visible:'Állva tesz-vesz.'};
  return null;
}

// The duty room and the shared bedroom accommodate more than one visitor.
// Match each sleeper to the exact photograph, even when two men sleep at once.
const duty=['256886d9-3a26-48da-b051-b56edda9f148','7e4ede42-acb0-40b1-9463-b905e6706a92','36609dbb519f683e0625830b21057c71f9eb9824273b0f28fbcd430ca0b2bfec'];
const shared=['39f0f8f5-4f3a-4d28-bdc0-de7cbec1699e','468fd34a-f0e2-46ac-8db2-7222471426c0','de2fa5ad77103fc550b79438d589ac6fe1b3b724b9b5a85b168d99112b855917'];
const bedroom=['761cfa6a-def8-4ee7-9711-b1677f2e0af7','917fac6a-1146-4fdd-9079-3ab7f640f589','7c90fbe874007c9f3b3a36df6ee3e50213f7ffba55bcadedceee4e519cbb102f'];
const beds=new Map();
function bed(index,x,y,width,place=bindings[index].slice(1),depth=1){
  const [location_id,image_id,image_sha256]=place;
  beds.set(bindings[index][0],{location_id,image_id,image_sha256,x,y,width,depth,kind:'bedrest',state:'lying',
    routine:true,expression:index===9?'napi-alvas-takaroval-ferden':'napi-alvas-takaroval'});
}
bed(0,.53,.55,.40,['bac1320a-1f35-439a-b096-07647eed02f4','1ad87254-4dfd-45dd-a6fb-37fcb7759357','2f397b8deafc9dafac6f3a341f79f0e03963e2206d63013c3abbd69d6728966e']);
bed(1,.144,.406,.273);
bed(2,.006,.414,.364);
bed(3,.033,.433,.342,duty);
bed(4,.003,.55,.49);
bed(5,.005,.524,.355);
bed(6,.08,.462,.404,shared);
bed(7,.159,.417,.305,bedroom);
bed(8,.018,.536,.434,shared,2);
bed(9,.13,.461,.212,['cb476961-6100-4d91-bf2d-dced5344afd7','14c48873-1dc7-45e9-84f3-ed6e6b2ac200','04877cc5c6c60e433a9e46e13cd1f4a269dfff5b47b9f018329e9d5987590f58']);
const dormBeds=new Map([[JIWAN,{x:-.125,y:.568,width:.372}],[KORNEL,{x:.776,y:.579,width:.36}]]);
export function sleepPlacement(id,location,image,hash){
  const p=beds.get(id);
  if(p&&p.location_id===location&&p.image_id===image&&p.image_sha256===hash)return {...p,character_id:id};
  if(dormBeds.has(id)&&isDormRoom({node:{location_id:location},image_id:image,image_sha256:hash}))
    return {...dormBeds.get(id),character_id:id,location_id:location,image_id:image,image_sha256:hash,
      expression:'napi-alvas-takaroval',kind:'bedrest',state:'lying',routine:true};
}

// Only the photographed detail can change. Each alternative must identify
// the same object and action. The stems keep unrelated lines out of the scan.
const projects={
  plant:['serép','serep',/cs(?:erép|erep)/u,/hajtás/u],
  tools:['zerszám',null,/szerszám(?:tart|os)/u,/fel|falra|akasz/u],
  map:['tvonal','érkép',/útvonal|térkép/u,/jelöl|megáll|rajzol/u],
  bottle:['ulacs',null,/kulacs/u,/kék/u],
  frame:['avi kép','ópart',/tavi kép|tóparti (?:kép|fotó)/u,/keret/u],
  towel:['örölköz','örcsi',/törölköz|törcsi/u,/csíkos/u],
  cable:['ábel',null,/kábel/u,/sárga/u],
  mug:['ögr',null,/bögr/u,/kék/u],
  toast:['irítós',null,/pirítós/u,/(?:két|kettő|2) (?:szelet )?vajas/u],
  record:['emez',null,/lemez/u,/polcra|műszak/u],
  canopy:['lőtető',null,/előtető/u,/piros/u]
};
const compact=text=>text.normalize('NFC').toLocaleLowerCase('hu').replace(/\s+/gu,' ').trim().replace(/[.!?]+$/u,'');
function suggested(text,first,object,detail){
  const phrase=compact(text),base=compact(first);
  if(phrase.replace(/[.!?]* (?:segítek|köszi|köszönöm|segítek benne)$/u,'')===base)return true;
  if(phrase.length>180||/[.!?*„”"«»]/u.test(phrase)||
     /(?:^|[^\p{L}])(?:ne|nem|talán|majd|ha|mégsem|vagy|csak|de|inkább|lenne|volna|lehet|nélkül|se|sem)(?!\p{L})/u.test(phrase))return false;
  return object.test(phrase)&&detail.test(phrase)&&
    /^(?:(?:holnapra?|ide|legközelebb|kérlek),? )*(?:tegyünk|tegyük|tegyél|tedd|rakjunk|rakjuk|rakj|készíts|rajzolj|jelöld|hozz|válassz|akasszuk|építsünk) /u.test(phrase);
}
function acceptsPlan(text){
  if(!text||/[?？„”"«»]/u.test(text))return false;
  const line=compact(text.replace(/\*[^*]*(?:\*|$)/gu,' '));
  if(/(?:^|[^\p{L}])(?:nem|ne|talán|később|máskor|inkább|majd|mégsem|ha|de|csak|hagyjuk|lehet|feltéve|kivéve)(?!\p{L})/u.test(line))return false;
  return positiveAnswer(text)&&!/^jó (?:kérdés|reggelt|napot|estét|vicc|hogy|lenne)/u.test(line)||
    /^(?:legyen|megbeszéltük|(?:holnapra? )?(?:megcsinálom|elkészítem|kiteszem|odateszem|felteszem|kirakom|hozom))(?: |$)/u.test(line);
}
export function agreedRoomProject(one,owner,location,at,kind,first){
  const start=new Date(localDay(at)+'T00:00:00').toISOString();
  const [stem,other,object,detail]=projects[kind];
  // Match the very next active line in this conversation. The image may
  // outlast a move, so check the frame at the time of each utterance.
  const rows=one(`SELECT json_group_array(json_object('line',proposal,'reply',response,'legacy',legacy)) items FROM (
    SELECT l.text proposal, json_type(f.state_json,'$.members') IS NULL legacy,
      (SELECT CASE WHEN r.speaker='character' AND r.created_at<? AND
          ((rf.line_id IS NULL AND json_type(f.state_json,'$.members') IS NULL) OR
            (json_extract(rf.state_json,'$.location_id')=? AND
            (json_type(rf.state_json,'$.members') IS NULL OR
              (json_array_length(rf.state_json,'$.members')=1 AND json_extract(rf.state_json,'$.members[0]')=c.character_id)) AND
            coalesce(json_array_length(rf.state_json,'$.guests'),0)=0 AND
            coalesce(json_extract(rf.state_json,'$.turn_start'),0)=0))
        THEN r.text ELSE '' END FROM active_play_lines r
        LEFT JOIN play_line_frames rf ON rf.line_id=r.id
        WHERE r.conversation_id=c.id AND r.rowid>l.rowid ORDER BY r.rowid LIMIT 1) response
      FROM play_conversations c JOIN active_play_lines l ON l.conversation_id=c.id
      JOIN play_line_frames f ON f.line_id=l.id
      WHERE c.character_id=? AND c.rewound_at IS NULL AND c.channel='in_person' AND c.mode<>'group'
        AND l.speaker='palor' AND l.created_at<? AND (l.text=? OR instr(l.text,?) OR instr(l.text,?))
        AND json_extract(f.state_json,'$.location_id')=? AND coalesce(json_array_length(f.state_json,'$.guests'),0)=0
        AND (json_type(f.state_json,'$.members') IS NULL OR
          (json_array_length(f.state_json,'$.members')=1 AND json_extract(f.state_json,'$.members[0]')=c.character_id))
    )`,start,location,owner,start,first,stem,other,location);
  // A legacy frame without member data or a saved reply may already have
  // displayed its authored prop. Preserve only that exact historical case.
  return JSON.parse(rows?.items||'[]').some(({line,reply,legacy})=>
    legacy&&reply===null&&line===first||suggested(line,first,object,detail)&&acceptsPlan(reply));
}
function completed(one,scene,at){
  return agreedRoomProject(one,scene.owner,scene.location_id,at,scene.prop.kind,scene.objects[0].lines[0]);
}

export function homeScene(one,location_id,image_id,image_sha256,at){
  const s=locations.get(location_id);
  if(!s||s.image_id!==image_id||s.image_sha256!==image_sha256)return undefined;
  const {owner,objects,prop,gesture,floor}=s;
  return {owner,location_id,image_id,image_sha256,objects,prop,gesture,floor,key:prop.kind,stage:completed(one,s,at)?'done':'base'};
}
export function homeContext(one,location,at){
  const scene=locations.get(location);
  if(!scene||!completed(one,scene,at))return [];
  return ['A helyszínen látható részlet. '+scene.objects[0].done.detail];
}
