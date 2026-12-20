// Palor's suggested next lines (owner review 2026-11-24: "the recommendations are still shit").
// Measured on three real talks: 36 of 138 asked the partner what he wants, 23 hedged ("ha
// akarod…", "de csak ha…"), 6 spoke about Palor in the third person, the average ran 19 words
// against a 16-word rule, and the player typed his own line 31 times versus picking 12.
//
// The response may already have good choices. The optional Palor-side pass
// supplements them. Both pages use the same guards and the same line metadata.
import {clip} from '../world-common.mjs';
import {SLOT_RULE} from './palor-voice.mjs';
import {rankDirections} from './scene-choices.mjs';
import {BODY_TRACK_RULE,bodyTrackInput} from './body-tracker.mjs';
import {conflictsWithRole,rolePrompt} from './suggestion-roles.mjs';

const FOLD=s=>String(s||'').toLocaleLowerCase('hu').replace(/[áà]/g,'a').replace(/é/g,'e').replace(/í/g,'i').replace(/[óöő]/g,'o').replace(/[úüű]/g,'u');
// Handing the decision back: "mondd meg, mit csináljak", "te döntsd el", "mit akarsz".
const ASKS=/(mondd (meg|mar)|mondjad|te dont|dontsd el|dontsd te|mit (akarsz|szeretnel|csinaljak|tegyek)|mit akarsz (most|latni|erezni)|hogy akarod)/;
// Conditional politeness: "ha akarod", "ha gondolod", "de csak ha", "rendben?", "jó?".
const HEDGES=/(\bha (akarod|gondolod|nem akarod|igy akarod|te is akarod|szeretned|nem zavar)\b|de csak ha|\brendben\?|\bjo\?|\bjo igy\?)/;
const words=s=>(FOLD(s).match(/\p{L}+/gu)||[]);
const key=s=>words(s).join(' ');
const content=s=>new Set(words(s).filter(w=>w.length>=4));
function overlap(a,b){const A=content(a),B=content(b);if(!A.size||!B.size)return 0;let n=0;for(const w of A)if(B.has(w))n++;return n/Math.min(A.size,B.size);}
export const isNarration=s=>/^\s*\*[^*]+\*/.test(String(s||''));
// Keep the existing group check separate. A role opposite one participant
// cannot be assigned to every guest in a multi-person scene.
const PALOR_GETS=/(belem|bennem|dugj meg|kurj meg|seggembe|kitoltesz|hatolj belem|bennem vagy)/,PALOR_GIVES=/(beled|benned vagyok|megduglak|kurlak|hatolok)/;
export function palorReceiving(lines){
  let gets=0,gives=0;for(const l of (lines||[]).slice(-10)){const f=FOLD(l?.text);if(!f)continue;
    if(l.speaker==='palor'){if(PALOR_GETS.test(f))gets++;if(PALOR_GIVES.test(f))gives++;}else{if(PALOR_GIVES.test(f))gets++;if(PALOR_GETS.test(f))gives++;}}
  return gets>=1&&gets>gives;
}

// Why a candidate is dropped ('' = kept), and a penalty for ranking the kept ones.
export function judgeChoice(text,{kept=[],recent=[],receiving=false,role=receiving?'passive':null,guard}={}){
  const t=String(text||'').trim(),f=FOLD(t),n=words(t).length;
  if(!t)return {drop:'empty',penalty:99};
  if(conflictsWithRole(t,role))return {drop:'role',penalty:99};
  if(guard?.(t))return {drop:'scene',penalty:99};
  if(/\bpalor\b/.test(f))return {drop:'voice',penalty:99}; // Palor never names himself; "*Palor halkan*" is the partner's view
  if(ASKS.test(f))return {drop:'asks',penalty:50};
  if(n>24)return {drop:'long',penalty:40};
  if(kept.some(k=>key(k)===key(t)||overlap(k,t)>=0.6))return {drop:'duplicate',penalty:30};
  if(recent.some(r=>overlap(r,t)>=0.7))return {drop:'stale',penalty:30};
  return {drop:'',penalty:(HEDGES.test(f)?6:0)+Math.max(0,n-16)};
}

const clean=s=>typeof s==='string'?s.replace(/[\u0000-\u001f\u007f]/g,' ').replace(/<[^>]{1,200}>/g,'').trim():'';
const slots=['lepes','szo','csavar'];
// Keep a slot attached to its cleaned text, even when the model emits all
// moves together, adds markup, or returns the slots in a different order.
export function pickChoices(candidates,{recent=[],previous=[],max=3,receiving=false,role,plan,guard=plan?.guard}={}){
  const ranked=[];
  for(const item of Array.isArray(candidates)?candidates.slice(0,30):[]){
    const text=clean(typeof item==='string'?item:item?.text);
    if(!text||text.length>160||!key(text))continue;
    const {drop,penalty}=judgeChoice(text,{recent,receiving,role,guard});
    if(drop)continue;
    const slot=FOLD(item?.slot).trim();
    const repeated=previous.some(p=>key(p)===key(text)||overlap(p,text)>=.7);
    ranked.push({text,slot:slots.includes(slot)?slot:null,direction:slot,repeated,penalty:penalty+(repeated?3:0)});
  }
  ranked.sort((a,b)=>a.penalty-b.penalty);
  const kept=[];
  const take=entry=>{
    if(!entry||kept.length>=max||judgeChoice(entry.text,{kept}).drop)return false;
    kept.push(entry.text);return true;
  };
  if(rankDirections(ranked,plan,take))return kept;
  // Prefer one of each direction before taking a second variant. Old plain
  // strings have no slot and still lead with a narrated move when possible.
  for(const pool of [ranked.filter(x=>x.penalty<6),ranked.filter(x=>x.penalty>=6)]){
    if(!kept.length&&!pool.some(x=>x.slot==='lepes'))take(pool.find(x=>isNarration(x.text)&&!x.slot));
    for(let start=0;start<max;start+=slots.length){
      for(const slot of slots)pool.some(x=>x.slot===slot&&take(x));
    }
    for(const item of pool)take(item);
  }
  return kept;
}

// Keep good instant buttons stable while a late answer is in flight. If
// those buttons were sparse or generic, lead with the Palor-side set.
export function augmentChoices(inline,candidates,options={}){
  // Older providers explicitly supply the three slots in display order.
  // Preserve that contract, but apply the same hard preview to every row.
  const legacy=Array.isArray(candidates)&&candidates.some(c=>['lepes','csavar'].includes(FOLD(c?.slot).trim()))&&
    candidates.every(c=>slots.includes(FOLD(c?.slot).trim()));
  if(legacy&&options.plan)options={...options,guard:options.plan.guard,plan:null};
  if(options.plan?.active&&!options.deferred&&Array.isArray(candidates)&&candidates.length){
    return pickChoices([...inline,...candidates],{...options,max:6});
  }
  // The second response may have established the direction for the first time.
  if(options.role||options.receiving||options.guard){
    const filtered=choiceList(inline,options);
    if(filtered.length!==inline.length)inline=filtered;
  }
  const extra=pickChoices(candidates,{...options,max:6});
  if(!extra.length)return inline;
  const first=inline.slice(0,3);
  const solid=first.length===3&&first.every(s=>words(s).length>=2&&!judgeChoice(s).penalty);
  const order=solid||extra.length<2?[...first,...extra,...inline.slice(3)]:[...extra.slice(0,3),...inline,...extra.slice(3)];
  return choiceList(order,options);
}

// Do not rerank a saved result. Venue-specific lines are authored actions
// and retain their original ordering ahead of any generated suggestions.
export function choiceList(items,{offers=[],receiving=false,role,guard}={}){
  const kept=[...new Set(offers)].filter(s=>!guard?.(s)&&!conflictsWithRole(s,role)).slice(0,6);
  for(const raw of Array.isArray(items)?items:[]){
    if(kept.length>=6)break;
    const text=clean(raw);
    if(text&&text.length<=160&&key(text)&&!judgeChoice(text,{kept,receiving,role,guard}).drop)kept.push(text);
  }
  return kept;
}

// The player's own typed lines (newest last): Palor lines that were not one of the suggestions
// shown just before them. rows: {speaker,text,choices_json} in conversation order.
export function playerLines(rows,{max=6}={}){
  const out=[];let shown=[];
  for(const r of rows||[]){
    if(r.speaker==='palor'){const t=String(r.text||'').trim();if(!r.verified_choice&&t.length>=2&&!shown.some(c=>c.trim()===t))out.push(t);shown=[];continue;}
    if(r.choices_json){try{shown=JSON.parse(r.choices_json)||[];}catch{shown=[];}}
  }
  return out.slice(-max);
}
export const playerLinesBlock=lines=>lines.length?'A JÁTÉKOS SAJÁT SORAI (így írja Palort, amikor maga gépel; a "choices" hossza, egyenessége és stílusa ehhez igazodjon, szó szerint ne ismételd):\n'+lines.map(l=>'- '+clip(l,200)).join('\n'):'';

// Step 2: Palor's side writes the suggestions after the reply.
// 2026-11-30: in a hot scene the model first fills the tracked body state ("body", play/body-tracker.mjs:
// postures, who is on top, who is inside whom, each with a quote), then writes the suggestions from
// it, so they do not swap the roles (see ROLE_RULE in palor-voice.mjs). No extra call.
export function palorSidePrompt({partner,guests=[],hot=false,phone=false,windingDown=false,voice='',playerOwn=[],scene='',transcript=[],previous=[],settled='',body=null,role=null,situation=''}){
  const names=[partner,...guests].filter(Boolean);
  const system=`Palor következő lépéseit javaslod a játékosnak. Palor a játékos figurája. ${phone?'Telefonon beszél vele':'A jelenetben vele van'}: ${names.join(', ')}. Mindenki felnőtt férfi. Írj legfeljebb hat természetes, legfeljebb 16 szavas magyar javaslatot, KIZÁRÓLAG Palor saját hangján, E/1-ben. Több résztvevőnél nevezd meg, kihez szól. ${SLOT_RULE(hot,{phone,role,six:!phone})} ${phone?'Irányonként kettőt írj.':''} Ne találj ki szereplőt, rokont vagy múltbeli tényt. Ne zárd le idő előtt a találkozást. ${hot?BODY_TRACK_RULE:''}Csak JSON: {${hot?'"body":{"position":"","people":[],"acts":[]},':''}"choices":[{"slot":"${phone?'lépés|szó|csavar':'folytatás|reakció|szó|változtatás|kezdeményezés|ötlet'}","text":"..."}]}`;
  const user=[windingDown?'LECSENGÉS: A következő lépések tartsák tiszteletben, hogy az együttlét véget ér vagy véget ért. A közös csend, egy visszajelzés vagy a visszatérés a hétköznapi beszélgetéshez is előrelépés.':'',settled?'KORÁBBAN MÁR FELVETETT VAGY LEZÁRT KÉRÉSEK (ne javasold újra ugyanazt más szavakkal; ebből a helyzetből folytasd):\n'+settled:'',voice?'PALOR:\n'+clip(voice,3000):'',playerLinesBlock(playerOwn),scene?'A JELENET MOST: '+clip(scene,300):'',hot?bodyTrackInput(body):'',
    'AZ UTOLSÓ SOROK:\n'+transcript.map(l=>'- '+clip(l,300)).join('\n'),
    previous.length?'EZEKET NE ISMÉTELD (korábbi javaslatok és Palor korábbi sorai):\n'+previous.map(x=>'- '+clip(x,160)).join('\n'):'',
    situation,rolePrompt(role,partner)].filter(Boolean).join('\n\n');
  return {system,user};
}
