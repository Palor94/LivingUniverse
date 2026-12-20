// Independently written scene-state reducer. No third-party implementation is copied.
// Clothing is a temporary observation, never a profile, canon, consent or identity update.
import {createHash} from 'node:crypto';
const fold=s=>String(s||'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
const clean=(s,n)=>typeof s==='string'?s.replace(/[\x00-\x1f\x7f]/g,' ').trim().slice(0,n):'';
export const CLOTHING_SLOTS=['head','face','neck','outer','full_body','top','under_top','bottom','under_bottom','legs','feet','hands','accessory'];
export const CLOTHING_STATES=['worn','open','displaced','damaged','removed'];
const REGIONS=['upper_body','lower_body','whole_body'];
const clothingWords=/\b(?:ing|p[oó]l[oó]|gaty|boxer|slicc|kab[aá]t|pul[oó]ver|nadr[aá]g|als[oó]|ruha|cip[oő]|zokni|gomb|(?:le)?vetk[oő]z|meztelen|f[eé]lmeztelen|shirt|coat|jacket|pants|trousers|clothes|naked|nude|underwear)/iu;
// Starting to take a garment off or pulling it partway down does not
// establish that it came off. The garment's actual state persists.
const partial=/\b(?:(?:el)?kezd\w*|folytat\w*|nekilat\w*)\b.{0,60}\b(?:le(?:venni|huzni|tolni|vetni|csusztatni)|kibujni|athuzni)|\ble(?:huz|tol|csusztat)\w*.*\b(?:terd|comb|boka|csipo|derek|felut)\w*ig\b/;
const zipper=/\b(?:le|ki)huz\w*.{0,80}\b(?:cipzar|zipzar|slicc)|\b(?:cipzar|zipzar|slicc)\w*.{0,80}\b(?:le|ki)huz/;
const overhead=/\bathuz\w*.{0,80}\bfejemen\b|\bfejemen at huzom le\b/;
const grip=/^(?:(?:lassan|ket kezzel) )?(?:(?:megfogom|megmarkolom|megragadom) )?a(?:z)? (?:polom|trikom|puloverem|ingem) (?:aljat|szelet|szegelyet)(?: megfogom| megmarkolom| megragadom)?$/;
const overHeadOnly=/^(?:(?:lassan|egy mozdulattal) )?athuzom a fejemen$/;
const conditional=/\b(?:(?:le|at|ki)huzna|kigombolna|kibujne|levenne|elkezdene)\w*\b/;
const continuation=/^(?:(?:teljesen|egeszen|lassan|vegul|terdig) )?(?:leveszem|lehuzom|letolom|kibujok belole)(?: (?:teljesen|terdig|combig|bokaig))?$/;
const inProgress=/\b(?:(?:el)?kezdek vetkozni|vetkozni kezdek|elkezdem a vetkozest|folytatom a vetkozest|nekilatok (?:vetkozni|a vetkozesnek)|vetkozom|vetkozok)\b/;
const actions={
 worn:/felvesz|felvett|felvettem|visszavesz|visszavett|belebuj|felhuz|visel|rajtam van|rajta van|wear|\bput\b.{0,60}\bon\b|\bputs\b.{0,60}\bon\b/,
 open:/kigombol|kizip|kicipzar|szethuz|nyitva|gombol.{0,30}\bki\b|unbutton|unzip|\bopen/,
 displaced:/felgyur|feltur|felhajt|lecsusz|lecsusztat|felrehuz|felretol|letol|pull.{0,40}aside|roll.{0,40}up/,
 damaged:/elszak|szakad|eltep|torn|ripped|damag/,
 removed:/levesz|levet|vettem.{0,30}\ble\b|veszem.{0,30}\ble\b|vette.{0,30}\ble\b|lehuz|ledob|letep|leszed|kibuj|lekerul|remov|\btak(?:e|es|ing)\b.{0,60}\boff\b|\btook\b.{0,60}\boff\b/
};
const doubtful=/\b(?:nem|ne|majd|tal[aá]n|ha|mintha|tegnap|kor[aá]bban|fogok|fogja|fogom|szeretn[eé]|k[eé]ri|k[eé]rte|mondja|mondta|k[eé]rdezi|not|never|would|will|if|yesterday|said|asked)\b/i;
// A character can state a completed removal as a present fact in dialogue.
const offNow=/^(?:le\s*(?:van|kerult)(?:\s+mar)?\s+(?:a|az)\s+|(?:a|az)\s+[a-z]+(?:om|em|am)\s+(?:mar\s+)?le\s?van\b)/;
const firstPerson=/leveszem|levetem|levettem|veszem|felveszem|felvettem|visszaveszem|kigombolom|kigomboltam|kicipzarozom|szethuzom|kibujok|felhuzom|lehuzom|athuzom|letolom|lecsusztatom|elkezdem|kezdek|folytatom|felretolom|felrehuzom|felturom|felgyurom|elszakitottam|viselek|viseltem|rajtam|ingem|kabatom|polom|nadragom|meztelen vagyok|\ballok\b|\bulok\b|\bfekszem\b|\bi\b|\bmy\b/;
const upper=new Set(['outer','top','under_top']),lower=new Set(['bottom','under_bottom']);
// Owner 2026-12-01: the Pákozdi scene recorded nothing in 35 turns. In a one-to-one scene Palor
// undresses the other man without naming him ("lehúzom a pólóját", "lehúzom a nadrágod") and
// states shared nakedness ("mindketten meztelenek"); with only two people that is unambiguous.
const theirGarment=/(?:polo|nadrag|also|gatya|ruha|zokni|kabat|farmer|short|melegito|triko|zako|dzseki)j(?:a|at|e|et)\b|(?:boxer|pulover|cipoj)(?:e|et)\b|\b(?:inge|slicce)\b|(?:^|[,;] ?)(?:az )?o (?:is )?(?:meztelen|levet|levesz|lehuz)/;
// Folded, "ingét" (his shirt) and "inget" (a shirt) look the same; only the accented text tells them apart.
const theirAccented=/(?:^|[^\p{L}])(?:ingét|sliccét)(?:[^\p{L}]|$)/u;
const yourGarment=/(?:polo|nadrag|also|gatya|ruha|zokni|kabat|farmer|short|melegito|triko|zako|dzseki|ing|boxer|slicc|pulover|cipo)\w{0,3}d(?:at|et|ot)?\b/;
const bothOfUs=/\bmindket(?:ten|tonk\w*)\b|\bmi ketten\b/;
const bareWhole=/(^|\W)(?:meztelen(?:ul|ek|en)?|ruhatlan(?:ul)?|naked|nude)(?:\W|$)|(?:osszes|minden)\s+ruha/;
const putOn=/felvesz|felvett|felvettem|visszavesz|visszavett|belebuj|felhuz|\bput\b.{0,60}\bon\b|\bputs\b.{0,60}\bon\b/;
const key=s=>'g_'+createHash('sha256').update(s).digest('hex').slice(0,14);
function readMemo(memo){try{return typeof memo==='string'?JSON.parse(memo):memo||{};}catch{return {};}}
export function clothingState(memo,cast=[]){
 const saved=readMemo(memo)?.clothing;
 const people=cast.slice(0,8).filter(c=>typeof c.id==='string'&&c.id).map(c=>{
  const old=saved?.schema===1&&Array.isArray(saved.people)?saved.people.find(p=>p.id===c.id):null;
  const items=(Array.isArray(old?.items)?old.items:[]).filter(i=>typeof i.id==='string'&&typeof i.name==='string'&&CLOTHING_SLOTS.includes(i.slot)&&CLOTHING_STATES.includes(i.state)).slice(0,8).map(i=>({...i,name:clean(i.name,60),where:clean(i.where,80)}));
  const coverage=Object.fromEntries(REGIONS.map(r=>[r,['bare','covered'].includes(old?.coverage?.[r])?old.coverage[r]:'unknown']));
  if(c.routineOutfit==='shirtless'&&!items.length&&Object.values(coverage).every(v=>v==='unknown')){
    coverage.upper_body='bare';
    coverage.lower_body='covered';
  }
  return {id:c.id,name:clean(c.name,80),items,coverage,...(old?.undressing===true?{undressing:true}:{})};
 });return {schema:1,turn:Number.isSafeInteger(saved?.turn)?Math.max(0,saved.turn):0,people};
}
const swimTrunks='rövid fürdőnadrág';
const beachGarment=outfit=>outfit==='racing_briefs'?'úszófecske':outfit==='swimwear'?swimTrunks:null;
const trunksId=(id,name=swimTrunks)=>key(id+'\nbottom\n'+fold(name));
function clothingDefaults(cast){
 const defaults=new Map();
 for(const p of cast){
  if(p.routineOutfit==='sleep'||p.routineOutfit==='just_woke')defaults.set(p.id,p.routineOutfit);
  else if(p.beachOutfit)defaults.set(p.id,p.beachOutfit==='swimwear'&&p.beachSwimCut==='racing_briefs'?'racing_briefs':p.beachOutfit);
 }
 return defaults;
}
// Project the venue default only while visiting. Saving a reply records observed changes.
function withDefault(person,outfit){
 if(!outfit)return person;
 if(outfit==='sleep'||outfit==='just_woke'){
  if(person.items.some(i=>i.state!=='removed'&&i.slot!=='accessory')||Object.values(person.coverage).some(v=>v==='covered'))return person;
  return {...person,...(outfit==='sleep'?{sleeping:true}:{}),coverage:{upper_body:'bare',lower_body:'bare',whole_body:'bare'}};
 }
 const coverage={...person.coverage},items=[...person.items];
 const legwear=items.filter(i=>lower.has(i.slot)||i.slot==='full_body');
 if(coverage.whole_body!=='bare'){
  if(coverage.upper_body==='unknown'&&!items.some(i=>(upper.has(i.slot)||i.slot==='full_body')&&i.state!=='removed'))coverage.upper_body='bare';
  if(coverage.lower_body==='unknown'&&!legwear.some(i=>i.state!=='removed')){
   const trunksOff=legwear.some(i=>i.state==='removed'&&/furdonadrag|uszonadrag|fecske|swim/.test(fold(i.name)));
   if(outfit==='intimate'||trunksOff)coverage.lower_body='bare';
   else{
    coverage.lower_body='covered';
    const name=beachGarment(outfit);
    items.push({id:trunksId(person.id,name),name,slot:'bottom',state:'worn',where:''});
   }
  }
  if(coverage.upper_body==='bare'&&coverage.lower_body==='bare')coverage.whole_body='bare';
 }
 return {...person,coverage,items};
}
const bare=p=>p.coverage.whole_body==='bare'||p.coverage.upper_body==='bare'&&p.coverage.lower_body==='bare';
export function prepareClothing({memo,cast=[],playerId,playerText='',channel='in_person',undressing=[]}={}){
 const state=clothingState(memo,cast),enabled=channel==='in_person';
 const defaults=clothingDefaults(cast);
 // A shared action is current for one turn. It says nothing about a specific
 // garment or coverage, even when both men just entered the shower room.
 const now=[];
 for(const p of state.people){
  delete p.undressing;
  if(enabled&&Array.isArray(undressing)&&undressing.includes(p.id)&&!bare(withDefault(p,defaults.get(p.id))))now.push(p.id);
 }
 return {state,defaults,playerId,playerText:clean(playerText,10000),enabled,undressing:now,active:enabled&&(now.length>0||defaults.size>0||clothingWords.test(playerText)||state.people.some(p=>p.items.length||Object.values(p.coverage).some(x=>x!=='unknown')))};
}
export const CLOTHING_COLD_RULE='clothing:[{actor_id,item,slot,state,source,quote}]: igazolt ruhaváltozás, pontos idézet; ID=flow. Máskor [].';
export function clothingPrompt(plan){
 if(!plan.enabled)return '';
 if(!plan.active)return CLOTHING_COLD_RULE;
 const view=plan.state.people.map(p=>withDefault(p,plan.defaults?.get(p.id))).map(p=>({id:p.id,name:p.name,...(plan.undressing?.includes(p.id)?{undressing:true}:{}),...(p.sleeping?{sleep:'Ruha nélkül alszik. A takaró legfeljebb a derekáig ér, a csípője fedve van. A takaró nem ruhadarab.'}:{}),items:p.items.map(i=>({id:i.id,name:i.name,slot:i.slot,state:i.state,...(i.where?{where:i.where}:{})})),coverage:p.coverage}));
 return 'RUHÁZAT (csak a jelenetben megfigyelt állapot; unknown = ismeretlen): '+JSON.stringify(view)+'\nŐrizd meg; ruha nem kerül vissza magától. A most narrált változás elsőbbséget élvez. A válasz JSON clothing tömbjébe csak elbeszélt vagy egyértelműen megerősített változást írj (a már levett felsőt is, ha a viselője egyértelmű): {actor_id,item_id:null vagy meglévő ID,item,slot,state,where,source,quote}. source: player vagy az éppen megszólaló saját ID-ja; quote: pontos idézet a mostani szövegéből, nem kérés, terv, tagadás vagy múltbeli elbeszélés. Meglévő ruhánál item_id kötelező; új ruhát csak látható állítás alapoz meg. slot: '+CLOTHING_SLOTS.join('|')+'; state: '+CLOTHING_STATES.join('|')+'. Fedetlenséghez slot: upper_body|lower_body|whole_body, state: bare, item: "". Legfeljebb 12 változás, egyébként []. Ne találj ki alsó réteget, levetett ruha helyét vagy személyt. A pillanatnyi öltözet nem kánon és nem beleegyezés.';
}
export const clothingResponseField=plan=>plan.enabled?',"clothing":[]':'';

// "Kigombolom az ingem, majd leveszem": the second action can borrow
// the first one's garment, but not a different object or a future plan.
function nextMotion(text){
 const parts=text.split(/,?\s+(?:és|majd|aztán)\s+|,\s*/iu).filter(Boolean);
 if(parts.length!==2||doubtful.test(parts[0]))return '';
 const start=fold(parts[0]),end=fold(parts[1]).replace(/[*.! ]+$/g,'');
 if(grip.test(start)&&overHeadOnly.test(end))return end;
 return continuation.test(end)&&changeVerb.some(([,re])=>re.test(start))?end:'';
}

// Evidence must be an exact slice of an action, not a quoted request. Reject
// negation/conditional/future/past-report markers even if the model calls it fact.
export function clothingEvidence(source,quote){
 if(typeof quote!=='string'||quote.length<5||quote.length>260||!source.includes(quote)||doubtful.test(quote)&&!nextMotion(quote))return false;
 const withoutSpeech=source.replace(/"[^"]*"|„[^”]*”|“[^”]*”|«[^»]*»/g,'');
 if(!withoutSpeech.includes(quote))return false;
 const segments=[...withoutSpeech.matchAll(/\*([^*]+)\*/g)].map(m=>m[1]);
 const plainQuote=quote.replace(/^\*|\*$/g,'');
 return segments.some(s=>s.includes(plainQuote))||!quote.includes('?')&&!quote.includes('!');
}
function mentionedItem(quote,name){
 const q=fold(quote),words=fold(name).split(/\s+/).filter(Boolean);
 return words.length>0&&words.every(w=>new RegExp('(^|[^a-z])'+w.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),'u').test(q));
}
export function commitClothing(plan,changes,spoken=[]){
 const next=structuredClone(plan.state);if(!plan.enabled)return next;next.turn++;
 const sources=new Map([{id:'player',text:plan.playerText},...spoken].map(s=>[s.id,s.text||'']));
 const undressing=new Set(plan.undressing);
 for(const [id,text] of sources){
  for(const [,action] of text.matchAll(/\*([^*]+)\*/gu)){
   if(inProgress.test(fold(action))&&!doubtful.test(action)&&!/[?"„“”«»]/.test(action))undressing.add(id==='player'?plan.playerId:id);
  }
 }
 const seen=new Map(),progress=new Set();let applied=0;
 for(const c of (Array.isArray(changes)?changes:[]).slice(0,16)){
  if(!c||typeof c!=='object'||!next.people.some(p=>p.id===c.actor_id)||!sources.has(c.source))continue;
  const p=next.people.find(p=>p.id===c.actor_id),quote=clean(c.quote,261),source=sources.get(c.source);
  if(!clothingEvidence(source,quote))continue;
  // A speaker can attest his own action. Palor can narrate another present actor
  // only by name; first-person player actions always belong to Palor's stable ID.
  if(c.source!=='player'&&c.actor_id!==c.source)continue;
  const q=fold(quote).replace(/^\*|\*$/g,'').trim(),nameParts=person=>fold(person.name).split(/\s+/).filter(n=>n.length>=3),names=person=>nameParts(person).filter(n=>!next.people.some(other=>other.id!==person.id&&nameParts(other).includes(n))).some(n=>new RegExp('(^|[^a-z])'+n.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).test(q));
  const named=names(p);
  const inNarration=[...source.matchAll(/\*([^*]+)\*/g)].some(m=>m[1].includes(quote.replace(/^\*|\*$/g,'')));
  // A shortened model quote can hide "elkezdem" before the garment or
  // "térdig" after it. Check the surrounding action before allowing removal.
  const snippet=quote.replace(/^[* ]+|[*.! ]+$/g,'');
  const sentence=source.split(/[*.!;\n]/u).find(s=>s.includes(snippet));
  if(sentence?.includes('?'))continue;
  const clauses=sentence?.split(/,?\s+(?:és|majd|aztán)\s+|,\s*/iu);
  const clause=clauses?.find(s=>s.includes(snippet));
  if(clause&&doubtful.test(clause)||conditional.test(fold(clause||q)))continue;
  const motion=nextMotion(quote)||fold(clause||q);
  const moving=partial.test(motion),unzip=zipper.test(motion);
  if((moving||unzip)&&['removed','bare'].includes(c.state))continue;
  const currentRemoval=c.source!=='player'&&c.state==='removed'&&offNow.test(q)&&
    source.split(/(?<=[.!?])\s+/u).some(sentence=>fold(sentence.trim())===q||fold(sentence.trim())===q+'.');
  // One-to-one: "his"/"your" garment and "both of us" can only mean the other man (or both).
  const pair=next.people.length===2,both=pair&&bothOfUs.test(q);
  const theirs=pair&&(theirGarment.test(q)||theirAccented.test(quote.toLocaleLowerCase('hu'))||(c.source==='player'&&yourGarment.test(q)));
  const sharedState=both&&/meztelen/.test(q);
  if(!inNarration&&!currentRemoval&&!sharedState&&(!named||firstPerson.test(q)))continue;
  if(c.source==='player'&&(c.actor_id!==plan.playerId?!(named&&!firstPerson.test(q)||theirs||both):!(firstPerson.test(q)&&!theirs||both)&&!named))continue;
  if(c.source!=='player'&&pair&&yourGarment.test(q)&&!both)continue;
  if(c.source!=='player'&&next.people.some(other=>other.id!==p.id&&names(other))&&!named)continue;
  if(REGIONS.includes(c.slot)&&c.state==='bare'){
   const bare=c.slot==='whole_body'?bareWhole.test(q):c.slot==='upper_body'?/felmeztelen|fedetlen.{0,20}felsotest|csupasz.{0,20}mellkas|bare.{0,20}(?:chest|torso)|shirtless/.test(q):/fedetlen.{0,20}also|alul.{0,20}meztelen|bare.{0,20}lower/.test(q);
   if(!bare)continue;
   p.coverage[c.slot]='bare';if(c.slot==='whole_body'){p.coverage.upper_body='bare';p.coverage.lower_body='bare';}
   for(const item of p.items)if(item.state!=='removed'&&((c.slot==='whole_body'?(upper.has(item.slot)||lower.has(item.slot)):(c.slot==='upper_body'?upper:lower).has(item.slot))||item.slot==='full_body')){item.state='removed';item.where='';item.evidence={source:c.source,quote,turn:next.turn};}
   applied++;continue;
  }
  if(!CLOTHING_SLOTS.includes(c.slot)||!CLOTHING_STATES.includes(c.state)||!(actions[c.state].test(q)||currentRemoval||
    c.state==='displaced'&&moving||c.state==='open'&&unzip||c.state==='removed'&&overhead.test(q)))continue;
  let item=c.item_id?p.items.find(i=>i.id===c.item_id):null;
  const defaultName=beachGarment(plan.defaults?.get(p.id));
  const defaultTrunks=!item&&defaultName&&c.item_id===trunksId(p.id,defaultName)&&c.slot==='bottom';
  if(c.item_id&&!item&&!defaultTrunks)continue;
  if(item&&!mentionedItem(quote,item.name.split(/\s+/).at(-1)))continue;
  const name=clean(item?.name||(defaultTrunks?defaultName:c.item),60);
  if(!name||(defaultTrunks?!/furdonadrag|uszonadrag|fecske|swim/.test(fold(quote)):!mentionedItem(quote,clean(c.item,60)||name)))continue;
  if(!item){const same=p.items.filter(i=>i.slot===c.slot&&(fold(i.name)===fold(name)||fold(i.name).endsWith(' '+fold(name))));if(same.length>1)continue;item=same[0];}
  if(item&&item.slot!==c.slot)continue;
  if(item?.state==='removed'&&c.state!=='removed'&&(c.state!=='worn'||!putOn.test(q)))continue;
  if(c.source!=='player'&&c.state!=='removed'&&!putOn.test(q)&&((upper.has(c.slot)&&p.coverage.upper_body==='bare')||(lower.has(c.slot)&&p.coverage.lower_body==='bare')||(c.slot==='full_body'&&(p.coverage.upper_body==='bare'||p.coverage.lower_body==='bare'))))continue;
  if(!item){if(p.items.length>=8)continue;item={id:key(p.id+'\n'+c.slot+'\n'+fold(name)),name,slot:c.slot,state:c.state,where:''};p.items.push(item);}
  const token=p.id+':'+item.id,prior=seen.get(token),end=source.indexOf(snippet)+snippet.length;
  // Keep the last actual step in the same narration, independently of
  // model proposal order. Repeated proposals for one quote still count once.
  if(prior&&(prior.source!==c.source||prior.end>=end||item.state===c.state))continue;
  seen.set(token,{source:c.source,end});
  item.state=c.state;item.where=c.state==='removed'&&typeof c.where==='string'&&c.where.trim()&&fold(quote).includes(fold(c.where.trim()))?clean(c.where,80):'';
  item.evidence={source:c.source,quote,turn:next.turn};
  if(inNarration&&(c.state==='displaced'&&(moving||/letol|lecsusztat/.test(motion))||c.state==='open'&&(unzip||/kigombol|kicipzar|szethuz/.test(motion))))progress.add(item);
  else progress.delete(item);
  if(c.state!=='removed')p.coverage.whole_body='unknown';
  for(const [region,slots]of [['upper_body',upper],['lower_body',lower]])if(slots.has(c.slot)||c.slot==='full_body'){
   const wearing=p.items.filter(i=>(slots.has(i.slot)||i.slot==='full_body')&&i.state!=='removed');
   p.coverage[region]=wearing.some(i=>i.state==='worn')?'covered':wearing.length?'unknown':p.coverage[region]==='bare'?'bare':'unknown';
  }
  applied++;
 }
 for(const p of next.people)if((undressing.has(p.id)||p.items.some(i=>progress.has(i)&&i.state!=='removed'))&&!bare(withDefault(p,plan.defaults?.get(p.id))))p.undressing=true;
 next.applied=applied;return next;
}
// Owner 2026-12-01: the model's "clothing" field is not reliable enough on its own. These are
// proposals read from the narration itself (common Hungarian undressing phrases); commitClothing
// still checks every one of them like the model's. Only verified model entries can cover a slot.
const GARMENTS=[['alsogatya','alsógatya','under_bottom'],['alsonadrag','alsónadrág','under_bottom'],['rovidnadrag','rövidnadrág','bottom'],['furdonadrag','fürdőnadrág','bottom'],['uszonadrag','úszónadrág','bottom'],
 ['nadrag','nadrág','bottom'],['farmer','farmer','bottom'],['melegito','melegítő','bottom'],['also','alsó','under_bottom'],['gatya','gatya','under_bottom'],['boxer','boxer','under_bottom'],['fecske','fecske','under_bottom'],
 ['polo','póló','top'],['triko','trikó','top'],['pulover','pulóver','top'],['ing','ing','top'],['kabat','kabát','outer'],['dzseki','dzseki','outer'],['zako','zakó','outer'],['zokni','zokni','feet'],['cipo','cipő','feet']];
const changeVerb=[['open',zipper],['displaced',partial],['removed',overhead],['removed',/(^|[^a-z])(?:le(?:huz|vesz|vet|tep|dob|szed)|kibuj)/],['displaced',/(^|[^a-z])(?:felrehuz|felretol|letol|lecsusztat|felgyur|feltur)/],['open',/(^|[^a-z])(?:kigombol|kicipzar|szethuz)/]];
export function narratedClothing(plan,spoken=[]){
 if(!plan?.enabled)return [];
 const people=plan.state.people,pair=people.length===2,out=[];
 for(const {id:source,text} of [{id:'player',text:plan.playerText},...spoken]){
  const speaker=source==='player'?plan.playerId:source;if(!people.some(p=>p.id===speaker))continue;
  const other=pair?people.find(p=>p.id!==speaker)?.id:null;
  // Sentences and narration are read separately; inside one, clauses split at commas and conjunctions.
  for(const segment of String(text||'').split(/[*.!?;\n]/u)){
   let carry=null,previous=null;
   const bounds=[];{let from=0;for(const m of segment.matchAll(/,|\s(?=(?:és|majd|miközben|aztán)\s)/gu)){bounds.push([from,m.index]);from=m.index+m[0].length;}bounds.push([from,segment.length]);}
   for(const [a,b] of bounds){
    const lead=segment.slice(a,b).match(/^\s*(?:(?:és|majd|miközben|aztán)\s+)?/u)[0].length;
    let quote=segment.slice(a+lead,b).trim();if(quote.length<4)continue;
    // Grasping a hem is not itself a clothing change. The following
    // action may be the only clause that says where the shirt went.
    if(a&&overHeadOnly.test(fold(quote))&&grip.test(fold(segment.slice(0,a).trim().replace(/,$/,''))))quote=segment.slice(0,b).trim();
    const q=fold(quote);
    const last=previous;previous=null;
    if(/meztelen/.test(q)){
     if(pair&&bothOfUs.test(q))for(const p of people)out.push({actor_id:p.id,item_id:null,item:'',slot:'whole_body',state:'bare',quote,source});
     else if(/(?:^|\s)(?:az )?o (?:is )?meztelen/.test(q)&&other)out.push({actor_id:other,item_id:null,item:'',slot:'whole_body',state:'bare',quote,source});
     else if(/meztelen(?:ul)? (?:vagyok|allok|ulok|fekszem)|(?:vagyok|allok|ulok|fekszem) meztelen/.test(q))out.push({actor_id:speaker,item_id:null,item:'',slot:'whole_body',state:'bare',quote,source});
     carry=null;continue;
    }
    const own_verb=changeVerb.find(([,re])=>re.test(q));
    if(own_verb)carry={state:own_verb[0],from:a+lead};
    if(!carry)continue;
    // Without its own verb the quote runs from the borrowed verb's clause, so the verb is in it.
    const span=own_verb?quote:segment.slice(carry.from,b).trim();
    if(/(?:osszes|minden) ruha/.test(q)&&carry.state==='removed'){const own=/ruha(?:m|mat|imat|im)\b/.test(q)?speaker:pair&&/ruhaj(?:a|at)\b/.test(q)?other:null;if(own)out.push({actor_id:own,item_id:null,item:'',slot:'whole_body',state:'bare',quote:span,source});continue;}
    const hit=GARMENTS.map(([stem,name,slot])=>{const m=q.match(new RegExp('(?:^|[^a-z])('+stem+'[a-z]*)'));return m&&{name,slot,term:m[1],word:m[1].slice(stem.length)};}).find(Boolean);
    if(!hit){
     if(last&&own_verb&&continuation.test(q))out.push({...last.change,state:carry.state,quote:segment.slice(last.from,b).trim()});
     carry=null;
     continue;
    }
    // A borrowed verb can govern another item in the same list. It must
    // not cross an intervening action or govern a mention of the waistband.
    if(!own_verb&&!new RegExp('^(?:az? (?:[a-z]+ ){0,2})?'+hit.term+'(?: is)?$').test(q)){
     carry=null;
     continue;
    }
    // Whose: my (-m, -mat), your (-d, -dat: Palor speaking to him), his (-ja, -ját, -e, -ét).
    const w=hit.word,ambiguous=['ing','slicc'].includes(fold(hit.name))&&w==='et'&&!theirAccented.test(quote.toLocaleLowerCase('hu')),own=ambiguous?null:/(?:^|[aeiou])m(?:at|et|ot|bol)?$/.test(w)?speaker:source==='player'&&/(?:^|[aeiou])d(?:at|et|ot)?$/.test(w)?other:/^(?:ja|jat|je|jet|e|et)$/.test(w)?other:null;
    const self=upper.has(hit.slot)&&(w==='t'&&overhead.test(q)||w==='bol'&&/\bkibujok\b/.test(q));
    if(own||self){
     const change={actor_id:own||speaker,item_id:null,item:hit.name,slot:hit.slot,state:carry.state,quote:span,source};
     out.push(change);
     if(own_verb)previous={change,from:carry.from};
    }else carry=null;
   }
  }
 }
 return out.slice(0,12);
}
export function withNarratedClothing(plan,changes,spoken=[]){
 const model=(Array.isArray(changes)?changes:[]).slice(0,12);
 const observed=narratedClothing(plan,spoken);
 if(!observed.length||!model.length)return observed.length?observed:model;
 const checked=commitClothing(plan,model,spoken);
 const fallback=observed.filter(c=>!checked.people.find(p=>p.id===c.actor_id)?.items.some(i=>
  i.slot===c.slot&&i.evidence?.turn===checked.turn&&i.state===c.state&&mentionedItem(i.evidence.quote,c.item)));
 return [...fallback,...model].slice(0,16);
}
export function clothingView(memo,cast=[]){
 const state=clothingState(memo,cast),defaults=clothingDefaults(cast);
 const people=state.people.map(p=>withDefault(p,defaults.get(p.id))).filter(p=>p.undressing||p.items.length||Object.values(p.coverage).some(v=>v!=='unknown'));
 return {schema:1,turn:state.turn,people:people.map(p=>{
  if(bare(p))delete p.undressing;
  return {...p,items:p.items.map(({evidence,...item})=>item)};
 })};
}
export function clothingIssues(plan,changes,spoken=[]){
 if(!plan.active)return [];
 const after=commitClothing(plan,changes,spoken),issues=[];
 for(const person of after.people){
  const source=spoken.find(s=>s.id===person.id)?.text||'';
  for(const item of person.items.filter(i=>i.state==='removed')){
   const stem=item.name.split(/\s+/).at(-1);
   if(mentionedItem(source,stem)&&/visel|megigazit|kigombol|\bwear|\badjust/i.test(fold(source))&&!doubtful.test(source)&&!source.includes('?')&&!(item.where&&fold(source).includes(fold(item.where))))issues.push(person.name+': a levetett ruhát viseltként írja le ('+item.name+')');
  }
 }
 return issues.slice(0,4);
}
