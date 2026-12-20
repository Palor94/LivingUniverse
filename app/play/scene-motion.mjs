import {POSTURES,RELATIONS,lyingPostures,poseWording} from './body-tracker.mjs';
import {targetOf} from './scene-actions.mjs';

// Stages refer to a particular movement between two people. A new line is
// not itself evidence that anything continued or changed speed.
const fold=value=>String(value??'').toLocaleLowerCase('hu').normalize('NFD').replace(/\p{M}/gu,'').replace(/\s+/g,' ').trim();
const labels={begin:'elkezdődik',continue:'folytatódik',intensify:'erősödik',slow:'lassul',
  interrupted:'szünetel',finished:'véget ért',resumed:'újraindult'};
const sides=['left','right'];
const same=(a,b)=>a.by===b.by&&a.to===b.to&&a.act===b.act;
const current=m=>m.stage!=='interrupted'&&m.stage!=='finished';
const handStillActive=(p,m)=>sides.some(side=>p?.[side]===m.act&&p[side+'_id']===m.to);
// An explicit pause can stop an ongoing action without a change of pose.
// A uniquely observed return reuses its direction but never its old quote.
export function motionActions(state){
  const stages=state?.motion||[];
  const actions=(state?.actions||[]).filter(a=>!stages.some(m=>same(a,m)&&!current(m)));
  for(const m of stages){
    if(!current(m)||actions.some(a=>same(a,m)))continue;
    const resumed=m.stage==='resumed'&&(!state?.turn_id||state.turn_id===m.turnId);
    if(!resumed&&!handStillActive(state?.spatial?.[m.by],m))continue;
    const {by,to,act,with:part,target,turnId}=m;
    actions.push({by,to,act,with:part,target,turnId,quote:''});
  }
  return actions.slice(-12);
}
const hypothetical=/\?|\b(?:nem|ne|sem|ha|hogyha|mintha|talan|majd|lehet|volna|lenne|fogok|fogsz|fogunk|kerlek|kene|kellene|szeretne\w*|akar\w*|mondt\w*|idezem|kerdez\w*|emleksz\w*|kepzeld|elkepzel\w*|tegnap|holnap|kesobb|multkor|korabban|legkozelebb|szoktam|tervez\w*)\b/;
function* clauses(text){
  const raw=String(text??'').replace(/["„“«][^"”»\n]*["”»]/gu,'');
  for(const sentence of raw.split(/[*.!;\n]+|(?<=\?)/u)){
    const line=fold(sentence).replace(/,\s*majd\b/g,', aztan');
    if(hypothetical.test(line))continue;
    for(const s of line.split(/,\s*|\s+(?:es|aztan|utana)\s+/)){
      if(s.trim())yield s.trim();
    }
  }
}
const namedAct=[
  ['csókol',/\bcsok\w*/],['ölel',/\bolel\w*/],['markol',/\b(?:markol|fogas|szoritas)\w*/],
  ['simogat',/\b(?:simogat|cirogat)\w*/],['szop',/\bszop\w*/],['nyal',/\bnyal\w*/],
  ['dörzsöl',/\bdorzsol\w*/],['behatol',/\b(?:behatol|lokes|kihuzom)\w*/]
];
function explicitStage(s,performed){
  if(/\b(?:megallok|megakadok|szunetet tartok|megszakitom|megpihenek|megtorpanok)\b/.test(s))return 'interrupted';
  if(/\b(?:befejezem|abbahagyom|lezarom|vegeztem)\b/.test(s))return 'finished';
  if(/\b(?:lassitok|lassitom|lelassitok|lelassitom|visszaveszek a tempobol)\b/.test(s)||
     performed&&/\b(?:lassabban|finomabban|gyengedebben)\b/.test(s))return 'slow';
  if(/\b(?:gyorsitok|felgyorsitok|felgyorsitom|gyorsitom|fokozom|erosebbre valtok)\b/.test(s)||
     performed&&/\b(?:erosebben|intenzivebben|gyorsabban|hevesebben|szaporabban)\b/.test(s))return 'intensify';
  if(/\b(?:folytatom|ujrakezdem|visszaterek a)\b/.test(s))return 'continue';
}

function stages(prior,{lines,cast,turnId,actions,state,paused,corrected,previous,spatial}){
  const active=state?.actions||[];
  const known=id=>cast.some(c=>c.id===id);
  const motion=prior.filter(m=>!corrected||current(m)===active.some(a=>same(a,m))).map(m=>({...m}));
  // A legacy save knows its present contact, not when it started. Preserve
  // its evidence turn instead of manufacturing a new event on migration.
  for(const a of (corrected?active:previous?.actions||[])){
    if(!known(a.by)||!known(a.to)||motion.some(m=>same(a,m)))continue;
    motion.push({by:a.by,to:a.to,act:a.act,with:a.with||'',target:a.target||'',stage:'continue',turnId:a.turnId??null});
  }
  const seen=new Set();
  for(const line of lines){
    if(corrected||!known(line.id))continue;
    for(const s of clauses(line.text)){
      let performed=false;
      for(const a of actions){
        if(seen.has(a)||!known(a.by)||!known(a.to)||!a.quote||!s.includes(fold(a.quote)))continue;
        performed=true;
        seen.add(a);
        const old=motion.find(m=>same(a,m));
        const change=!!old&&a.target&&old.target&&old.target!==a.target;
        const start=!change&&old?.stage==='interrupted'?'resumed':
          !change&&old&&current(old)?'continue':'begin';
        const stage=explicitStage(s,true)||start;
        const entry={by:a.by,to:a.to,act:a.act,with:a.with||'',target:a.target||old?.target||'',stage,turnId};
        if(old)motion.splice(motion.indexOf(old),1);
        motion.push(entry);
      }
      if(performed)continue;
      // A standalone "lassítok" only changes a uniquely identifiable act of
      // its speaker. It says nothing about his partner's hands or rhythm.
      const stage=explicitStage(s,false);
      if(!stage)continue;
      const named=namedAct.filter(([,re])=>re.test(s));
      const object=s.match(/\b(?:befejezem|abbahagyom|folytatom|megszakitom|lezarom|ujrakezdem) (?:az? |egy )?(\w+)/)?.[1];
      if(!named.length&&object&&!/^(?:mozdulatot|mozgast|tempot|ritmust|ugyanigy|igy|tovabb|lassabban)$/.test(object))continue;
      const candidates=motion.filter(m=>m.by===line.id&&m.stage!=='finished'&&
        (!named.length||named.some(([act])=>m.act===act)));
      if(candidates.length!==1)continue;
      const m=candidates[0];
      if(m.stage==='interrupted'&&stage!=='continue'&&stage!=='finished')continue;
      m.stage=m.stage==='interrupted'&&stage==='continue'?'resumed':stage;
      m.turnId=turnId;
    }
  }
  for(const m of motion){
    if(!current(m)||corrected)continue;
    const removed=!active.some(a=>same(a,m))&&
      (previous?.actions?.some(a=>same(a,m))||actions.some(a=>same(a,m)));
    // Releasing a railing with one hand is not evidence that the opposite
    // hand stopped its separately recorded contact.
    if(removed&&!paused&&handStillActive(spatial[m.by],m)&&lines.some(l=>l.id===m.by&&
      [...clauses(l.text)].every(s=>!/\b(?:eltavolodom|megallok|abbahagyom|szetvalunk|elhuzodom)\b/.test(s))&&
      [...clauses(l.text)].some(s=>release.test(s)&&supportedValue(surfaces,s))))continue;
    if(paused||removed){
      m.stage=paused?'interrupted':'finished';
      m.turnId=turnId;
    }
  }
  return motion.slice(-16);
}

const related=['to','relative','orientation','distance','reach'];
const remove=(p,...fields)=>{for(const key of fields)delete p[key];};
const clearHand=(p,side)=>remove(p,side,side+'_id',side+'_target',side+'_surface');
const occupied=hand=>!!hand&&hand!=='szabad';
const hasSupport=p=>sides.some(side=>p[side]==='támasz');
const surfaces=[['korlát',/\bkorlat\w*/],['fal',/\bfal(?:nak|ba|on|at|hoz|ra|rol)?\b/],
  ['ágy',/\bagy(?:on|ba|ra|hoz|rol|szel\w*)?\b/],['asztal',/\basztal\w*/],
  ['pad',/\bpad(?:on|ra|hoz|ba|rol|ot|nak)?\b/],['padló',/\bpadlo\w*/],['szék',/\bszek\w*/]];
const both=/\b(?:mindket|mind a ket|ket|mindketto) (?:kez|tenyer)\w*/;
const handSides=s=>both.test(s)?sides:sides.filter(side=>(side==='left'?/\bbal ?(?:kez|tenyer)\w*/:/\bjobb ?(?:kez|tenyer)\w*/).test(s));
const release=/\b(?:elengedem|elengedlek|elengedi|szabadda teszem|felszabaditom|elveszem|leveszem|leemelem|visszahuzom|felemelem|elkapom)\b/;
const support=/\b(?:tamaszkod\w*|megtamaszkod\w*|kapaszkod\w*|megkapaszkod\w*|tamasz|tamasztom)\b/;
const far=/\b(?:tavol|messze|tuloldal\w*|hatralepek|eltavolodom|ellepek|karnyujtasnyin tul|(?:tobb|par|ket|ketto|harom|[2-9]|\d{2,}) (?:meter\w*|lepes\w*|m))\b/;
const close=/^kozel$|\b(?:kozel (?:vagyok )?hozzad|melled lepek|odalep(?:ek|ve)|kozelebb (?:lepek|huzodom|huzlak|megyek|hajolok)|hozzad (?:lepek|bujok)|odabujok|odamegyek|eled lepek|karnyujtasnyira|kozvetlenul mellette|hozzad simulok)\b/;
const front=/\b(?:szemben|szembefordulok|feled fordulok|felem forditalak|szembe fordulok|megforditalak|szembe allok|szemkozt)\b/;
const back=/\b(?:hattal|hatat forditok|elfordulok)\b/;
const shut=/\b(?:becsukom|lehunyom|lecsukom|behunyom) (?:a )?szem\w*|\b(?:szemem|szeme) (?:csukva|lehunyva)\b/;
const open=/\b(?:kinyitom|felnyitom) (?:a )?szem\w*/;
const eyes=/\b(?:szemedbe|szemeibe|szemebe|szemeidbe) nezek\b|\b(?:tartom|felveszem) (?:a )?szemkontaktust\b/;
const gaze=/\b(?:rad nezek|radnezek|nezlek|feled nezek|tekintetem rad emelem)\b/;
const away=/\b(?:felrenezek|elkapom a tekintetem|lenezek|elnezek)\b/;
const poseFacts=[
  ['négykézláb',/\bnegykezlab\b/],['térdel',/\b(?:(?:le|fel|at)?terdelek|terdre ereszkedem|terdepelek)\b/],
  ...lyingPostures,
  ['ül',/\b(?:fel|le)?ulok\b/],['áll',/\b(?:felallok|allok|felkelek|felegyenesedem)\b/],
  ['guggol',/\b(?:le)?guggolok\b/],['előrehajol',/\belorehajolok\b/]
];
const relations=[['mögötte',/\b(?:mogotted|moged)\b/],['előtte',/\b(?:elotted|eled)\b/],
  ['mellette',/\b(?:melletted|melled)\b/],['felül',/\b(?:folotted|feletted|foled|feled maszok)\b/],
  ['alul',/\b(?:alattad|alad)\b/]];
const supportedValue=(facts,s)=>facts.find(([,re])=>re.test(s))?.[0];
function named(s,cast){
  const words=s.split(/[^a-z]+/);
  return cast.filter(c=>fold(c.name).split(/[\s-]+/).some(n=>n.length>=2&&words.some(w=>w.startsWith(n)&&
    /^(?:t|ot|et|ra|re|nak|nek|tol|hoz|hez|ba|be|val|vel)?$/.test(w.slice(n.length)))&&
    !cast.some(other=>other.id!==c.id&&fold(other.name).split(/[\s-]+/).includes(n))));
}
function otherId(s,id,cast){
  const others=cast.filter(c=>c.id!==id);
  if(others.length===1)return others[0].id;
  const hits=named(s,cast).filter(c=>c.id!==id);
  return hits.length===1?hits[0].id:null;
}

function handUpdate(p,s,to,act){
  const surface=supportedValue(surfaces,s);
  let use=handSides(s);
  if(!use.length&&release.test(s)){
    const candidates=sides.filter(side=>occupied(p[side])&&(!surface||p[side+'_surface']===surface));
    if(candidates.length===1)use=candidates;
  }
  for(const side of use){
    const free=release.test(s)||/\bszabad\b/.test(s);
    const steady=support.test(s);
    const holding=/\b(?:(?:meg)?fogom|fogja|foglalt|tartom|tartja|markolom|szoritom|megkotve|osszekotve)\b/.test(s);
    if(!free&&!steady&&!holding&&!act)continue;
    clearHand(p,side);
    if(free)p[side]='szabad';
    else if(steady){
      p[side]='támasz';
      if(surface)p[side+'_surface']=surface;
    }else{
      p[side]=act?.act||'foglalt';
      const target=act?.target||targetOf(s.replace(/\b(?:bal|jobb|mindket) kez\w*/g,''));
      if(to&&(act||target)){
        p[side+'_id']=to;
        if(target)p[side+'_target']=target;
      }
    }
  }
  if(hasSupport(p)&&(p.left_surface||p.right_surface))p.support=p.left_surface||p.right_surface;
  else delete p.support;
}

function position(p,s,to,manual=false){
  const pose=poseWording(s);
  const posture=supportedValue(poseFacts,pose)||(manual&&POSTURES.find(x=>(' '+pose+' ').includes(' '+fold(x)+' ')));
  if(posture&&p.posture!==posture){
    p.posture=posture;
    remove(p,'relative','orientation');
  }
  if(!to)return;
  const relative=supportedValue(relations,s);
  const orientation=front.test(s)?'szemben':back.test(s)?'háttal':null;
  const distance=far.test(s)?'távol':close.test(s)?'közel':null;
  if(distance||orientation||relative){
    if(p.to!==to)remove(p,...related);
    p.to=to;
    if(orientation){p.orientation=orientation;delete p.relative;}
    if(relative)p.relative=relative;
    if(distance){
      p.distance=distance;
      p.reach=distance==='közel'?'eléri':'nem éri el';
    }
  }
}
function gazeUpdate(p,s,to){
  if(shut.test(s)||away.test(s)||open.test(s)){
    p.gaze=shut.test(s)?'csukott szem':open.test(s)?'nyitott szem':'félrenéz';
    delete p.gaze_id;
  }else if(to&&(eyes.test(s)||gaze.test(s)||/\b[a-z]+(?:ra|re) nezek\b/.test(s))){
    p.gaze=eyes.test(s)?'szemébe néz':'felé néz';
    p.gaze_id=to;
  }
}

// Import only changed, controlled values. A carried tracker observation
// cannot overwrite a newer local transition. Save which fields the body
// already shows so the frame description need not list them twice.
function tracker(p,now,old,cast){
  const fields=['posture','relative','facing','distance','hands'];
  const changed=fields.filter(k=>now[k]!==old?.[k]);
  if(!changed.length)return;
  const keys=[];
  if(changed.includes('posture')){
    delete p.posture;
    if(POSTURES.includes(now.posture))p.posture=now.posture;
    keys.push('posture');
  }
  if(changed.includes('hands')){
    for(const side of sides)clearHand(p,side);
    for(const s of clauses(now.hands))handUpdate(p,s,otherId(s,now.id,cast));
    keys.push('left','right','left_surface','right_surface','support');
  }
  for(const key of ['facing','distance','relative']){
    if(!changed.includes(key))continue;
    const s=fold(now[key]),to=otherId(s,now.id,cast);
    const fields=key==='facing'?['orientation']:key==='distance'?['distance','reach']:['relative'];
    remove(p,...fields);
    if(to&&s){
      if(key==='relative'&&RELATIONS.includes(now.relative)){p.to=to;p.relative=now.relative;}
      else position(p,s,to);
    }
    keys.push(...fields);
  }
  const tracked={...p.tracked};
  for(const k of keys){
    if(p[k])tracked[k]=p[k];
    else delete tracked[k];
  }
  if(Object.keys(tracked).length)p.tracked=tracked;
  else delete p.tracked;
}

export function pruneMotion(state,cast=[]){
  const present=id=>cast.some(c=>c.id===id);
  const motion=(state?.motion||[]).filter(m=>present(m.by)&&present(m.to));
  const spatial={};
  for(const {id} of cast){
    const p={...state?.spatial?.[id]};
    if(p.to&&!present(p.to))remove(p,...related);
    if(p.gaze_id&&!present(p.gaze_id))remove(p,'gaze','gaze_id');
    for(const side of sides)if(p[side+'_id']&&!present(p[side+'_id']))clearHand(p,side);
    if(Object.keys(p).some(k=>k!=='tracked'))spatial[id]=p;
  }
  return {motion,spatial};
}

export function updateMotion(previous,{cast=[],playerId,lines=[],actions=[],turnId,state,body,previousBody,corrected,paused}={}){
  const prior=pruneMotion(previous,cast);
  const spatial=prior.spatial;
  for(const {id} of cast){
    const p=spatial[id]??{};
    const now=body?.people?.find(person=>person.id===id);
    const old=previousBody?.people?.find(person=>person.id===id);
    if(now)tracker(p,now,old,cast);
    if(paused)for(const side of sides)if(p[side+'_id'])clearHand(p,side);
    if(Object.keys(p).length)spatial[id]=p;
  }
  const source=corrected&&body?.owner?.text?[{id:playerId,text:body.owner.text}]:lines;
  for(const line of source){
    if(!cast.some(c=>c.id===line.id))continue;
    for(const s of clauses(line.text)){
      const actor=corrected&&named(s,cast).find(c=>fold(c.name).split(/[\s-]+/).includes(s.split(' ')[0]));
      const yours=/\b(?:bal|jobb|mindket) (?:kezed|tenyered)\w*\b.*\b(?:kapaszkodsz|tamaszkodsz|szabad|foglalt)\b/.test(s);
      const id=yours?otherId(s,line.id,cast):actor?.id||line.id;
      if(!id)continue;
      const p=spatial[id]??{};
      const event=actions.find(a=>a.by===id&&a.quote&&s.includes(fold(a.quote)));
      const act=['kéz','ujj'].includes(event?.with)?event:null;
      const to=event?.to||otherId(s,id,cast);
      const oldRelative=p.relative;
      position(p,s,to,corrected);
      if(oldRelative&&oldRelative!==p.relative&&spatial[to]?.to===id)delete spatial[to].relative;
      if(id===playerId&&cast.length===2&&to&&to!==id&&/\b(?:folem|folottem|felettem) (?:hajolsz|terdelsz|maszol|tamaszkodsz)\b/.test(s)){
        p.to=to;
        p.relative='alul';
        const other=spatial[to]??={};
        other.to=id;
        other.relative='felül';
        remove(other,'orientation','distance','reach');
        remove(p,'orientation','distance','reach');
      }
      // Distance is shared. An approach or actual contact invalidates the
      // opposite observation for the same pair only.
      if(to&&id!==to&&(event||far.test(s)||close.test(s))){
        const other=spatial[to];
        if(other?.to===id)remove(other,'distance','reach');
        if(event&&p.to===to&&p.reach==='nem éri el')remove(p,'distance','reach');
      }
      handUpdate(p,s,to,act);
      gazeUpdate(p,s,to);
      if(Object.keys(p).length)spatial[id]=p;
    }
  }
  const motion=stages(prior.motion,{previous,lines,cast,turnId,actions,state,paused,corrected,spatial});
  for(const [id,p] of Object.entries(spatial)){
    for(const side of sides){
      const partner=p[side+'_id'];
      if(partner&&motion.some(m=>m.by===id&&m.to===partner&&m.act===p[side]&&!current(m)))clearHand(p,side);
    }
    if(!Object.keys(p).some(k=>k!=='tracked'))delete spatial[id];
  }
  return {motion,spatial};
}
const manual=/\b(?:(?:meg|vegig|at)?(?:simogat|simit|markol|cirogat|fog|szorit|dorzsol)(?:om|ok|lak|lek)|megerint(?:em|elek)|atkarollak|vegighuzom|megragadom)\b/;
const touch=/\b(?:(?:meg|at)?(?:csokol|puszil|olel)(?:lak|lek|om|em)|(?:be)?hatolok|(?:le)?szop(?:om|lak)|nyal(?:om|lak)|(?:csokot|puszit) adok)\b/;
const postureClaims=[['áll',/\ballva\b/],['ül',/\bulve\b/],['térdel',/\bterdelve\b/],
  ['hanyatt fekszik',/\b(?:hanyatt|haton|hatamon) fekve\b/],['hason fekszik',/\b(?:hason|hasamon) fekve\b/],
  ['oldalt fekszik',/\b(?:oldalt|oldalamon) fekve\b/]];
const turn=/\b(?:megfordulok|megfordulsz|megforditalak|felem fordulsz|felem forditom|feled forditom|eled lepek)\b/;
function blockedHand(me,s,to){
  if(!manual.test(s))return false;
  const use=handSides(s);
  const target=targetOf(s.replace(/\b(?:bal|jobb|mindket) kez\w*/g,''));
  const blocked=side=>occupied(me[side])&&!(to&&me[side+'_id']===to&&target&&target===me[side+'_target']);
  return use.length?use.some(blocked):sides.every(blocked);
}
// Simulate the candidate in a private copy. Transitions affect only later
// clauses and only the named partner. Never manufacture a known obstacle.
export function motionConflict(text,state,{cast=[],playerId,body}={}){
  const {spatial}=pruneMotion(state,cast);
  for(const person of body?.people||[]){
    if(!spatial[person.id]&&cast.some(c=>c.id===person.id)){
      const p={};
      tracker(p,person,null,cast);
      spatial[person.id]=p;
    }
  }
  const me=spatial[playerId]||{};
  const approached=new Set(),turned=new Set();
  for(const s of clauses(text)){
    const to=otherId(s,playerId,cast),partner=spatial[to];
    if(release.test(s))handUpdate(me,s,to);
    if(open.test(s)||shut.test(s))gazeUpdate(me,s,to);
    if(to&&close.test(s))approached.add(to);
    if(to&&(front.test(s)||turn.test(s)))turned.add(to);
    const pose=supportedValue(poseFacts,poseWording(s));
    if(pose)me.posture=pose;
    const claim=supportedValue(postureClaims,s);
    if(claim&&me.posture&&claim!==me.posture)return 'Ehhez előbb testhelyzetet kellene váltani.';
    if(blockedHand(me,s,to))return 'Előbb szabadítsd fel a szükséges kezet.';
    if((eyes.test(s)||gaze.test(s))&&me.gaze==='csukott szem')return 'Előbb ki kellene nyitni a szemet.';
    if(!to)continue;
    const here=me.to===to,there=partner?.to===playerId;
    if(!approached.has(to)&&(manual.test(s)||touch.test(s))&&
      (here&&me.reach==='nem éri el'||there&&partner.reach==='nem éri el'))return 'Előbb közelebb kellene kerülni.';
    if(!turned.has(to)&&(eyes.test(s)||/\bszajon csokol\w*/.test(s))&&
      (here&&me.orientation==='háttal'||there&&partner.orientation==='háttal'))return 'Előbb egymás felé kellene fordulni.';
  }
  return null;
}
function summarize(state,cast,visible=false){
  const name=id=>cast.find(c=>c.id===id)?.name;
  const spatial=[];
  for(const {id} of cast){
    const p=state.spatial[id];
    if(!p)continue;
    const show=k=>p[k]&&(!visible||p[k]!==p.tracked?.[k]);
    const facts=[];
    if(show('posture'))facts.push(p.posture);
    const relation=['relative','orientation','distance',...(!visible?['reach']:[])].filter(show).map(k=>p[k]);
    if(relation.length)facts.push(relation.join(', ')+(p.to?' ('+name(p.to)+')':''));
    for(const side of sides)if(show(side)||show(side+'_surface')){
      const who=name(p[side+'_id']);
      const what=p[side+'_surface']||p[side+'_target'];
      const detail=[who,what].filter(Boolean).join(' · ');
      const action=p[side]==='támasz'?'támaszkodik':p[side];
      facts.push((side==='left'?'bal kéz':'jobb kéz')+' – '+action+(detail?' ('+detail+')':''));
    }
    if(p.gaze)facts.push([name(p.gaze_id),p.gaze].filter(Boolean).join(' '));
    if(facts.length)spatial.push({id,text:facts.join(', ')});
  }
  return spatial;
}
export function motionView(state,cast=[]){
  const clean=pruneMotion(state,cast);
  const motion=clean.motion.map(({by,to,act,target,stage})=>({by,to,act,target,stage,label:labels[stage]}));
  // The camera needs the actual target rather than a name parsed from prose.
  // Return only these present-tense categories, never tracker or line metadata.
  const spatial=summarize(clean,cast).map(row=>{
    const p=clean.spatial[row.id];
    if(p.to){
      row.to=p.to;
      if(['közel','távol'].includes(p.distance))row.distance=p.distance;
      if(['szemben','háttal'].includes(p.orientation))row.orientation=p.orientation;
    }
    if(['szemébe néz','felé néz','félrenéz','csukott szem','nyitott szem'].includes(p.gaze)){
      row.gaze=p.gaze;
      if(p.gaze_id)row.gaze_id=p.gaze_id;
    }
    return row;
  });
  return {motion,spatial};
}
export function motionPrompt(state,cast=[]){
  const {motion,spatial}=motionView(state,cast);
  const name=id=>cast.find(c=>c.id===id).name;
  return [motion.length?'Mozdulatok – '+motion.map(m=>name(m.by)+' → '+name(m.to)+' '+m.act+' '+m.label).join(', '):'',
    ...spatial.map(p=>name(p.id)+' – '+p.text)].filter(Boolean).join('\n');
}
export function motionPicture(state,cast=[]){
  return summarize(pruneMotion(state,cast),cast,true).map(p=>cast.find(c=>c.id===p.id).name+' – '+p.text).join('. ');
}
