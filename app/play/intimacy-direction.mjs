import {createHash} from 'node:crypto';

const CUES={
  opening:[
    ['invitation','A kölcsönös közeledést az mutassa meg, ki kezdeményez és hogyan válaszol a másik.'],
    ['playfulness','Ha a beszélgetésben már van közös humor, abból nőhet ki egy természetes közeledés.'],
    ['hesitation','A már látható tétovaságnak vagy zavarban levésnek hagyj időt. Egy rövid, karakterhű visszajelzés is lehet előrelépés.'],
    ['familiarity','Egy ideillő, bizonyított közös emlék alakíthatja, mennyire ismerősen vagy óvatosan közeledik a szereplő.'],
    ['discretion','A hely jellege és a tényleges magánszféra számíthat annak, mit vállal itt a szereplő. Csak a már ismert körülményekből dolgozz.'],
    ['late','Ha a késői időpont számít a szereplőnek vagy az ismert terveinek, hadd hasson arra, mennyi időt hagynak ennek a pillanatnak.']
  ],
  building:[
    ['rhythm','Időzz el annál, hogyan változik ugyanaz a mozdulat, amikor valaki lassabban kéri, elébe megy vagy tartana egy lélegzetnyi szünetet.'],
    ['initiative','Aki eddig inkább reagált, most jelezheti szóval vagy mozdulattal, mit csinálna a maga módján. A másik válaszának maradjon hely.'],
    ['feedback','Melyik részénél szólt közbe a szereplő, húzódott közelebb vagy igazított a másik kezén? A saját szavaiból vagy mozdulatából derüljön ki, mit szeretne folytatni vagy változtatni.'],
    ['preference','Egy már ismert preferencia legyen felismerhető abban, milyen érintést választ a szereplő, vagy mit kér a másiktól a saját szavaival.'],
    ['discretion','A hely jellege és a tényleges magánszféra számíthat annak, mit vállal itt a szereplő. Csak a már ismert körülményekből dolgozz.']
  ],
  peak:[
    ['adjustment','Aki eljutott a csúcsig, a saját ritmusa szerint reagáljon. A többieknek lehet még egészen más a ritmusuk.'],
    ['breath','Egy ezen a ponton természetes testi jel elég lehet. A hatását a következő mozdulat vagy a csend mutathatja meg.'],
    ['space','Valaki kérhet egy pillanatot vagy több teret, a szereplők megfigyelhető reakciói alapján.']
  ],
  settling:[
    ['breath','A légzés rendeződése vagy a pihegés magában is elvihet egy rövid pillanatot.'],
    ['practical','Egy apró gyakorlati gesztus átvezetheti őket a következő pillanatba, ha a helyzetben tényleg lehetséges.'],
    ['words','Egy rövid, karakterhű mondatból kiderülhet, hogyan maradtak egymással ebben a pillanatban.'],
    ['quiet','A szereplők a saját természetük szerint maradhatnak együtt csöndben, vagy kérhetnek egy kis teret.'],
    ['familiarity','A lecsengés hangját alakíthatja egy releváns, már ismert közös élmény vagy szokás.']
  ]
};
// In a delegated pair the man can show a preference himself. Keep the
// existing cue IDs and rotation so changing control never resets his history.
const DELEGATED_CUES={
  invitation:'Mutasd meg a saját közeledésedet. Palor válaszát hagyd nyitva.',
  rhythm:'A saját ritmusod a mozdulatodon érződjön. Azt mutasd meg, mi változott az előző pillanat óta.',
  initiative:'Vigyél tovább egy már megkezdett mozdulatot a saját elképzelésed szerint. Palor döntése előtt állj meg.',
  feedback:'Igazíts a saját mozdulatodon annak alapján, amit Palor ténylegesen jelzett.',
  preference:'Amit szeretsz, az a saját gesztusodból derüljön ki, a már kialakult helyzeten belül.'
};
const OPEN_ACCESS=new Set(['transit','shop','public','work','leisure']);
const TEXT_SIGNALS={
  playfulness:/vicc|nevet|vigyor|mosoly/iu,
  hesitation:/bizonytalan|tétováz|zavarban|várj|várnék/iu,
  rhythm:/lass|tempó|siet|szünet/iu
};
const tie=(seed,id)=>createHash('sha256').update(`${seed}:${id}`).digest().readUInt32BE(0);

export function chooseIntimacyDirection({plan,scene,seed,placeKind,late=false,playerText='',recentLines=[],lastEncounter=[],hasRecall=false,addressed=false,intention,delegated=false}){
  if(!plan||plan.pace==='stop'||plan.pace==='slower')return null;
  const phase=plan.state?.phase||'opening';
  if(phase==='closed')return null;
  if(plan.cast.length===2&&plan.cast.some(p=>['resting','settled','left'].includes(scene?.individual?.[p.id]?.phase||plan.state?.individual?.[p.id]?.phase)))return null;
  if(scene?.requests?.some(r=>r.to!==plan.playerId&&['open','accepted'].includes(r.status)))return null;
  const pending=scene?.reactions?.findLast(r=>r.to!==plan.playerId&&r.status==='pending'&&
    plan.cast.some(c=>c.id===r.to)&&plan.cast.some(c=>c.id===r.by));
  if(pending){
    // Keep the arc's cue history, while dedicating this beat to the person
    // addressed. An unrecognized response may already have happened.
    const fresh=pending.age===0;
    const cue=fresh?'Először a címzett saját szavaival vagy apró mozdulatával reagáljon az iménti tettre.':
      'Ha a címzett még nem reagált az előző mozdulatra, hagyj neki időt rá. A már adott választ ne ismételd meg.';
    return {id:fresh?'reaction':'reaction_followup',recipientId:pending.to,
      prompt:'Figyelmi irány: '+cue+(plan.slow?' Tartsd a kért lassabb tempót.':'')};
  }
  if(plan.slow)return {id:'slower_rhythm',prompt:'Tartsd a kért lassabb tempót, és figyelj a válaszára.'};
  const leading=delegated&&plan.cast.length===2;
  if(leading&&scene?.requests?.some(r=>r.to===plan.playerId&&r.status==='open'))return null;
  const preferences=plan.cast.some(person=>person.id!==plan.playerId&&person.preferences?.length);
  const exchange=[...recentLines,playerText].join('\n');
  const eligibility={initiative:!scene?.leader_id,familiarity:hasRecall,discretion:OPEN_ACCESS.has(placeKind),preference:preferences,late,
    playfulness:TEXT_SIGNALS.playfulness.test(exchange),hesitation:TEXT_SIGNALS.hesitation.test(exchange)};
  const recent=plan.state?.directions||[];
  // An invitation to take control or change roles is redundant while
  // entrusted with the next step. Delegation never answers a proposal.
  if(!leading&&intention&&!(intention.kind==='lead'&&scene?.leader_id===intention.actorId)&&plan.cast.length===2&&intention.targetId===plan.playerId&&intention.actorId!==plan.playerId&&
     plan.cast.some(p=>p.id===intention.actorId)&&!['declined','stopped'].includes(intention.state)&&
     ['opening','building'].includes(phase)&&!playerText.includes('?')&&!isIntimacyStop(playerText)){
    const hint={
      intimacy:intention.state==='accepted'?'A saját vágyadat már kimondtad. A mostani válaszához igazodva kérj egy konkrét következő lépést, a saját ízléseddel és tempóddal. Várd meg a válaszát.':null,
      lead:'A saját szavaiddal kérdezd meg, átveheted-e a kezdeményezést. Várd meg a válaszát. Az irányítás átadása önmagában nem változtat a szerepeken.',
      closeness:'Mondd el, milyen közelségre vágysz most vele. Várd meg, mit szeretne ő.',
      challenge:'Az eddigi játékotokból indulj ki. Kérdezd meg, volna-e kedve most szerepet cserélni, és várd meg a válaszát.'
    }[intention.kind];
    const id='own_'+intention.kind;
    if(hint&&!recent.includes(id)&&!lastEncounter.includes(id))return {id,prompt:hint,actorId:intention.actorId,targetId:intention.targetId};
  }
  const ranked=CUES[phase].filter(([id])=>eligibility[id]!==false).map(([id,hint])=>{
    const used=recent.lastIndexOf(id);
    const novelty=used===-1?8:recent.length-1-used;
    const relevance=TEXT_SIGNALS[id]?.test(playerText)?3:eligibility[id]===true?2:0;
    return {id,hint,score:novelty+relevance-(lastEncounter.includes(id)?3:0),tie:tie(seed,id)};
  }).sort((a,b)=>b.score-a.score||a.tie-b.tie);
  const cue=ranked[0];
  const npcs=plan.cast.filter(person=>person.id!==plan.playerId);
  const others=npcs.length>1&&!addressed&&phase!=='opening'&&phase!=='peak';
  const shift=others?' Ha van érdemi saját reakciója, most az eddig kevesebbet megszólaló jelenlévő is kaphat teret.':'';
  const hint=leading&&DELEGATED_CUES[cue.id]||cue.hint;
  return {id:cue.id,prompt:`Figyelmi irány: ${hint}${shift} Hétköznapi beszélgetésből emiatt ne kezdeményezz együttlétet.`};
}

export function localIntimacyStop(){return {reply:'*Megállok.*',beat:'talk'};}
// Match a direct command at the start, not a quotation, "ne állj meg",
// "elég jól" or an instruction to stand somewhere ("állj mellém").
export function isIntimacyStop(text){
  const input=String(text||'').trim().replace(/\s+/gu,' ');
  // A narrated movement may come before the spoken stop. Keep the original
  // command form available too, including a stop enclosed in asterisks.
  const afterGesture=input.replace(/^(?:\*[^*]+\*\s*)+/u,'');
  if(afterGesture!==input&&afterGesture&&isIntimacyStop(afterGesture))return true;
  const command=input.replace(/^\*+\s*/u,'');
  if(/^(?:(?:kérlek|most(?: már)?|várj)[,!. ]+)*(?:állj(?:atok)? meg|álljunk meg|hagyd abba|hagyjuk abba)(?:,? kérlek)? (?:egy (?:kicsit|pillanatra|percre)|kicsit)(?:,? kérlek)?(?=[.!*,?…]|$)/iu.test(command))return true;
  return /^(?:(?:kérlek|most(?: már)?|várj|elég)[,!. ]+)*(?:állj(?:atok)?(?: meg)?|álljunk meg(?: itt)?|stop|hagyjuk abba|hagyd abba|hagyjátok abba|fejezzük be|nem akarom folytatni|ne folytasd|ne folytassátok|elég(?: volt)?)(?: (?:most|kérlek|azonnal)){0,2}(?:[.!*,?…]|$)/iu.test(command);
}

export function rememberIntimacyDirection(phase,previous,direction){
  if(phase==='closed'||!direction)return previous?.directions;
  const recent=previous?.directions||[];
  return [...recent.filter(id=>id!==direction.id),direction.id].slice(-6);
}
