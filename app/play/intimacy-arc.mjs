import {intimacyPreferences} from '../profile-prompt.mjs';
import {rememberIntimacyDirection} from './intimacy-direction.mjs';
import {commitIntimacyContinuity,intimacyContinuityPrompt,INTIMACY_CONTINUITY_RULE} from './intimacy-continuity.mjs';

const HINT={
  opening:'Időzz el az első közeledésnél. Mi fogta meg a szereplőt a másik szavaiban vagy mozdulatában? A saját gesztusa vagy egy félhangos megjegyzése mutassa meg, mit szeretne. Hagyj helyet a válasznak.',
  building:'Bonts ki egyetlen közös mozzanatot a már felvett testhelyzetben. Egy pontos változás az érintésben, a ritmusban vagy a saját reakciódban elég. Hagyd abba ott, ahol a másik válasza következne.',
  peak:'Annál maradj egy pillanatra, aki jelezte az orgazmusát. Mi történik az épp megkezdett mozdulatával vagy a félbehagyott mondatával? A többiek a saját ritmusukban reagáljanak.',
  settling:'Adj időt a lecsengésnek. A pihegés után mi esne jól éppen ennek az embernek az imént történtekből kiindulva? Közelebb húzódhat, teret kérhet, visszatérhet egy félbehagyott tréfához, vagy maradhat csöndben. Innen természetesen visszatérhet a hétköznapi beszéd.',
  closed:'Az előző együttlét véget ért. Válaszolj a jelen pillanatra, tiszteletben tartva a lezárást.'
};
const NEXT={opening:['building','settling','closed'],building:['settling'],peak:['building','settling'],settling:['building','closed'],closed:[]};
const INTIMATE_BEATS=['undress','sex','after'];
const FIRST_PERSON_CLIMAX=/(?<!\p{L})(?:elélveztem|elélvezek|orgazmusom volt|elértem a csúcsot|elérem a csúcsot)(?!\p{L})/iu;
const UNCERTAIN=/(?:^|[^\p{L}])(?:nem|mégsem|majd|mindjárt|hamarosan|ha|mintha|majdnem|hogyha|régebben|tegnap)(?!\p{L})/iu;

// Palor can move a pair forward in time in his own stage directions. A
// question, an intention or an individual pause in company cannot do so.
function narratedAfter(text){
  for(const [,block] of text.matchAll(/\*([^*]+)\*/gu)){
    const first=block.trim().split(/(?<=[.!?])\s+/u)[0];
    if(/^(?:most |már )?(?:az együttlét(?:ünk)?|a szex|a szeretkezés(?:ünk)?|az aktus) után(?:,\s*|\s+)/iu.test(first)&&
       !/[?„”"]|(?<!\p{L})(?:majd|ha|holnap|tegnap|legközelebb|múltkor|mindig|szoktam|fogok|talán|mintha|általában|nem)(?!\p{L})/iu.test(first)&&
       /(?<!\p{L})(?:kifújom|pihenek|megpihenek|szusszanok|lihegek|pihegek|fekszem|maradok|nézek|fordulok|felülök|bújok|húzódom|átölellek|elnyúlok|elmosolyodom|elcsendesedem)(?!\p{L})/iu.test(first))return true;
  }
  return false;
}

export function prepareIntimacyArc({enabled,active=false,memo,history,cast,playerId,pace,canRestart=false,playerText=''}){
  if(!enabled)return null;
  const saved=memo?.intimacy_arc;
  const lastBeat=active?history.findLast(line=>line.beat)?.beat:null;
  const legacyPhase=lastBeat==='after'?'settling':lastBeat==='sex'?'building':'opening';
  const prior=Object.hasOwn(HINT,saved?.phase)?saved:active?{phase:legacyPhase,climaxes:[]}:null;
  const afterNow=active&&!pace&&cast.length===2&&prior?.phase!=='closed'&&narratedAfter(playerText);
  const state=afterNow?{...prior,phase:'settling',slow:false,
    individual:Object.fromEntries(Object.entries(prior.individual||{}).filter(([,p])=>['resting','settled','left'].includes(p.phase)))}:prior;
  // The actual slow-down turn holds the beat. A later grounded response can
  // change phase without cancelling the slower rhythm or suggesting a new move.
  const slow=pace==='slower'||(!pace&&state?.slow&&active&&state.phase!=='closed');
  return {state,afterNow,cast:cast.map(person=>({id:person.id,name:person.name,preferences:person.id===playerId?[]:intimacyPreferences(person.profile)})),playerId,pace,slow,canRestart,lastBeat};
}

export function intimacyArcPrompt(plan,direction,placeId,{transcriptStart}={}){
  if(!plan)return '';
  const {state,cast,pace,canRestart}=plan;
  if(pace==='stop')return 'INTIM JELENET: Palor megállt. Az együttlét véget ért. A válaszban csak a megállásra és az utána következő pillanatra reagálj. A choices is ezt a lezárást kövesse.';
  const reached=cast.filter(person=>state?.climaxes?.includes(person.id)).map(person=>person.name);
  const individual=cast.map(p=>[p.name,state?.individual?.[p.id]?.phase]).filter(x=>x[1]).map(x=>x.join(' — '));
  const preferences=cast.filter(person=>person.preferences.length).map(person=>`${person.name} saját preferenciái:\n${person.preferences.join('\n')}`);
  return ['INTIM JELENET ÍVE (csak kölcsönös, jelen idejű beleegyezéssel):',
    pace==='slower'?'Palor lassítást kért. Maradj annál, amit épp együtt csináltak. Mutasd meg, hogyan vesz vissza a szereplő, vagy milyen közel szeretne most maradni.':state?`${state.phase} – ${HINT[state.phase]}`:'Együttlét még nem indult. Ha kölcsönösen közelednek, mutasd meg a kezdetét.',
    plan.slow&&!pace?'Maradjatok a legutóbb kért lassabb tempónál. Ne sürgesd, ne javasolj váltást.':'',
    reached.length?`Ebben az együttlétben már eljutott a csúcsig: ${reached.join(', ')}.`:'',
    canRestart&&state?.phase==='closed'?'Új együttlét csak új, kölcsönös közeledéssel indulhat, az opening szakaszból.':'',
    individual.length?'Egyéni állapotok: '+individual.join(', '):'',
    'A participants listában csak a változásokat add meg: [{id,phase,quote}]. Egyéni phase: opening, building, resting, settled vagy left. A quote az érintett saját mostani sorából legyen. Pihenő után új kölcsönös közeledéssel visszatérhettek a building szakaszba. Egyetlen résztvevő pihenése nem zárja le a többiek együttlétét.',
    direction?.prompt,
    intimacyContinuityPrompt(state?.continuity,cast,placeId,{transcriptStart}),
    INTIMACY_CONTINUITY_RULE,
    'A résztvevők különböző ritmusban reagálhatnak. Az orgazmust, ha bekövetkezik, tedd egyértelművé az érintett saját sorában. A csend és a szünet is lehet közös pillanat. Palor testi reakcióját és belső állapotát csak abból vedd, amit a játékos maga kifejezetten leírt. A jelenben jelzett nem, megállás vagy bizonytalanság elsőbbséget élvez a narrált cselekménnyel szemben.',
    preferences.length?'A lentiek az adott karakter saját vágyait, preferenciáit, ambivalenciáját és határait alakítják. A jelen helyzethez illőt alkalmazd a kezdeményezésében, tempójában, visszajelzésében vagy a lecsengésében. A preferencia önmagában nem beleegyezés, és más szereplő nem ismeri automatikusan. A hiányzó érték maradjon ismeretlen.': '',
    ...preferences,
    `A meglévő JSON-hoz adj "intimacy_arc":null mezőt, ha nincs fejlemény, különben {"phase":"opening|building|peak|settling|closed","quote":"a fázisváltást alátámasztó pontos részlet egy jelenlegi sorból","climaxes":[{"id":"résztvevő azonosítója","quote":"az ő saját E/1-es sorából egyértelmű, már megtörtént orgazmust jelző idézet"}]}. Azonosítók: ${cast.map(person=>`${person.name} = ${person.id}`).join(', ')}. A peak csak most megtörtént csúcspontnál jár. A settling a lecsengés, a closed az együttlét vége. A megállást vagy a beleegyezés visszavonását azonnal kövesd. A choices a válasz UTÁNI szakaszhoz illeszkedjen: a lecsengéskor és a lezáráskor maradjon ennél a pillanatnál vagy térjen át hétköznapi beszélgetésre.`
  ].filter(Boolean).join('\n');
}

function grounded(quote,text){
  return typeof quote==='string'&&quote.trim().length>=4&&text.includes(quote.trim());
}

function groundedClimax(quote,text){
  if(!grounded(quote,text)||!FIRST_PERSON_CLIMAX.test(quote))return false;
  const i=text.indexOf(quote.trim());
  const clause=text.slice(Math.max(0,i-32),i+quote.trim().length).split(/[.!?\n]/u).filter(Boolean).at(-1)||'';
  return !UNCERTAIN.test(clause);
}

function narratedPlayerClimax(text){
  for(const [,narration] of text.matchAll(/\*([^*]+)\*/gu)){
    for(const clause of narration.match(/[^.!?\n]+[.!?]?/gu)||[]){
      const event=FIRST_PERSON_CLIMAX.exec(clause);
      if(event&&/^\s*(?:(?:épp|most|már)\s+)?$/iu.test(clause.slice(0,event.index))&&!clause.endsWith('?')&&!UNCERTAIN.test(clause))return true;
    }
  }
  return false;
}

export function commitIntimacyArc(plan,output,{beat,started=false,playerText='',spoken=[],direction,placeId,firstLine}){
  if(!plan)return null;
  const {state,playerId,cast,pace,canRestart}=plan;
  const lines=[...spoken,...(playerId&&playerText?[{id:playerId,text:playerText}]:[])];
  if(pace==='stop')return {...state,phase:'closed',individual:{},climaxes:state?.climaxes||[],...(placeId!==undefined?{continuity:commitIntimacyContinuity(state?.continuity,null,{cast,lines,phase:'closed',placeId,firstLine})}:{})};
  const phase=output?.phase;
  const asking=direction?.actorId&&direction.targetId===playerId&&spoken.some(line=>
    line.id===direction.actorId&&line.text.trim().endsWith('?')&&!line.text.includes('*'));
  const groundedPhase=lines.some(line=>grounded(output?.quote,line.text)&&!line.text.trim().endsWith('?'));
  const restart=state?.phase==='closed'&&canRestart&&phase==='opening'&&groundedPhase&&['flirt','kiss','undress'].includes(beat);
  if(state?.phase==='closed'&&!restart)return state;
  const current=restart||!state?{phase:'opening',climaxes:[]}:state;
  if(!state&&!started&&!INTIMATE_BEATS.includes(beat)&&!(phase==='opening'&&groundedPhase&&['flirt','kiss'].includes(beat)))return null;
  const known=new Set(cast.map(person=>person.id));
  const climaxes=new Set((current.climaxes||[]).filter(id=>known.has(id)));
  const before=climaxes.size;
  // The player can narrate an event before the model has updated the scene phase.
  // Read only Palor's explicit first-person narration, never another actor's reply about him.
  if(known.has(playerId)&&narratedPlayerClimax(playerText))climaxes.add(playerId);
  if(!asking&&pace!=='slower'&&['building','peak'].includes(current.phase)){
    for(const event of Array.isArray(output?.climaxes)?output.climaxes:[]){
      if(!known.has(event?.id))continue;
      if(lines.some(line=>line.id===event.id&&groundedClimax(event.quote,line.text)))climaxes.add(event.id);
    }
  }
  let next=current.phase;
  if(groundedPhase&&phase==='closed'&&beat==='talk'){
    // A participant can end the encounter even when the scene has not reached its peak.
    next='closed';
  }else if(plan.afterNow){
    next='settling';
  }else if(!asking&&pace!=='slower'&&!restart){
    if(groundedPhase&&phase==='settling'&&beat==='after'&&NEXT[next].includes('settling'))next='settling';
    else if(climaxes.size>before&&next!=='settling')next='peak';
    else if(groundedPhase&&NEXT[next].includes(phase)&&(phase!=='building'||next==='opening'||beat==='sex'))next=phase;
    else if(!plan.slow&&next==='opening'&&beat==='sex')next='building';
    else if(['building','peak'].includes(next)&&beat==='after')next='settling';
    else if(next==='settling'&&beat==='talk')next='closed';
  }
  const individual=Object.fromEntries(Object.entries(current.individual||{}).filter(([id])=>known.has(id)));
  for(const p of Array.isArray(output?.participants)?output.participants:[]){
    if(plan.afterNow&&['opening','building'].includes(p?.phase))continue;
    if(!known.has(p?.id)||!['opening','building','resting','settled','left'].includes(p.phase))continue;
    if(lines.some(l=>l.id===p.id&&grounded(p.quote,l.text)))individual[p.id]={phase:p.phase,quote:p.quote.slice(0,180)};
  }
  if(['settling','closed'].includes(next)&&Object.values(individual).some(p=>p.phase==='building')&&beat==='sex'&&phase!=='closed')next='building';
  const directions=rememberIntimacyDirection(next,restart?null:current,direction);
  const continuity=placeId===undefined?null:commitIntimacyContinuity(current.continuity,output,{cast,lines,phase:next,placeId,firstLine});
  return {phase:next,...(plan.slow&&next!=='closed'?{slow:true}:{}),...(Object.keys(individual).length&&next!=='closed'?{individual}:{}),climaxes:[...climaxes],...(directions?.length?{directions}:{}),...(continuity?{continuity}:{})};
}

export function intimacyArcBeat(state,beat,{pace,lastBeat}={}){
  if(!state)return beat;
  if(state.phase==='closed')return ['undress','sex','after'].includes(beat)||pace==='stop'?'talk':beat;
  if(state.phase==='settling')return 'after';
  if(pace==='slower'&&lastBeat)return lastBeat;
  if(state.phase==='peak'||state.phase==='building'&&beat==='after')return 'sex';
  return beat;
}
