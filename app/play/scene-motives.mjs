// Public, short-lived observations in the current scene. No profile, genre,
// pose, relationship score or global arc phase can create a personal signal.
import {targetOf} from './scene-actions.mjs';

const key=text=>String(text??'').toLocaleLowerCase('hu').normalize('NFD')
  .replace(/\p{M}/gu,'').replace(/[^a-z0-9]+/g,' ').trim();
const hypothetical=/\b(?:ha|hogyha|mintha|talan|majdnem|lehet|volna|majd|tegnap|egyszer|multkor|korabban|kesobb|emlekszem|mondt\w*|meselt\w*|kerdez\w*|idezem|gondoltam|kepzeld|fogok|fogsz|fogunk)\b/;
const denied=/\b(?:nem|sem|ne|megsem|soha)\b/;
const wishes=/\b(?:szeretnek|szeretnem|szeretnelek|akarom|akarok|jo lenne|jo(?:l)?esne|vagyom|kerlek|hadd|kerek)\b/;

const intentions={
  slower:'lassítani szeretne',faster:'gyorsítani szeretne',closeness:'közelebb szeretne kerülni',
  lead:'átvenné a kezdeményezést',yield:'átadná a kezdeményezést',tempo:'a tempóról szeretne dönteni',
  rest:'pihenne egy kicsit',continue:'folytatni szeretné',space:'több teret kér',
  kiss:'megcsókolná a társát',hug:'átölelné a társát',touch:'megérintené a társát',desire:'kimondta a vágyát',request:'kérést fogalmazott meg'
};
const asksPartner={kiss:'csókot kér',hug:'ölelést kér',touch:'érintést kér',tempo:'a társára bízná a tempót'};
const acts={
  'csókol':'csók','ölel':'ölelés','simogat':'simogatás','markol':'megfogás',
  'dörzsöl':'dörzsölés','behatol':'behatolás','szop':'szopás','nyal':'nyalás'
};
const signals={
  trust:['bizalom',/\b(?:bizom benned|megbizom benned|biztonsagban erzem magam)\b/],
  excitement:['izgalom',/\b(?:izgatott vagyok|felizgultam|izgatsz|izgat a|egyre jobban kivanlak|beindultam)\b/],
  embarrassment:['zavar',/\b(?:zavarban vagyok|zavarba jottem|zavarba jovok|elpirulok|elpirultam|szegyellem magam)\b/],
  tenderness:['gyengédség',/\b(?:gyengeden|gyonged(en)?|szeretettel) (?:\w+ ){0,3}(?:\w+lak|\w+lek|\w+om|\w+em|simulok|bujok)\b/],
  playfulness:['játékosság',/\b(?:jatszani van kedvem|jatek(os)? kedvemben vagyok|incselkedem|ugratlak|jatekosan (?:\w+ ){0,2}(?:\w+ok|\w+ek|\w+lak|\w+lek))\b/],
  fatigue:['fáradtság',/\b(?:elfaradtam|faradt vagyok|kimerultem|kimerult vagyok|alig birom mar)\b/],
  satisfaction:['elégedettség',/\b(?:elegedett vagyok|pont erre vagytam|jo volt nekem|nagyon jo volt veled)\b/],
  breathless:['szapora légzés',/\b(?:kifulladtam|lihegek|zihalok|kapkodom a levegot|szaporan lelegzem|alig kapok levegot)\b/],
  trembling:['remegés',/\b(?:remegek|megremegek|remeg a (?:kezem|hangom|labam|testem)|beleremegek)\b/]
};
const subsided={
  trust:/\bnem (?:bizom|bizok) benned\b/,
  embarrassment:/\b(?:elmult a zavarom|nem vagyok (?:mar )?zavarban)\b/,
  fatigue:/\b(?:kipihentem magam|nem vagyok (?:mar )?faradt)\b/,
  breathless:/\b(?:egyenletesen lelegzem|kifujtam magam|rendezodott a legzesem)\b/,
  trembling:/\b(?:abbamaradt a remeges|nem remegek)\b/,
  excitement:/\b(?:megnyugodtam|lecsillapodtam)\b/
};

function sensitivity(record,s,turnId){
  // Intensity is only prompt emphasis. Silence fades it without inventing
  // a change of heart. The original turn remains identifiable.
  for(const [kind,re] of Object.entries(subsided))if(re.test(s))delete record[kind];
  if(denied.test(s)||wishes.test(s))return;
  const intensity=/\b(?:nagyon|rettentoen|iszonyuan|teljesen|egyre jobban|alig)\b/.test(s)?3:2;
  for(const [kind,[,re]] of Object.entries(signals))if(re.test(s))record[kind]={age:0,intensity,turn_id:turnId};
}

function recipient(cast,id,s){
  if(cast.length===2)return cast.find(c=>c.id!==id)?.id;
  const has=name=>(' '+s+' ').includes(' '+name+' ');
  const hits=cast.filter(c=>c.id!==id&&(has(key(c.name))||key(c.name).split(' ').some(n=>
    n.length>1&&has(n)&&!cast.some(x=>x.id!==c.id&&key(x.name).split(' ').includes(n)))));
  return hits.length===1?hits[0].id:null;
}

const requestKind={csókol:'kiss',ölel:'hug',simogat:'touch',markol:'touch',dörzsöl:'touch',
  közelebb:'closeness',tempo_id:'tempo',slower:'slower',faster:'faster'};
// Only direct, self-contained requests. A destination, a plan for later
// or a quoted instruction should not interrupt the current exchange.
const restNow=/^(?:most )?(?:inkabb )?(?:csak )?(?:pihenjunk|pihennek|szusszanjunk|szusszanek|tartsunk szunetet)(?: egy (?:kicsit|picit|pillanatot|percet))?(?: kerlek)?$/;
// In a pair a direct rest request still governs the next silent turns
// even after the visible reaction ages out. A fresh player turn takes over.
export function requestedPause(text){
  const words=String(text||'').replace(/\*[^*]*\*/gu,' ').trim();
  return !/[?？"„”“«»]/u.test(words)&&restNow.test(key(words));
}
const stayNow=/^(?:most )?(?:inkabb )?(?:csak )?maradj(?:unk)? igy(?: egy (?:kicsit|picit|pillanatra|percre))?(?: kerlek)?$/;
// Spoken English is part of the same exchange as Hungarian stage directions.
// Only direct, self-contained requests are signals. A passing mention of
// distance, reported speech or a question about the other person is not.
const spaceQuestion=/^(?:can|could|would) you (?:please )?(?:step back|give me (?:some )?space)(?: please)?$/;
const ownSpace=/^(?:i (?:need|want|would like|(?:must )?insist on) (?:some |a little )?(?:personal )?space|(?:please )?(?:step back|give me (?:some )?space)|(?:i (?:must )?insist we |please )(?:keep |maintain )(?:a |an )?(?:professional |appropriate |personal )?distance)(?: please| right now| this evening)?$/;
function intent(s,r){
  if(spaceQuestion.test(s)||ownSpace.test(s))return 'space';
  if(r?.act==='leader_id')return r.performer===r.by?'lead':'yield';
  if(r&&requestKind[r.act])return requestKind[r.act];
  if(/\b(?:kivanlak|vagyom rad|akarlak)\b/.test(s))return 'desire';
  if(restNow.test(s))return 'rest';
  if(stayNow.test(s))return 'slower';
  if(!wishes.test(s))return r?'request':null;
  if(/\b(?:lassit\w*|lassabban)\b/.test(s))return 'slower';
  if(/\b(?:gyorsit\w*|gyorsabban)\b/.test(s))return 'faster';
  if(/\b(?:pihen\w*|szusszan\w*|szunet\w*)\b/.test(s))return 'rest';
  if(/\b(?:kicsit tavolabb|tobb teret|egy kis teret|tavolsagot)\b/.test(s))return 'space';
  if(/\b(?:kozelebb|hozzad bujni|kozel maradni)\b/.test(s))return 'closeness';
  if(/\bfolytat\w*\b/.test(s))return 'continue';
  if(/\b(?:tempot|ritmust)\b/.test(s)&&/\b(?:atvenni|diktalni|megszabni)\b/.test(s))return 'tempo';
  if(/\b(?:atadni|atengedni)\b.*\b(?:kezdemenyezest|iranyitast|vezetest)\b/.test(s))return 'yield';
  if(/\b(?:iranyitani|vezetni|kezdemenyezni|atvenni (?:az iranyitast|a kezdemenyezest|a vezetest))\b/.test(s))return 'lead';
  return r?'request':null;
}

function satisfied(m,id,state){
  if(m.request){
    const row=state.requests?.findLast(r=>r.by===id&&r.to===m.to&&r.turn_id===m.turn_id&&r.text===m.text);
    if(row)return !['open','accepted'].includes(row.status);
  }
  switch(m.kind){
    case 'slower':case 'faster':case 'continue':return state.pace===m.kind;
    case 'lead':return state.leader_id===id;
    case 'yield':return !!m.to&&state.leader_id===m.to;
    case 'tempo':return state.tempo_id===id;
    case 'rest':return state.individual?.[id]?.phase==='resting';
    default:return false;
  }
}

const feedback=/\b(?:jol ?es(?:ett|ik)|ez jo|igy jo|jo igy|ez tetszik|ez faj|ez sok|nem jo|nem esik jol|nem kerem|hagyd abba|lassits|viszonzom|visszacsokollak|visszaolellek|odabujok|hozzad bujok|elhuzodom|osszerezzenek|megremegek|beleremegek|felszisszenek|felnyogok|felsohajtok|beleborzongok|elakad a lelegzetem|elpirulok|zavarba jovok)\b/;
const mentions={csókol:/\b(?:csok\w*|visszacsokollak)\b/,ölel:/\b(?:oleles\w*|visszaolellek)\b/,simogat:/\bsimogat\w*\b/,
  markol:/\bfogas\w*\b/,dörzsöl:/\bdorzsol\w*\b/,behatol:/\bbehatol\w*\b/,szop:/\bszop\w*\b/,nyal:/\bnyal\w*\b/};

function answer(reactions,id,to,s,turnId,act){
  if(!to||!act&&!feedback.test(s))return;
  const mentioned=Object.keys(mentions).filter(k=>mentions[k].test(s));
  if(mentioned.length>1)return;
  const specific=act||mentioned[0];
  const target=targetOf(s);
  const hits=reactions.filter(r=>r.status==='pending'&&r.to===id&&r.by===to&&(!specific||r.act===specific)&&
    (!target||!r.target||r.target===target));
  if(hits.length!==1)return;
  Object.assign(hits[0],{status:'responded',response_turn_id:turnId,age:0});
}

function contact(reactions,event,turnId){
  const {by,to,act}=event,target=targetOf(event.target)||null;
  // Reciprocation can answer the other man's gesture. Repeated evidence
  // for the same contact does not create multiple unanswered obligations.
  answer(reactions,by,to,'',turnId,act);
  const index=reactions.findIndex(r=>r.by===by&&r.to===to&&r.act===act&&r.target===target);
  if(index>=0)reactions.splice(index,1);
  reactions.push({by,to,act,target,status:'pending',turn_id:turnId,age:0});
}

export function updateMotives(previous,{cast=[],playerId,pace,lines=[],actions=[],state={},turnId,corrected=false,paused=false}={}){
  const present=new Set(cast.map(c=>c.id)),motives={},emotions={};
  if(state.pace==='stop')return {motives,emotions,reactions:[]};
  const tick=corrected||turnId==='preview'?0:1;
  for(const id of present){
    const m=previous?.motives?.[id];
    // Use this turn's explicit control. state.pace can still be 'continue'
    // many turns later, when the player may be asking to rest again.
    const resumed=pace==='continue'&&id===playerId&&['slower','faster','rest'].includes(m?.kind);
    if(m&&!resumed&&(!m.to||present.has(m.to))&&m.age+tick<=4)motives[id]={...m,age:m.age+tick};
    for(const [kind,fact] of Object.entries(previous?.emotions?.[id]||{})){
      if(!Object.hasOwn(signals,kind)||fact.intensity<=tick)continue;
      (emotions[id]??={})[kind]={...fact,age:fact.age+tick,intensity:fact.intensity-tick};
    }
  }
  const reactions=(previous?.reactions||[]).filter(r=>present.has(r.by)&&present.has(r.to)&&
    r.age+tick<=(r.status==='pending'?3:1)).map(r=>({...r,age:r.age+tick}));
  if(corrected){
    for(const [id,m] of Object.entries(motives))if(satisfied(m,id,state))delete motives[id];
    return {motives,emotions,reactions};
  }
  const events=new Set(actions.filter(a=>a.quote&&(!a.turnId||a.turnId===turnId)&&a.by!==a.to&&
    present.has(a.by)&&present.has(a.to)&&Object.hasOwn(acts,a.act)));
  for(const {id,text} of lines){
    if(!present.has(id))continue;
    const visible=String(text||'').replace(/["„“«][^"”»\n]*["”»]/gu,'');
    for(const sentence of visible.match(/[^*.!?;\n]+[.!?]?/gu)||[]){
      const quote=sentence.trim(),s=key(quote);
      if(!s||hypothetical.test(s.replace('szeretnem ha','')))continue;
      const to=recipient(cast,id,s);
      const r=state.requests?.findLast(r=>r.by===id&&r.turn_id===turnId&&key(r.text)===s);
      const question=quote.includes('?');
      if(!question&&/\b(?:megsem|visszavonom|mar nem (?:kerem|akarom|szeretnem)|meggondoltam magam)\b/.test(s)){
        delete motives[id];
      }else if(!denied.test(s)&&(!question||r||spaceQuestion.test(s))){
        const kind=intent(s,r);
        if(kind)motives[id]={kind,text:r?.text||quote.slice(0,160),to:r?.to||to||null,performer:r?.performer||id,
          request:!!r,turn_id:turnId,age:0};
      }
      if(question)continue;
      const record=emotions[id]||{};
      sensitivity(record,s,turnId);
      if(Object.keys(record).length)emotions[id]=record;
      else delete emotions[id];
      if(wishes.test(s))continue;
      if(denied.test(s)){
        answer(reactions,id,to,s,turnId);
        continue;
      }
      const m=motives[id];
      if(m?.kind==='closeness'&&/\b(?:hozzad bujok|kozelebb (?:lepek|hajolok|huzodom|huzodok))\b/.test(s)&&m.to===to)delete motives[id];
      if(m?.kind==='space'&&/\b(?:eltavolodom|hatralep[e]?k|elhuzodom)\b/.test(s))delete motives[id];
      for(const event of events)if((event.by===id||event.to===id)&&quote.includes(event.quote)){
        contact(reactions,event,turnId);
        events.delete(event);
      }
      answer(reactions,id,to,s,turnId);
    }
  }
  for(const [id,m] of Object.entries(motives)){
    if(satisfied(m,id,state)||state.individual?.[id]?.phase==='left')delete motives[id];
  }
  return {motives,emotions,reactions:paused?[]:reactions.slice(-8)};
}

export function motivesView(state,cast=[]){
  const names=new Map(cast.map(c=>[c.id,c.name]));
  const motives=[],emotions=[],reactions=[];
  for(const {id,name} of cast){
    const m=state?.motives?.[id];
    if(m&&(!m.to||names.has(m.to))&&Object.hasOwn(intentions,m.kind)){
      const label=m.kind==='slower'&&stayNow.test(key(m.text))?'egy kicsit így maradna':
        m.performer===m.to&&asksPartner[m.kind]||intentions[m.kind];
      motives.push(name+(m.to?' → '+names.get(m.to):'')+' · '+label);
    }
    const cues=Object.entries(state?.emotions?.[id]||{}).filter(([k])=>Object.hasOwn(signals,k))
      .map(([k,v])=>signals[k][0]+(v.age?(v.intensity===1?' (halványuló jelzés)':' (korábbi jelzés)'):''));
    if(cues.length)emotions.push(name+' · '+cues.join(', '));
  }
  for(const r of state?.reactions||[]){
    if(!names.has(r.by)||!names.has(r.to)||!Object.hasOwn(acts,r.act))continue;
    reactions.push(names.get(r.by)+' → '+names.get(r.to)+' · '+acts[r.act]+(r.target?' ('+r.target+')':'')+
      (r.status==='pending'?' · még nem reagált rá':' · már reagált rá'));
  }
  return {motives,emotions,reactions};
}

export function motivesPrompt(state,cast=[]){
  const pending=state?.reactions?.filter(r=>r.status==='pending').slice(-3);
  const {motives,emotions,reactions:open}=motivesView({...state,reactions:pending},cast);
  return [
    open.length?'Új lépés előtt a címzett reagálhasson a konkrét mozdulatra. Palor reakciója a játékos döntéséig csak javaslat lehet.\n'+open.join('\n'):'',
    motives.length?'Kimondott szándékok · '+motives.join(' / ')+'. Az elhatározás önmagában még nem tett.':'',
    emotions.length?'Saját jelzések · '+emotions.join(' / ')+'. A korábbi jelzés hatása halványulhat, ne ismételd automatikusan.':''
  ].filter(Boolean).join('\n');
}

// Public scales use the same low/high bands as profile-prompt. A literal
// public personality description may also select a fixed hint. No profile
// prose, custom labels, sources or interpretations enter the prompt.
const styles=[
  ['sarcasm',null,'Ha illik ide, egy játékos visszavágással jelezd, mit vettél észre.'],
  ['attentiveness',null,'Vedd észre az apró jelzést, és ahhoz igazítsd a válaszod finomságát.'],
  ['directness','Egy finom célzás vagy gesztus is elég lehet.','Mondd ki rögtön, mire vágysz ebben a pillanatban.'],
  ['bluntness','Fogalmazz tapintatosan, figyelj a másik ritmusára.','Saját nyers szavaiddal nevezd meg, mi fogott meg.'],
  ['expressiveness','Visszafogott gesztussal is válaszolhatsz.','A hangod és a mozdulatod is kifejezheti a reakciódat.'],
  ['agreeableness',null,'Finom, figyelmes gesztussal is válaszolhatsz.']
];
export function personalityPrompt(state,{id,name,profile}={}){
  if(!id||!name||!profile||state?.cast_ids?.[0]===id||state?.cast_ids&&!state.cast_ids.includes(id))return '';
  if(profile.character_id&&profile.character_id!==id)return '';
  const reaction=state?.reactions?.findLast(r=>r.to===id&&r.status==='pending');
  const relevant=reaction||state?.motives?.[id]||Object.values(state?.motives||{}).some(m=>m.to===id)||
    state?.emotions?.[id]||state?.requests?.some(r=>r.to===id&&r.status==='open');
  if(!relevant)return '';
  const cue=hint=>name+' saját válasza'+(reaction?' ('+acts[reaction.act]+')':'')+' · '+hint;
  for(const [field,low,high] of styles){
    const entry=profile.values?.[field];
    if(entry?.visibility!=='public'||!Number.isFinite(entry.value))continue;
    const def=profile.template?.fields?.find(f=>f.id===field);
    const max=def?.max??10;
    if(def&&def.type!=='scale'||![5,10].includes(max)||entry.value<0||entry.value>max)continue;
    const ratio=entry.value/max;
    const hint=ratio>=.7?high:ratio<=.3?low:null;
    if(hint)return cue(hint);
  }
  const personality=profile.values?.personality;
  if(personality?.visibility==='public'&&typeof personality.value==='string'){
    const descriptors=personality.value.split(/[.,;\n]/u).map(key);
    for(const [word,hint] of [
      ['jatekos','A helyzet apró részletéből játékos felelet születhet.'],
      ['gyenged','Gyengéden jelezd, hogyan hatott rád a pillanat.'],
      ['hatarozott','Fogalmazd meg határozottan a saját válaszod.']
    ])if(descriptors.includes(word))return cue(hint);
  }
  return '';
}
