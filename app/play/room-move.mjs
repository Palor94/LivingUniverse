// An invitation is bound to the exact visible line. Only the server's own
// map can supply a destination. The model never gets to move either person.
import {anchorOf,kindOf,isRegion,isSettlement} from '../place-network.mjs';
import {placeChain} from './solo-activities.mjs';
import {roomAccepted,roomKind,roomOffer} from './room-invitation.mjs';

const title=n=>n.short_name||n.name;
const privateUnit=n=>kindOf(n)==='home'||/lakosztály|apartman|vendégház/iu.test(title(n));
function unit(n,byId){
  const chain=placeChain(n,byId);
  if(chain.some(x=>x.archived||x.placed===false||x.street_section))return null;
  const root=chain.at(-1);
  // A small scene or test map can have a building as its root.
  if(root&&!isRegion(root)&&!isSettlement(root)&&['home','work','leisure','public'].includes(kindOf(root)))
    return (chain.find(privateUnit)||root).id;
  return (chain.find(privateUnit)||anchorOf(byId,n.id))?.id;
}

export function roomTargets({here,nodes,byId,network,allowed}){
  if(!here?.location_id||isRegion(here)||isSettlement(here)||here.street_section)return [];
  const site=unit(here,byId);
  if(!site)return [];
  const rooms=[];
  for(const node of nodes){
    if(!node.location_id||node.location_id===here.location_id||node.id===site||node.archived||node.placed===false)continue;
    const label=title(node),kind=roomKind(label);
    if(kind==='other'&&kindOf(node)!=='room')continue;
    if(unit(node,byId)!==site||!allowed(node))continue;
    rooms.push({id:node.id,location_id:node.location_id,label,kind});
  }
  if(!rooms.length)return [];
  const route=network().neighborhood(here.id);
  return rooms.flatMap(room=>{
    const r=route(room.id);
    return r.reachable&&r.target_id===room.id&&!r.cross_town&&r.steps.length>1&&
      r.steps.every(s=>unit(byId.get(s.id),byId)===site)?[{...room,minutes:r.minutes}]:[];
  });
}

const sexual=/(?:meg)?(?:dug(?:ni|lak|nálak|jalak|hatlak)|kúr(?:ni|lak|nálak|jalak|hatlak))|szexel|szeretkez|kívánlak|(?:le)?vetkőz|egymáséi/iu;
export function proposedRoom(reply,targets,{here,day,line,at,player}){
  const target=roomOffer(reply,targets,player);
  if(!target)return null;
  const spoken=reply.replace(/\*[^*]*\*/gu,' ');
  const intimate=spoken.split(/[.!?,]/u).some(s=>sexual.test(s)&&!/(?:^|\s)(?:nem|ne|majd|később)(?:\s|$)/iu.test(s));
  return {...target,from:here.id,from_location:here.location_id,day,line,at,intimate};
}

export const roomCard=r=>({node_id:r.id,label:r.label,shower:!!r.shower});
export function pendingRoom(memo,here,last,clock){
  const r=memo?.room_offer;
  if(!r||!here||!Number.isFinite(Date.parse(r.at))||r.from!==here.id||r.from_location!==here.location_id||r.day!==clock.day||
      last?.speaker!=='character'||r.line!==last.id||!Number.isFinite(clock.ms)||
      clock.ms<Date.parse(r.at)||clock.ms-Date.parse(r.at)>30*60000)return null;
  return r;
}

export function acceptedRoom(offer,text,targets){
  if(!roomAccepted(text,offer))return null;
  const current=targets.find(r=>r.id===offer.id&&r.location_id===offer.location_id&&r.label===offer.label&&r.kind===offer.kind);
  return current?{...offer,minutes:current.minutes}:null;
}

export function roomHint(targets,{text,delegated,active,prior}){
  if(!targets.length||prior)return null;
  if(/maradjunk|maradnék|inkább itt|ne menjünk|nem akarok|nem szeretnék|most ne\b|nem kérek/iu.test(text))return null;
  const shower=/izzad|kimeleged|leöblít|mosak|felfriss|zuhany|tusol|edzés után/iu.test(text);
  const privacy=/zavartalan|félre(?:vonul|húzód)|nyugodtabb|elvonul|ránk nyit|privát|itt bárki|négyszemközt|megláthat|(?:hol|hová).*kettesben/iu.test(text);
  const wants=shower?['shower','bath']:privacy?['medical','bedroom']:null;
  const preferred=wants?.map(k=>targets.filter(r=>r.kind===k)).find(list=>list.length===1)?.[0];
  if(!preferred&&!delegated&&!privacy&&!active)return null;
  const names=targets.map(r=>r.label).slice(0,12);
  return {suggest:preferred?.label,text:'Közeli, ténylegesen elérhető helyiségek: '+names.join(', ')+'. '+
    (preferred?'Most te kezdeményezz. Javasold, hogy menjetek át együtt ide: '+preferred.label+(shower?' közös zuhanyra.':' kettesben.') :
    'Ha a helyzethez és a saját vágyadhoz illik, magadtól is áthívhatod Palort az egyikbe. Nem kell mindig helyet változtatni.')+
    ' Ha áthívod, előbb a saját indokodat mondd el. A reply utolsó mondata ilyenkor külön, kimondott közös indulás legyen a „menjünk” vagy „gyere” igével, a konkrét hely nevével (hová?). Palor még nem válaszolt. Maradjatok itt a válaszáig. Más kérdést ilyenkor ne tegyél fel.'};
}

export function arrivalMemo(memo,room,here,cast,at){
  const label=here.path||room.label;
  const body={v:1,position:'',people:cast.map(({id,name})=>({id,name,posture:'áll',where:room.label})),acts:[],updated_at:new Date(Date.parse(at)+1).toISOString()};
  const moved={...memo,moved_at:at,entry_pose:null,visit_plans:null,body,scene_roles:null,scene_state:null,
    visual:null,intimacy_arc:null,intimate_presence:null,scene_label:null,side_game:null,
    scene:'Palor elfogadta a meghívásodat. Együtt megérkeztetek ide: '+label+'.'};
  for(const key of ['room_offer','move_reply','activity_invitation','walk_offer','breakfast_invite','approach_pace','body_status'])delete moved[key];
  return moved;
}

export function arrivalHint(room,here,undressing){
  return 'HELYSZÍNVÁLTÁS MEGTÖRTÉNT. Te hívtad Palort. Az igen után már mindketten itt álltok: '+(here.path||room.label)+
    '. A korábbi helyszín és testhelyzet véget ért. Innen folytasd rögtön saját *cselekvéssel*, újabb meghívás és útközbeni jelenet nélkül. '+
    (room.shower?(undressing.length?'A közös zuhanyhoz már elkezdtek vetkőzni, akik még ruhát viselnek. Játssz el egy konkrét saját mozdulatot. Csak azt a ruhadarabot vedd le, ami még rajtad lehet.':'A közös zuhanynál vagytok. Már levett ruhát ne vegyél le újra.') :
      room.intimate?'Az intim kezdeményezésedet itt folytasd a saját stílusodban, a saját első lépéseddel.':'A javaslatod célja szerint folytasd.')+
    ' A helyváltás önmagában nem újabb beleegyezés. Palor következő lépését hagyd rá. A scene és visual csak a célhely utolsó pillanatát tartalmazza.';
}
