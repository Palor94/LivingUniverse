import {ACTS,poseWording} from './body-tracker.mjs';

// Keep current contacts separate from recent performed actions. A choice, a
// request and an unchanged tracker snapshot must never become a new event.
const fold=s=>String(s||'').toLocaleLowerCase('hu').normalize('NFD').replace(/\p{M}/gu,'').replace(/\s+/g,' ').trim();
const known=(a,cast)=>cast.some(c=>c.id===a.by)&&cast.some(c=>c.id===a.to);
const same=(a,b)=>a.by===b.by&&a.to===b.to&&a.act===b.act;
const oral=a=>['csókol','szop','nyal'].includes(a.act);
const direct=a=>a.act==='behatol'&&(!a.with||a.with==='pénisz')&&!/szaj|oral/.test(fold(a.target));
const parts=[
  ['nyak',/\bnyak\w*/],['tarkó',/\btarko\w*/],['váll',/\bvall\w*/],['arc',/\barc\w*/],
  ['száj',/\b(?:ajak|ajk|szaj)\w*/],['mellkas',/\bmell(?:kas|em|ed|et|bimbo|en)\w*/],
  ['hát',/\bhat(?:at|ad\w*|am\w*|a|an|anak|ba|on|ara)?\b/],['derék',/\bdere[kc]\w*/],
  ['csípő',/\bcsipo\w*/],['comb',/\bcomb\w*/],['fenék',/\b(?:fenek|segg|popsi)\w*/],
  ['pénisz',/\b(?:penisz|fark|fasz)\w*/],['kéz',/\b(?:kez(?:e\w*|fej\w*|zel|be|ben)?|csuklo\w*)\b/],
  ['kar',/\bkar(?:om\w*|od\w*|jat|ja|jatok|t|ba|ban|on)?\b/],['haj',/\bhaj(?:ad|am|at|ba|a)\w*/]
];
export function targetOf(text){
  const s=fold(text);
  return parts.find(([,re])=>re.test(s))?.[0]||'';
}
const normalizeTarget=s=>targetOf(s)||String(s||'').slice(0,40);
// The verb can agree with the speaker, the addressee, or a possessed
// subject. In the last case require both the owner and the direction.
function entry(person,subject,into,otherForms){
  const directed=verb=>'(?:(?:'+verb+') '+into+'|'+into+' (?:'+verb+'))';
  const possessed='(?:'+subject+') (?:\\w+ ){0,6}'+directed('csuszik|nyomul|melyed|hatol');
  return new RegExp('\\b(?:'+[directed(person),possessed,otherForms.source].join('|')+')\\b');
}
const speakerEntry=entry('nyomulok|melyedek|(?:bele)?csusz(?:ok|om)|(?:tolom|nyomom) magam','farkam|faszom|peniszem','beled',
  /(?:be)?hatolok|beled (?:nyomom|tolom)|(?:bele)?(?:nyomom|tolom) beled (?:a )?(?:farkam|faszom|peniszem)(?:at|et)?|(?:mozgok|vagyok) benned|benned (?:vagyok|mozgok)|(?:meg)?(?:duglak|baszlak|kefellek)/);
const partnerEntry=entry('nyomulsz|melyedsz|(?:bele)?csuszol|(?:tolod|nyomod) magad','farkad|faszod|peniszed','belem',
  /(?:be)?hatolsz|belem (?:nyomod|tolod)|(?:mozogsz|vagy) bennem|bennem (?:vagy|mozogsz)|magamba (?:fogadtalak|fogadlak)|(?:farkad|faszod) (?:mar |melyen )*bennem|(?:meg)?(?:dugsz|baszol|kefelsz)/);
// An exact quote proves the words were used, not the tracker's label.
const preparation=/\b(?:nyilas|bejarat|fenek|segg|lyuk)\w*(?:hoz|hez|nel|nal|nak|nek|ra|re)\b|\b(?:odailleszt|igazit|keszul|hozzaer|erint|simul)\w*/;
const projected=/\b(?:mindjart|nemsokara|hamarosan|majdnem|fogunk|fog(?:ja|lak)? (?:\w+ )?\w+ni|\w+ni fog(?:ja|lak)?|mielott|lehet|lenne|volna)\b/;
// Indicative forms only. The speaker can also describe what "you" do to him.
// The third-person column requires an unambiguous named actor.
const forms=[
  ['csókol','száj',/\b(?:meg|vegig|ra)?(?:csokol(?:lak|om|ok|talak)|puszil(?:lak|om))\b|\b(?:csokot|puszit) (?:adok|lehelek|nyomok)\b/,/\b(?:meg)?(?:csokolsz|puszilsz)\b/,/\b(?:meg)?(?:csokolja|csokol|puszilja)\b/],
  ['simogat','kéz',/\b(?:meg|vegig|at)?(?:simogat|simit|cirogat)(?:lak|om|ok)\b|\bvegighuzom (?:a )?(?:kezem|ujjaim)\w*/,/\b(?:meg|vegig)?(?:simogatsz|simogatod|cirogatsz)\b/,/\b(?:meg|vegig)?(?:simogatja|simogat|cirogatja)\b/],
  ['ölel','test',/\b(?:at|meg)?olel(?:lek|em|ek)\b|\bmagamhoz (?:olellek|huzlak)\b/,/\b(?:at|meg)?olelsz\b/,/\b(?:at|meg)?oleli?\b/],
  ['markol','kéz',/\b(?:meg|at|ra)?(?:markol|szorit|fog)(?:lak|om|ok)\b/,/\b(?:meg)?(?:markolsz|markolod|fogod|szoritod)\b/,/\b(?:meg)?(?:markolja|fogja|szoritja)\b/],
  ['dörzsöl','kéz',/\b(?:meg)?dorzsol(?:om|lek|ok)\b/,/\bdorzsolsz\b/,/\bdorzsoli\b/],
  ['szop','száj',/\b(?:le)?szop(?:lak|om|ogatom)\b|\bszamba (?:veszem|fogadom)\b/,/\b(?:le)?szop(?:sz|od)\b/,/\b(?:le)?szopja\b/],
  ['nyal','nyelv',/\b(?:vegig|ki|meg)?nyal(?:lak|om|ogatom)\b/,/\b(?:vegig|ki|meg)?nyal(?:sz|od)\b/,/\b(?:vegig|ki|meg)?nyalja\b/],
  ['behatol','pénisz',speakerEntry,partnerEntry,/\b(?:be)?hatol\b/],
  ['maszturbál','kéz',/\bmaszturbalok\b/]
];
const doubtful=/\?|\b(?:nem|ne|majd|ha|hogyha|mintha|talan|kerlek|kene|kellene|fogom(?=\s+\w+ni\b)|fogok|fogsz|fogjuk|szeretne\w*|akar\w*|mondt\w*|kerdez\w*|javasl\w*|kepzeld|elkepzel\w*|tegnap|holnap|multkor|korabban|legkozelebb|kesobb|emleksz\w*|szoktam|tervez\w*)\b/;
const imperative=/\b(?:csokolj|csokold|olelj|oleld|simogass|simogasd|fogd|markold|dorzsold|szopj|szopd|nyalj|nyald|hatolj|dugj|gyere|legyel)\b/;
function* clauses(text){
  const raw=String(text||'').replace(/["„“«][^"”»\n]*["”»]/gu,'');
  for(const sentence of raw.split(/[*.!;\n]+|(?<=\?)/u)){
    // Holding still at the end doesn't negate the movement before it.
    const indicative=fold(sentence).replace(/,\s*majd\b/g,', aztan').replace(/, (?:es )?nem mozdulok(?: tovabb)?$/u,'');
    // "Until I feel it" marks an endpoint. Keep all other negations,
    // especially ones negating the push before the subordinate clause.
    if(doubtful.test(indicative.replace(/, a?mig meg nem erzem\b/g,', mig megerzem')))continue;
    for(const piece of sentence.split(/,|\s+(?:és|majd|aztán|utána)\s+/iu)){
      const quote=piece.trim().slice(0,180),s=fold(quote);
      if(quote&&!imperative.test(s)&&!projected.test(s))yield {s,quote,indicative};
    }
  }
}

function mentions(s,cast){
  const words=s.split(/[^a-z]+/);
  return cast.filter(c=>fold(c.name).split(/[\s-]+/).some(n=>n.length>=2&&
    words.some(w=>w===n||w===n+'t'||w===n+'ot'||w===n+'et'||w===n+'ba'||w===n+'be')&&
    !cast.some(x=>x.id!==c.id&&fold(x.name).split(/[\s-]+/).includes(n))));
}
// A possessive object can be implicit in a later clause. Carry it only
// across one comma and an optional tempo aside in the same factual line.
function ownedPush(s,indicative){
  if(!/\b(?:tolom|nyomom) (?:be|beled)\b/.test(s))return false;
  if(/\b(?:tolom|nyomom) be a (?:(?:vastag|hosszu|merev) )?(?:farkam|faszom|peniszem)(?:at|et)? a (?:(?:szuk|forro) )?melegedbe\b/.test(s))return true;
  if(!/\b(?:tolom|nyomom) beled(?: az elso harmadot)?$/.test(s))return false;
  const index=indicative.indexOf(s);
  if(index<=0||!/\b(?:csipommel|csipom (?:\w+ ){0,2}(?:gorditesevel|mozgasaval|billentesevel)|harmadat|harmadot|felet|negyedet)\b/.test(s))return false;
  const before=indicative.slice(0,index);
  return /\b(?:farkam|faszom|peniszem)(?:at|et)?\b[^,]{0,90}, (?:es )?(?:(?:lassan|ovatosan|aprankent|finoman), )?$/.test(before)&&
    !/\b(?:ujj|nyelv|dildo|jatek|szexjatek|vibrator|mufarok|majdnem|mindjart|hamarosan|keszul)\w*/.test(before+s);
}
function contacts(s,speaker,cast,indicative=s){
  const out=[],named=mentions(s,cast);
  const push=cast.length===2&&ownedPush(s,indicative);
  const others=named.filter(c=>c.id!==speaker);
  const partner=others.length===1?others[0].id:cast.length===2?cast.find(c=>c.id!==speaker)?.id:null;
  for(const [act,part,self,other,third] of forms){
    let by=speaker,to=partner,tool=part;
    if(act==='maszturbál')to=speaker;
    if(!self.test(s)&&!(act==='behatol'&&push)){
      if(other?.test(s)){by=partner;to=speaker;}
      else if(third?.test(s)&&named.length){
        if(named.length>2)continue;
        const index=s.search(third);
        const actor=mentions(s.slice(0,index),cast);
        if(actor.length!==1)continue;
        by=actor[0].id;
        to=named.find(c=>c.id!==by)?.id||(/\b(?:belem|engem|nekem)\b/.test(s)?speaker:null);
      }else continue;
    }
    if(!by||!to||by===to&&act!=='maszturbál')continue;
    const target=act==='behatol'&&push?'':targetOf(s);
    if(by===speaker&&act!=='maszturbál'&&/\b(?:sajat|szemem|karom|vallam|combom|nyakam|hatam|fenekem|arcom)(?:at|et)?\b/.test(s))continue;
    if(act==='markol'&&!target&&!/\b(?:meg|at)?(?:fog|markol|szorit)lak\b/.test(s))continue;
    if(act==='behatol'){
      if(/\bujj\w*/.test(s))tool='ujj';
      else if(/\b(?:dildo|jatek|vibrator)\w*/.test(s))tool='szexjáték';
    }
    out.push({by,to,act,with:tool,target:target===tool&&act==='behatol'?'':target});
  }
  return out;
}

const apart=/\b(?:szetvalunk|eltavolodom|eltavolodsz|ellepek|hatralepek|elhuzodom|elhuzodsz|elengedjuk egymast|megszakitom az erintkezest|abbahagyjuk|megallunk)\b/;
const withdraw=/\b(?:(?:ki|le)huzom magam|kihuzom (?:a )?(?:farkam|faszom)|kihuzod magad|kijovok beloled|kijossz belolem|leszallok rolad|lemaszok rolad|leszallsz rolam)\b/;
const mouthFree=/\b(?:elengedem (?:az? )?(?:ajkad|szad)|megszakitom a csokot|kiveszem (?:a )?(?:szambol|farkad|faszod)|abbahagyom a (?:csokot|csokolozast|szopast|nyalast))\b/;
const release=/\b(?:elengedem|elengedlek|leveszem (?:a )?kezem|elkapom (?:a )?kezem|szabadda teszem|abbahagyom a simogatast)\b/;
function ending(s,speaker){
  if(apart.test(s)||/\b(?:abbahagyom|megallok)\b$/.test(s))return ()=>true;
  if(withdraw.test(s)||/\b(?:(?:kihuzodom|kicsuszom|kicsuszok) beloled|(?:kihuzodsz|kicsuszol) belolem|kicsuszik (?:beloled|belolem))\b/u.test(s))return a=>a.act==='behatol';
  if(mouthFree.test(s))return oral;
  if(release.test(s))return a=>a.by===speaker&&(a.with==='kéz'||a.act==='ölel');
}

export function updateActions(previous,{cast=[],playerId,lines=[],body,previousBody,proposal,roles,turnId,paused,corrected,onAction}={}){
  const valid=a=>known(a,cast)&&!(direct(a)&&roles?.active_id===a.to&&roles?.passive_id===a.by);
  const fromBody=a=>({by:a.by,to:a.to,act:a.act,with:a.with||'',target:normalizeTarget(a.target),quote:'',turnId:null});
  let actions=(previous?.actions??(previousBody?.acts||[]).map(fromBody)).filter(valid);
  const history=(previous?.history||[]).filter(a=>known(a,cast));
  function record(a,quote){
    if(!valid(a))return;
    const event={by:a.by,to:a.to,act:a.act,with:a.with,target:a.target,turnId};
    actions=actions.filter(b=>!same(a,b)&&!(oral(a)&&oral(b)&&a.by===b.by)&&
      !(direct(a)&&direct(b)&&(a.by===b.by||a.by===b.to&&a.to===b.by)));
    actions.push({...event,quote});
    if(!corrected)onAction?.(actions.at(-1));
    if(!corrected&&!history.some(b=>same(a,b)&&a.target===b.target&&turnId&&b.turnId===turnId))history.push(event);
  }
  const fresh=(body?.acts||[]).filter(a=>!(previousBody?.acts||[]).some(b=>same(a,b)&&a.target===b.target&&a.with===b.with));
  const names=(id,name)=>cast.some(c=>c.id===id&&(fold(name)===fold(c.name)||fold(c.name).split(/[\s-]+/).includes(fold(name))));
  const proposed=Array.isArray(proposal?.acts)?proposal.acts:[];
  const endingQuote=fold(proposal?.end_quote);
  const source=corrected&&body?.owner?.text?[{id:playerId,text:body.owner.text}]:lines;
  for(const line of source){
    const speaker=line.id??line.speaker;
    if(!cast.some(c=>c.id===speaker))continue;
    for(const {s,quote,indicative} of clauses(line.text)){
      const ended=endingQuote.length>=4&&s.includes(endingQuote)&&!body?.acts?.length&&!proposed.length;
      const end=ending(s,speaker)||(ended?()=>true:null);
      if(end){
        const named=mentions(s,cast);
        actions=actions.filter(a=>!(end(a)&&(a.by===speaker||a.to===speaker)&&(!named.length||named.some(c=>c.id===a.by||c.id===a.to))));
        continue;
      }
      const facts=contacts(s,speaker,cast,indicative);
      for(const a of facts){
        const tracked=fresh.find(b=>same(a,b));
        if(tracked&&!a.target)a.target=normalizeTarget(tracked.target);
        record(a,quote);
      }
      // Committed tracker acts have already passed quote validation. Only
      // supplement a genuinely new fact when its line is also indicative.
      for(const a of fresh){
        if(facts.some(b=>b.act===a.act)||direct(a)&&preparation.test(s))continue;
        const named=mentions(s,cast);
        if(cast.length>2&&![a.by,a.to].every(id=>id===speaker||named.some(c=>c.id===id)))continue;
        const match=proposed.find(x=>{
          if(x?.act!==a.act||!names(a.by,x.by)||!names(a.to,x.to))return false;
          const cited=fold(x.quote);
          if(cited.length<4)return false;
          if(s.includes(cited))return true;
          // A verified body quote can span a comma. Require this speaker's
          // explicit motion and his own body within the same factual line.
          return cast.length===2&&a.by===speaker&&direct(a)&&indicative.includes(cited)&&
            cited.includes(s)&&/\b(?:tolom|nyomom) be\b/.test(s)&&/\b(?:farkam|faszom|peniszem)\b/.test(cited)&&
            !/\b(?:ujj\w*|dildo|jatek\w*|vibrator|ha|majd|ne|nem|hadd)\b/.test(cited);
        });
        if(match||a.by===speaker&&a.act==='csókol'&&/\b(?:ajkam\w*|szam\w*)\b.*\b(?:tapasztom|nyomom|erintem)\b/.test(s))record(fromBody(a),quote);
      }
    }
  }
  return {actions:paused?[]:actions.slice(-12),history:history.slice(-24)};
}

// Keep the legacy body prompt and picture tracker on the same contacts.
// Do not fabricate a pose or replace any owner's wording.
export function syncActionBody(body,state,cast=[],at=null){
  if(!Array.isArray(state?.actions))return body;
  const name=id=>cast.find(c=>c.id===id)?.name;
  const acts=state.actions.filter(a=>known(a,cast)&&ACTS.includes(a.act))
    .map(({by,to,act,target,with:part})=>({by,by_name:name(by),to,to_name:name(to),act,with:part,target}));
  if(!body)return acts.length?{v:1,position:'',people:[],acts,updated_at:at,owner:null}:body;
  const old=body.acts||[];
  if(acts.length===old.length&&acts.every(a=>old.some(b=>same(a,b)&&a.with===b.with&&a.target===b.target)))return body;
  const next={...body,acts};
  if(old.some(a=>!acts.some(b=>same(a,b)))){
    next.position='';
    delete next.template;
    delete next.phase;
  }
  return next;
}

export function actionsPrompt(state,cast=[]){
  const name=id=>cast.find(c=>c.id===id)?.name;
  const show=a=>name(a.by)+' → '+name(a.to)+' '+a.act+(a.with||a.target?' ('+[a.with,a.target].filter(Boolean).join(' → ')+')':'');
  const now=(state?.actions||[]).filter(a=>known(a,cast)).map(show);
  const recent=(state?.history||[]).filter(a=>known(a,cast)).slice(-6).map(show).filter(s=>!now.includes(s));
  if(!now.length&&!recent.length)return '';
  return [now.length?'Most is tart — '+now.join(', '):'',recent.length?'Már megtörtént — '+recent.join(', '):'',
    'Csak elérhető mozdulatot javasolj. Szükség esetén előbb válts helyzetet vagy szabadítsd fel a kezed. A már megtett lépést újrakezdés helyett folytasd vagy változtass rajta.'].filter(Boolean).join('\n');
}

const far=/\b(?:tavol(?:abb|rol|sagra)?|messze(?:bb|rol)?|tuloldal\w*|karnyujtasnyin tul|masik (?:vegen|oldal\w*)|(?:tobb|par|ket|ketto|harom|[2-9]|\d{2,}) (?:meter\w*|lepes\w*|m))\b/;
const approach=/\b(?:kozelebb (?:lepek|hajolok|huzodok|huzodom|megyek|huzlak)|odalep(?:ek|ve)|odamegyek|melled lepek|hozzad lepek|odahuzlak|hozzad bujok|odabujok|atlepek hozzad|odaterdelek|eled lepek)\b/;
const moves=/\b(?:felallok|felegyenesedem|felulok|leulok|felterdelek|leterdelek|aterdelek|foled terdelek|lefekszem|lefekszek|atfordulok|megfordulok|fordulok|hasra (?:fekszem|fekszek)|hanyatt dolok|foled maszok|alad csuszom|felkelek)\b/;
const turns=/\b(?:megfordulok|megforditalak|szembefordulok|felem forditom|feled fordulok|eled lepek|szembeforditalak|megfordulsz|hatadra forditalak)\b/;
const bothHands=/\b(?:mindket|mind a ket|ket|mindketto|paros) kez\w*/;
const usingHands=/\b(?:megerint\w*|megfog\w*|atkarol\w*|magamhoz huzlak|keze?mmel|kezzel|ujjaimmal|vegighuzom|megkot\w*)\b/;
const continuation=/\b(?:tovabb(?:ra)?|folytat\w*|meg mindig|ugyanigy|lassabban|gyorsabban|melyebbre|erosebben|gyengedebben|finomabban|szorosabban|kozben)\b/;
function handsBusy(s,hands,posture){
  if(posture==='négykézláb'&&bothHands.test(s))return true;
  if(!hands||/\b(?:nem foglalt|mindket kez\w* szabad)\b/.test(hands))return false;
  const busy=/\b(?:foglalt\w*|kotve|megkot\w*|osszekot\w*|lekot\w*|bilincs\w*|rogzit\w*|lefog\w*|tamaszkod\w*|kapaszkod\w*|fog\w*|tart\w*|szorit\w*|markol\w*)\b/;
  if(!busy.test(hands))return false;
  if(bothHands.test(hands)||/\b(?:osszekotve|kez[eai]+\w* (?:megkotve|foglaltak)|megbilincselve)\b/.test(hands))return true;
  return bothHands.test(s)||['bal','jobb'].some(side=>hands.includes(side+' kez')&&s.includes(side+' kez'));
}
function poseMismatch(s,me){
  s=poseWording(s).replace(/\bnegykezlab allok\b/,'negykezlab');
  const explicit=[
    [/\b(?:allva|allok)\b/,'áll'],[/\b(?:terdelve|terdelek)\b/,'térdel'],
    [/\b(?:ulve|ulok)\b/,'ül'],[/\b(?:hanyatt|haton|hatamon) (?:fekszem|fekszek|fekve)\b/,'hanyatt fekszik'],
    [/\b(?:hason|hasamon) (?:fekszem|fekszek|fekve)\b/,'hason fekszik'],[/\bnegykezlab\b/,'négykézláb']
  ];
  if(me.posture&&explicit.some(([re,p])=>re.test(s)&&p!==me.posture))return true;
  return me.relative==='alul'&&/\b(?:feletted|folotted)\b/.test(s)||me.relative==='felül'&&/\balattad\b/.test(s);
}

// Evaluate each clause in order. A move after a conflicting action cannot
// make the earlier action possible. Missing spatial facts stay unconstrained.
export function sceneConflict(text,state,{cast=[],playerId,body}={}){
  const person=id=>body?.people?.find(p=>p.id===id)||{};
  const me=person(playerId);
  const current=state?.actions??body?.acts??[];
  let near=false,moved=false,turned=false,free=false,mouth=false;
  for(const {s,indicative} of clauses(text)){
    near||=approach.test(s);
    moved||=moves.test(s);
    turned||=turns.test(s);
    free||=release.test(s);
    mouth||=mouthFree.test(s)||apart.test(s);
    if(!moved&&poseMismatch(s,me))return 'Előbb testhelyzetet kellene váltani.';
    const facts=contacts(s,playerId,cast,indicative).filter(a=>a.by===playerId);
    const manual=usingHands.test(s)||facts.some(a=>['kéz','ujj'].includes(a.with));
    if(!free&&manual){
      const occupied=current.some(b=>b.by===playerId&&bothHands.test(fold(b.quote))&&
        !facts.some(a=>same(a,b)&&a.target===b.target));
      if(occupied||handsBusy(s,fold(me.hands),moved?'':me.posture))return 'Ehhez előbb fel kellene szabadítani a kezet.';
    }
    if(!near&&!facts.length&&cast.length===2&&/\b(?:megerint\w*|atkarol\w*)\b/.test(s)&&
      cast.some(c=>far.test(fold(person(c.id).distance))))return 'Ehhez előbb közelebb kellene lépni.';
    for(const a of facts){
      const partner=person(a.to);
      if(a.to!==a.by&&!near&&far.test(fold(partner.distance)+' '+(cast.length===2?fold(me.distance):'')))return 'Ehhez előbb közelebb kellene lépni.';
      if(!turned&&a.act==='csókol'&&a.target==='száj'&&
        (/\bhattal\b/.test(fold(partner.facing))||cast.length===2&&(me.relative==='mögötte'||/\bhattal\b/.test(fold(me.facing)))))return 'A csókhoz előbb egymás felé kellene fordulni.';
      if(!mouth&&oral(a)&&current.some(b=>b.by===a.by&&oral(b)&&a.act!==b.act))return 'Előbb fejezd be a szájjal végzett mozdulatot.';
      const ongoing=direct(a)&&current.some(b=>same(a,b))&&/\b(?:mozgok benned|benned mozgok)\b/.test(s);
      // An explicit new request is a reason to revisit a completed gesture.
      // It never bypasses reach, posture, direction or occupied hands.
      const request=state?.requests?.findLast(r=>r.act===a.act&&r.performer===a.by&&
        (r.by===a.by?r.to:r.by)===a.to&&(!r.target||r.target===a.target));
      const wanted=request?.status==='accepted'||request?.by===a.to&&request.status==='open';
      if(request?.status==='declined'||request?.status==='withdrawn')return 'A legutóbbi kérést elutasították vagy visszavonták.';
      if(!wanted&&!ongoing&&!continuation.test(s)&&state?.history?.some(b=>same(a,b)&&(!b.with||a.with===b.with)&&
        (!a.target||a.target===normalizeTarget(b.target))))return 'Ez a mozdulat már megtörtént ugyanazzal a partnerrel.';
    }
  }
  return null;
}
