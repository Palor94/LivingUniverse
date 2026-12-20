// Public, scene-local observations. Neither physical roles nor the last person
// speaking determine who takes the initiative or sets the rhythm.
import {targetOf,updateActions} from './scene-actions.mjs';

const fold=text=>String(text??'').toLocaleLowerCase('hu').normalize('NFD').replace(/\p{M}/gu,'');
const key=text=>fold(text).replace(/[^a-z0-9]+/g,' ').trim();
const pending=r=>r.status==='open'||r.status==='accepted';
const phases={opening:'közeledik',building:'izgalma fokozódik',near_peak:'közel van a csúcshoz',
  peak:'elérte a csúcsot',resting:'pihen',settled:'megnyugodott',left:'kiszállt'};
const speeds={slower:'lassabban',faster:'gyorsabban',continue:'folytatás',stop:'megállás'};
const statuses={open:'válaszra vár',accepted:'elfogadva, még nem történt meg',declined:'elutasítva',fulfilled:'teljesült',withdrawn:'visszavonva'};

// Only the addressee can answer. In groups a name must be unique. Two
// different named people in one sentence make the intended pair ambiguous.
function addressed(cast,id,s){
  if(cast.length===2)return cast.find(c=>c.id!==id)?.id;
  const contains=w=>w.length>=2&&(' '+s+' ').includes(' '+w+' ');
  const hits=cast.filter(c=>c.id!==id&&(contains(key(c.name))||key(c.name).split(' ').some(w=>
    contains(w)&&!cast.some(x=>x.id!==c.id&&key(x.name).split(' ').includes(w)))));
  return hits.length===1?hits[0].id:null;
}

function withoutName(s,person){
  if(!person)return s;
  const names=key(person.name).split(' ');
  const words=s.split(' ');
  while(names.includes(words[0]))words.shift();
  return words.join(' ');
}

const hearsay=/\b(?:mondta|mondtam|mondtad|meselte|meseltem|kerte|kertem|kerdezte|idezem|tegnap|korabban|multkor)\b/;
const uncertain=/\b(?:nem|ne|sem|megsem|majd|ha|hogyha|mintha|talan|majdnem|akarom|szeretnem|szeretnek|kerlek|lehet|volna|fogok)\b/;
function personalPhase(s){
  if(/\b(?:kiszallok|kilepek a jelenetbol)$/.test(s))return 'left';
  if(/\b(?:pihenek|megpihenek|szusszanok|kifujom magam|szunetet kerek)\b/.test(s))return 'resting';
  if(/\b(?:megnyugodtam|lecsillapodtam|lenyugodtam)\b/.test(s))return 'settled';
  if(/\b(?:kozel vagyok a csucshoz|mindjart (?:elelvezek|elerem a csucsot))\b/.test(s))return 'near_peak';
  if(!/\b(?:mindjart|hamarosan|nemsokara)\b/.test(s)&&/\b(?:elelveztem|elelvezek|orgazmusom volt|elertem a csucsot|elerem a csucsot)\b/.test(s))return 'peak';
  if(/\b(?:kivanlak|vagyom rad|egyre jobban (?:izgatsz|akarlak)|felizgultam|beindultam)\b/.test(s))return 'building';
  if(/\b(?:kozeledek hozzad|kezdlek megkivanni)\b/.test(s))return 'opening';
  return null;
}

// Columns are the tracked act, a request to the other, a wish to act
// oneself, and any non-contact first-person action. The requester and the
// performer can differ, e.g. "Csókolj meg!" vs. "Megcsókolhatlak?".
const verbs=[
  ['csókol',/\b(?:csokolj|csokold|megcsokolnal|megcsokolsz|csokot kerek|szeretnek egy csokot|egy csokra vagyom)\b/,/\b(?:megcsokolhatlak|megcsokoljalak|szeretnelek megcsokolni)\b/],
  ['ölel',/\b(?:olelj|atolelsz|atolelnel|megolelnel|olelest kerek|szeretnek egy olelest|egy olelesre vagyom)\b/,/\b(?:(?:at|meg)?olelhetlek|szeretnelek (?:at|meg)olelni)\b/],
  ['simogat',/\b(?:simogass|simogasd|megsimogatnal|simogatnal)\b/,/\b(?:meg)?simogathatlak\b/],
  ['markol',/\b(?:markold|markolj|fogd meg)\b/,/\bmegmarkolhatlak\b/],
  ['dörzsöl',/\b(?:dorzsolj|dorzsold)\b/,/\bmegdorzsolhetlek\b/],
  ['szop',/\b(?:szopj|szopd|leszopnal)\b/,/\b(?:le)?szophatlak\b/],
  ['nyal',/\b(?:nyalj|nyald)\b/,/\b(?:ki)?nyalhatlak\b/],
  ['behatol',/\b(?:hatolj belem|dugj meg|bassz meg|kurj meg|megdugnal|gyere belem)\b/,/\b(?:beled hatolhatok|megdughatlak)\b/],
  ['közelebb',/\b(?:gyere kozelebb|bujj hozzam)\b/,/\b(?:kozelebb johetek|hozzad bujhatok)\b/,/\b(?:kozelebb huzodom|hozzad bujok)\b/],
  ['slower',/\b(?:lassits|lassitsunk|lassabban)\b/,/\blassitsak\b/,/\blassitok\b/],
  ['faster',/\b(?:gyorsits|gyorsitsunk|gyorsabban)\b/,/\bgyorsitsak\b/,/\bgyorsitok\b/],
  ['leader_id',/\b(?:te (?:vezess|iranyits|kezdemenyezz)|iranyitanal|vezetnel|vedd at (?:az iranyitast|a kezdemenyezest))\b/,/\b(?:en szeretnelek vezetni|atvehetem (?:az iranyitast|a kezdemenyezest|a vezetest)|iranyithatok|vezethetek|hadd iranyitsak)\b/],
  ['tempo_id',/\b(?:vedd at a tempot|diktalnad a tempot|diktald a tempot)\b/,/\b(?:atvehetem a tempot|diktalhatom a tempot)\b/]
];

function assign(state,field,id){
  state[field]=id;
  if(id)for(const r of state.requests){
    if(pending(r)&&r.act===field&&r.performer===id)r.status='fulfilled';
  }
}

function leadership(state,id,to,s){
  if(/\b(?:auto\w*|kocsi\w*|haza\w*|odaig|utkozben|sofor\w*)\b/.test(s))return;
  if(/\b(?:en iranyitok|en vezetek|en kezdemenyezek|atveszem (?:az iranyitast|a kezdemenyezest|a vezetest))\b/.test(s))assign(state,'leader_id',id);
  if(/\b(?:(?:a tempot|a ritmust) en (?:diktalom|adom|szabom meg)|(?:en )?(?:diktalom|adom|atveszem|megszabom) (?:a tempot|a ritmust))\b/.test(s))assign(state,'tempo_id',id);
  if(!to)return;
  if(/\b(?:te iranyitasz|te vezetsz|te kezdemenyezel|(?:atadom|atengedem) (?:neked )?(?:az iranyitast|a kezdemenyezest|a vezetest))\b/.test(s))assign(state,'leader_id',to);
  if(/\b(?:(?:a tempot|a ritmust) te (?:diktalod|adod|szabod meg)|te (?:diktalod|adod|szabod meg) (?:a tempot|a ritmust)|atadom (?:neked )?(?:a tempot|a ritmust))\b/.test(s))assign(state,'tempo_id',to);
}

function respond(requests,id,to,s){
  if(/\b(?:ha|talan|majd|de|volna|lehet|lenne|viszont|mintha)\b/.test(s))return;
  const withdrawal=/\b(?:megsem|visszavonom|meggondoltam magam|mar nem kerem|inkabb hagyjuk)\b/.test(s);
  const status=withdrawal?'withdrawn':/\b(?:most nem|inkabb nem|nem kerem|nem akarom|nem szeretnem|nem megy|ne tedd)\b|^nem$/.test(s)?'declined':
    /^(?:igen|persze|orommel|johet|rendben|oke|benne vagyok|beleegyezem|csinaljuk|szivesen)\b/.test(s)&&!/\b(?:ne|nem)\b/.test(s)?'accepted':null;
  if(!status)return;
  const matches=requests.filter(r=>pending(r)&&(r.to===id&&r.by===to||withdrawal&&r.by===id&&r.to===to));
  if(matches.length===1)matches[0].status=withdrawal&&matches[0].to===id?'declined':status;
}

function fulfill(requests,{by,to,act,target}){
  for(const r of requests){
    if(!pending(r)||r.act!==act||r.performer!==by||(r.by===by?r.to:r.by)!==to)continue;
    if(!r.target||r.target===target)r.status='fulfilled';
  }
}

function request(state,id,to,s,quote,turnId){
  if(!to||/\b(?:nem|ne|megsem|mintha|majd|talan)\b/.test(s)||/\bha\b/.test(s)&&!s.includes('szeretnem ha'))return;
  const matches=verbs.filter(([,ask,self])=>ask.test(s)||self.test(s));
  if(matches.length>1)return;
  if(!matches.length&&!/\b(?:szeretnem ha|azt kerem hogy|arra vagyom hogy|azt akarom hogy)\b/.test(s))return;
  const [act=null,,self]=matches[0]||[];
  if((act==='slower'||act==='faster')&&!/^(?:(?:kerlek|meg egy kicsit|kicsit|egy kicsit) )?(?:(?:lassabban|gyorsabban)(?: kerlek)?$|lassits|gyorsits|lassitsunk|gyorsitsunk|lassitsak|gyorsitsak)\b/.test(s))return;
  const performer=self?.test(s)?id:to;
  const target=['simogat','markol','dörzsöl','csókol','nyal'].includes(act)?targetOf(s)||null:null;
  if(act==='markol'&&s.includes('fogd meg')&&!target)return;
  if(state.requests.some(r=>pending(r)&&r.by===id&&r.to===to&&r.act===act&&r.performer===performer&&r.target===target&&(act||key(r.text)===s)))return;
  state.requests.push({by:id,to,act,target,performer,text:quote.slice(0,180),status:'open',turn_id:turnId});
}

// The arc holds cumulative participant records, not a fresh event on every
// turn. A later rest or return must not replay an earlier peak.
function individuals(previous,cast,lines,arc,resumingId){
  return Object.fromEntries(cast.map(({id})=>{
    const prior=previous?.individual?.[id],observed=arc?.individual?.[id];
    const own=lines.filter(l=>l.id===id);
    const reached=arc?.climaxes?.includes(id)===true;
    let phase=Object.hasOwn(phases,prior?.phase)?prior.phase:null;
    // Returning ends only the player's earlier rest. A new phase still
    // needs fresh evidence and nobody else can be brought back by this.
    if(id===resumingId&&phase==='resting')phase=null;
    if(reached&&!prior?.reached)phase='peak';
    const saved=!previous&&!lines.length;
    if(observed?.quote&&Object.hasOwn(phases,observed.phase)&&(saved||own.some(l=>l.text.includes(observed.quote))))phase=observed.phase;
    return [id,{phase,...(reached||prior?.reached?{reached:true}:{})}];
  }));
}

function* clauses(text){
  for(const [index,part] of text.split('*').entries()){
    for(const raw of part.match(/[^.!?;\n]+[.!?]?/gu)||[]){
      const quote=raw.trim(),s=key(quote);
      if(s&&!hearsay.test(s)&&!/[„“”"]/.test(quote))yield {quote,s,spoken:index%2===0};
    }
  }
}

export function updateDynamics(previous,{cast=[],playerId,lines=[],actions,control={},arc,pace,turnId=null}={}){
  const known=new Set(cast.map(c=>c.id));
  const stopped=pace==='stop'||arc?.phase==='closed';
  const prev=previous?.pace==='stop'?null:previous;
  const requests=(prev?.requests||[]).filter(r=>known.has(r.by)&&known.has(r.to)).map(r=>({...r}));
  if(stopped){
    for(const r of requests)if(pending(r))r.status='withdrawn';
    return {leader_id:null,tempo_id:null,pace:'stop',requests,individual:individuals(null,cast,[],null)};
  }
  // The explicit Continue button supersedes the player's earlier speed
  // request, even if the addressee only nodded. Never turn that nod into
  // a completed action or resolve the other man's request. Process this
  // before the new lines so a fresh request in the reply is preserved.
  const resume=pace==='continue'&&known.has(playerId);
  const settling=cast.length===2&&arc?.phase==='settling'&&!arc.slow;
  if(settling)for(const r of requests){
    if(pending(r)&&['slower','faster','behatol','szop','nyal'].includes(r.act))r.status='withdrawn';
  }
  if(resume)for(const r of requests){
    if(r.by===playerId&&pending(r)&&['slower','faster'].includes(r.act))r.status='withdrawn';
  }
  const state={
    leader_id:known.has(prev?.leader_id)?prev.leader_id:null,
    tempo_id:known.has(prev?.tempo_id)?prev.tempo_id:null,
    pace:settling?null:prev?.pace??null,requests,individual:individuals(prev,cast,lines,arc,resume?playerId:null)
  };
  // Process quoted actions at the moment they occurred. An earlier kiss
  // cannot fulfill a later request. A quote-less event has no reliable
  // position within this turn, so only older requests can be resolved.
  const events=actions??updateActions(null,{cast,playerId,lines,turnId}).actions;
  const quoted=new Set();
  for(const a of events){
    if(!known.has(a.by)||!known.has(a.to)||a.by===a.to||a.turnId&&turnId&&a.turnId!==turnId)continue;
    if(a.quote)quoted.add(a);
    else fulfill(requests,a);
  }
  for(const {id,text} of lines){
    if(!known.has(id))continue;
    let vocative=null;
    for(const {quote,s,spoken} of clauses(text)){
      const to=addressed(cast,id,s)||vocative;
      const words=withoutName(s,cast.find(c=>c.id===to));
      vocative=spoken&&!words&&quote.endsWith(',')?to:null;
      if(!quote.includes('?')){
        if(spoken&&to)respond(requests,id,to,words);
        if(!uncertain.test(s)){
          leadership(state,id,to,s);
          const phase=personalPhase(s);
          if(phase){
            state.individual[id].phase=phase;
            if(phase==='peak')state.individual[id].reached=true;
          }
          for(const [act,,,did] of verbs)if(did?.test(s)){
            if(act==='slower'||act==='faster')state.pace=act;
            if(to)fulfill(requests,{by:id,to,act});
          }
          for(const a of quoted)if((id===a.by||id===a.to)&&quote.includes(a.quote)){
            fulfill(requests,a);
            quoted.delete(a);
          }
        }
      }
      if(spoken)request(state,id,to,words,quote,turnId);
    }
  }
  if(known.has(playerId)&&Object.hasOwn(speeds,pace))state.pace=pace;
  else if(arc?.slow)state.pace='slower';
  for(const field of ['leader_id','tempo_id']){
    if(control?.[field]===null||known.has(control?.[field]))assign(state,field,control[field]);
    if(state.individual[state[field]]?.phase==='left')state[field]=null;
  }
  // Old resolved requests are less useful than pending ones.
  while(requests.length>12)requests.splice(Math.max(0,requests.findIndex(r=>!pending(r))),1);
  return state;
}

export function dynamicsPrompt(state,cast=[]){
  if(!state)return '';
  const names=new Map(cast.map(c=>[c.id,c.name]));
  const parts=[];
  if(names.has(state.leader_id))parts.push(names.get(state.leader_id)+' kezdeményez.');
  if(names.has(state.tempo_id))parts.push('A tempót '+names.get(state.tempo_id)+' diktálja.');
  if(speeds[state.pace])parts.push('Tempó – '+speeds[state.pace]+'.');
  const personal=cast.flatMap(c=>{
    const phase=state.individual?.[c.id]?.phase;
    return phases[phase]?[c.name+' '+phases[phase]]:[];
  });
  if(personal.length)parts.push(personal.join(', ')+'.');
  const visible=(state.requests||[]).filter(r=>names.has(r.by)&&names.has(r.to));
  const priority=visible.sort((a,b)=>Number(pending(a))-Number(pending(b))).slice(-6);
  for(const r of priority){
    parts.push(names.get(r.by)+' → '+names.get(r.to)+' „'+r.text.slice(0,110)+'” – '+statuses[r.status]+'.');
  }
  if(!parts.length)return '';
  return ['A JELENET EDDIGI MENETE',...parts,
    'Csak a címzett válaszoljon a kérésre. A lezárt kérést ne ismételd meg.'].join('\n');
}
