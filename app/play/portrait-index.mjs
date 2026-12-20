import {createHash} from 'node:crypto';
import path from 'node:path';
import {readFile,realpath,stat} from 'node:fs/promises';
import {SUGGEST,LOOKALIKE,MARGIN,MISMATCH_OWN,MISMATCH_OTHER,OUTLIER,MIN_FACE_PX,MIN_DET} from '../identity-suggest.mjs';
import {referenceCrop} from '../reference-crop.mjs';
import {LOCAL_IDENTITY_METHOD} from '../local-identity.mjs';

export const PORTRAIT_METHOD=LOCAL_IDENTITY_METHOD+':play-crops-v1';
export const PORTRAIT_FILE='play-portrait-evidence-v1.json';
export const cropped=({crop:c})=>!!c&&(c.x>0.001||c.y>0.001||c.w<0.999||c.h<0.999);
export function soloReference(one,ref){
  if(cropped(ref))return true;
  try{return one('SELECT max(n) n FROM (SELECT count(*) n FROM identity_faces WHERE media_id=? AND det_score>=0.6 AND face_px>=40 GROUP BY method)',ref.media_id)?.n===1;}catch{return false;}
}
export function preferUnshared(refs,shared){
  const clearRoles=new Set(refs.filter(r=>!shared.has(r)).map(r=>r.role));
  return refs.filter(r=>!shared.has(r)||!clearRoles.has(r.role));
}
// A reference can be a crop within a shared photo. Bind the exact approved
// region, owner and revision. Sprites are never promoted to face references.
export function portraitKey(cid,revision,ref){
  const item=ref.sprite_id?['sprite',ref.sprite_id,ref.outfit,ref.expression]:
    [ref.role,ref.media_id,ref.reference_id||null,referenceCrop(ref.crop)];
  return createHash('sha256').update(JSON.stringify([cid,revision,ref.sha256,...item])).digest('hex');
}

const hash=s=>/^[0-9a-f]{64}$/.test(s);
const similarity=v=>Number.isFinite(v)&&v>=-1&&v<=1;
const measured=new Set(['clear','none','weak','multiple']);
function validRecord([key,r]){
  if(!hash(key)||!r)return false;
  if(r.state!=='clear')return ['none','multiple','weak','offline','unverified','unavailable'].includes(r.state);
  return Number.isInteger(r.px)&&r.px>=MIN_FACE_PX&&Number.isFinite(r.side)&&r.side>=0&&
    Number.isFinite(r.confidence)&&r.confidence>=MIN_DET&&r.confidence<=1&&
    (r.other===undefined||similarity(r.other))&&r.scores&&typeof r.scores==='object'&&!Array.isArray(r.scores)&&
    Object.entries(r.scores).every(([k,n])=>hash(k)&&similarity(n));
}

// A server process uses one snapshot for both preview and preparation. Old or
// absent evidence never blocks orders or starts inference in the request path.
export async function loadPortraitIndex(dataDir){
  try{
    const file=path.join(await realpath(dataDir),'portrait-audit',PORTRAIT_FILE);
    if(await realpath(file)!==file||(await stat(file)).size>32*1024*1024)return null;
    const {method,entries}=JSON.parse(await readFile(file,'utf8'));
    if(method!==PORTRAIT_METHOD||!entries||typeof entries!=='object'||Array.isArray(entries))return null;
    return Object.entries(entries).every(validRecord)?entries:null;
  }catch{return null;}
}

// Prefer a well resolved, nearly frontal face among equally supported views.
// Above twice ArcFace's input width, extra pixels no longer affect the choice.
function quality(r){
  return Math.min(1,r.px/224)+r.confidence-Math.min(1,r.side);
}
const mistake=(r,n)=>r.side<=.5&&n<MISMATCH_OWN&&r.other>=MISMATCH_OTHER;
const supported=(r,n)=>n>=SUGGEST&&!(r.other>n-MARGIN);
function median(values){
  const v=values.sort((a,b)=>a-b),mid=Math.floor(v.length/2);
  return v.length%2?v[mid]:(v[mid-1]+v[mid])/2;
}

// Rank only already eligible inputs. Keep stable order on a tie, and count
// each original once. A sprite or a body cannot vote for a canonical face.
export function choosePortraitPack({cid,revision,entries,refs,face,body,sprite,pool=[],shared=new Set()}){
  const keys=new Map();
  function key(ref){
    if(!keys.has(ref))keys.set(ref,portraitKey(cid,revision,ref));
    return keys.get(ref);
  }
  const read=r=>entries&&r&&hash(r.sha256)?entries[key(r)]:null;
  const clear=r=>!shared.has(r)&&read(r)?.state==='clear';
  const score=(r,anchor)=>r.sha256!==anchor.sha256?read(r)?.scores?.[key(anchor)]:undefined;
  const portraits=refs.filter(r=>r.role==='face'),usable=portraits.filter(clear);
  const guidance={available:portraits.length,checked:usable.length,changed:false,
    state:portraits.length?'unmeasured':'missing',reason:portraits.length?'unmeasured':'missing',
    sprite:sprite?'unknown':'none',body:'unchanged'};
  if(!entries)return {face,body,sprite,guidance};
  let conflict=false;
  const candidates=usable.map(ref=>{
    const row=read(ref),peers=new Map();
    for(const other of usable){
      const n=score(ref,other);
      if(!similarity(n))continue;
      if(n<OUTLIER)conflict=true;
      if(supported(row,n)&&supported(read(other),n))peers.set(other.sha256,true);
    }
    return {ref,votes:peers.size,collision:!peers.size&&row.other>=LOOKALIKE,quality:quality(row)};
  });
  const original=candidates.find(c=>c.ref===face);
  const best=candidates.sort((a,b)=>b.votes-a.votes||Number(a.collision)-Number(b.collision)||b.quality-a.quality)[0];
  if(best){
    const split=conflict&&(!best.votes||candidates.some(c=>c.votes===best.votes&&score(c.ref,best.ref)<OUTLIER));
    // With no majority, keep a usable original. A larger face alone must
    // never settle a conflict between two different-looking portraits.
    // Break quality ties conservatively. A figure cannot nominate a portrait
    // or overrule better independent portrait support. It can only veto a
    // cosmetic swap which would weaken an already consistent default pack.
    const base=pool.find(s=>s.outfit==='dressed'&&s.expression==='alap'&&clear(s));
    const keep=original&&base&&supported(read(base),score(base,face))&&
      score(base,best.ref)<score(base,face)-MARGIN;
    if(!original||!split&&!best.collision&&(best.votes>original.votes||original.collision||
        best.votes&&!keep&&best.quality>original.quality+.15)){
      guidance.changed=face!==best.ref;
      face=best.ref;
    }
    const ambiguous=split||best.collision;
    guidance.state=ambiguous?'ambiguous':best.votes?'supported':'single';
    guidance.reason=ambiguous?'conflict':best.votes?'consensus':'single';
  }else if(portraits.some(r=>measured.has(read(r)?.state))){
    const ambiguous=portraits.some(r=>shared.has(r)||read(r)?.state==='multiple');
    guidance.state=ambiguous?'ambiguous':'uncertain';
    guidance.reason=ambiguous?'conflict':'weak';
  }

  const anchor=clear(face)&&guidance.state!=='ambiguous'?face:null;
  // Avoid assigning a multi-person source to a single man if the requested
  // outfit already has a usable individual figure. Never add a new input.
  if(!anchor&&clear(sprite)){
    if(read(face)?.state==='multiple'){
      face=null;guidance.omitted_face=true;
    }
    if(read(body)?.state==='multiple'){
      body=refs.find(r=>r.role==='body'&&!shared.has(r)&&(clear(r)||read(r)?.state==='none'))||null;
      if(!body)guidance.body='omitted';
    }
  }
  if(anchor&&body){
    const suspect=r=>shared.has(r)||read(r)?.state==='multiple'||clear(r)&&mistake(read(r),score(r,anchor));
    if(suspect(body)){
      body=refs.find(r=>r.role==='body'&&!suspect(r)&&(read(r)?.state==='none'||clear(r)&&supported(read(r),score(r,anchor))))||null;
      if(!body)guidance.body='omitted';
    }
  }

  if(sprite){
    const initial=sprite;
    const variants=pool.filter(s=>s.outfit===sprite.outfit&&s.expression===sprite.expression&&clear(s));
    if(anchor){
      const strong=variants.filter(s=>supported(read(s),score(s,anchor))).sort((a,b)=>score(b,anchor)-score(a,anchor))[0];
      if(strong&&(!supported(read(sprite)||{},score(sprite,anchor))||score(strong,anchor)>score(sprite,anchor)+MARGIN))sprite=strong;
      if(strong){
        guidance.sprite='matched';
        if(guidance.state==='single'){guidance.state='supported';guidance.reason='portrait';}
      }else if(read(sprite)?.state==='multiple'||clear(sprite)&&mistake(read(sprite),score(sprite,anchor))){
        guidance.sprite='omitted';sprite=null;
      }
    }else if(!portraits.length&&variants.length){
      // A repeated expression has no extra votes. Compare with at least
      // two other dressed expressions, never drawing them into the order.
      const peers=new Map(),seen=new Set();
      for(const s of pool)if(s.outfit==='dressed'&&s.expression!==sprite.expression&&clear(s)&&
          !peers.has(s.expression)&&!seen.has(s.sha256)){
        peers.set(s.expression,s);seen.add(s.sha256);
      }
      function consistency(s){
        const values=[...peers.values()].map(peer=>score(s,peer)).filter(similarity);
        return values.length>=2?median(values):-1;
      }
      const top=variants.map(s=>({s,n:consistency(s)})).sort((a,b)=>b.n-a.n)[0];
      if(supported(read(top.s),top.n)&&top.n>consistency(sprite)+MARGIN)sprite=top.s;
      const current=consistency(sprite);
      if(supported(read(sprite)||{},current))guidance.sprite='consistent';
      else if(current!==-1&&current<OUTLIER)guidance.sprite='varies';
    }
    if(sprite&&sprite!==initial)guidance.figure_change=true;
  }
  return {face,body,sprite,guidance};
}
