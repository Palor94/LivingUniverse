import {desireTiming} from './pair-memory.mjs';

// Reconstruct from the active pair's lines. Giving him the floor, observing or
// undoing a turn must never stand in for a new answer from Palor.
function paceOf(text){
  const s=text.normalize('NFC').trim().toLocaleLowerCase('hu').replace(/\s+/gu,' ');
  if(/^(?:igen[,!]? )?(?:most (?:már )?)?(?:kérlek,? )?fogd meg a kezem(?:et)?(?:,? kérlek)?[.!…]*$/u.test(s))return 'hand';
  if(/kézen fog|fog(?:d|od|hatod|nád|jad) (?:meg )?a kezem|a kezem(?:et)? (?:meg)?fog(?:d|hatod|jad)|kézfogás/u.test(s)&&
    /(?:csak|ennyit|egyelőre)/u.test(s)&&!/(?:nem|ne) (?:fog|szeret)/u.test(s))return 'hand';
  return desireTiming(s)||(/^(?:még |most )?(?:nem döntöttem el|nem vagyok biztos benne|bizonytalan vagyok)[.!…]/u.test(s)?'uncertain':null);
}
const directions={
  hand:'Palor most csak kézfogást kért. Maradj ennél, ne húzd magadhoz, a másik kezeddel se érj hozzá. Attól, hogy rád hagyja a szót, a kérése nem változik.',
  slow:'Lassítást kért. Ha javasolt valamit, először arra válaszolj. Adj neki időt, érintés nélkül.',
  uncertain:'A következő lépés még nyitott. Maradj a beszélgetésnél, érintés nélkül. Ha más témát vagy programot hozott fel, reagálj arra. Ne győzködd, ne tulajdoníts neki ki nem mondott vágyat. Ha beszélgetne, mondj valamit hétköznapi nyelven a saját napodról.',
  deferred:'A javaslatot félretettétek. Folytasd a saját dolgodat vagy beszélgess vele, érintés nélkül. Ne próbálkozz újra.',
  stopped:'A közeledés véget ért. Hagyj neki teret. Ha átadja a szót, önálló, hétköznapi tevékenységet válassz, érintés nélkül.',
  pending:'A meghívás és a konkrét következő lépés két külön döntés. Palor még nem kért érintést. Maradj érintés nélkül. A saját reakciódat mutasd meg, ne csinálj úgy, mintha már együtt lennétek.'
};

function invitesContact(line){
  const request=line.replace(/\*[^*]*\*/gu,' ').trim();
  return /^(?:igen[,!]? )?(?:most (?:már )?)?(?:kérlek,? )?(?:ölelj át|csókolj meg|megcsókolhatsz|átölelhetsz|bújj hozzám|ölelj meg|szeretném,? ha (?:megcsókolnál|átölelnél)|szeretnék veled (?:szeretkezni|lefeküdni))(?!\p{L})/iu.test(request)||
    /\*\s*(?:(?:most|lassan|finoman|én is) )*(?:átölellek|megölellek|megcsókollak|hozzád bújok|hozzád simulok|megcsókolom a szád)(?!\p{L})[^*]*\*/iu.test(line);
}
export function approachTurn({event,history,text,playerTurn,askingWish,priorPace}){
  const offer=event?.kind==='intimacy';
  // A routine "később" about a game or an errand has no intimate meaning.
  if(!offer&&!priorPace)return null;
  const last=history.findLast(l=>l.speaker==='palor')?.text;
  const line=playerTurn?text:last;
  let pace=playerTurn?paceOf(text):Object.hasOwn(directions,priorPace)?priorPace:null;
  // Changing the subject or smiling does not cancel a specific hand-only limit.
  if(!pace&&priorPace==='hand'&&!invitesContact(text))pace='hand';
  if(!pace&&offer){
    if(['declined','stopped'].includes(event.state))pace='stopped';
    else if(event.interrupted||askingWish||event.answer==='uncertain')pace='uncertain';
    else if(!line||event.answeringNow&&event.answer==='accepted'||event.state==='offered'&&!line.includes('*')&&!invitesContact(line))pace='pending';
  }
  if(!pace)return null;
  return {pace,hint:directions[pace]};
}

// Only completed, directed gestures count. Looking at someone, asking a
// question, a wish in dialogue or touching one's own clothes is not contact.
const contact=/(?:átölel|megölel|megcsókol|megcsókollak|magamhoz húzlak|átkarol|megérintem|végigsimítok|megsimogatom|megsimítom|hozzád simul|hozzád búj|hozzád érek|rád fekszem|kezed(?:et|be|hez|en)?|térded|derekad|combod|hasadra|mellkasodhoz|nadrágod|slicced|vállad(?:ra|hoz|at)|nyakadhoz)/iu;
export function crossesPace(turn,reply){
  if(!turn)return false;
  if(['uncertain','slow','stopped','deferred'].includes(turn.pace)&&
    /(?:tudom|látom|érzem),? hogy (?:te )?(?:is akarod|igazából akarod|nem csak (?:dumálni|beszélgetni) (?:jöttél|akarsz))|ne kéresd magad|ne húzd az időt|akkor inkább most\b/iu.test(reply))return true;
  for(const [,action] of String(reply).matchAll(/\*([^*]+)\*/gu)){
    for(const part of action.split(/[,;.!]| (?:és|majd|aztán) /iu)){
      if(/\b(?:nem|ne)\s+(?:is )?(?:meg|át|végig)?(?:érek|érint|húz|ölel|fog|nyúl|simít|csókol|tesz|karol)/iu.test(part))continue;
      if(/(?:arcod|hátad|vállad|ajkad|homlokod)/iu.test(part)&&/(?:simít|simogat|érint|karol|átfog|csók|teszem a kezem|kezem(?:et)? (?:rá)?teszem)/iu.test(part))return true;
      if(!contact.test(part))continue;
      if(/(?:nézek|pillantok|figyelem|mutatok|nézem)/iu.test(part)&&!/(?:érint|simít|ölel|csók|húzlak)/iu.test(part))continue;
      if(turn.pace==='hand'&&/kezed/iu.test(part)&&!/(?:ölel|húzlak|csók|combod|derék|derekad)/iu.test(part))continue;
      if(/(?:ölellek|csókollak|húzlak|karollak|hozzád|rád fekszem|kezed|térded|derekad|combod|hasadra|mellkasodhoz|nadrágod|slicced|vállad|nyakadhoz)/iu.test(part))return true;
    }
  }
  return false;
}

// A gesture or a pace button is not a request to start speaking again.
// Only the latest spoken player line can ask the other person for quiet.
export function quietObservation(history,current='',observing=true){
  const speech=s=>String(s||'').replace(/\*[^*]*\*/gu,' ').replace(/\s+/gu,' ').trim();
  const last=speech(current)||speech(history.findLast(l=>l.speaker==='palor'&&speech(l.text))?.text);
  const words=last.replace(/„[^”]*”|“[^”]*”|"[^"]*"|«[^»]*»/gu,' ').trim();
  if(!words||/(?:mégsem|nem (?:kérek|szeretnék|csak)|inkább beszél|beszélj(?:ünk)? mégis|ne maradj|mondta|idézem|azt kérte)/iu.test(words))return false;
  return /(?:csendre vágyom|csendet (?:kérek|szeretnék)|maradjunk csendben)/iu.test(words)||
    /(?:^|[.!?…]\s*)(?:(?:én|most|kérlek|inkább|csak|egy kicsit)[, ]+)*(?:maradj csendben|ne beszélj(?:ünk)?|ne szólj(?:unk)?|csak csendben)(?:[, ]+(?:most|kérlek|egy kicsit|egy ideig|semmit|hozzám)){0,2}(?=[,.!?…]|$)/iu.test(words)||
    observing&&/most (?:inkább )?hallgatnék/iu.test(words);
}

export function actionsOnly(reply){
  const gestures=String(reply).match(/\*[^*]+\*/gu);
  return gestures?.join(' ')||'*Csendben maradok.*';
}

// Discard any claims attached to filtered speech. A visible pause can
// still ground a transition into rest during an existing encounter.
export function gestureReply(out,{intimate,player,settling}){
  const visible=actionsOnly(out.reply);
  const clean=visible===out.reply?out:{reply:visible,beat:'talk',spark:0};
  if(!intimate||out.beat!=='after')return clean;
  if(settling&&out.reply.includes(visible))return {...clean,beat:'after'};
  if(clean.intimacy_arc?.phase)return clean;
  const pause=visible.match(/\*\s*(kifújom a levegőt|megpihenek|pihenek egy kicsit|szusszanok egyet|kifújom magam|lelassul a légzésem)(?=[.!…,*])/iu);
  const request=String(player||'').trim().match(/^(?:most |inkább )?(pihenjünk|szusszanjunk|tartsunk szünetet)(?: egy kicsit)?[.!… ]*$/iu);
  if(!pause&&!request)return clean;
  return {...clean,beat:'after',intimacy_arc:{phase:'settling',quote:pause?.[1]||request[1]}};
}

// The invitation is an observed event, absent from the model's transcript.
// Compare just its last spoken question. Keep later, distinct questions.
export function repeatsOffer(event,reply){
  if(!event?.proposalText)return false;
  const normalize=s=>s.toLocaleLowerCase('hu').match(/\p{L}+/gu)?.join(' ')||'';
  const question=normalize(event.proposalText.match(/[^„.!?…]+\?/gu)?.at(-1)||'');
  if(question.length<13)return false;
  const spoken=reply.replace(/\*[^*]*\*/gu,' ');
  return (spoken.match(/[^.!?…]+\?/gu)||[]).some(part=>normalize(part).startsWith(question));
}

// If even a reviewed draft oversteps, discard its proposed beat, body state,
// choices and memories together. A pause is a single local turn, no new call.
export function waitInPlace(turn){
  return {reply:turn.pace==='hand'?'*Feléd nyújtom a kezem.*':'*Egy pillanatra megállok, és rád nézek.*',beat:'talk',spark:0};
}
