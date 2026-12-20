// Play mode rules and prompt wording that do not depend on the database (split from
// play-mode.mjs, 2026-11-11). Hungarian texts go to Grok as they are.
import {clip} from '../world-common.mjs';

export const ROLE_TEXT={work:'Dolgozik.',home:'Otthon van.',routine:'Itt tölti az idejét.',other:'Éppen itt van.'};
// What the player reads about someone at a place (owner, 2026-11-21, "Magyarázatok"): "Dolgozik."
// alone is no information. The line is built from what is already known, without AI: the place
// link's own note (job, habit) and the sentence of his weekly routine that fits this place and
// time. For the screen only; character prompts keep ROLE_TEXT (creator data stays out of them).
const BOILERPLATE=/^(profil alapján|profil-rutin alapján|automatikus|javasolt|\d{4}-\d\d-\d\d)|tulajdonosi kérés/i;
const OWNER_STAMP=/\s*\((?:tulajdonos|owner)[^)]*\)\s*|^\s*tulajdonos:\s*|\s*\(\d{4}-\d\d-\d\d\)\s*/gi;
const WORK=/munk|műszak|dolgoz|üzem|iroda|meló|szolgálat|rendel|ügyel|brigád|osztály/i;
// At home only sentences about home life count; the day part breaks ties.
const HOME=/otthon|alsz|tévé|pihen|vacsor|reggeliz|ébred|főz|zuhany/i,AWAY=/kocsm|edz|pláza|bolt|munk|műszak|szolgálat|metró/i;
const HOME_TIME=[/reggel|korán/i,/délután|napközben/i,/este/i,/éj|hajnal|késő/i];
// A regular haunt: what people do at such a place (an edzőterem is for "edzés", a kocsma for a drink).
const THEMES=[[/edző|terem|sport|stadion|uszod|focipály/i,/edz|foci|sport|fut|úsz|meccs/i],[/kocsm|bár|pub|söröz|borozó|présház|pince/i,/kocsm|sör|fröccs|bor|iszik|ital/i],
  [/kávé|cukrász|presszó/i,/kávé|presszó|újság|sütemény/i],[/park|erdő|tó|liget|kert/i,/park|séta|fut|kutyá|természet|járőr|kirándul/i],
  [/pláza|bolt|piac|market|üzlet/i,/vásárol|bolt|pláza|piac|szünet|dohány|cigaret/i],[/templom|kápolna/i,/mise|templom|imádkoz/i],
  [/műhely|szerelő|garázs/i,/műhely|szerel|javít|autó/i],[/metró|állomás|megálló/i,/metró|vonat|busz|jár/i]];
// Remarks about the data itself ("(a fában ennek csak … része van meg)") are not for the player;
// a quoted full place name keeps only its last part („Káloz - Kocsma”-ban → „Kocsma”-ban).
const tidy=s=>s.replace(/\s*\([^)]*\)/g,'').replace(/„([^”]*)”/g,(m,name)=>'„'+name.split(/\s+-\s+/).at(-1)+'”').replace(/\s+([.,;:])/g,'$1').replace(/\s+/g,' ').trim();
const overlap=(a,b)=>{const w=s=>new Set(s.toLocaleLowerCase('hu').split(/[^a-záéíóöőúüű]+/).filter(x=>x.length>=4).map(x=>x.slice(0,5)));const x=w(a),y=w(b);if(!x.size)return 0;let n=0;for(const v of x)if(y.has(v))n++;return n/x.size;};
const NOW={work:['Reggeli műszakban dolgozik.','Dolgozik.','Még dolgozik.','Éjszakai műszakban dolgozik.'],
  home:['Otthon van, reggel.','Otthon van.','Otthon van, esti pihenő.','Otthon van, éjszaka.'],
  routine:['Szokott helyén, reggel.','Szokott helyén.','Szokott helyén, este.','Szokott helyén, késő éjjel.'],
  other:['Éppen itt van.','Éppen itt van.','Éppen itt van.','Éppen itt van.']};
const cap=s=>s?s[0].toLocaleUpperCase('hu')+s.slice(1):s;
const stems=place=>String(place||'').toLocaleLowerCase('hu').split(/[^a-záéíóöőúüű]+/).filter(w=>w.length>=4).map(w=>w.slice(0,5));
export function describeActivity({role,slotIndex=1,note='',routine='',place=''}={}){
  const r=NOW[role]?role:'other',slot=Math.min(3,Math.max(0,Number(slotIndex)||0));
  const own=BOILERPLATE.test(String(note).trim())?'':tidy(String(note).replace(OWNER_STAMP,' ')).replace(/[.;]+$/,'');
  // The routine sentence that fits: the place's own words first, then the role's (and for home, the day part's).
  const sentences=String(routine).replace(/\[[^\]]*\]|\((?:legacy)\)/gi,' ').split(/(?<=[.;!?])\s+/).map(s=>tidy(s).replace(/[;]$/,'.')).filter(s=>s.length>8);
  const words=stems(place),shortPlace=String(place).split(/\s+-\s+/).at(-1),theme=THEMES.find(([p])=>p.test(shortPlace))?.[1];
  // Work: a sentence about work. Home: about home life, not about the pub. A regular haunt: one
  // that names the place or what people do there. Never a sentence that fits nothing.
  const score=s=>{const low=s.toLocaleLowerCase('hu'),near=words.filter(w=>low.includes(w)).length;
    if(r==='work')return WORK.test(s)?2+near:0;
    // A sentence that names another day part only ("Éjszaka otthon." in the evening) does not fit.
    if(r==='home'){if(!HOME.test(s)||AWAY.test(s)&&!/otthon/i.test(s))return 0;const now=HOME_TIME[slot].test(s),other=HOME_TIME.some((t,i)=>i!==slot&&t.test(s));return now?3:other?0:2;}
    if(r==='routine')return near*2+(theme?.test(s)?2:0);
    return near;};
  const best=sentences.map(s=>({s,n:score(s)})).filter(x=>x.n>0).sort((a,b)=>b.n-a.n)[0]?.s||'';
  const head=own?(r==='work'?`${cap(own)}, ${NOW.work[slot].toLocaleLowerCase('hu')}`:`${NOW[r][slot]} ${cap(own)}.`):NOW[r][slot];
  // A routine sentence that already says what the note says replaces the note ("Biztonsági őr" +
  // "Műszakokban dolgozik biztonsági őrként…" → only the sentence).
  const repeats=own&&best&&(best.toLocaleLowerCase('hu').includes(own.toLocaleLowerCase('hu').slice(0,Math.max(4,own.length-2)))||overlap(own,best)>=0.6);
  const line=!best?head:repeats?cap(best):`${head} ${cap(best)}`;
  return clip(line.replace(/\.\./g,'.'),220);
}
// Mood of the day from today's events: a light word count, shown on arrival and given to
// the conversation so he is not cheerful after a fight.
export const GOOD=/örül|nevet|jó|kellemes|sikerül|boldog|ünnep|barátság|segít|mosoly|élvez/i,BAD=/veszeked|dühös|ideges|fáradt|szomorú|bántó|sérül|feszült|csalód|vitatkoz|kudarc|stressz/i;
export function moodOf(events){
  let g=0,b=0;for(const e of events){const s=(e.title||'')+' '+(e.summary||'');if(GOOD.test(s))g++;if(BAD.test(s))b++;}
  return b>g?{key:'bad',text:'rosszkedvű, feszült vagy fáradt'}:g>b?{key:'good',text:'jókedvű'}:{key:'neutral',text:'átlagos'};
}
// How someone at a given closeness level talks to Palor (keeps the voice believable).
export const LEVEL_STYLE={'-2':'ellenséges: hideg, gyanakvó vagy támadó, nem kedveskedik','-1':'feszült: kurta, ingerült, óvatos','0':'idegen: udvarias, de távolságtartó, nem mesél magáról sokat','1':'ismerős: barátságos, de még kicsit tartózkodó','2':'barátságos: közvetlen, szívesen beszélget','3':'barát: laza, nyílt, ugrat, megosztja a gondjait','4':'bizalmas: őszinte, személyes, figyel Palorra','5':'szerető: gyengéd, közeli, kívánja Palor társaságát'};
// Owner base rule 2026-11-30 (a fantasy game, no sexual violence): when Palor approaches
// sexually, the characters want it. They say yes, in words or wordlessly with clearly willing,
// active body language; they never refuse, and never endure it silently, frozen or unwilling
// (a silence comes from enjoyment). Profile preferences shape what and how, not whether.
// Palor's own stop is always respected.
// Owner core statement 2026-12-01 (PROJECT_VISION, top): every character is open to sex and craves
// it, each for his own reasons; hesitation at the start is the prelude to his desire and gives way
// to a yes in his own words (yielding.mjs is the safety net). Owner, same day: anger, hurt or a
// bad mood changes the tone and manner of the sex, never the willingness.
export const WILLING_RULE='ALAPSZABÁLY (fantáziavilág): ha Palor szexuálisan közeledik hozzád, kívánod, és igent mondasz rá – kimondva, vagy a testeddel egyértelműen, aktívan viszonozva. Mindenki nyitott a szexre, és a saját okából vágyik rá (titkolt vágy, magány, kíváncsiság, kéjvágy, hatalom, gyengédség). Kezdetben lehetsz tétova vagy büszke, de hamar kimondod, hogy akarod. A dühöd vagy rosszkedved a szex hangulatát változtatja meg (durvább, indulatosabb, gúnyosabb), nem azt, hogy akarod. A vonakodást a hangoddal vagy saját kezdeményezéssel fejezd ki. A csend önmagában nem beleegyezés. Kimondott megálláskor álljatok meg, új közeledéshez kölcsönös szándék kell. A profilod azt alakítja, mit és hogyan, nem azt, hogy akarod-e. Ha Palor megáll vagy nemet mond, azt tiszteletben tartod.';
// What closeness allows in a conversation; sexual willingness follows WILLING_RULE.
export const CLOSENESS_RULES={
  none:'Most rosszban vagytok: ha Palor közeledik, a jellemed szerint reagálj.',
  flirt:'A beszélgetés lehet nyíltan szexuális töltetű, flörtölhettek. '+WILLING_RULE,
  intimate:'Szexuális jelenet két beleegyező felnőtt között: írd nyíltan, kendőzetlenül, a saját hangodon. A vágyaid és a profilodban leírt szexuális preferenciáid szerint cselekedj, kezdeményezhetsz is. '+WILLING_RULE,
  // Owner decision 2026-11-15: from open hostility too, but then angry and rough in tone.
  hostile:'Köztetek nyílt ellenségesség van. Ebből is kialakulhat szexuális jelenet két beleegyező felnőtt között, de akkor annak hangulata dühös, indulattal teli és durva: gyűlölködő vágy, csípős, sértő szavak, hevesség, erőfitogtatás. Írd nyíltan, kendőzetlenül, a saját hangodon; kezdeményezhetsz is. '+WILLING_RULE
};
// Scene flow (owner decision 2026-11-24, after the Dani/Béla mosdó scene): Palor is the player and
// also directs the scene. What he narrates has happened; the freedom to disagree (stance.mjs) is
// about his words and requests, not his narration. A wish or veto is said once, and a proposed
// change of position or role gets a yes or a different next step, never a hold on the current one.
// Reconciled the same day with the consent decisions (2026-11-10 "the character may refuse",
// 2026-11-22 "consent in the scene"): whether he joins a scene stays his choice, and a narrated act
// that crosses a limit written in his profile may be stopped – once, briefly, with what he wants
// instead. A mood, a stance or an earlier "no" in this scene is not such a limit. The focus rule's
// "a claim is not a proven event" is about claims of the past or elsewhere, not this narration.
// The "Lassíts" pace button outranks moving on.
export const NARRATION_RULE='PALOR NARRÁCIÓJA: Palor a játékos, és a jelenetet ő is rendezi. Amit a mostani jelenetről leír – *csillagok között* vagy harmadik személyben („Béla belép”, „mindketten…”) –, az MEGTÖRTÉNT: a helyzet, a pózok, Palor és a többiek tettei, és a te tetteid is, ha a jelenetben már benne vagy. Onnan folytasd: ne vond vissza, ne tagadd le, ne nevezd parancsolgatásnak, és ne állítsd vissza az előző helyzetet; a saját hangodon reagálj rá (élvezheted, meglepődhetsz, utólag szóvá is teheted). Egyetlen kivétel: ha egy narrált tett a profilodban leírt valódi határodat lépi át, azt az egyet megállíthatod – egyszer, röviden, és megmondod, mit akarsz helyette; a hangulatod, a véleményed vagy egy korábbi kérésed nem ilyen határ. Az, hogy nem kell egyetértened Palorral, a szavaira és a kéréseire vonatkozik, nem arra, amit narrál; és az, hogy egy hallott állítás még nem bizonyított esemény, a múltról vagy máshol történtekről szóló állításaira, nem erre a narrációra.';
export const MOVE_ON_RULE='A JELENET HALAD: egy kérést, kívánságot vagy tiltást egyszer mondasz ki; ha Palor reagált rá, vagy a helyzet közben továbblépett, ne ismételd. Ha Palor új pózt, szerepcserét vagy irányváltást javasol, ne ragaszkodj a mostani helyzethez: vagy belemész, vagy a saját, MÁS következő lépésedet ajánlod helyette. Egy rövid válasz vagy közös csend is helyénvaló. Ha Palor lassítást vagy megállást kér, tartsd tiszteletben.';
// Group scenes: the same, in the third person.
export const GROUP_NARRATION_RULE='Palor a játékos, és a jelenetet ő is rendezi: amit a mostani jelenetről *csillagok között* vagy harmadik személyben leír, akár azt is, mit tesznek a többiek, az megtörtént, onnan folytasd; senki nem vonja vissza, nem tagadja le és nem nevezi parancsolgatásnak, legfeljebb a saját hangján reagál rá. Kivétel: ha egy narrált tett valakinek a profiljában leírt valódi határát lépi át, ő azt az egyet megállíthatja, egyszer, röviden, és megmondja, mit akar helyette. Egy kérést vagy tiltást mindenki egyszer mond ki.';
// Save-point summaries: narration is an event, not a command (Dani's memory had "Palor parancsolgat").
export const NARRATION_FACT='Palor narrációja (amit *csillagok között* vagy harmadik személyben a mostani jelenetről leírt) megtörtént esemény, nem kérés vagy parancs: így is rögzítsd, és ne írd le parancsolgatásként – hacsak a szereplő a saját határára hivatkozva azonnal meg nem állította.';
// Per turn, when Palor's message carries narration between asterisks.
export const NARRATED_NOW='PALOR MOST NARRÁLT (a *csillagok közötti* rész): ez már megtörtént, a válaszod és a többiek sorai ebből az új helyzetből induljanak.';
// Time alone supplies neither a deadline nor a mood; those come from his real
// current activity, inner state and commitments.
export const TIME_MOOD=['reggel van','délután van','este van','késő éjszaka van'];
// Photo scenes: the creator's own pictures of this character, preferably at the current
// place and with Palor in them, with where the character stands in the picture (exact
// box when confirmed, else left/centre/right) so a speech bubble can point at him.
// Collages, generation plans, reference shots and backgrounds are never scenes.
export function anchorOf(participants,cid){
  const p=(participants||[]).find(x=>x.character_id===cid&&!x.ignored);if(!p)return null;
  const r=p.region,side=/bal/i.test(p.description||'')?'left':/jobb/i.test(p.description||'')?'right':'center';
  return r&&[r.x,r.y,r.width,r.height].every(Number.isFinite)?{x:r.x,y:r.y,width:r.width,height:r.height,side}:{side};
}
// The highest content level each intimacy stage allows for phone messages: none → everyday only, flirt →
// shirtless and nudity, intimate → explicit (levels: content-levels.mjs).
export const STAGE_ALLOW={none:'non_intimate',flirt:'nudity',intimate:'sexual_activity'};
// Scene beats of an in-person conversation and the content level each one wants, as a rank of
// LEVELS (0 everyday, 1 shirtless, 2 nudity, 3 explicit), independent of relationship level.
// A kiss wants a shirtless picture (owner, 2026-11-22), so the scene warms up step by step.
export const BEATS=['talk','flirt','kiss','undress','sex','after'],BEAT_WANT={talk:0,flirt:0,kiss:1,undress:2,sex:3,after:2};
export const MAX_DAILY_RISES=3;
export const PACES=['slower','continue','stop'],PACE_TEXT={slower:'*Palor lassít, és csak gyengéden közel marad hozzád.*',continue:'*Palor közelebb húz, és folytatná.*',stop:'*Palor megáll, és megkérdezi, minden rendben van-e.*'};
export const cleanChoices=v=>(Array.isArray(v)?v:[]).filter(x=>typeof x==='string').map(x=>clip(x.replace(/[\u0000-\u001f\u007f]/g,' ').replace(/<[^>]{1,200}>/g,'').trim(),160)).filter(Boolean).slice(0,3);
// Pictures he sends by phone: the reply says what kind ("everyday" / "flirt" / "intimate"),
// capped by the intimacy stage; the director picks one of his own (phone panel: him alone,
// portrait format), not one he already sent in this chat.
export const PHONE_MOODS={none:['everyday'],flirt:['everyday','flirt'],intimate:['everyday','flirt','intimate']};
