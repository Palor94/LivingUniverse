// Body-position tracker (owner 2026-11-30): "build an efficient position tracker". In the Pákozdi
// scene an old "felette térdelek" stayed the only known pose after Palor had narrated being laid on
// his back, so the partner replied "alattad" and the suggestions swapped who was inside whom.
//
// Efficient: no extra model call. In a hot scene the Palor-side suggestion call (already running
// after each reply) first fills "body" – the current state – and only then writes the choices.
// Grounded: every person entry and every act must quote the scene lines word for word, names must
// be people in the scene, and postures, relations and acts come from fixed lists; anything else is
// dropped and the previous state stays. One state for everything: the partner's next reply, the
// suggestions and the snapshot description all read it. The owner can correct it in the
// "Testhelyzet" panel; that correction is the authority until the next grounded update.
// The state lives in play_conversations.memo_json.body; it is scene state, never canon or profile.
import {clip} from '../world-common.mjs';

export const POSTURES=['hanyatt fekszik','hason fekszik','oldalt fekszik','térdel','négykézláb','ül','guggol','áll','előrehajol'];
export const RELATIONS=['felül','alul','mögötte','előtte','mellette','szemben'];
export const ACTS=['behatol','szop','nyal','csókol','simogat','markol','dörzsöl','maszturbál'];
export const PARTS=['pénisz','ujj','kéz','nyelv','száj','test','szexjáték'];

const text=(value,max)=>typeof value==='string'?clip(value.replace(/[\u0000-\u001f\u007f]/gu,' ').replace(/<[^>]{1,200}>/gu,'').replace(/\s+/gu,' ').trim(),max):'';
const fold=value=>String(value||'').toLocaleLowerCase('hu').replace(/\s+/gu,' ').trim();
// Owner 2026-12-01: the tracker recorded nothing in the Pákozdi scene. Near-miss words from the
// model ("hanyatt", "felette", "dug") map onto the fixed lists instead of throwing the entry away.
const ascii=value=>fold(value).normalize('NFD').replace(/\p{M}/gu,'');
const POSTURE_ALIASES=[[/hanyatt|haton|hatan|hatara/,'hanyatt fekszik'],[/hason|hasra|hasan/,'hason fekszik'],[/oldalt|oldalra|oldalan/,'oldalt fekszik'],
  [/negykezlab|kutyapoz/,'négykézláb'],[/terdel|terdre/,'térdel'],[/guggol/,'guggol'],[/elorehajol|elore hajol|athajol/,'előrehajol'],
  [/(?:^|\s)(?:ul|ulve|leul|felulok|raul|lovagol)/,'ül'],[/(?:^|\s)(?:all|allva|feláll|felall)/,'áll']];
const RELATION_ALIASES=[[/felett|folott|rajta|tetej/,'felül'],[/alatt|alul/,'alul'],[/mogott|hatulrol/,'mögötte'],[/elott/,'előtte'],[/mellett/,'mellette'],[/szemben|szemkozt/,'szemben']];
const ACT_ALIASES=[[/hatol|penetr|(?:^|\s)dug|basz|kefel|benne/,'behatol'],[/szop|oral/,'szop'],[/nyal/,'nyal'],[/csok/,'csókol'],[/simog|cirog/,'simogat'],[/markol|szorit/,'markol'],[/dorzsol/,'dörzsöl'],[/maszturb|kiver/,'maszturbál']];
const PART_ALIASES=[[/penisz|fark|fasz|dako/,'pénisz'],[/ujj/,'ujj'],[/(?:^|\s)kez/,'kéz'],[/nyelv/,'nyelv'],[/szaj/,'száj'],[/jatek|dildo|vibr/,'szexjáték'],[/(?:^|\s)test/,'test']];
const ALIASES=new Map([[POSTURES,POSTURE_ALIASES],[RELATIONS,RELATION_ALIASES],[ACTS,ACT_ALIASES],[PARTS,PART_ALIASES]]);
const pick=(value,list)=>{const v=fold(value);const exact=list.find(item=>item===v);if(exact||!v)return exact||'';const a=ascii(v);return ALIASES.get(list)?.find(([re])=>re.test(a))?.[1]||'';};

// A cast member by name: the full name, or a name part no one else here shares.
function person(cast,name){
  const n=fold(name);if(!n)return null;
  const exact=cast.filter(c=>fold(c.name)===n);if(exact.length)return exact.length===1?exact[0]:null;
  const parts=c=>fold(c.name).split(/[\s-]+/u).filter(w=>w.length>=2);
  const hits=cast.filter(c=>parts(c).includes(n));
  return hits.length===1?hits[0]:null;
}
// The quote must appear word for word (spacing and case aside) in the evidence.
const grounded=(quote,evidence)=>{const q=fold(quote);return q.length>=4&&evidence.some(e=>fold(e).includes(q));};

// A literal quote can still be an invitation. Inspect its enclosing
// sentence too, because a model often quotes just the word "hasra".
const proposedPose=/\?|\b(?:ha|hogyha|majd|talan|mintha|volna|kellene|szeretne\w*|(?:meg|at|vissza)?fordul(?:j\w*|nal|nek)|(?:le|fel)?(?:fekudj\w*|fekudnel|terdelj\w*|ulj\w*|allj\w*)|ne|nem)\b/;
function groundedPose(quote,evidence){
  if(!grounded(quote,evidence)||proposedPose.test(ascii(quote))||!/[a-z]/.test(poseWording(ascii(quote))))return false;
  const q=fold(quote).replace(/^[* ]+|[*.! ]+$/g,'');
  return evidence.some(line=>fold(line).split(/[*.!\n]+|(?<=\?)/u)
    .some(sentence=>sentence.includes(q)&&!proposedPose.test(ascii(sentence))));
}

// The body tracker, scene preview and choice checks all parse folded
// Hungarian. Readiness is an idiom, not a transition to standing.
export const poseWording=s=>s.replace(/\b(?:keszen(?: is| mar)?|rendelkezesedre) allok\b/g,'');
export const lyingPostures=[
  ['hanyatt fekszik',/\b(?:hanyatt|haton|hatamon|hatamra) (?:fekszem|fekszek|dolok|(?:at|vissza)?fordulok|gurulok|maradok)\b/],
  ['hason fekszik',/\b(?:hason|hasamon|hasamra|hasra) (?:fekszem|fekszek|(?:at|vissza)?fordulok|gurulok|maradok)\b/],
  ['oldalt fekszik',/\b(?:oldalt|oldalamon|oldalamra|oldalra) (?:fekszem|fekszek|(?:at|vissza)?fordulok|gurulok|maradok)\b/]
];

// prev: the saved state or null. proposal: the model's "body". cast: [{id,name}] of everyone in the
// scene. evidence: the line texts the update may quote (recent lines, the owner's correction).
// Returns the new state, or prev when nothing grounded came back.
// Owner 2026-12-07: "a pozíciók leírását kell jobban javítani, hogy ne ragadjanak be". In the Márkó scene
// a doggy position stayed after a new act, and so did the other man's old posture: a changed act now clears
// the position name and every posture this update does not state again; contact ending clears the name too.
const actKey=a=>a.by+'>'+a.act+'>'+a.to;
const sameActs=(a=[],b=[])=>a.length===b.length&&a.every(x=>b.some(y=>actKey(x)===actKey(y)));
export function commitBody(prev,proposal,{cast=[],evidence=[],at=null}={}){
  if(!proposal||typeof proposal!=='object'||Array.isArray(proposal))return prev||null;
  const previous=(prev?.acts||[]).filter(a=>cast.some(c=>c.id===a.by)&&cast.some(c=>c.id===a.to));
  let acts=previous,changed=false;
  if(Array.isArray(proposal.acts)){
    const valid=[];
    for(const entry of proposal.acts.slice(0,6)){
      const by=person(cast,entry?.by),to=person(cast,entry?.to),act=pick(entry?.act,ACTS);
      if(!by||!to||!act||(by.id===to.id&&act!=='maszturbál')||!grounded(entry?.quote,evidence))continue;
      if(!valid.some(a=>a.by===by.id&&a.to===to.id&&a.act===act))valid.push({by:by.id,by_name:by.name,act,with:pick(entry.with,PARTS),to:to.id,to_name:to.name,target:text(entry.target,40)});
    }
    // An explicit empty list means no contact now; a list of only ungrounded acts changes nothing.
    if(valid.length||!proposal.acts.length){acts=valid;changed=true;}
  }
  const moved=!sameActs(acts,previous),newAct=moved&&acts.length>0;
  // A new act means the bodies moved: earlier postures stay only if this update states them again.
  const differs=(a,list)=>!list.some(b=>actKey(a)===actKey(b));
  const involved=new Set([...previous.filter(a=>differs(a,acts)),...acts.filter(a=>differs(a,previous))].flatMap(a=>[a.by,a.to]));
  const known=new Map((prev?.people||[]).filter(p=>cast.some(c=>c.id===p.id)&&(!newAct||!involved.has(p.id))).map(p=>[p.id,p]));
  let shifted=false;const changes=[];
  for(const entry of (Array.isArray(proposal.people)?proposal.people:[]).slice(0,cast.length)){
    const who=person(cast,entry?.name);if(!who||!grounded(entry?.quote,evidence))continue;
    const old=known.get(who.id),posture=pick(entry.posture,POSTURES);
    if(entry.posture&&!posture)continue;
    const spatial=!!(posture&&old?.posture!==posture)||['relative','where','facing','distance'].some(k=>entry[k]!=null&&entry[k]!==old?.[k]);
    if(!posture&&!['where','relative','legs','hands','facing','distance','condition'].some(k=>typeof entry[k]==='string'))continue;
    const base=posture&&old?.posture!==posture?{}:old||{};
    const p={id:who.id,name:who.name,posture:posture||old?.posture||'',relative:entry.relative==null?base.relative||'':pick(entry.relative,RELATIONS)};
    for(const k of ['where','legs','hands','facing','distance','condition'])p[k]=text(entry[k]??base[k],k==='where'?40:80);
    if(entry.condition==null)p.condition=old?.condition||'';
    shifted||=spatial;
    changes.push({id:who.id,quote:text(entry.quote,180)});
    known.set(who.id,p);
    changed=true;
  }
  if(!changed)return prev||null;
  // A relation is shared. A move by one man can invalidate the other
  // man's old "above/below" even when his own posture is unchanged.
  if(shifted&&cast.length===2)for(const [id,p] of known){
    if(!changes.some(x=>x.id===id))known.set(id,{...p,relative:'',distance:'',facing:''});
  }
  if(prev?.owner?.text&&!changes.length&&!acts.length&&!proposal.end_quote)return prev;
  const keepTemplate=prev?.template&&!moved&&!shifted&&(!proposal.position||proposal.position===prev.position);
  const position=keepTemplate?prev.position:typeof proposal.position==='string'?text(proposal.position,40):moved||shifted?'':prev?.position||'';
  inferPenetration(known,acts,new Set(changes.map(c=>c.id)));
  return {v:1,position,...(keepTemplate?{template:prev.template,...(Number.isFinite(prev.phase)?{phase:prev.phase}:{})}:{}),changes,people:[...known.values()],acts,updated_at:at,owner:null};
}

// Owner 2026-12-07: "attól hogy nem betűzöm ki, hogy az idősebb feláll és a hátam mögé térdel, az még
// következtethető". A penis act fixes where the penetrating man must be: someone on all fours is not
// taken from a bench. When his tracked posture cannot go with the act and the receiver's posture, the
// stale posture gives way to the one the act implies (marked inferred). A posture stated in this very
// update is never overridden, and a compatible one is left alone.
const PENETRATION_FIT={
  'négykézláb':{fits:['térdel','áll','guggol'],posture:'térdel',relative:'mögötte'},
  'előrehajol':{fits:['áll','térdel'],posture:'áll',relative:'mögötte'},
  'hason fekszik':{fits:['térdel','hason fekszik','guggol'],posture:'térdel',relative:'mögötte'},
  'hanyatt fekszik':{fits:['térdel','áll','hason fekszik'],posture:'térdel',relative:'szemben'},
  'oldalt fekszik':{fits:['oldalt fekszik','térdel'],posture:'oldalt fekszik',relative:'mögötte'},
  'ül':{fits:['ül','hanyatt fekszik'],posture:'ül',relative:'alul'}
};
function inferPenetration(known,acts,stated){
  for(const a of acts){
    if(a.act!=='behatol'||(a.with&&a.with!=='pénisz'))continue;
    const giver=known.get(a.by),receiver=known.get(a.to),fit=PENETRATION_FIT[receiver?.posture];
    if(!fit||stated.has(a.by)||(giver?.posture&&fit.fits.includes(giver.posture)))continue;
    known.set(a.by,{id:a.by,name:a.by_name,...(giver||{}),posture:fit.posture,relative:fit.relative,where:receiver.where||giver?.where||'',legs:'',hands:giver?.hands||'',facing:'',distance:'',condition:giver?.condition||'',inferred:true});
  }
}
// The sex is over (an "after" line, or the scene winds down): no act and no position name stays, and the
// postures of the act go too; this turn's narration may state new ones.
export function settleBody(prev,at){
  if(!prev||!(prev.acts?.length||prev.position||prev.owner?.text||prev.role_correction))return prev||null;
  return {v:1,position:'',people:[],acts:[],updated_at:at,owner:null};
}

// Owner 2026-12-01: narrated facts in the newest lines are proposals too (no extra call). Only
// first-person statements of the speaker and indicative facts about "you" in a one-to-one scene;
// requests ("dugj meg"), questions and plans are not facts. commitBody grounds them like the model's.
const SELF_POSTURE=/fekszem|fekszek|terdelek|ulok|ultem|allok|alltam|guggolok|hajolok|lovagolok|dolok/;
// Pulling out or getting off ends the contact ("Lehúzom magam Márkó farkáról", "kihúzom magam belőled").
const ACT_END=/(?:le|ki)huzom magam|kihuzom (?:a farkam|a faszom)|kijovok belole|leszallok rolad|lemaszok rolad|(?:le|ki)huzod magad|kihuzod (?:a farkad|a faszod)|kijossz belolem|leszallsz rolam/;
const DOUBT=/\?|(?:^|\s)(?:nem|ne|majd|ha|talan|akarom|szeretnem|fogom|fogok|mintha|kerlek)(?:\s|$)/;
const SELF_RELATION=[[/alattad|alad/,'alul'],[/feletted|folotted|rajtad|rad ulok|raulok/,'felül'],[/mogotted|moged|hatulrol/,'mögötte'],[/elotted/,'előtte'],[/melletted|melled/,'mellette']];
const ACT_FACTS=[
  [/hatolok|beled (?:nyom|tol|csusz|hatol)|nyomom (?:magam|a farkam) beled|benned (?:vagyok|mozgok)|baszlak|duglak|kefellek/,'self','behatol','pénisz'],
  [/bennem vagy|bennem mozogsz|(?:farkad|faszod) (?:mar )?(?:melyen )?bennem|melyebben vagy bennem/,'other','behatol','pénisz'],
  [/(?:le)?szopom|szopogatom/,'self','szop','száj'],[/(?:le)?szopsz|szopod a farkam/,'other','szop','száj'],
  [/nyalom|nyalogatom/,'self','nyal','nyelv'],[/simogatom|simogatlak/,'self','simogat','kéz'],[/markolom|szoritom/,'self','markol','kéz']];
export function narratedBody(texts,cast){
  if(cast.length!==2)return null;
  const people=[],acts=[];let ended=false;
  for(const {speaker,text} of texts){
    const self=cast.find(c=>c.id===speaker),other=cast.find(c=>c.id!==speaker);if(!self||!other)continue;
    // Each piece keeps its closing mark, so a question ("Máris lehúzod magad rólam?") stays a question.
    for(const raw of String(text||'').match(/[^*.!?;,\n]+[*.!?;,\n]?/gu)||[]){
      const quote=raw.replace(/[*.!?;,\n]$/u,'').trim(),q=ascii(raw);if(quote.length<4||DOUBT.test(q))continue;
      if(ACT_END.test(q)){ended=true;acts.length=0;continue;}
      const pose=poseWording(q);
      const posture=lyingPostures.find(([,re])=>re.test(pose))?.[0]||
        (SELF_POSTURE.test(pose)&&POSTURE_ALIASES.find(([re])=>re.test(pose))?.[1]);
      if(posture&&groundedPose(quote,[text])){
        const i=people.findIndex(p=>p.name===self.name);
        if(i>=0)people.splice(i,1);
        const relative=SELF_RELATION.find(([re])=>re.test(q))?.[1];
        people.push({name:self.name,posture,...(relative?{relative}:{}),quote});
      }
      for(const [re,who,act,part] of ACT_FACTS)if(re.test(q)){const by=who==='self'?self:other,to=who==='self'?other:self;
        if(!acts.some(a=>a.act===act&&a.by===by.name))acts.push({by:by.name,to:to.name,act,with:part,quote});}
    }
  }
  if(!people.length&&!acts.length&&!ended)return null;
  // After an ending only the acts named later in the same lines count; none means no contact now.
  return {people,...(acts.length||ended?{acts}:{})};
}

// The owner's correction from the panel: the authority until the next grounded update.
export function correctBody(prev,correction,at){
  const value=text(correction,400);if(value.length<3)throw Object.assign(Error('Írd le röviden, mi a helyes testhelyzet.'),{status:400});
  const next={...(prev||{v:1,position:'',people:[],acts:[]}),owner:{text:value,at}};
  delete next.role_correction;
  return next;
}

const actLine=a=>`${a.by_name} → ${a.to_name}: ${a.act}${a.with||a.target?' ('+[a.with,a.target].filter(Boolean).join(' → ')+')':''}`;
// Readable Hungarian lines of a state.
export function bodyLines(state){
  if(!state)return [];
  return [
    state.position?'Póz: '+state.position:'',
    ...(state.people||[]).map(p=>`${p.name}: ${p.posture}${p.where?' ('+p.where+')':''}${p.relative?', '+p.relative:''}${p.legs?'; láb: '+p.legs:''}${p.hands?'; kéz: '+p.hands:''}${[p.facing,p.distance,p.condition].filter(Boolean).map(x=>', '+x).join('')}${p.inferred?' (az aktusból következik)':''}`),
    ...(state.acts||[]).map(actLine)
  ].filter(Boolean);
}
const ownerLine=state=>state?.owner?.text?'A JÁTÉKOS JAVÍTÁSA (ez az érvényes; ami ennek ellentmond, elavult): '+state.owner.text:'';

// For the partner's reply: the one known position, below Palor's own narration of this turn.
export function bodyPrompt(state){
  const lines=bodyLines(state),owner=ownerLine(state);
  if(!lines.length&&!owner)return '';
  return ['TESTHELYZET MOST (a jelenetkövető szerint; ha Palor mostani narrációja mást ír le, az az érvényes, és onnan folytasd; ki van felül, ki kibe hatol, az ehhez igazodjon):',...lines,owner].filter(Boolean).join('\n');
}

// For the Palor-side call in a hot scene: the state so far, and how to fill "body" first.
export function bodyTrackInput(state){
  const lines=bodyLines(state),owner=ownerLine(state);
  return ['TESTHELYZET EDDIG:',...(lines.length?lines:['(még nincs rögzítve)']),owner].filter(Boolean).join('\n');
}
export const BODY_TRACK_RULE=`TESTHELYZET-KÖVETÉS: mielőtt a javaslatokat írod, töltsd ki a "body" mezőt. Csak az új körből idézz. Személyenként opcionális a facing (merre néz), distance (kihez milyen közel van), condition (kimondott fáradtság, pihenés). A where tartalmazza a bútort is. Hiányzó részletet hagyj ki, megszűnt részlethez üres szöveget adj. A ruházatot külön követjük. Ha megszűnt az érintkezés, idézd a lezárást az end_quote mezőben. Az acts csak változáskor kell, ilyenkor az összes még tartó érintkezést sorold fel.  A mező a jelenet MOSTANI állapotával az utolsó sorok után: indulj a TESTHELYZET EDDIG részből (a játékos javítása az érvényes kiindulás), és vedd át, amit az utolsó sorok megváltoztattak; Palor narrációja megtörtént tény, akkor is, ha a másik tettét írja le. "people": minden jelenlévőre {"name":"…","posture":"${POSTURES.join('|')}","relative":"${RELATIONS.join('|')}|" (a másikhoz képest),"where":"min fekszik, ül vagy támaszkodik","legs":"…","hands":"…","quote":"szó szerinti részlet a sorokból, ami ezt igazolja"}. "acts": a most zajló testi érintkezések {"by":"név","act":"${ACTS.join('|')}","with":"${PARTS.join('|')}","to":"név","target":"testrész","quote":"szó szerinti részlet"}; ki kibe hatol, ki kit szop vagy markol; üres lista, ha most nincs érintkezés. "position": a póz neve, ha van (misszionárius, lovaglás, kutyapóz, kanál, 69, állva…), különben "". Ha egy testhelyzet nincs kimondva, de a cselekvésből egyértelműen következik (aki hátulról hatol be, az a másik mögött térdel vagy áll; aki felállt vagy odalépett, már nem ül), add meg, és azt a mondatot idézd, amiből következik. Semmit ne találj ki: ami nem derül ki, maradjon üres; idézet nélküli adatot a program eldob. A "choices" ezzel az állapottal összhangban, Palor saját szerepéből szóljanak. `;

export const EVERYDAY_BODY_RULE='Ha változik a látható testhelyzet, add meg a JSON body.people listájában: name, posture, where, facing, distance, hands, condition és quote (pontos idézet az új körből). Csak megtörtént, ismert részleteket adj meg.';
export const SCENE_BODY_RULE=BODY_TRACK_RULE.split('A "choices"')[0];
export function turnBody(prev,proposal,{cast,lines,at,ended=false}){
  if(ended){
    const settled=settleBody(prev,at);
    const current=turnBody(settled,{people:proposal?.people,position:''},{cast,lines,at});
    return current?{...current,acts:[],position:'',owner:null}:null;
  }
  const evidence=lines.map(l=>l.text);
  const told=narratedBody(lines,cast);
  const update={...proposal};
  if(!Array.isArray(update.acts))delete update.acts;
  // An empty model default is not evidence that contact ended.
  if(update.acts?.length===0&&!grounded(update.end_quote,evidence))delete update.acts;
  const separated=lines.some(l=>String(l.text).split(/[*.!\n]/u).some(part=>!DOUBT.test(ascii(part))&&/^(?:eltavolodom toled|ellepek toled|elhuzodom toled|szetvalunk|elengedjuk egymast|megszakitom az erintkezest)$/.test(ascii(part))));
  if(separated&&cast.length===2){
    prev={v:1,position:'',people:[],acts:[],updated_at:at,owner:null};
    update.position='';
    if(!told?.acts?.length)update.acts=[];
  }
  if(told?.acts?.length===0){update.acts=[];update.end_quote='narrated';update.position='';}
  else if(told?.acts&&!update.acts?.some(a=>grounded(a?.quote,evidence))){
    update.acts=told.acts.map(a=>{
      const prior=prev?.acts?.find(x=>x.by===person(cast,a.by)?.id&&x.to===person(cast,a.to)?.id&&x.act===a.act);
      return {...a,target:prior?.target||''};
    });
  }
  const people=[];
  if(Array.isArray(update.people))for(const p of update.people.slice(0,cast.length)){
    if(!grounded(p?.quote,evidence))continue;
    if((p.posture||p.relative)&&!groundedPose(p.quote,evidence)){delete update.position;continue;}
    people.push({...p});
  }
  for(const p of told?.people||[]){
    const other=people.find(x=>person(cast,x.name)?.id===person(cast,p.name)?.id);
    if(!other)people.push(p);
    else if(pick(other.posture,POSTURES)!==p.posture){Object.assign(other,p);delete update.position;}
  }
  return commitBody(prev,{...update,people},{cast,evidence,at});
}

export function bodyView(state){
  if(!state)return null;
  return {...(Number.isFinite(state.phase)?{phase:state.phase}:{}),changes:(state.changes||[]).map(c=>c.quote),position:state.position||'',people:(state.people||[]).map(({id,name,posture,relative,where,legs,hands,facing,distance,condition})=>({id,name,posture,relative,where,legs,hands,facing,distance,condition})),
    acts:(state.acts||[]).map(actLine),role_acts:state.owner?.text?[]:(state.acts||[]).map(({by,to,act})=>({by,to,act})),owner:state.owner?.text||'',updated_at:state.updated_at||state.owner?.at||null};
}

// The intimacy continuity keeps its own narrated poses; with a tracked state they only confuse
// ("felette térdelek" from much earlier), so the prompt copy leaves them out.
export function withoutContinuityPoses(plan){
  const continuity=plan?.state?.continuity;if(!continuity?.poses?.length)return plan;
  return {...plan,state:{...plan.state,continuity:{...continuity,poses:[]}}};
}
