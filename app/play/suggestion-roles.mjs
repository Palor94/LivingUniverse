import {posePair} from '../pose-templates.mjs';

const fold=s=>String(s||'').toLocaleLowerCase('hu').normalize('NFD').replace(/\p{M}/gu,'');
const other=role=>role==='active'?'passive':'active';

// These cues are relative to the speaker, not the person on top, the one
// setting the pace, or the subject of the last model response.
const active=[
  /\b(?:en (?:vagyok )?(?:az )?aktiv|aktiv vagyok|te (?:vagy )?(?:a )?passziv)\b/,
  /\b(?:(?:be)?hatol(?:ok|jak|tam)|(?:meg)?(?:duglak|baszlak|kurlak|kefellek)|dugom a segged|seggedbe)\b/,
  /\b(?:benned (?:vagyok|maradok|mozgok|luktetek|pulzalok)|(?:vagyok|maradok|mozgok|luktetek|pulzalok) benned)\b/,
  /\b(?:farkam|faszom) (?:mar |melyen )*benned\b/,
  /\b(?:kihuzom magam beloled|beloled huzom ki magam|szoritasz belul|belul szoritasz)\b/
];
const passive=[
  /\b(?:en (?:vagyok )?(?:a )?passziv|passziv vagyok|te (?:vagy )?(?:az )?aktiv)\b/,
  /\b(?:(?:meg)?(?:dugsz|baszol|kefelsz)|(?:dugj|kurj|bassz|kefelj) meg|seggembe|kitoltesz|tolts ki|szetfeszitesz)\b/,
  /\b(?:bennem (?:vagy|maradsz|mozogsz|luktetsz|pulzalsz|luktet|pulzal)|(?:vagy|maradsz|maradj|mozogsz|luktetsz|pulzalsz|luktet|pulzal|legyel) bennem)\b/,
  /\b(?:farkad|faszod) (?:mar |melyen )*bennem\b/,
  /\b(?:(?:belul|magamban) (?:\w+ ){0,3}szorit(?:ok|alak|om)|szorit(?:ok|alak|om) (?:\w+ ){0,3}belul)\b/,
  /\b(?:fenekem|seggem|izmaim|zaroizmom) (?:\w+ ){0,5}korulotted\b/,
  /\b(?:magamba (?:huzlak|fogadlak|engedlek)|(?:raulok|raereszkedem|raereszkedek) (?:a )?(?:farkadra|faszodra))\b/,
  /\b(?:(?:meg)?lovagollak|lovagoljalak|lovagolok rajtad|koroz(?:ok)? (?:meg )?rajtad)\b/
];
// "Belém szeretsz" and "bennem is felmerült" are not role evidence.
const motion=/\b(?:(?:be|fel|ki|bele|el)?(?:hatol|csusz|nyom|lok|sullyed|elvez|urul|tolom|tolod|dof|ereszt|fark|fasz)\w*|menni|megyek|mesz|melyebbre|melyebben|gyere|tolj|told)\b/;
const otherContact=/\b(?:ujj\w*|nyelv\w*|szadba\w*|szamba\w*|dildo\w*|jatek\w*)\b/;
function signals(s){
  if(otherContact.test(s))return {active:false,passive:false};
  const moving=motion.test(s);
  return {
    active:active.some(re=>re.test(s))||moving&&/\bbeled\b/.test(s),
    passive:passive.some(re=>re.test(s))||moving&&/\bbelem\b/.test(s)
  };
}

export function conflictsWithRole(text,role){
  if(!role)return false;
  return fold(text).split(/[*.!?,;\n]+/).some(s=>signals(s.replace(/[^a-z]+/g,' ').trim())[other(role)]);
}

// A question, wish or proposed swap is not an accomplished change. Names
// are resolved only within this pair. A correction can name either man.
const separated=/\b(?:kihuzom magam|kihuzod magad|leszallok rolad|szetvalunk|eltavolodom toled)\b/;
function lineRole(text,speaker,partner){
  const names=fold(partner).split(/[\s-]+/).filter(Boolean);
  for(const raw of fold(text).split(/[*.!,;\n]+/).reverse()){
    if(/\?|\b(?:nem|ne|majd|ha|talan|mintha|akarom|szeretnem|kerlek|dugj|hatolj|csereljunk|tolj|told|nyomj|gyere|maradj|elvezz)\b/.test(raw))continue;
    if(separated.test(raw))return 'ended';
    const s=raw.replace(/[^a-z]+/g,' ').trim();
    const named=s.match(/\b([a-z]+) (?:az? )?(aktiv|passziv)\b/);
    if(named&&(named[1]==='palor'||names.includes(named[1]))){
      const role=named[2]==='aktiv'?'active':'passive';
      return named[1]==='palor'?role:other(role);
    }
    if(!otherContact.test(s)&&/\b(?:be)?hatol\b/.test(s)){
      const words=s.split(' ');
      if(words.includes('palorba')&&names.some(name=>words.includes(name)))return 'passive';
      if(words.includes('palor')&&names.some(name=>words.includes(name+'ba')||words.includes(name+'be')))return 'active';
    }
    const cues=signals(s);
    if(cues.active===cues.passive)continue;
    const role=cues.active?'active':'passive';
    return speaker==='palor'?role:other(role);
  }
  return null;
}

// Only pre-registry saves need a history lookup. Once a pair is recorded
// the IDs live in the scene memo, independent of body, posture and dialogue.
export const ROLE_WINDOW=32;
export function suggestionRole(lines,{body,ids,partner,movedAt}={}){
  const correction=body?.role_correction;
  if(body?.owner?.text&&!correction){
    const role=lineRole(body.owner.text,'palor',partner);
    return role==='ended'?null:role;
  }
  const pair=ids&&posePair(body,ids);
  const tracked=pair?.kind==='penetration'?(pair.ids[0]===ids[0]?'active':'passive'):null;
  // Read backwards by exchange so Palor's own description wins over a
  // contradictory reply. A kiss can replace the tracked act without ending
  // the scene. Only use actual lines, never choices or profile preferences.
  let reply=null;
  for(const l of (lines||[]).slice(-ROLE_WINDOW).reverse()){
    if(correction&&l.id===correction.after)return reply||correction.role;
    if(movedAt&&l.created_at<=movedAt||l.beat==='after'||l.sex_active===false||l.sex_active===0||l.speaker_id?.startsWith('guest:'))return reply;
    const cue=lineRole(l.text,l.speaker,partner);
    if(cue==='ended')return reply;
    if(l.speaker==='palor'){
      if(cue||reply)return cue||reply;
    }else if(l.speaker==='character'){
      if(reply)return reply;
      reply=cue;
    }
  }
  return reply||tracked;
}

export function roleIds(ids,role){
  if(!ids?.[0]||!ids[1]||ids[0]===ids[1]||!['active','passive'].includes(role))return null;
  const [active_id,passive_id]=role==='active'?ids:[ids[1],ids[0]];
  return {active_id,passive_id};
}

export function savedRole(roles,ids){
  if(!roles||!ids?.[0]||!ids[1]||ids[0]===ids[1])return null;
  if(roles.active_id===ids[0]&&roles.passive_id===ids[1])return 'active';
  if(roles.active_id===ids[1]&&roles.passive_id===ids[0])return 'passive';
  return null;
}

// A spoken request, quoted line or future intention is not a transition.
// In particular, changing who leads, who is on top or who moves is unrelated.
const proposed=/\?|\b(?:nem|ne|majd|talan|ha|hogyha|mintha|akar\w*|szeretne\w*|lehet\w*|kerlek|kene|kellene|fogok|fogsz|fogunk|leszek|leszel|leszunk|lennek|lennel|lenne|legyel|legyunk|legyen|legyek|cserelj\w*|valtsunk|probald|probaljuk|javaslom|kerdezem|mondt\w*|gyere|hatolj|nyomj|dugj|tolj|told|elvezz)\b/;
const notNow=/\b(?:altalaban|mindig|szoktam|rendszerint|tegnap|regebben|multkor|korabban|akkor is|emleksz\w*|kepzeld|elkepzel\w*|tervez\w*|holnap|kesobb|legkozelebb|kovetkezo|jovore|egyszer majd|vagyom|almod\w*)\b/;
const exchanged=/\b(?:szerep(?:et|eket) (?:cserel(?:unk|tunk)|valt(?:unk|ottunk))|(?:fel|meg|el)cserel(?:juk|tuk) a szerep(?:unket|einket|eket)|szerepcsere (?:tortent|megtortent))\b/;
const declared=/\b(?:aktiv|passziv)\b/;
const performed=/\b(?:(?:be)?hatol(?:ok|tam|sz|tal)?|(?:meg)?(?:duglak|kurlak|baszlak|kefellek)|(?:be)?csusz(?:ok|om|ol)|nyomom|tolom|tolod|nyomod|bennem vagy|benned vagyok|(?:raulok|raereszkedem|raereszkedek) (?:a )?(?:farkadra|faszodra))\b/;

function evidence(text,speaker,partner){
  let role=null,swap=false,acted=false;
  const source=fold(text).replace(/["„“«][^"”»\n]*["”»]/gu,'')
    .replace(/\*([^*]+)\*/gu,(_,action)=>'*'+action.replace(/,\s*majd\b/g,', aztan')+'*');
  for(const sentence of source.split(/(?:[.!;\n]+|(?<=\?))/u)){
    if(proposed.test(sentence)||notNow.test(sentence))continue;
    for(const part of sentence.split(/[*,]/)){
      if(exchanged.test(part)&&/^(?:(?:es|aztan|most|kozben|vegre|mar|igy)\s+)*(?:szerep|(?:fel|meg|el)cserel)/.test(part.trim()))swap=true;
      const direction=lineRole(part,speaker,partner);
      if(!direction||direction==='ended')continue;
      role=direction;
      acted=declared.test(part)||performed.test(part);
    }
  }
  return {role,swap,acted};
}

// Resolve once per accepted exchange. Never toggle twice if the reply
// describes the same change as the player. A model's opposite pronouns
// or reversed body.by/to alone cannot overwrite a recorded pair.
export function sceneRole(current,{player='',reply='',partner}){
  const p=evidence(player,'palor',partner);
  if(current){
    if(p.role&&p.acted)return p.role;
    if(p.swap)return other(current);
    const r=evidence(reply,'character',partner);
    return r.swap&&!p.role?(r.role||other(current)):current;
  }
  return p.role||evidence(reply,'character',partner).role;
}

// The tracker can establish an unknown direction from a new grounded
// contact, never from an old carried-over act or from proposed contact.
export function initialBodyRole(body,ids,lines){
  const pair=posePair(body,ids);
  if(pair?.kind!=='penetration'||!lines.some(l=>fold(l.text).split(/[.!;\n]+/).some(s=>
    !proposed.test(s)&&!notNow.test(s)&&!otherContact.test(s)&&/\b(?:\w*hatol\w*|magamba|benned|bennem|beled|belem|fark\w*|fasz\w*|dug\w*|basz\w*)\b/.test(s))))return null;
  return pair.ids[0]===ids[0]?'active':'passive';
}

// Withhold an incompatible tracked assertion instead of inventing contact
// in the opposite direction. An unrelated kiss or posture stays intact.
export function consistentBody(body,role,pair){
  if(!body||!role||!pair)return body;
  const roles=roleIds(pair.ids,role);
  const acts=(body.acts||[]).filter(a=>a.act!=='behatol'||a.by!==roles.passive_id||a.to!==roles.active_id||
    a.with&&a.with!=='pénisz'||/száj|orál/i.test(a.target||''));
  const owner=body.owner?.text&&evidence(body.owner.text,'palor',pair.partner);
  const opposed=owner?.acted&&owner.role!==role;
  const conflict=acts.length!==(body.acts||[]).length;
  if(!conflict&&!opposed&&!body.role_correction)return body;
  const next={...body,acts};
  if(opposed)next.owner=null;
  if(conflict){delete next.template;delete next.phase;next.position='';}
  delete next.role_correction;
  return next;
}

export function rolePrompt(role,partner){
  if(!role)return '';
  const names=role==='active'?'Palor az aktív fél, '+partner+' a passzív fél.':'Palor a passzív fél, '+partner+' az aktív fél.';
  const direction=role==='active'?'Palor mondhatja, hogy „benned”, a partnere pedig azt, hogy „bennem”.':'Palor mondhatja, hogy „bennem”, a partnere pedig azt, hogy „benned”.';
  return 'A JELENET RÖGZÍTETT SZEREPEI: '+names+' A válasz és a testhelyzet is ezt kövesse. A „choices” minden sorában az „én” Palor, a „te” '+partner+'. '+direction+' A testhelyzet, a tempó, egy csók, egy szünet vagy a csere felvetése nem cseréli fel a szerepeket. Ne vedd át a másik nézőpontját, és ne javasolj önálló szerepcserét.';
}
