import {featuredKey} from '../public/play-featured-cast.js';
import {intimateStyle,personalStep} from './intimate-style.mjs';
import {draw,scale01} from '../wants.mjs';
import {onPatrol,timedHomeHobby} from './featured-places.mjs';
import {chooseInvitationLine,desireVoice} from './desire.mjs';

// These are playable lines and preferences among available actions. They
// neither set profile values nor report a completed activity or encounter.
function voice(wish,kind,ordinary,publicLine,first,alternate,step,question){
  return {wish,kind,ordinary,publicLine,openings:[first,alternate],step,question};
}
const voices={
  pakozdi:voice('lead','lead',
    'Hadd döntsem el ma én, mire szánjuk ezt a tíz percet. Meghallgatsz?',
    'Palorka, volna pár perced csak rám? Valahol, ahol nem hallanak.',
    'Palorka… én most lefeküdnék veled. Te hogy vagy ezzel?',
    'Ezt most rövidre fogom. Kívánlak. Volna kedved velem szeretkezni?',
    'lead','Ma én kezdeném. Hozzád hajolhatok egy csókra?'),
  attila:voice('game','challenge',
    'Na, doktor úr, fogadjunk, melyikünk bírja tovább szó nélkül?',
    'Doktor úr, van egy ötletem. Félrevonulunk kettesben?',
    'Na, doktor úr. Én bizony lefeküdnék veled. Te is?',
    'Hát, duma helyett inkább szeretkeznék veled. Benne vagy?',
    'kiss','Egy csókkal kezdeném, aztán meglátjuk. Jöhet?'),
  dani:voice('close','closeness',
    'Na… mondanék valamit csak neked. Maradnál velem egy kicsit?',
    'Figyelj, kettesben könnyebb lenne. Jössz egy kicsit arrébb?',
    'Hú, ezt nehéz kimondani. Lefeküdnék veled. Lenne kedved?',
    'Na, szóval… kívánlak. Szeretkeznél velem?',
    'slow','Lassan, jó? Előbb csak megfognám a kezed.'),
  dezso:voice('lead','lead',
    'Drága kollégám, egy percre átengednéd nekem a szót? Van egy javaslatom.',
    'Öreg, lenne hozzád egy egészen magánjellegű kérdésem. Félreállunk?',
    'Öreg, én most nagyon szívesen lefeküdnék veled. Mit szólsz?',
    'Drága kollégám, szeretnék veled szeretkezni. Te hogy látod a dolgot?',
    'ask','Ha most egészen őszinték vagyunk, te mivel kezdenéd?'),
  marko:voice('game','challenge',
    'Fogadjunk, hogy hamarabb elröhögöd magad, mint én! Állod?',
    'Súghatok valamit? Kicsit arrébb, csak ketten.',
    'Most komolyan. Volna kedved velem lefeküdni?',
    'Most meg úgy szeretkeznék veled. Benne vagy?',
    'play','Aki előbb elneveti magát, az kér egy csókot. Játszol?'),
  norbi:voice('close','closeness',
    'Hé, csak te meg én. Maradsz egy kicsit?',
    'Na, szökjünk meg egy percre? Csak neked mondanék valamit.',
    'Na jó, kibököm. Le akarok feküdni veled. Van kedved?',
    'De nagyon kívánlak ma! Szeretkeznél velem?',
    'hold','Előbb jó szorosan megölelnélek. Szabad?'),
  nicolas:voice('game','challenge',
    'Na, tesó, gondolj egy számra! Fogadjunk, hogy kitalálom?',
    'Hé, tesó, van egy ötletem kettőnkre. Eljössz oda, ahol elmondhatom?',
    'Na, most ne röhögj ki. Nagyon lefeküdnék veled. Benne vagy?',
    'Durva, mennyire kívánlak! Te is szeretkeznél velem?',
    'play','Felelsz vagy mersz? Én kezdek egy vallomással.'),
  peter:voice('lead','lead',
    'Van egy ötletem. Két perc az egész. Rám bízod?',
    'Négyszemközt lenne jó beszélni. Ráérsz egy kicsit?',
    'Szeretnék veled lefeküdni. Most kimondtam. Te mit szeretnél?',
    'Kívánlak. Szeretkeznél velem, ha most ráérünk?',
    'touch','Megfoghatom a kezed? Nekem az volna a jó kezdés.'),
  domi:voice('game','challenge',
    'Na, farkasszemet nézünk? Aki pislog, veszít.',
    'Na, gyere már kicsit arrébb! Kérdezhetek valamit kettesben?',
    'Röhögök itt, pedig komolyan mondom. Lefeküdnék veled. Te velem?',
    'Most figyelj rám egy kicsit. Kívánlak. Szeretkeznél velem?',
    'lead','Akkor hadd kezdjem én. Magamhoz húzhatlak?'),
  mark:voice('close','closeness',
    'Doktor úr, kaphatok öt percet? Csak magunknak, mindenféle ügy nélkül.',
    'Doktor úr, valami személyes. Sétálunk egyet kettesben?',
    'Doktor úr, volna kedved velem lefeküdni? Most kivételesen komolyan kérdezem.',
    'Most hagyjuk a doktor urat. Kívánlak. Szeretkeznél velem?',
    'kiss','Most csak Márk vagyok. Megcsókolhatlak?'),
  jiwan:voice('close','closeness',
    'Maradj még, jó? Most annak örülnék, ha csak ketten beszélgetnénk.',
    'Ezt most csak neked mondanám. Van egy nyugodt perced velem?',
    'Ezt magyarul akarom mondani. Kívánlak. Szeretkeznél velem?',
    'Palor, szeretnék lefeküdni veled. Te is?',
    'slow','Lassan szeretném. Maradhatnék először egy kicsit az ölelésedben?'),
  kornel:voice('lead','lead',
    'Most van egy tervem, papír nélkül. Elmondjam?',
    'Ez két emberre van tervezve. Találunk valahol egy csendes sarkot?',
    'Van egy egészen egyszerű tervem. Szeretkeznék veled. Mit szólsz?',
    'Ennyit a tervezésről. Lefeküdnék veled. Van kedved?',
    'ask','Egy kérdés. Szeretnéd, hogy én csókoljalak meg először?'),
  zoli:voice('close','closeness',
    'Van pár perced? Jó lenne itt csak veled lenni.',
    'Most kettesben lenne jó. Kijössz egy percre?',
    'Rövid leszek. Lefeküdnék veled. Te?',
    'Ma ehhez volna kedvem. Szeretkeznél velem?',
    'kiss','Egy csók, csak úgy. Mehet?'),
  barni:voice('close','closeness',
    'Ha most kettőnknek jutna egy kis csend, maradnál?',
    'Szívesen mondanék valamit, csak túl sok itt a fül. Arrébb jössz velem?',
    'Most nem bánnám, ha megállna egy kicsit az idő. Szeretkeznél velem?',
    'Lefeküdnék veled. Ez volt a legnehezebb mondatom ma. Te mit gondolsz?',
    'hold','Jólesne most átölelni téged. Van kedved hozzá?'),
  abel:voice('game','challenge',
    'Fogadjunk egy kávéban, hogy előbb tudlak megnevettetni, mint te engem?',
    'Most kéne egy jó szöveg. Vagy elég, ha megkérlek, hogy gyere velem kettesben?',
    'Fél óráig tudnám magyarázni. Inkább röviden. Szeretkeznél velem?',
    'Jó, vállalom a kockázatot. Lefeküdnék veled. Te mit szeretnél?',
    'follow','Most szívesen hagynám, hogy te kezdj. Neked mi esne jól?'),
  gabor:voice('lead','lead',
    'Egy ötlet erejéig rám bízod magad? Esküszöm, rövid leszek.',
    'Lenne egy személyes kérdésem. Félrevonulunk egy kicsit?',
    'Most minden formaság nélkül. Kívánlak. Lefeküdnél velem?',
    'Én most szeretkeznék veled. Mit szólsz hozzá, ha kettesben maradunk?',
    'hold','Először csak egy hosszú ölelésre gondoltam. Neked is jólesne?')
};

// A man's way of starting something, not a new profile field. Even a sparse
// profile gets a stable choice. No quotations from the card leave this module.
const approaches={
  playful:['game','challenge','play','Van egy fogadásom. Veszíteni is megéri. Beszállsz?','Próbáljuk ki, melyikünk neveti el magát előbb?'],
  tender:['close','closeness','hold','Jólesne pár perc csak veled. Maradsz?','Húzódjunk kicsit félre? Szeretnék rád figyelni.'],
  attentive:['close','closeness','ask','Most rád lennék kíváncsi. Beszélgessünk kettesben?','Elmondod négyszemközt, hogy vagy mostanában?'],
  blunt:['lead','lead','touch','Van egy ötletem. Elmondjam kereken?','Kezdenék én, ha benne vagy. Mondhatom?'],
  direct:['lead','lead','kiss','Én már tudom, mit csinálnék veled. Kíváncsi vagy rá?','Hadd mondjam el, mire gondoltam. Meghallgatsz?'],
  brief:['close','closeness','slow','Ketten. Pár perc. Jó?','Maradnál? Csak velem.'],
  quiet:['close','closeness','slow','Kérdezhetnék valamit, ha csak ketten vagyunk?','Lenne rám egy nyugodt perced?'],
  curious:['game','challenge','follow','Tippeljünk egymás gondolatára? Az első kérdés a tiéd.','Egy kérdés tőlem, egy tőled. Játszunk?'],
  lead:['lead','lead','lead','Hadd találjak ki most én valamit kettőnknek. Mit szólsz?','Ma én mondanám az első ötletet. Érdekel?'],
  warm:['close','closeness','hold','De jó, hogy itt vagy! Maradnál velem egy kicsit kettesben?','Most csak veled beszélgetnék. Mit szólsz?'],
  candid:['lead','lead','ask','Van valami, amit jó lenne kimondani. Kezdhetem?','Hadd kérdezzek valamit egészen őszintén. Szabad?'],
  private:['close','closeness','privacy','Mondanék valamit, amit csak neked szánok. Félrevonulunk?','Keresünk egy csendesebb sarkot kettőnknek?']
};
export function invitationStyle(id,profile){
  if(!id||id.startsWith('guest:'))return null;
  const authored=voices[featuredKey(id)];
  if(authored)return authored;
  const register=desireVoice(profile,id);
  const [wish,kind,step,...lines]=approaches[register];
  return {wish,kind,step,ordinary:lines[Math.floor(draw(id+'|ordinary')*lines.length)],register};
}

// Keep the plan stable for the pair over the day, even when they change
// rooms. A more specific wish or shared gesture takes priority in desireExchange.
export function personalPlan(actor,context,baseWish,returning){
  const style=invitationStyle(actor.id,actor.profile);
  if(!style)return;
  if(baseWish==='lead')return 'lead';
  if(baseWish==='game')return 'play';
  if(baseWish==='close'&&style.step!=='privacy')return 'hold';
  if(actor.privateLeisure){
    const step=personalStep(actor.profile,style.step,returning);
    if(step!==style.step)return step;
  }
  if(!returning)return style.step;
  const possible=style.step==='privacy'?['privacy','ask']:style.step==='slow'?['slow','hold']:['ask','play',style.step,'follow'];
  return possible[Math.floor(draw(JSON.stringify([actor.id,context.pid,context.day,'plan']))*possible.length)];
}

// A timed home/coffee slot is not necessarily a task. The scene supplies
// the location match; the actual current occupation still has veto power.
export function personalFree(actor,c){
  const r=actor?.reason;
  if(!r||!actor.id||actor.id.startsWith('guest:')||actor.leisureBlocked||actor.resting||r.work||onPatrol(r)||r.role==='work'||r.fixed||r.hygiene||
     r.localPause||r.street_walk||r.cycle||r.short_visit&&!timedHomeHobby(actor.id,r)||r.privacy==='secret')return false;
  const visitor=actor.publicLeisure&&['occasional_visit','passerby'].includes(r.kind);
  if(!visitor&&!['schedule','place','intent_visit'].includes(r.kind)||r.location_id&&r.location_id!==c.location)return false;
  if(actor.privateLeisure?c.occupants!==1:r.privacy&&r.privacy!=='public')return false;
  return !/alszik|alvás|szund|lepihen|lefekszik|csak pihen|magányra vágyik|egyedül szeretne|kimerült|zuhany|mosak|fürdő|fogmos|vécé|fogat mos|öltöz|műszakban|dolgozik|szolgálatban|túlóráz|vizsgá|tanul|útnak indul|épp(?:en)? (?:el)?indul|elindul|indulásra készül|beszáll az autóba/iu.test(r.activity||'');
}

// A private attraction can compete with the character's own current wish.
// The same actor, partner, location and slot always get the same roll.
export function personalInterest({actor,context,baseWish,seed,returning,scores={},own,deferred}){
  const style=invitationStyle(actor.id,actor.profile);
  if(!style||context.rate==='off'||context.occupants!==1||own||deferred||
     !['pleasure','close','lead','game','again','company'].includes(baseWish))return false;
  if(baseWish==='again'&&!returning&&!scores.attraction)return false;
  // Don't displace a plain greeting at a public stop solely because a new
  // character has no profile yet. A bodily wish is sufficient on its own.
  const privateRoom=!!actor.privateLeisure;
  const personal=privateRoom&&actor.profile?.values?.desire_spark?.value?intimateStyle(actor.profile):null;
  if(style.register&&baseWish!=='pleasure'&&!personal?.authored&&
     !returning&&!scores.attraction&&!actor.profile?.values?.intimacy?.value&&context.rate!=='frequent')return false;
  // With time alone, a compatible wish can start an invitation even if
  // the old generic intimacy field was never filled. Keep the same roll.
  const match={lead:['lead'],close:['hold','touch','slow','kiss'],game:['play'],company:['follow','play']}[baseWish];
  const fit=personal&&match?.some(k=>personal.ranked.slice(0,2).includes(k));
  const motive=({lead:'autonomy',close:'attachment',company:'attachment',game:'reward'})[baseWish]||'reward';
  const strength=scale01(actor.profile,motive)??.5;
  const affinity=(scores.attraction>0 ? .1 : 0)+(scores.trust>0 ? .04 : 0);
  const probability=(baseWish==='pleasure' ? .72 : .04)+(privateRoom ? .09 : 0)+strength*.13+
    (baseWish===style.wish ? .12 : 0)+(returning ? .21 : 0)+affinity+(fit ? .16 : 0);
  const rate=context.rate==='rare' ? .38 : context.rate==='frequent'?1.65:1;
  return draw(seed+'|personal-desire')<Math.min(.95,probability*rate);
}

// Two fresh callbacks per authored voice and a public question that goes
// beyond repeating the request to speak privately. No past action is implied.
const nextLines={
  pakozdi:['Palorka, legutóbb is téged akartalak. Ma is lefeküdnék veled. Mit szólsz?',
    'A múltkori igened felbátorított. Szeretkeznél ma velem?',
    'Palorka, ezt a pár percet kérhetem most csak magamnak? Kívánlak.',
    'Rám bízod, merre induljunk, vagy te választasz?'],
  attila:['Doktor úr, legutóbb megérte kinyitni a számat. Lefeküdnél velem?',
    'Na, a múltkor felbátorítottál. Most volna kedved velem szeretkezni?',
    'Doktor úr, hagyjuk a találgatást. Kívánlak. Van egy perced csak rám?',
    'Na, melyikünk talál hamarabb egy nyugodt sarkot?'],
  dani:['A múltkor… örültem, hogy te is így érzel. Lefeküdnél velem?',
    'Figyelj, legutóbb is izgultam. Most megint szeretkeznék veled. Te is?',
    'Hú, kimondom. Kívánlak. Beszélhetnénk valahol nyugodtan?',
    'Várjunk itt egy kicsit, vagy menjünk arrébb?'],
  dezso:['Kollégám, jólesett a múltkori válaszod. Lefeküdnél velem?',
    'Öreg, legutóbb mindketten akartuk. Ma is szeretkeznél velem?',
    'Öreg, ezt négyszemközt volna jó megbeszélni. Kívánlak. Ráérsz?',
    'Hol folytathatnánk ezt zavartalanul?'],
  marko:['Még a múltkori igeneden vigyorgok. Lefeküdnél velem?',
    'Na, legutóbb is bejött, hogy megkérdeztem. Szeretkeznél velem?',
    'Súgok egyet. Kívánlak. Eljössz velem egy kicsit?',
    'Tudsz egy helyet, ahol nem kell suttognom?'],
  norbi:['Na, legutóbb téged se kellett félteni. Lefeküdnél velem?',
    'Hé, a múltkor azt mondtad, te is kívánsz! Most szeretkeznél velem?',
    'Hé, te meg én, pár perc kettesben? Kívánlak.',
    'Na, induljunk, vagy várjuk meg, amíg lesz egy kis nyugtunk?'],
  nicolas:['Tesó, legutóbb tökre örültem a válaszodnak. Szeretkeznél velem?',
    'Tudod, a múltkor óta nem megy ki a fejemből. Lefeküdnél velem?',
    'Hé, tesó. Kívánlak. Kerítünk egy kis időt magunknak?',
    'Te mutatsz egy jó helyet, vagy én találjak ki valamit?'],
  peter:['A múltkori igened adott egy ötletet. Lefeküdnél velem?',
    'Legutóbb is így éreztem. Szeretkeznék veled. Te?',
    'Egy percre gyere velem, jó? Kívánlak.',
    'Mondjak én egy ötletet, hol lehetnénk nyugton?'],
  domi:['A múltkor tök komolyan gondoltam. Most is. Lefeküdnél velem?',
    'Na, legutóbb is mertem. Lenne ma kedved velem szeretkezni?',
    'Kívánlak. Na, jössz velem pár percre?',
    'Mutatsz egy csendes helyet, vagy ezt is én találjam ki?'],
  mark:['Doktor úr, a múltkor örültem, hogy te is kívánsz. Lefeküdnél velem?',
    'Palor, legutóbb már ki mertem mondani. Most is szeretkeznék veled. Te mit szeretnél?',
    'Palor, most egy percre csak téged szeretnélek. Kívánlak. Eljössz velem?',
    'Most hová mennél szívesen velem?'],
  jiwan:['Palor, a múltkor jó volt hallani, hogy te is akarod. Szeretkeznél velem?',
    'Mint legutóbb, most is kívánlak. Lefeküdnél velem?',
    'Palor, van egy kis időd rám? Kívánlak.',
    'Merre lenne egy kis csend kettőnknek?'],
  kornel:['A múltkori válaszod tetszett. Most is volna kedved velem szeretkezni?',
    'Legutóbb igent mondtál. Van kedved ma is velem lefeküdni?',
    'Kívánlak. Van egy egyszerű tervem, két emberre. Félreállunk?',
    'Az első lépés egy nyugodt hely volna. Választasz te?'],
  zoli:['Legutóbb igent mondtál. Ma lefeküdnél velem?',
    'Mint a múltkor. Én szeretkeznék veled. És te?',
    'Kívánlak. Van pár perced?',
    'Maradjunk vagy menjünk arrébb?'],
  barni:['A múltkor úgy örültem a válaszodnak. Volna kedved velem szeretkezni?',
    'Legutóbb is sokáig gyűjtöttem hozzá a bátorságot. Lefeküdnél velem?',
    'Ezt csak neked… Kívánlak. Lenne pár percünk egymásra?',
    'Neked hol volna jó? Én csak egy kis csendre vágyom veled.'],
  abel:['Legutóbb sikerült rövidre fognom. Lefeküdnél velem?',
    'Na, a múltkor óta megint van bátorságom. Most szeretkeznél velem?',
    'Kívánlak. Hű, ez így egész rövid lett. Kijössz egy percre?',
    'Tudsz egy helyet, ahol nem kell ilyen halkan beszélnem?'],
  gabor:['Legutóbb jólesett az igened. Ma volna kedved velem szeretkezni?',
    'Eszembe jutott, amit a múltkor mondtál. Volna kedved velem lefeküdni?',
    'Kívánlak. Szeretnék pár percet veled négyszemközt. Mit szólsz?',
    'Van valami ötleted, hol folytassuk ezt kettesben?']
};
const publicPlans={
  lead:['Kívánlak. Meghallgatsz valahol, ahol csak mi vagyunk?',
    'Megmutatod, merre indulnál velem?','Keressek én egy nyugodt helyet kettőnknek?'],
  game:['Kívánlak. Mit szólsz egy kis közös szökéshez?',
    'Rám bízod a helyet? Utána te jössz egy ötlettel.','Te választanál helyet, vagy dobjunk fel érte egy érmét?'],
  close:['Kívánlak. Jó lenne most csak rád figyelni. Maradsz velem egy kicsit?',
    'Neked itt jó, vagy inkább keressünk egy csendesebb helyet?','Beszélgessünk még itt egy kicsit, vagy menjünk arrébb?']
};
export function personalExchange({actor,seed,recent=[],returning,deferred,own,moment,scores},fallback){
  const key=featuredKey(actor.id),style=voices[key];
  if(!style)return fallback;
  const fresh=(lines,field)=>chooseInvitationLine(lines,seed,recent,field);
  const [back,again,publicWord,where]=nextLines[key];
  // No quoted wishes, acknowledgements or prior private acts in public.
  if(!actor.privateLeisure){
    const [opening,first,second]=publicPlans[style.wish];
    const signature='Kívánlak. '+style.publicLine;
    return {...fallback,gesture:fresh(recent.length?[signature,publicWord,opening]:[signature],'gesture'),step:'privacy',
      followup:fresh(recent.length?[where,first,second]:[where],'followup')};
  }
  const reminders=deferred?['Későbbre hagytuk. ','Későbbre maradt. ']:
    returning?['Örültem a múltkori válaszodnak. ','A múltkori igened jólesett. ']:
    own?.wish==='desire'?['Amit mondtam, tartom. ','Azóta is ugyanarra vágyom. ']:
    moment?['Most eszembe jutott a múltkor. ','Visszagondoltam kettőnkre. ']:null;
  const options=style.openings.map((line,i)=>(reminders?.[i]||'')+line);
  if(returning&&!deferred)options.push(back,again);
  const gesture=fresh(options,'gesture');
  // A specific earlier request or shared signal takes precedence over style.
  if(deferred||own?.step||moment||scores?.boundaries>0||recent.slice(0,2).some(r=>r.followup?.endsWith('„'+style.question+'”')))
    return {...fallback,gesture};
  if(actor.profile?.values?.desire_spark?.value&&fallback.step!==style.step)return {...fallback,gesture};
  return {...fallback,gesture,step:style.step,followup:fresh([style.question],'followup')};
}
