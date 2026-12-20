import {scale} from '../intimate-portrait.mjs';
import {depthCue} from '../character-depth.mjs';
import {scale01,draw} from '../wants.mjs';
import {intimateStyle,responseStyle} from './intimate-style.mjs';
import {hasBodyDetail,preferredEnding,movementCue,motionFocus,endingCue,hasDirectIntimacy} from './intimacy-profile.mjs';
import {desireCue} from '../profile-prompt.mjs';
import {speechMode} from './invitation-language.mjs';

const bounded=n=>Math.min(100,Math.max(0,Math.round(n)));
const resting=phase=>['peak','resting','settled'].includes(phase);
const sign=n=>Math.sign(Number(n)||0);
const personal=(state,id)=>state?.individual?.[id]?.phase;
const motive=(state,id)=>state?.motives?.[id]?.age===0?state.motives[id].kind:null;
const left=(state,id)=>personal(state,id)==='left';
function afterFor(state,id,group,settling){
  const phase=personal(state,id);
  if(group&&['opening','building','near_peak'].includes(phase))return false;
  return !!settling||resting(phase);
}

function rhythm(style,pace){
  const wanted=style.preferences?.pace;
  if(!wanted||!['slower','faster'].includes(pace))return 0;
  return (wanted==='slow')===(pace==='slower')?1:-1;
}

// Private, transient estimates for selecting delivery. They cannot establish
// a physical fact, phase, shared memory, consent or a character trait.
// Compute from the last committed sample once, even when previewing a turn.
export function momentValues({actor,style=intimateStyle(actor.profile),life={},scores={},memory={},env={},prior},state,after){
  const {id,profile}=actor,w=style.weight,phase=personal(state,id);
  const own=motive(state,id),em=state?.emotions?.[id];
  const signal=k=>em?.[k]?.age===0?em[k].intensity/3:0;
  const level=k=>scale01(profile,k)??.5;
  const pressure=env.pressure||0;
  const adjust=(k,target,change=0)=>{
    const old=prior?.values?.[k];
    return bounded((Number.isFinite(old)?old*.52+target*.48:target)+change);
  };
  const trait=k=>scale(profile,k);
  const weary=adjust('fatigue',(life.fatigue??25)-10*trait('stamina')-(after?12*trait('recovery_speed'):0),32*signal('fatigue')+9*signal('breathless'));
  const relaxed=after||resting(phase);
  // Only current contact in an identified pair can affect this estimate.
  const fit=!relaxed&&state?.cast_ids?.length===2&&state.actions?.some(a=>a.by===id||a.to===id)
    ?rhythm(style,state.pace):0;
  const trust=adjust('trust',34+22*w.hold+12*sign(scores.trust)+(memory.shared?8:0),21*signal('trust'));
  const concern=adjust('worry',8*trait('inhibition')-7*trait('body_confidence')+.48*(life.stress??20)+pressure*(42+18*level('security'))+
    6*sign(scores.resentment),18*signal('embarrassment'));
  const desire=adjust('desire',11*trait('libido')+(relaxed?10*trait('renewed_desire'):0)+.74*(life.desire??55)+14*w.lead+10*sign(scores.attraction)+
    (memory.partnerLike?6:0)-(relaxed?14:0),own==='desire'?20:-12*signal('satisfaction'));
  const arousal=adjust('arousal',relaxed?8:({opening:22,building:56,near_peak:84}[phase]??16)+desire*.17+10*trait('arousal_speed')+7*trait('passion'),
    relaxed?0:23*signal('excitement')+9*signal('breathless')+6*signal('trembling')+fit*6);
  const restraint=adjust('restraint',23+14*trait('body_control')+24*level('conscientiousness')+24*w.slow+.44*concern-.21*arousal,
    own==='slower'||own==='space'?15:fit<0?6:0);
  const curiosity=adjust('curiosity',14+15*trait('experimentation')+24*level('openness')+26*w.follow+22*w.play-.19*weary,15*signal('playfulness'));
  const tenderness=adjust('tenderness',11+12*trait('intimate_attachment')+38*w.hold+.29*trust+(relaxed?10:0),22*signal('tenderness')+(own==='hug'?12:0));
  return {desire,arousal,restraint,worry:concern,trust,curiosity,fatigue:weary,tenderness};
}

const hints={
  respond:'A neked szóló jelzésre reagálj, most ne válts új ötletre.',
  wait:'Hagyd nyitva a választ. Ne kérdezd újra és ne előlegezd meg. Egy saját apró reakciót válassz, amihez nem kell a másik döntése.',
  space:'Adj teret, hagyj szünetet. Ne kezdeményezz új érintést.',
  slow:'Hagyj időt a mozdulatnak, a másik ritmusát figyeld.',
  privacy:'A helyzethez igazítsd a hangodat vagy a közelséget. Elég egy apró változás.',
  direct:'Egyetlen konkrét saját vágyadat mutasd meg vagy mondd ki tömören.',
  lead:'Válassz magadtól egy következő mozdulatot a már kialakult helyzeten belül.',
  follow:'Figyelj arra, ami már zajlik köztetek. A saját mozdulatodon igazíts egy keveset.',
  playful:'A kettőtök mostani helyzetéből jöhet egy apró játékos fordulat.',
  detail:'A saját ízléseden belül változtass egy apróságon. Maradjon felismerhető, mi tetszik neked.',
  feeling:'A saját testi reakciód érződjön egy rövid mozdulatban vagy félmondatban.',
  tender:'Egy személyes, gyengéd gesztussal jelezheted, mi esne jól.',
  quiet:'Maradhatsz csendben egy kicsit, elég egy rövid saját reakció.',
  humour:'Ha adja magát, a közös pillanathoz illő rövid, saját poénnal oldhatsz.',
  linger:'Mutasd meg, miért maradnál még egy kicsit. Egyetlen apró gesztus is elég.',
  practical:'Törődj egy helyben megoldható aprósággal, csak azzal, ami tényleg kéznél van.',
  talk:'Mondj egy személyes félmondatot arról, ami most kettőtök közt történt.',
  return:'Jelezd, hogyan térnél vissza a saját teendődhöz. Ne indíts el utazást.',
  rest:'Hagyj egy rövid pihenőt, ne kezdj újabb kört.',
  reflect:'Egy pillanatra magadra figyelsz. Mit mutatsz ebből kifelé?'
};
const silentHints={
  direct:'Egyetlen pontos, látható gesztussal jelezd, mi esne jól neked.',
  humour:'Egy játékos arckifejezéssel vagy apró mozdulattal oldhatsz.',
  feeling:'Egyetlen látható testi reakció elég.',
  talk:'A saját mozdulatoddal érzékeltesd, mit jelentett neked ez a pillanat.',
  quiet:'A testtartásod apró változása is elég.'
};

function choose(ctx,state,v,after,react){
  const {actor:{id},prior,style:{weight:w},env,memory,seed}=ctx;
  const self=motive(state,id);
  if(['space','rest'].includes(self))return self;
  if(state?.requests?.some(r=>r.to===id&&['open','accepted'].includes(r.status)))return 'respond';
  if(!after&&(state?.pace==='slower'||self==='slower'))return 'slow';
  // A soft contact can remain unmatched after a perfectly good spoken
  // response. Only the incoming action gets first priority in this preview.
  if(state?.reactions?.some(r=>r.to===id&&r.status==='pending'&&
      (r.turn_id==='preview'||!r.turn_id&&!r.age)))return 'respond';
  // An outstanding question stays open, but cannot swallow a new pace
  // instruction or a reaction to something the other person actually did.
  if(state?.requests?.some(r=>r.by===id&&r.status==='open'))return 'wait';
  if(react)return 'respond';
  if(after&&env.minutes!=null&&env.minutes<=5&&prior?.focus!=='return')return 'return';
  const options=after?{
    rest:v.fatigue*.97,quiet:27+34*w.slow+v.worry*.25,humour:w.play*74,
    tender:v.tenderness+9*w.touch,practical:24+37*w.follow+v.worry*.22,
    talk:17+w.lead*34+v.trust*.36,linger:14+v.trust*.64+19*w.hold,
    ...(env.minutes!=null?{return:32+v.worry*.61}:{})
  }:{
    slow:v.fatigue*.54+v.restraint*.42,playful:w.play*46+v.curiosity*.47,
    tender:v.tenderness+11*w.touch,follow:19+42*w.follow+v.trust*.17,
    direct:v.desire*.64+w.lead*30,feeling:v.arousal*.8+12,
    detail:v.curiosity*.89+w.kiss*15,
    lead:v.desire*.44+v.arousal*.31+w.lead*29-v.restraint*.19,
    ...(env.pressure>0?{privacy:v.worry*.86+v.restraint*.27}:{})
  };
  const ending=after?preferredEnding(ctx.actor.profile):null;
  if(ending&&!(ending in options))options[ending]=25;
  const score=k=>options[k]+(after&&memory.after===k?15:0)+(ending===k?38:0)+draw(seed+k)*10-
    (prior?.focus===k?38:prior?.previous===k?14:0);
  return Object.keys(options).sort((a,b)=>score(b)-score(a))[0];
}

// Select one private, situational cue. A good fit is specific to what these
// two people are doing, never a fixed rating or a consequence of a measurement.
function personalResponse(ctx,scene,{ending,focus,pace,following,group,count}){
  const {actor,style,memory}=ctx,id=actor.id;
  if(ending||['space','rest','wait','privacy'].includes(focus)||pace==='stop'||scene?.pace==='stop')return '';
  const pref=style.preferences||{};
  const current=pace||scene?.pace;
  const wants=pref.pace==='slow'?'slower':pref.pace==='brisk'?'faster':null;
  const touching=scene?.actions?.filter(a=>a.by===id||a.to===id)||[];
  // An unrelated pair's action or tempo must not become this man's experience.
  if(group&&!touching.length&&scene?.tempo_id!==id)return '';
  const fit=rhythm(style,current);
  if(fit&&(!group||scene?.tempo_id===id)&&(pace||count%3===0)){
    if(fit>0)return 'A mostani tempó illik az ízlésedhez. Egy apró saját visszajelzéssel mutathatod, miért jó így.';
    return 'A mostani tempó eltér a megszokottól. Tartsd a kért ritmust, és a saját reakciódban mutasd meg, mihez kell igazodnod. Ne erőltesd a váltást.';
  }
  if(current==='slower')return '';
  const relevant=touching.some(a=>
    a.act==='behatol'&&a.by===id&&(!a.with||a.with==='pénisz')||
    a.act==='szop'&&a.to===id&&(!a.target||a.target==='pénisz'));
  if(relevant&&hasBodyDetail(actor.profile)&&(!ctx.prior||count%3===1))
    return 'A saját leírt méretedhez és a tényleges helyzethez igazítsd a mozdulat terjedelmét vagy szögét. Figyeld a másik visszajelzését. A centiket ne sorold, a másik érzetét hagyd rá.';
  if(ctx.prior?.focus==='detail')return '';
  if(!group&&memory.shared&&touching.some(a=>a.act===memory.partnerLike&&a.turnId==='preview'))
    return 'Ez korábban mindkettőtöknek tetszett. A mostani reakciódból érződjön, hogy ma ugyanúgy esik-e jól.';
  if(following||focus==='respond'||current==='faster'||count%2===1&&focus!=='detail')return '';
  const cues=[
    pref.manner==='gentle'?'A finomságot a saját érintésedben vagy hangodban mutasd meg.':
      pref.manner==='firm'?'Egy pontos, határozott gesztus illik hozzád. A másik reakciójára hagyj időt.':'',
    !current&&wants==='slower'?'Időzz el egy neked tetsző apró részletnél.':
      !current&&wants==='faster'?'A saját reakciód lendülete mutathatja, milyen ritmust szeretsz.':'',
    pref.exchange==='give'?'Figyeld, milyen választ kapsz arra, amit te adsz.':
      pref.exchange==='receive'?'Saját visszajelzéssel jelezd, mi esik jól abból, amit kapsz.':
      pref.exchange==='both'?'A kölcsönösséget a saját reakciódon éreztesd, szerepcsere nélkül.':''
  ].filter(Boolean);
  return cues.length?cues[Math.floor(count/2)%cues.length]:'';
}

// A late cue for the visible line, separate from the model's background
// scene, choices and continuity records. Requests aren't proof of contact.
function deliveryFor({actor,prior},scene,{playerId,ending,group,pace,focus,count,motion}){
  const {id,profile}=actor;
  if(stanceHeld(scene,id,playerId)||pace==='stop'||scene?.pace==='stop')return '';
  const label=group?actor.name+' saját replies sorában':'A reply mezőben';
  if(ending){
    if(prior?.after)return '';
    const action=endingCue(profile);
    if(!action)return '';
    return label+' most az együttlét UTÁNI pillanat jön. A korábbi mozdulat már véget ért. '+action+
      ' Egy *saját mozdulatban* derüljön ki, milyen közelség esik jól épp neked. Ne kezdj új kört, ne feltételezz orgazmust.';
  }
  const request=scene?.requests?.find(r=>r.to===id&&r.by===playerId&&r.performer===id&&
    r.turn_id==='preview'&&r.act==='behatol'&&(!r.with||r.with==='pénisz')&&!/száj|orál/iu.test(r.target)&&['open','accepted'].includes(r.status));
  const contact=scene?.actions?.some(a=>a.by===id&&a.to===playerId&&a.act==='behatol'&&(!a.with||a.with==='pénisz')&&!/száj|orál/iu.test(a.target));
  if(group&&!request&&!contact)return '';
  const slow=(pace||scene?.pace)==='slower',faster=(pace||scene?.pace)==='faster';
  const move=(contact||request&&!slow)&&(!group||!slow||scene?.tempo_id===id)?
    movementCue(profile,slow,{faster,ongoing:!!contact}):'';
  if(move&&!group)motion.focus=motionFocus(profile,slow);
  const opening=!count&&!slow&&!['wait','space','rest'].includes(focus);
  const desire=opening?desireCue(profile,{opening}):'';
  if(!move&&!desire&&!hasDirectIntimacy(profile))return '';
  if(!move&&!opening&&!slow&&!request)return '';
  const own=slow?'A lassítást rögtön hajtsd végre azon, amit már teszel. Éreztesd, mit vált ki belőled a jelzése. Ha a jelenlegi érintkezést folytatná, őrizd meg. Ne lépj tovább.'+
    (!contact?' Maradj az eddig leírt érintésnél. Az előkészületből még nem következik behatolás.':''):
    request&&!contact?'Most kérést kaptál. Ha mindketten készen álltok, rögtön a kért behatolás kezdetével válaszolj a jelenlegi helyzetben. Legyen egyértelmű, mi történt meg.':
    contact?'A már elkezdett mozgást folytasd, az első érintést ne játszd újra.'+(faster?' A tempón változtass, a mélység ettől még nem nő.':''):
    opening?'Mutasd meg, miért kívánod őt éppen most, és milyen a te első közeledésed.':'A mostani mozdulaton változtass egy árnyalatot.';
  return [label+' legyen egy konkrét, érzékelhető *saját mozdulat* E/1-ben és benne egy rád jellemző érzelmi reakció.',own,
    move?'Ez a testi adottság kizárólag a sajátod ('+actor.name+'). Mindig E/1-ben birtokold („farkam”, „csípőm”). Palor testére ne vidd át. '+move+
      ' Az első *mozdulatban* '+(slow?'a változásból lehessen érezni az adottságodat, újabb bemutatás nélkül.':'egy testi sajátosságod és a mozdulatodra gyakorolt hatása együtt legyen olvasható.')+
      ' Centiket ne mondj. Palor érzeteit, légzését és tetteit hagyd rá.':'',desire,
    hasDirectIntimacy(profile)?responseStyle(profile,{slow,opening}):''].filter(Boolean).join(' ');
}

function stanceHeld(scene,id,playerId){
  return [id,playerId].some(who=>['space','rest'].includes(motive(scene,who))||left(scene,who));
}

export function controlPrompt({mode,name,initiative,blocked,after,group}){
  if(blocked||initiative==='observe')return [];
  const lead=initiative==='lead'||mode==='partner';
  if(!lead&&mode==='player')return ['PALOR VEZET. A saját reakciódat és igényedet mutasd meg, a következő lépést hagyd Palorra. Ne kérdezd, mi legyen.'];
  const start=group?(name||'Egyikőtök')+' kezdeményezzen önállóan a saját stílusában':'Te kezdeményezz önállóan a saját stílusodban';
  if(lead)return [start+(after?' a lecsengésben, újrakezdés nélkül':' az adott tempóban')+
    '. A kezdeményező tegye meg a saját részét, Palor következő lépése maradjon nyitva.'];
  return ['KÖLCSÖNÖS. Reagálj arra, ami most történt. Ha van saját ötleted, egyetlen gesztussal vidd tovább, hagyj helyet a válasznak.'];
}

// The caller supplies only the active cast and scoped reads. Private profile
// text never enters the saved sample, public DTO or initiative event.
export function planPresence({people,playerId,locationId,memo,scene,turn,control={},initiative,pace,
  active,after=false,eligible=true,blocked=false,react=false,group=false,focusId,text='',read}){
  const ids=people.map(p=>p.id),key=JSON.stringify([playerId,locationId,...ids.slice().sort()]);
  const last=memo?.intimate_presence,previous=last?.version===1&&last.key===key?last.actors:null;
  const plans=new Map(),delivery=[],motion={},mode=control.control_mode||'mutual';
  const leadId=focusId||control.control_leader_id;
  const present=people.filter(p=>!left(scene,p.id));
  const lead=present.find(p=>p.id===leadId);
  const take=initiative==='lead'||mode==='partner';
  const hold=initiative==='observe'||pace==='slower'||scene?.pace==='slower'||react||
    ['rest','space','slower'].includes(motive(scene,playerId));
  if(!blocked&&eligible&&active)for(const actor of present){
    const id=actor.id,prior=previous?.[id],count=prior?.count||0;
    const ending=afterFor(scene,id,group,after);
    const data=read(actor,count,ending);
    const ctx={...data,actor,prior,style:intimateStyle(actor.profile),seed:id+':'+count+':'+locationId};
    const values=momentValues(ctx,scene,ending);
    const other=group&&lead&&lead.id!==id;
    const following=hold||!take&&mode==='player'||other;
    let focus=choose(ctx,scene,values,ending,following);
    const response=initiative!=='observe'&&!other&&personalResponse(ctx,scene,{ending,focus,pace,following,group,count});
    if(response&&!['respond','slow'].includes(focus))focus='detail';
    const cue=count%3===0&&!following?ending?'palor_attachment':
      data.env.minutes!=null&&data.env.minutes<=15?'loyalty_duty':data.env.company?'exposure_fear':
      count%6===0?'desire_spark':'risk_taking':null;
    const hintsForActor=[...data.env.lines];
    if(!following&&(ending?!prior?.after:count===0))hintsForActor.push(...data.memory.lines);
    const silent=speechMode(actor.profile)==='gesture';
    const hint=other&&focus==='respond'?'Csak akkor reagálj, ha neked szól vagy téged érint. Maradhatsz a saját dolgoddal is.':
      silent&&silentHints[focus]||hints[focus];
    if(initiative!=='observe')hintsForActor.push((ending?'LECSENGÉS. ':'MOST. ')+
      (response&&focus==='detail'?response:hint+(response?' '+response:'')));
    plans.set(id,{ctx,focus,cue,hintsForActor,ending});
    if(initiative!=='observe'&&!other){
      const line=deliveryFor(ctx,scene,{playerId,ending,group,pace,focus,count,motion});
      if(line)delivery.push(line);
    }
  }
  // A local pending request or a break outranks the general instruction.
  const targets=lead?[lead]:present;
  const pending=targets.some(p=>['respond','wait','space','rest'].includes(plans.get(p.id)?.focus));
  const directing=!blocked&&eligible&&!hold&&targets.length>0&&(!leadId||lead)&&
    (!pending||mode==='player'&&!take)&&(active||initiative==='lead'||mode!=='mutual');
  const prompt=directing?controlPrompt({mode,name:lead?.name,initiative,group,
    after:targets.every(p=>plans.get(p.id)?.ending)}):[];
  return {prompt,delivery,motionFocus:motion.focus||'',guided:plans.size>0||mode==='player'&&initiative!=='lead',
    hints(actor,familiar){
      if(blocked||left(scene,actor.id))return [];
      const p=plans.get(actor.id);
      if(!p)return depthCue(actor.profile,{text,intimate:active,group,familiar,turn});
      const detail=p.cue||text&&/lebuk|ígér|megbán|haza|siet|lelkiismeret|hiány/iu.test(text);
      return [...(detail?depthCue(actor.profile,{text,intimate:true,group,familiar,turn,focus:p.cue}):[]),...p.hintsForActor];
    },
    commit({state,speakers,ended,paused,started=false}){
      if(ended||blocked||!eligible||!active&&!started)return null;
      const actors={};
      for(const actor of present){
        const id=actor.id,prior=previous?.[id];
        if(left(state,id))continue;
        if(!speakers.includes(id)){
          if(prior)actors[id]=prior;
          continue;
        }
        const ending=afterFor(state,id,group,paused),p=plans.get(id);
        const ctx=p?.ctx||{actor,prior,...read(actor,0,ending)};
        actors[id]={count:(prior?.count||0)+1,after:!!ending,previous:prior?.focus||null,
          focus:p?.focus||null,values:momentValues(ctx,state,ending)};
      }
      return Object.keys(actors).length?{version:1,key,actors}:null;
    }};
}
