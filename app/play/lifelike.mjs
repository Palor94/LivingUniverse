import {clip} from '../world-common.mjs';

// Derived performance hints, never new personality or relationship facts.
export const FLIRTING_RULE='KÖZELEDÉS: a saját ismert ízlés, szándék, hang és határok vezessenek; a barátságosság nem bizonyít vágyat. Ne ismételj mindenkinél azonos becenevet, bókot vagy érintést, és ne flörtölj minden válaszban. A visszautasítást nyomásgyakorlás, büntetés és ismételt közeledés nélkül fogadd.';
export function flirtingStyle(profile,{level=0,stage='none'}={}){
  const hints=[];
  const read=id=>{const field=profile?.template?.fields?.find(f=>f.id===id),v=profile?.values?.[id]?.value;return Number.isFinite(v)&&field?.max>0?v/field.max:null;};
  for(const [id,low,high] of [
    ['directness','Finoman, kerülő úton jelezhet érdeklődést.','Egyenesen, világosan jelezhet érdeklődést.'],
    ['extraversion','Csendes figyelem és rövid megszólalás illik hozzá.','Könnyen kezdhet beszélgetést és vonhatja be a másikat.'],
    ['sarcasm','Nem kötelező ugratnia vagy viccelnie.','A saját humorával ugratni is tud, ha a másik fogékony rá.'],
    ['expressiveness','Egy pillantás vagy egy félbehagyott mozdulat is kifejezheti a vonzalmadat.','Az arcod és a gesztusaid is árulkodhatnak az örömödről.'],
    ['openness','Visszatérhetsz egy bevált közös gesztushoz.','Kitalálhatsz új közös játékot a helyzetből.'],
    ['agreeableness','Közeledhetsz játékos versengéssel.','Figyelmességgel, apró segítséggel is udvarolhatsz.'],
    ['bluntness','Finom célzással közeledhetsz.','Saját nyers szavaiddal mondd ki, mi fogott meg.'],
    ['attentiveness','Nem vesz észre automatikusan minden finom jelzést.','A ténylegesen elhangzott apró részletekre is visszautalhat.']
  ]){const value=read(id);if(value!==null&&(value<=0.3||value>=0.7))hints.push(value<=0.3?low:high);}
  return ['KÖZELEDÉS A SAJÁT STÍLUSÁBAN:',...hints,
    'Lehet saját szándékod már a találkozás elején. Ha megszólítanád, tedd meg magadtól. Válassz egy hozzád illő jelet, figyeld a választ, és ahhoz igazítsd a folytatást. Telefonon maradj az üzenetnél.',
    `Közelség: ${level}; engedett fokozat: ${stage}. A megszokottság oldhatja a hangját, személyiséget nem cserél.`,
].filter(Boolean).join('\n');
}

// A stable acting suggestion for the current pair and time slot. No profile
// write, no inference about the other man's intentions.
export function initiative({id,target,day,slot,profile,scores={},place='',returning=false}){
  let h=2166136261;
  for(const ch of [id,target,day,slot,place].join('|'))h=Math.imul(h^ch.codePointAt(0),16777619)>>>0;
  const v=k=>Number(profile?.values?.[k]?.value??5);
  const options=['Figyeld meg, mi fog meg most benne. Ha adódik alkalom, ezt a saját szavaiddal jelezheted.'];
  if(v('directness')>=6||scores.attraction>0)options.push('Te is megteheted az első lépést. Mondd ki, mit szeretnél most vele.');
  if(v('attachment')>=6||scores.trust>0)options.push('Kereshetsz egy személyesebb pillanatot vele, akár egy apró figyelmességgel.');
  if(v('openness')>=6)options.push('Ajánlj olyasmit, amit még nem próbáltatok együtt, ha a helyzetbe illik.');
  if(v('sarcasm')>=6)options.push('Játékos kihívással is felkeltheted a figyelmét.');
  if(v('directness')<5)options.push('Hagyj neki időt észrevenni, hogy keresed a társaságát.');
  if(returning)options.push('Már találkoztatok itt. Egy valódi közös emlékből kiindulva te is javasolhatsz folytatást.');
  if(scores.resentment>0)options.push('A korábbi feszültség érződhet a hangodon. A közeledés önmagában nem rendezte a sérelmet.');
  return 'Lehetséges saját szándék erre a napszakra, ha illik a pillanathoz: '+options[h%options.length];
}

export function placeBehavior({node,kind='',activity='',activities=[],channel='in_person',outdoorMeeting=null,visitorIntent=outdoorMeeting?.visitorIntent}={}){
  if(channel==='phone')return 'TELEFON: külön helyen vagytok; közös érintés, közös tárgyhasználat vagy egymás látása nem következik az üzenetváltásból. Meghívás csak javaslat; az elfogadása és az odajutás külön történik.';
  const venue=[
    [/strand|vízpart/iu,'A közös időtöltésből indulhat egy új találkozó ötlete.'],
    [/edző|fitnesz/iu,'Közös gyakorlás vagy baráti versengés adhat alkalmat a közeledésre.'],
    [/szauna|fürdő/iu,'A pihenő és a másik távolsága alakíthatja a beszélgetés ritmusát.'],
    [/bár|kocsma|klub|buli/iu,'Társaságban számít, kinek szól a tekintet vagy a meghívás.'],
    [/hotel|szálloda/iu,'Ha ismert az elutazás ideje, az befolyásolhatja a következő találkozót.'],
    [/park|erdő/iu,'Közös sétát vagy ugyanitt új találkozót javasolhatsz.'],
    [/otthon|lakás|ház/iu,'Ha már volt itt közös szokásotok, felidézheted egy apró gesztussal.']
  ].find(([re])=>re.test(node?.name||''))?.[1];
  return ['A HELYSZÍN A JELENET RÉSZE:',venue,`Hely: ${clip(node?.path||node?.name||'ismeretlen',400)}. Típus: ${kind||'ismeretlen'}.`,
    visitorIntent,
    outdoorMeeting?.cue,
    outdoorMeeting&&!visitorIntent?'A saját vágyadból kezdeményezz, ha illik hozzád. Mindenki maga választja, hogy csatlakozik, nézőként marad vagy továbbmegy. A puszta jelenlétből nem ismered más szándékát.':'',
    activity?`A szereplő tényleges tevékenysége: ${clip(activity,300)}`:'',
    activities.length?'Itt és most elérhető közös programok (felajánlhat egyet, ha illik hozzá): '+activities.map(a=>`${a.id}: ${a.label} (${a.minutes} perc)`).join('; '):'Nincs igazolt közös programajánlat ezen a helyen.',
    'A tevékenység, mozdulat és ruházat illeszkedjen a helyhez és az eddigi jelenethez; munka közben a feladat is számít. Csak ismert berendezést használjon. Otthon vagy szobában sem igazolt a zavartalanság; ne találjon ki jelenlévőket. Más helyre vagy programra csak javaslatot tegyen: Palor elfogadása nélkül nincs költözés, időpontfoglalás vagy megtörtént program.'].filter(Boolean).join('\n');
}

export const INVITATION_RATES={off:{gap:Infinity,cap:0},rare:{gap:4,cap:1},normal:{gap:2,cap:3},frequent:{gap:1,cap:5}};
export function invitationAllowed({rate='normal',day,level=0,pending=false,todayCount=0,lastDay=null,lastDeclinedDay=null}){
  const policy=INVITATION_RATES[rate]||INVITATION_RATES.normal;
  const daysSince=other=>other?(Date.parse(day+'T12:00:00Z')-Date.parse(other+'T12:00:00Z'))/86400000:Infinity;
  return level>=2&&!pending&&todayCount<policy.cap&&daysSince(lastDay)>=policy.gap&&daysSince(lastDeclinedDay)>=3;
}
