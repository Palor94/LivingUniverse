// Authored, non-explicit scene direction. Only spoken player choices become history.
export const BEACH_LINES={
  challenge:'Na jó, győzz meg: mitől ez a legjobb hely a parton?',
  tease:'Ez elég gyenge idegenvezetés. A kilátáson kívül mit tudsz felhozni?',
  spark:'Lehet, hogy nem is a hely miatt maradnék. Hanem miattad.',
  company:'Nekem tetszik itt a társaság. Maradjunk még egy kicsit?',
  pair:'Én most kettesben lennék veled. Van hozzá kedved?',
  stroll:'Sétáljunk egyet kettesben?',
  lead:'Ma én mutatok neked egy helyet. Van kedved velem jönni?',
  round:'Én mondok egy okot, amiért maradnék, aztán ti jöttök!',
  decline:'Köszönöm, de ma nem szeretnék közeledni. Beszélgetni azért szívesen beszélgetek.',
  other:'Ma inkább mással ismerkednék. Örülök, hogy beszélgettünk.',
};
const L=BEACH_LINES;
const entries=[
  ['game',L.challenge,'Még mindig szerinted ez a legjobb hely? Ma erősebb érveket várok.'],
  ['tease',L.tease,'Na, fejlődött az idegenvezetésed a múltkori óta?'],
  ['spark',L.spark,'Múltkor elárultam, miért maradnék. Most te jössz.'],
  ['pair',L.pair,'Múltkor kettesben szerettem volna lenni veled. Most neked mihez van kedved?'],
  ['company',L.company,'Legutóbb én marasztaltam a társaságot. Ma milyen hangulatod van?'],
  ['decline',L.decline,'Szia. Jó újra látni. Hogy telt a napod?'],
  ['other',L.other,'Szia. Örülök, hogy összefutottunk. Hogy vagy?'],
];
const normalize=text=>String(text||'').normalize('NFC').trim().replace(/\s+/gu,' ').toLocaleLowerCase('hu');
// Match complete utterances only. A quotation, a hypothetical or a mixed
// sentence belongs to the normal conversation, never to the branch ledger.
const phrasing=[
  ['decline',/^(?:(?:ma|most) )?(?:inkabb )?(?:ne menjunk felre|ne maradjunk kettesben|nem szeretnek (?:felremenni|kettesben (?:lenni|maradni))|megsem szeretnek felremenni|megsem akarok kettesben maradni|megsem menjunk felre)$/u],
  ['pair',/^(?:(?:ma|most) )?(?:(?:maradjunk|maradnank|lehetnenk|legyunk) (?:egy kicsit )?kettesben|kettesben (?:maradnank|maradjunk|lehetnenk|legyunk)|menjunk felre(?: kettesben)?|van kedved (?:velem )?felrejonni|szeretnek (?:veled )?kettesben (?:maradni|lenni))(?: veled)?(?: egy kicsit)?$/u],
  ['company',/^(?:nekem jo itt,? )?(?:(?:ma|most) )?(?:inkabb )?maradjunk (?:itt )?(?:a tobbiekkel|a tarsasaggal|a tarsasagban|mind egyutt)(?: egy kicsit)?$/u],
  ['other',/^(?:(?:ma|most) )?(?:inkabb )?massal (?:ismerkednek|szeretnek ismerkedni)$/u],
];
export function beachChoice(text){
  const raw=normalize(text);
  if([L.stroll,L.lead].some(line=>normalize(line)===raw))return entries.find(([id])=>id==='pair');
  if(normalize(L.round)===raw)return entries.find(([id])=>id==='company');
  const exact=entries.find(([,line,callback])=>[line,callback].some(x=>normalize(x)===raw));
  if(exact)return exact;
  const plain=raw.normalize('NFD').replace(/\p{M}/gu,'').replace(/[.!?]+$/u,'');
  const match=phrasing.find(([,pattern])=>pattern.test(plain));
  return match&&entries.find(([id])=>id===match[0]);
}
export const beachCallback=kind=>entries.find(([id])=>'beach_'+id===kind)?.[2];
export function beachNext(text,goodbye){
  const kind=beachChoice(text)?.[0];
  if(kind==='game')return [L.pair,L.tease,L.decline];
  if(kind==='tease')return [L.spark,L.company,L.decline];
  if(kind==='spark')return [L.pair,L.company,L.decline];
  if(kind==='company')return [L.spark,L.other,goodbye];
  return null;
}
export function beachDirection({style,group,last,current}){
  const kind=(current||last)?.kind;
  const base='PARTI TALÁLKOZÁS – A LEGJOBB HELY. Nem kötelező szövegkönyv: előbb Palor mostani mondatára felelj. A saját profilod hangján, röviden, egyetlen jelenetlépéssel haladj; Palor reakcióját ne írd meg. A hely, öltözet és jelenlévők tényeit a jelenetből vedd; ne találj ki kelléket, múltat vagy megállapodást.';
  let beat;
  if(kind==='beach_decline'||kind==='beach_other')beat='A korábbi döntést fogadd el könnyedén. Egy barátságos, hétköznapi megjegyzés elég; ne kérj indoklást, ne versengj és ne kínáld újra a közeledést. Új irányt csak Palor mostani kezdeményezése nyisson.';
  else if(kind==='beach_company')beat='Palor a társaságot marasztalta. Ha most is illik, vond be a ténylegesen jelenlévőket egy játékos kérdésbe: ki mitől nevezne egy helyet jónak? Ne csinálj belőle automatikusan kettesben találkozót.';
  else if(kind==='beach_pair')beat='Palor kettesben szeretett volna lenni veled. A saját kedved szerint válaszolj konkrétan, vagy ajánlj más lehetőséget. A felvetés nem igazol elfogadást, közös sétát vagy intim múltat; az átmenet a rendes meghívás és utazás útján történik.';
  else if(kind==='beach_spark')beat='Palor elárulta, hogy miattad maradna. Ne kérj újabb bizonyítékot. Ha kölcsönös, most te vállalj egy személyes, játékos mondatot vagy egy választható közös ötletet. Ha nem, őszintén és kedvesen felelj.';
  else if(kind==='beach_game'||kind==='beach_tease')beat='Palor próbára tette az idegenvezetésedet. Mondj egy rövid, szellemes érvet a hely mellett; a második lehet finom célzás a társaságára, ha illik hozzád. A csipkelődésre ne sértődéssel vagy újabb vizsgáztatással felelj. Visszatéréskor egyetlen utalással fordítsd meg: most ő ajánlhat valamit. Ne ismételd az egész nyitójelenetet.';
  else beat=style==='shore'?'Első jelenetötlet: a part legjobb helyén lehet incselkedni. Saját stílusodban ajánlj társaságot vagy játékosan állítsd, hogy innen a legjobb a part. Hagyj helyet annak, hogy Palor vitassa, flörtöljön, vagy csak köszönjön. Ne ugorj azonnal testi közeledésre.':'A Nádasban előbb vedd észre Palort és szólítsd meg saját stílusodban. Egy könnyed kérdés vagy ismerős tréfa lehet a nyitás; a jelenlét nem jelent beleegyezést.';
  const reversal=!current&&last&&(kind==='beach_pair'?
    (last.walked?'Az előző beszélgetés a másik helyen folytatódott. Fordítsd meg a helyzetet, kérd meg Palort, ma ő mutasson neked helyet.':
      'Most te hívd meg Palort egy közös sétára, ha van hozzá kedved. Várd meg a döntését.')+
      ' Ha te ajánlod a sétát vagy azt kéred, hogy ő mutasson egy helyet, a JSON walk_offer mezőjébe a kimondott kérdésed pontos szövegét írd.':
    kind==='beach_company'?'Indíts egy játékos kört a közös élményből. Minden jelenlévő mondhat egy okot, amiért érdemes itt maradni.':'');
  return [base,last?'VISSZATÉRÉS: csak az alább idézett, közösen hallott mondat biztos; nincs kötelező vonzalom vagy féltékenység.':'',beat,reversal,group?'Csak minden jelenlévő által hallott előzményt idézz közösen; a külön beszélgetések titkai nem közös emlékek.':''].filter(Boolean).join('\n');
}
