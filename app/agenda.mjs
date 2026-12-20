// His own aim in a conversation (E4, 2026-11-21, owner: living characters who start things).
// Before every talk a character gets one thing he wants out of it, taken from his real
// situation, in this order: a promise Palor broke, what he wants from Palor now, his strongest
// current concern, his conscious goal. Early in a talk he brings it up himself; later only if
// it has not come up. Deterministic, no model call. After AI Town convex/agent/conversation.ts
// ("Your goals for the conversation", MIT) – here the goal comes from his state, not a fixed
// line – and Generative Agents' planning thought on a conversation (Apache-2.0).
import {clip} from './world-common.mjs';
import {CONCERN_DAYS} from './inner-state.mjs';

// Palor draws a line ("nem szeretnék erről beszélni", "tartsd tiszteletben", "hagyjuk", "ne kérdezz"):
// real-Grok review 2026-11-23 – a character pushed his own plan right after it. The aim is left out.
const FOLDB=s=>String(s||'').toLocaleLowerCase('hu').replace(/á/g,'a').replace(/é/g,'e').replace(/í/g,'i').replace(/ó|ö|ő/g,'o').replace(/ú|ü|ű/g,'u');
const BOUNDARY=/(nem szeretnek [^.!?]{0,40}(beszelni|targyalni|szoba hozni)|nem akarok [^.!?]{0,40}(beszelni|targyalni)|tartsd tiszteletben|tartsatok tiszteletben|hagyjuk|ne kerdezz|ne faggass|ne erolkodj|ne nyomulj|nem tartozik rad|ez magan(ugy)?\b)/;
export const isBoundary=text=>BOUNDARY.test(FOLDB(text));
export const BOUNDARY_LINE='PALOR HATÁRT HÚZOTT: ebben a válaszban hagyd ki a saját célodat, és ne hozd elő újra ugyanazt a témát. Reagálj arra, amit mondott: elfogadhatod, vitathatod vagy kifejezetten megtagadhatod, a saját hangodon. Ha elfogadod, ne fordítsd át egy „de…”-vel a saját tervedre, ajánlatodra vagy kérésedre: ebben a válaszban ezekről egy szót se.';
// Nothing earlier is known: he must not talk as if there were a shared past.
export const NO_PAST_LINE='NINCS KÖZÖS MÚLT: az üzenet előtt nincs emléked erről a beszélgetésről, ezért ne hivatkozz tegnapra, korábbi beszélgetésre, arra, hogy „ezt már hallottad/mondtad”, vagy közös múltra; amit most hallasz, először hallod.';
export function pastNote({memories=[],historyLength=0,level=0}={}){return !memories.length&&historyLength<2&&!level?NO_PAST_LINE:'';}

// The same age gate must govern both the state display and agenda selection.
export function agendaCandidates({lapsed=[],inner=null,profile=null,day='',person='te',want=''}={}){
  const days=day&&inner?.world_day?(Date.parse(day+'T00:00:00Z')-Date.parse(inner.world_day+'T00:00:00Z'))/86400000:0;
  const fresh=Number.isFinite(days)&&days>=0&&days<=CONCERN_DAYS,goals=[];
  const broken=lapsed.find(t=>t.promised_by==='palor');
  if(broken)goals.push('szóvá tenni, hogy Palor nem tartotta meg: '+clip(broken.text,160));
  if(fresh&&inner?.wants_from_palor)goals.push(clip(inner.wants_from_palor,200));
  if(fresh&&inner?.concerns?.length)for(const c of inner.concerns.slice(0,3))goals.push(`beszélni arról, ami foglalkoztat${person==='te'?'':'ja'}: ${clip(c,160)}`);
  // Three-tier wants (2026-12-02): the goal of the last few weeks, before the lifelong one.
  if(typeof want==='string'&&want.trim())goals.push(`haladni azzal, amin mostanában ügyköd${person==='te'?'sz':'ik'}: ${clip(want.trim(),160)}`);
  const g=profile?.values?.goals?.value;if(typeof g==='string'&&g.trim())goals.push(`közelebb jutni a ${person==='te'?'célodhoz':'céljához'}: ${clip(g.trim(),160)}`);
  return [...new Set(goals.map(a=>a.replace(/[.!?…\s]+$/,'')).filter(Boolean))].slice(0,6);
}

export function agendaFor({lapsed=[],inner=null,profile=null,early=true,person='te',palorText='',palorEarlier=[],day='',selectedAim,want=''}={}){
  if(isBoundary(palorText))return BOUNDARY_LINE;
  // The line holds for the rest of this conversation: no aim pushed after it (Ernő, real run 2026-11-23).
  if(palorEarlier.some(isBoundary))return '';
  const you=person==='te';let aim=selectedAim===undefined?(agendaCandidates({lapsed,inner,profile,day,person,want})[0]||''):selectedAim;
  if(!aim)return '';aim=aim.replace(/[.!?…\s]+$/,'');
  if(!you)return `A SAJÁT CÉLJA MOST: ${aim}. Előbb a mostani megszólításra reagáljon; a célját csak odaillően hozza szóba, témaváltással ne kerülje meg a kérdést.`;
  return `A SAJÁT CÉLOD EBBEN A BESZÉLGETÉSBEN: ${aim}. `+(early
    ?'Magadtól hozd szóba, de csak miután Palor legutóbbi kérdésére vagy tettére érdemben válaszoltál, és ha természetesen kapcsolódik; a saját módodon kezdeményezz, de a céloddal ne kerüld meg Palor kérdését, és ne válts miatta témát. Ha nem illik ide, halaszd.'
    :'Előbb az aktuális kérdésre vagy helyzetre reagálj. Ha a cél még nem került szóba, és illik, hozd szóba; ha már szóba került, ne ismételd.');
}

// Later in a talk the model drifts back to the earlier topic and leaves the new question
// unanswered (Béla, real run 2026-11-23). Only when Palor asks something and the talk has history.
export function questionNote({text='',historyLength=0}={}){
  if(!historyLength)return '';
  const q=(String(text).match(/[^.!?…]*\?/g)||[]).map(x=>x.trim()).filter(Boolean);
  const reason=/(?:^|[.!?…]\s*)(?:kíváncsi vagyok|érdekel(?:ne)?|szeretném tudni|mondd el),?\s+(?:hogy\s+)?(?:miért|mitől|mi fogott meg|mi volt az oka)(?!\p{L})/iu.test(text);
  if(reason)return 'PALOR MOSTANI KÉRDÉSE: „'+clip(text,300)+'” Mondd el neki az indokodat is. Egy igen vagy egy mozdulat önmagában nyitva hagyná, ami érdekli. Ne találj ki múltbeli eseményt.';
  if(!q.length)return '';
  return 'PALOR MOSTANI KÉRDÉSE: „'+clip(q.join(' '),300)+'” Az első mondatod erre feleljen a saját szavaiddal. Amit Palor épp most mondott, azt hallottad. Ha valamit nem tudsz, ennyit is mondhatsz. A korábbi téma vagy a saját terved csak utána jöhet, ha egyáltalán. Ne találj ki közben történteket.';
}
