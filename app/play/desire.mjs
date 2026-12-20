import {MINOR,FEMALE} from '../play-stories.mjs';
import {draw,scale01} from '../wants.mjs';

// A biographical heading or an explicitly past period is not a description
// of the present character. Only apply these narrow grammar rules *after*
// the same record gives a positive adult self-description. Never normalize
// body/appearance fields, a current age, or the stored record itself.
function adultBiography(text,year,day){
  const age=Number(/^(\d{2}) éves\b/u.exec(text)?.[1]);
  const historical=year&&age>=18&&Math.abs(Number(day.slice(0,4))-year-age)<=1;
  const parent=/(?:egy|két|három|négy|öt|\d+) felnőtt gyereke van(?!\p{L})/iu.test(text);
  const family=/(?<!\p{L})gyerekei(?!\p{L})/iu.test(text);
  return text
    .replace(/(?<!\p{L})gyerekkor(?=\s*[:–,.)-])|(?<!\p{L})(?:gyerekként|kamaszként|gyerekkora|gyerekkorukban)(?!\p{L})/giu,'')
    .replace(/(?<!\p{L})gyerek volt(?=[,.])/giu,'')
    .replace(/\b(\d{1,2})[–-](\d{2}) éves kora között(?!\p{L})/giu,(s,start,end)=>
      historical&&Number(start)<Number(end)&&Number(end)<age?'':s)
    .replace(/(?<!\p{L})felnőtt gyereke van|(?<!\p{L})a gyerekek(?!\p{L})/giu,s=>parent?'':s)
    .replace(/(?<!\p{L})gyerekei(?!\p{L})|és (?:két|három|négy|öt) gyerek(?!\p{L})/giu,s=>family?'':s)
    .replace(/\bAs a (?:child|teenager),/giu,'')
    .replace(/\bwhen he was (?:about )?\d{1,2}(?:[–-]\d{1,2})? years old\b/giu,'')
    .replace(/\bchild(?:-rearing expenses|['’]s birth)\b/giu,'')
    .replace(/,\s*gyerekeket,/giu,',');
}

// PROJECT_VISION and Play schedules explicitly designate the fictional cast
// as adult men. This is scoped to the roster, never a guess about a guest,
// a photograph or a real person. Conflicting or uncertain age takes priority.
export function adultCastMember(id,profile,day){
  if(!id||id.startsWith('guest:')||!profile?.values)return false;
  const field=k=>String(profile.values[k]?.value??'').trim();
  if(FEMALE.test(field('gender')))return false;
  if(field('age')&&!/^(?:1[89]|[2-9]\d|\d{3,})(?: éves)?$/u.test(field('age')))return false;
  const identity=field('identity'),born=field('birth_date').replace(/\s+\(fiktív\)$/iu,'');
  const exact=/^[\p{L}-]+(?: [\p{L}-]+){0,2} egy (1[89]|[2-9]\d) éves [\p{L} -]{0,60}férfi\b/iu.exec(identity);
  const ageInIdentity=!!exact||
    /(?:^|\n|Nem: férfi\. )\s*[-* ]*(?:kor|életkor|age):\**\s*(?:1[89]|[2-9]\d)\b|\bis a[n]? (?:1[89]|[2-9]\d)-year-old\b/iu.test(identity)||
    /^(?:\[Kánon\]\s*(?:[\p{L}-]+ ){0,3})?(?:1[89]|[2-9]\d) éves(?:[,.(]| férfi\b)/iu.test(identity)||
    /(?:^|\n)\s*[-* ]*Kor: kb\. [2-9]\d \(kitalált felnőtt\)|(?:^|[.]\s+)Felnőtt (?:hím|férfi)\./iu.test(identity)||
    /^(?:[^:\n]{1,60}: )?Meglévő: [^,.\n]{1,32}, [^,.\n]{1,40}, (?:1[89]|[2-9]\d) éves [\p{L} -]{0,60}férfi\b/iu.test(identity);
  // Some fictional profiles explicitly give the man's canonical age in the
  // birth field and say why no calendar date exists. Never invent a date or
  // use a number found elsewhere in the explanation as his age.
  const stated=/^\[Kánon\] (1[89]|[2-9]\d) éves felnőtt [\p{L}-]+ férfi\. Születési dátuma nincs: [\p{L} -]+\.$/iu.exec(born);
  if(stated&&(FEMALE.test(born)||/bizonytalan|ismeretlen|becs[üu]l|körülbelül|hozzávetőleges|feltételez|téves|gyermek|korú|életkor/iu.test(born)||
      field('age')&&parseInt(field('age'),10)!==Number(stated[1])))return false;
  // Catalogue imports sometimes annotate a fictional date, or give a range
  // alongside an explicitly adult identity. An uncertain lower bound fails.
  let year=null;
  if(born&&!stated){
    const estimated=/^\[Hipotézis\] (\d{4}) körül született\.$/u.exec(born);
    const range=/^Ismeretlen;\s*becsült életkor kb\. (\d{2})[–-](\d{2}) év(?: \(([2-9]0)-as évei (?:eleje|közepe|vége)\))?\.?$/iu.exec(born);
    if(estimated){
      // The exact self-age is the evidence. A contradictory estimate,
      // or one which could straddle the threshold, still vetoes it.
      const years=Number(day?.slice(0,4))-Number(estimated[1]);
      if(!exact||!Number.isFinite(years)||years<20||Math.abs(years-Number(exact[1]))>1||
         field('age')&&parseInt(field('age'),10)!==Number(exact[1]))return false;
    }else if(range){
      if(!ageInIdentity||Number(range[1])<18||Number(range[2])<Number(range[1]))return false;
    }else{
      const m=/^(\d{4})(?:[-. ]+(\d{1,2})[-. ]+(\d{1,2}))?\.?$/u.exec(born);
      if(!m)return false;
      year=Number(m[1]);
      // A birth year alone must put even a December birthday over the threshold.
      const date=m[1]+'-'+(m[2]||'12').padStart(2,'0')+'-'+(m[3]||'31').padStart(2,'0');
      const parsed=new Date(date+'T00:00:00Z');
      if(!Number.isFinite(parsed.getTime())||parsed.toISOString().slice(0,10)!==date||
        !(day>=String(Number(m[1])+18)+date.slice(4)))return false;
    }
  }
  // Only for a positively established adult, distinguish biographical
  // headings, a dated reminiscence and references to somebody's children
  // from a statement of the participant's age. Never strip appearance cues.
  const current=born||field('age')||ageInIdentity?adultBiography(identity,year,day):identity;
  const bio=[field('age'),current,field('appearance_summary'),field('appearance_detail'),stated?.[0]].join('\n');
  // MINOR also matches the last digit of "32 éves". Remove whole adult ages first.
  const words=bio.replace(/\b(?:1[89]|[2-9]\d|\d{3,})\s*éves/giu,'');
  if(MINOR.test(words)||/\b(?:underage|minor|child|teenager|age unknown)\b|fiatalkorú|(?:élet)?kora (?:bizonytalan|ismeretlen)|életkor[^\n.]{0,20}(?:bizonytalan|ismeretlen)/iu.test(words))return false;
  // JS \b misses a leading accented É. Check labelled ages even when the
  // profile also contains a valid adult date or older, conflicting age.
  const ageLabel=/(?:^|[^\p{L}\d])(?:age|(?:élet)?kor(?:a)?)(?![\p{L}\d])[\s:*=_–-]*(?:is\s+)?(?:(?:kb\.?|körülbelül|about|approximately|~)\s*)?(?:0?\d(?!\d)|1[0-7](?!\d)|ismeretlen|bizonytalan|unknown|uncertain|nem (?:ismert|egyértelmű))/iu;
  if(ageLabel.test(bio)||/\b(?:I(?: am|['’]m)|he(?: is|['’]s)) (?:currently )?(?:1[0-7]|\d)(?=$|[,!.;\r\n])/iu.test(bio))return false;
  return !/\b(?:1[0-7]|[0-9])\s*(?:[-–]\s*\d+\s*)?(?:-?years?[ -]old|éves|év körüli)/iu.test(bio);
}

// An invitation and a concrete question are distinct speech acts. First pick
// his register (constant across scenes), then the step he wants with this man.
// Strings are authored locally. No profile or private quote becomes dialogue.
const voices={
  blunt:['Kívánlak. Le akarok feküdni veled. Te is akarod?','Nem kerülgetem. Most veled akarok lefeküdni. Benne vagy?','Nekem te kellesz. Lefeküdnél velem?'],
  direct:['Szeretnék veled szeretkezni. Van kedved hozzá?','Én veled szeretnék szeretkezni. Te mit szeretnél?','Kívánlak. Szeretkeznél velem?'],
  brief:['Kívánlak. Lefeküdnél velem?','Lefeküdnék veled. Te velem?','Kettesben. Most. Szeretkeznél velem?'],
  playful:['Volt egy jó szövegem, de elfelejtettem. Lefeküdnél velem?','Na, már pirulok is. Lefeküdnék veled. Benne lennél?','Ennyit a szellemes kezdésről. Szeretkeznél velem?'],
  tender:['Jó ilyen közel hozzád. Kívánlak, szeretnék veled szeretkezni. Te is vágysz rá?','Legszívesebben átölelnélek. Aztán szeretkeznék veled, ha neked is jólesne. Mit szólsz?','Most szeretnék egészen közel bújni hozzád. Volna kedved velem szeretkezni?'],
  lead:['Kívánlak. Szeretnék veled lefeküdni. Elmondhatom, mire gondoltam?','Van egy ötletem kettőnkre. Szeretkeznék veled. Meghallgatod, hogyan?','Hadd mondjam ki én először. Le akarok feküdni veled. Te hogy érzel?'],
  quiet:['Kicsit nehéz kimondanom… szeretnék lefeküdni veled. Te is szeretnéd?','Figyelj… kívánlak. Volna kedved velem szeretkezni?','Én… szívesen lennék veled kettesben. Szeretnék veled lefeküdni. Lenne kedved?'],
  attentive:['Én most szeretkeznék veled. Neked mi esne jól?','Kívánlak, de előbb szeretnélek hallani. Volna kedved velem lefeküdni?','Szeretnék veled szeretkezni. Te is erre vágysz most, vagy inkább beszélgessünk?'],
  curious:['Azon gondolkodom, milyen lehet veled szeretkezni. Lenne kedved hozzá?','Kíváncsi vagyok rád. Te is gondoltál már rá, hogy lefeküdnél velem?','Én szívesen felfedezném, mi esik jól kettőnknek. Mit szólnál, ha szeretkeznénk?'],
  warm:['Ahogy rád nézek, alig tudom magamban tartani. Szeretkeznék veled. Te is szeretnéd?','Most nagyon kívánlak. Jó lenne veled lefeküdni. Mit szólsz?','Egész közel húzódnék hozzád. Volna kedved velem szeretkezni?'],
  private:['Ezt csak neked mondom. Szeretnék veled lefeküdni. Te is?','Szeretnék egy kis időt csak kettőnknek. Volna kedved velem szeretkezni?','Erről csak veled beszélnék. Én szívesen lefeküdnék veled. Te mit szeretnél?'],
  candid:['Bevallom, nagyon kívánlak. Lefeküdnél velem?','Most kicsit izgulok. Én szeretkeznék veled. Te is?','Én már tudom, mit szeretnék. Veled szeretkezni. Te mit szólsz hozzá?']
};
// A response to an invitation only establishes that response. Each callback
// asks anew, without claiming they went anywhere or did anything together.
const callbacks={
  blunt:{
    back:['Múltkor igent mondtál. Én most is lefeküdnék veled. És te?','Legutóbb is téged akartalak. Most lefeküdnél velem?',
      'Legutóbb jólesett, amit mondtál. Most megint lefeküdnék veled. Benne vagy?','Ma is úgy kívánlak, mint a múltkor. Lefeküdnél velem?'],
    later:['Későbbre hagytuk. Most lefeküdnél velem?','A múltkor későbbre tettük a dolgot. Most is rohadtul kívánlak. Lefeküdnél velem?'],
    wish:['Kimondtam már, most se finomkodom. Le akarok feküdni veled. Te is?','Amit mondtam, tartom. Kívánlak. Lefeküdnél velem?'],
    shared:['Eszembe jutottunk mi ketten. Most meg le akarok feküdni veled. Benne vagy?','Az jár a fejemben, amit kettesben beszéltünk. Lefeküdnél velem?'],
    hurt:['Még dühös vagyok. És pokolian kívánlak. Lefeküdnél velem?','Még bánt a dolog. Attól én simán lefeküdnék veled. Te velem?'],
    start:'Én rögtön a derekadra tenném a kezem. Szabad?',tone:'Nem cifráznám.'
  },
  direct:{
    back:['Jólesett a múltkori igened. Most szeretkeznél velem?','Legutóbb már kérdeztem. Ma is szeretkeznék veled. Van kedved?',
      'A múltkor könnyű volt kimondani. Most is szeretnék veled szeretkezni. Te is?','Legutóbb örültem, hogy te is kívánsz. Ma volna kedved szeretkezni?'],
    later:['Múltkor későbbre hagytuk. Neked most jó lenne szeretkezni?','Akkor későbbre tettük. Én most ráérnék szeretkezni veled. Te hogy állsz vele?'],
    wish:['Még mindig azt szeretném, amit mondtam. Szeretkeznél velem?','Már elmondtam, hogy kívánlak. Most szeretnék veled szeretkezni. Te is?'],
    shared:['A múltkori beszélgetésünk jutott eszembe. Volna kedved velem szeretkezni?','Eszembe jutott, amit megbeszéltünk. Én most szeretkeznék veled. Te mit szeretnél?'],
    hurt:['Még bánt, ami történt. Most is szeretnék veled szeretkezni. Te is?','Ezen még nem vagyok túl. Közben kívánlak. Szeretkeznél velem?'],
    start:'Én egy csókkal kezdeném. Neked jó így?',tone:'Pontosan tudom, mire vágyom.'
  },
  brief:{
    back:['Múltkor igent mondtál. Ma lefeküdnél velem?','Legutóbb is kívántalak. Szeretkeznél velem?',
      'Eszembe jutott a múltkor. Lefeküdnék veled. Te?','Mint legutóbb. Kívánlak. Szeretkeznél velem?'],
    later:['Későbbre maradt. Most lefeküdnél velem?','Későbbre hagytuk. Szeretkeznél velem?'],
    wish:['Még mindig. Lefeküdnék veled. Te?','Amit mondtam, áll. Szeretkeznél velem?'],
    shared:['Megint mi ketten. Lefeküdnél velem?','Eszembe jutott a múltkor. Szeretkezünk?'],
    hurt:['Haragszom. Kívánlak. Lefeküdnél velem?','Még fáj. Szeretkeznék veled. Te?'],
    start:'Egy csók? Csak mi ketten.',tone:''
  },
  playful:{
    back:['A múltkori igenedtől még most is vigyorgok. Lefeküdnél velem?','Legutóbb bejött a merészségem. Szeretkeznél velem?',
      'A múltkor óta még szemtelenebb vagyok. Van kedved velem lefeküdni?','A múltkor óta csak ezen jár az eszem. Szeretkeznék veled. Benne vagy?'],
    later:['Későbbre hagytuk. Szerinted ez már a később? Mert én lefeküdnék veled.','Későbbre hagytuk. Most már szabad szemtelennek lennem? Én lefeküdnék veled.'],
    wish:['Na jó, a pirulós részen már túlvagyok. Lefeküdnél velem?','Múltkor kiböktem, mit akarok. Azóta se jutott eszembe jobb ötlet. Szeretkeznél velem?'],
    shared:['Most jutott eszembe az a múltkori dolog. Na, már megint vigyorgok. Lefeküdnél velem?','Megint kettőnkön jár az eszem. Szeretkeznél velem?'],
    hurt:['Még duzzogok. Közben meg azon töröm a fejem, hogy csábítsalak el. Lefeküdnél velem?','Most bajban vagyok. Még haragszom, de legszívesebben veled szeretkeznék. Te mit szólsz?'],
    start:'Fogadjunk, hogy előbb nézel a számra, mint én a tiédre? A vesztes elárul egy vágyat.',tone:'Van egy ötletem.'
  },
  tender:{
    back:['Jólesik visszagondolni arra a múltkori igenre. Most lenne kedved szeretkezni velem?','Legutóbb jólesett, hogy te is kívánsz. Volna kedved velem szeretkezni?',
      'Most is úgy vágyom a közelségedre, mint a múltkor. Szeretkeznél velem?','Az jár a fejemben, amit legutóbb mondtál. Szeretnék veled szeretkezni. Neked is jólesne?'],
    later:['Akkor későbbre hagytuk. Most úgy szeretkeznék veled. Te is?','Későbbre maradt a kérdésem. Volna most időnk egymásra, szeretkezni egyet?'],
    wish:['Most is ugyanazt érzem, amit akkor elmondtam. Jólesne veled szeretkezni. Neked is?','Azóta is kívánlak. Most úgy odabújnék hozzád. Szeretkeznél velem?'],
    shared:['Ahogy eszembe jutott az a közös pillanat, egészen közel kívántalak. Szeretkeznél velem?','Jó visszagondolni kettőnkre. Most az esne jól, ha szeretkeznénk. Te is így érzed?'],
    hurt:['Még fáj egy kicsit. Most is közel szeretnélek érezni. Szeretkeznél velem?','Még bennem van az a rossz érzés. Jólesne gyengéden szeretkezni veled. Neked is?'],
    start:'Úgy átölelnélek. Hozzám bújnál?',tone:'Csak mi ketten…'
  },
  lead:{
    back:['Legutóbb jólesett az igened. Ma is én kérdezem meg először. Lefeküdnél velem?','A múltkori válaszod felbátorított. Szeretkeznék veled. Benne vagy?',
      'Mint legutóbb, most is én kérdezem. Volna kedved velem lefeküdni?','Múltkor igent mondtál. Ma én kezdenék. Szeretkeznél velem?'],
    later:['Későbbre hagytuk. Most lenne egy ötletem. Szeretkeznék veled. Benne vagy?','Múltkor későbbre maradt. Mit szólsz, most lenne kedved szeretkezni?'],
    wish:['Már elmondtam, mit szeretnék. Most hadd kérdezzem meg én. Lefeküdnél velem?','A vágyam a régi, most már ötletem is van. Volna kedved szeretkezni velem?'],
    shared:['Eszembe jutott, amit kettesben megbeszéltünk. Van rá egy ötletem. Szeretkeznél velem?','A múltkori ötleted adta az ihletet. Lefeküdnél velem?'],
    hurt:['Még bánt a dolog, és így is én kérdezem meg először. Lefeküdnél velem?','Még mérges vagyok. Azt viszont tudom, mit szeretnék. Szeretkezni veled. Benne vagy?'],
    start:'Rám bíznád az első csókot?',tone:'Hadd javasoljak valamit.'
  },
  quiet:{
    back:['A múltkor… jólesett, hogy igent mondtál. Szeretkeznél velem?','Legutóbb is izgultam, amikor kérdeztem. Most is. Lefeküdnél velem?',
      'A legutóbbi válaszod óta kicsit bátrabb vagyok. Volna kedved velem szeretkezni?','Nem tudom, most is úgy érzel-e, mint a múltkor… Én lefeküdnék veled. Te is?'],
    later:['Múltkor későbbre hagytuk… szeretkeznél most velem?','Későbbre maradt… én most szívesen lefeküdnék veled. Te is?'],
    wish:['Amit akkor mondtam… még most is úgy érzem. Szeretkeznél velem?','Nem könnyű másodszor sem kimondani. Szeretnék veled lefeküdni. Lenne kedved?'],
    shared:['Most az jár a fejemben, amikor kettesben voltunk. Én… szeretkeznék veled. Te is?','Eszembe jutott a múltkor. Kicsit bele is pirulok. Lefeküdnél velem?'],
    hurt:['Ezt még nehéz elengednem. De… szeretnék veled szeretkezni. Te is?','Még rosszul esik. Közben meg kívánlak. Volna kedved velem lefeküdni?'],
    start:'Csak lassan… Jólesne először megfogni a kezed. Szabad?',tone:'Én arra gondoltam…'
  },
  attentive:{
    back:['Múltkor igent mondtál. Ma mi esne jól? Én szeretkeznék veled.','Legutóbb is tőled akartam hallani. Most jólesne velem szeretkezni?',
      'A múltkori válaszodnak örültem. Most hogy vagy vele? Én szívesen lefeküdnék veled.','Legutóbb mindketten vágytunk rá. Neked most lenne kedved szeretkezni?'],
    later:['Későbbre hagytuk. Most jobb az időpont? Én szeretnék veled szeretkezni.','A múltkor későbbre hagytuk. Neked jólesne most velem lefeküdni?'],
    wish:['Amit mondtam, most is úgy érzem. Neked jólesne velem szeretkezni?','Még mindig szeretkeznék veled, ahogy mondtam. Neked most mi esne jól?'],
    shared:['Eszembe jutott a múltkori beszélgetésünk. Te most mire vágysz? Én szeretkeznék veled.','Kettőnkre gondoltam. Van most kedved, időd velem szeretkezni?'],
    hurt:['Még bánt egy kicsit. Kíváncsi vagyok, te hogy vagy. Jólesne most velem szeretkezni?','Még nem múlt el a rossz érzés. Szeretkeznék veled. Neked mi esne jól?'],
    start:'Közelebb húzódjak, vagy inkább te jönnél hozzám?',tone:'Ahogy neked jó.'
  },
  curious:{
    back:['Múltkor igent mondtál. Most azon gondolkodom, hogyan kezdenénk. Volna kedved szeretkezni?','Legutóbb felcsigázott a válaszod. Most is kíváncsi vagyok rád. Lefeküdnél velem?',
      'Legutóbb megleptél a válaszoddal. Szeretkeznél velem?','Sokat gondoltam rád a múltkor óta. Ha most megkérdeznélek, lefeküdnél velem?'],
    later:['Későbbre maradt, én meg azóta is kíváncsi vagyok. Szeretkeznél velem?','Múltkor későbbre hagytuk. Vajon most ugyanaz jár a fejünkben? Én lefeküdnék veled.'],
    wish:['Amióta kimondtam, egyre kíváncsibb vagyok, te mire vágysz. Szeretkeznél velem?','Amit mondtam, most is izgat. Mit szólnál hozzá, ha kettesben maradnánk szeretkezni?'],
    shared:['Most, hogy eszembe jutottunk, azon gondolkodom, mit találnánk ki ma. Lefeküdnél velem?','A múltkori beszélgetésünk óta motoszkál bennem egy ötlet. Szeretkeznél velem?'],
    hurt:['Még bánt, és közben ugyanúgy izgat, milyen lenne most veled. Szeretkeznél velem?','Még mérges vagyok. Közben lefeküdnék veled. Te mire vágysz?'],
    start:'Rád bíznám magam. Megmutatnád, hogyan kezdenéd?',tone:'Mondd csak…'
  },
  warm:{
    back:['Még most is mosolygok a múltkori igenedtől. Szeretkeznél velem?','De jó, hogy megint itt vagy! A múltkor is kívántalak. Most lefeküdnél velem?',
      'A múltkor nagyon jólesett, amit mondtál! Volna kedved most szeretkezni velem?','Úgy örülök neked. Most is kívánlak, mint legutóbb. Lefeküdnél velem?'],
    later:['Későbbre hagytuk, és most itt vagy! Én nagyon szeretkeznék veled. Te?','Na, a múltkor későbbre maradt. Most úgy örülök neked. Szeretkeznél velem?'],
    wish:['Ha tudnád, mennyire igaz még mindig, amit mondtam! Lefeküdnél velem?','De jó ezt újra kimondani! Nagyon kívánlak. Van kedved velem szeretkezni?'],
    shared:['Megint eszembe jutottunk mi ketten. De jó lenne most veled szeretkezni! Neked is?','Rád nézek, és rögtön beugrik az a közös pillanat. Úgy kívánlak! Lefeküdnél velem?'],
    hurt:['Még bánt, de ahogy itt vagy, megint érzem, mennyire kívánlak. Lefeküdnél velem?','Mérges is vagyok, meg örülök is neked. Nagyon szeretkeznék veled. Te is?'],
    start:'Legszívesebben már nyúlnék is a kezedért. Megfoghatom?',tone:'De jó ezt hallani!'
  },
  private:{
    back:['Még mindig eszembe jut, amit legutóbb mondtál. Most szeretkeznél velem?','Csak köztünk… a múltkori igened óta is kívánlak. Lefeküdnél velem?',
      'Most is csak neked mondom, ahogy legutóbb. Szeretnék veled lefeküdni. Te is?','A múltkor te is kívántál. Most lenne kedved kettesben szeretkezni?'],
    later:['Múltkor későbbre hagytuk. Lenne most kedved kettesben szeretkezni?','Későbbre maradt egy kérdés kettőnk közt. Most volna kedved velem lefeküdni?'],
    wish:['Amit csak neked mondtam, még mindig úgy van. Szeretkeznél velem?','Ezt most is csak kettőnk között mondom. Lefeküdnék veled. Te is?'],
    shared:['Maradjon kettőnk közt, ami eszembe jutott a múltkorról. Most szeretkeznél velem?','Most is szeretnék kettesben lenni veled, zavartalanul. Lefeküdnél velem?'],
    hurt:['Még bánt, de erről csak veled beszélnék. Most is kívánlak. Szeretkeznél velem?','Még haragszom. Négyszemközt azért elmondom, hogy lefeküdnék veled. Te is?'],
    start:'Keressünk egy csendes helyet, ahol csak mi halljuk egymást?',tone:'Maradjon köztünk.'
  },
  candid:{
    back:['A múltkori igened nagyon sokat jelentett. Most is szeretkeznél velem?','Legutóbb jólesett, hogy te is kívánsz. Most minek örülnél? Én lefeküdnék veled.',
      'Legutóbb igent mondtál. Bevallom, most is reménykedem. Szeretkeznél velem?','A múltkor könnyebb volt, mint gondoltam. Kívánlak. Most lefeküdnél velem?'],
    later:['Későbbre hagytuk. Jólesne tudni, most hogy érzel. Szeretkeznél velem?','Múltkor későbbre tettük. Kimondom, én még mindig lefeküdnék veled. Te velem?'],
    wish:['Most is vállalom, amit akkor mondtam. Szeretkeznék veled. Te is kívánsz?','Amikor kimondtam, őszintén gondoltam. Most is nagyon kívánlak. Lefeküdnél velem?'],
    shared:['A múltkori pillanat óta szeretném megkérdezni. Te is kívánsz engem? Én szeretkeznék veled.','Sokat jelent nekem, amit kettesben megbeszéltünk. Most volna kedved velem lefeküdni?'],
    hurt:['Fáj, és még így is fontos nekem, hogy te mit érzel. Szeretkeznél velem?','Még bánt, de közben nagyon kívánlak. Lefeküdnél velem?'],
    start:'Jólesne hallani tőled. Mit szeretnél először?',tone:'Nyíltan kérdezem.'
  }
};
const firstSteps={
  kiss:['Megcsókolhatlak?','Mit szólnál egy lassú csókhoz?','Kezdhetnénk egy hosszú csókkal?'],
  hold:['Jólesne most egy ölelés?','Odabújhatnék hozzád?','A karomban tartanálak egy kicsit. Jólesne?'],
  slow:['Kezdjük lassan, egy csókkal?','Kezdhetnénk ráérősen, egy hosszú öleléssel?','Megfoghatom a kezed, csak úgy, lassan?'],
  lead:['Rám bíznád most az első csókot?','Jó lenne, ha most én vezetnék?','Rám bíznád a kezdést?'],
  follow:['Átvennéd a vezetést?','Kezdenéd most te?','Mutatnád, hogyan kezdjük?'],
  play:['Mit szólnál egy játékhoz? Aki először elmosolyodik, csókot kérhet.','Nézz a szemembe! Szerinted melyikünk nevetné el magát előbb?','Felváltva súghatnánk egymásnak egy-egy vágyat. Kezdhetem?'],
  ask:['Inkább magadhoz húznál, vagy én öleljelek át?','Megmutatnád, mi esne jól?','Beszélgetnél még, vagy jólesne egy csók?'],
  touch:['Megfoghatom a kezed?','Jólesne most, ha megsimítanám a karod?','Megmutatnád, hol esne jól az érintésem?'],
  privacy:['Hol lehetnénk kettesben?','Tudsz egy nyugodt helyet?','Félrevonulnál velem egy kicsit?']
};
const hereInPrivate=['Itt jó lenne neked?',
  'Van egy kis időnk csak kettőnkre?','Maradnál még velem így?'];
const shortSteps={
  kiss:['Egy csók?','Megcsókolhatlak?','Kezdjük egy csókkal?'],
  hold:['Átölelhetlek?','Először egy ölelés?','Hozzám bújnál?'],
  slow:['Lassan… megfoghatom a kezed?','Nem sietek. Átölelhetlek?','Csak ráérősen. Egy csók?'],
  lead:['Én kezdjek? Megcsókolnálak.','Rám bíznád a kezdést?','Jó, ha én vezetek?'],
  follow:['Most te kezdenél?','Rád bíznám magam. Jó?','Te vezetnél?'],
  play:['Egy fogadás? A tét egy csók.','Felváltva súgunk egy-egy vágyat. Játszol?','Aki elpirul, vall egyet. Állod?'],
  ask:['Te mire vágysz?','Mi esne jól először?','Hogy kezdenéd?'],
  touch:['Megfoghatom a kezed?','Hozzád érhetek?','Megsimíthatom a karod?'],
  privacy:['Félrevonulunk?','Merre lehetnénk kettesben?','Arrébb jössz velem?']
};
const shortHere=['Jó itt kettesben?','Maradunk itt egy kicsit?','Van időnk egymásra?'];
const styleSteps={blunt:'touch',brief:'kiss',direct:'kiss',playful:'play',tender:'hold',lead:'lead',quiet:'slow',attentive:'ask',curious:'follow',warm:'touch',private:'privacy',candid:'ask'};
const gestureSteps={near:'hold',touch:'touch',kiss:'kiss',stay:'slow',you:'lead',me:'follow',reverse:'follow',tease:'play'};
const register=Object.entries({bluntness:'blunt',sarcasm:'playful',directness:'direct',attachment:'tender',autonomy:'lead',
  attentiveness:'attentive',openness:'curious',expressiveness:'warm',security:'private',recognition:'candid'});
export function desireVoice(profile,actorId){
  // Treat a negated description conservatively. Do not copy examples, identity,
  // secrets, body details or the vocabulary of a partner into another voice.
  for(const key of ['play_voice','speech','personality','intimacy']){
    const text=String(profile?.values?.[key]?.value||'').split(/[.!?;\n]/u)
      .filter(s=>!/(?:^|\s)(?:nem|ne|soha|kerüli|ritkán)(?:\s|$)/iu.test(s)).join(' ');
    if(!text.trim())continue;
    for(const [style,pattern] of [
      ['brief',/szűkszavú|tőmondat|röviden|tömören/iu],['playful',/játékos|csipkelőd|tréfál/iu],
      ['blunt',/nyersen|szókimondó/iu],['direct',/egyenesen|kertelés nélkül/iu],
      ['attentive',/figyelmes|visszakérdez/iu],['quiet',/félénk|visszafogott|halkan/iu],
      ['tender',/gyengéd|ölelés|meghitt/iu],['private',/diszkrét|zavartalan/iu]
    ])if(pattern.test(text))return style;
  }
  const strongest=register.map(([k,style])=>[scale01(profile,k),style]).filter(([n])=>n>=.7).sort((a,b)=>b[0]-a[0])[0];
  if(strongest)return strongest[1];
  if(!actorId||scale01(profile,'directness')!==null)return 'quiet';
  return ['brief','attentive','direct','curious','private'][Math.floor(draw(actorId+'|delivery')*5)];
}
const quoted=line=>'„'+line+'”';
const direction='Halkan, csak neked mondja. ';
const delivery=[direction,'Lehalkítja a hangját. ','Kicsit feléd hajol, és halkan megszólal. ',
  'A tekintetedet keresi. Halkabban folytatja. ','Szinte suttog. ','Egy pillanatra elhallgat, aztán csak hozzád szól. '];
const softly=line=>direction+quoted(line);
export function desireText(voice,{later=false,followup=false}={}){
  return followup?quoted(firstSteps[styleSteps[voice]||'slow'][0]):softly((later?'Korábban későbbre hagytuk. ':'')+(voices[voice]||voices.quiet)[0]);
}
const samePair=(m,actorId,targetId)=>m?.actorId===actorId&&m?.targetId===targetId&&!!m?.line;
// Older saves put the stage direction on both lines. Compare the spoken
// words while leaving the originally witnessed text intact in the history.
export function chooseInvitationLine(lines,seed,recent,key,tone=''){
  const options=lines.map(quoted);
  const recentLines=recent.slice(0,2).map(row=>String(row[key]||''));
  const seen=recentLines.map(s=>s.replace(/^[^„]*„/u,'„'));
  // A lead-in is part of the voice, but changing it doesn't make the same
  // question new. Compare the questions first, then say the lead-in at most once.
  const intro='„'+tone+' ';
  const question=line=>tone&&line.startsWith(intro)?'„'+line.slice(intro.length):line;
  const previous=seen.map(question);
  const fresh=options.filter(line=>!previous.includes(question(line)));
  const pool=fresh.length?fresh:options.filter(line=>question(line)!==previous[0]);
  if(!pool.length)return null;
  // Two invitations can have different setups and still end in the exact
  // same question. Prefer a different ask if the same step allows it.
  const ask=s=>s.match(/[^„.!?…]+[?]/gu)?.at(-1).trim().toLocaleLowerCase('hu');
  const asked=previous.map(ask).filter(Boolean);
  const varied=pool.filter(line=>!asked.includes(ask(question(line))));
  const choices=varied.length?varied:pool;
  const line=choices[Math.floor(draw(seed+'|'+key)*choices.length)];
  if(key==='gesture'){
    const available=delivery.filter(d=>!recentLines.some(s=>s.startsWith(d)));
    return available[Math.floor(draw(seed+'|delivery')*available.length)]+line;
  }
  return seen.some(old=>old.startsWith(intro))?question(line):line;
}
// No assumption that the room is empty, the man is at home, or that a
// destination has been agreed. Only the supplied category is used here.
const suggestions={
  sauna:'Ha félrevonulnánk a szaunában,',
  shore:'Ha sétálnánk egyet kettesben a parton,',
  gym:'Ha edzés után félrevonulnánk,',
  home:'Ha maradnánk még a lakásban,',
  truck:'Ha félrehúzódnánk a pihenőben,',
  pub:'Ha félrehúzódnánk a pulttól,',
  outdoors:'Ha sétálnánk egyet a szabadban,'
};
const localQuestion={
  kiss:'megcsókolhatnálak?',hold:'átölelhetnélek?',slow:'kezdhetnénk lassan, egy öleléssel?',
  lead:'rám bíznád az első lépést?',follow:'megmutatnád, hogyan kezdenéd?',
  play:'vállalnál egy fogadást egy csókért?',ask:'elmondanád, mire vágysz most?',
  touch:'megfoghatnám a kezed?',privacy:'lenne egy kis nyugtunk?'
};
const stepKey=value=>typeof value==='string'&&Object.hasOwn(firstSteps,value)?value:null;
export function desireExchange({profile,actorId,targetId,seed,own,moment,returning,deferred,recent=[],scores={},shore,seated,walk,venue,planStep}){
  const voice=desireVoice(profile,actorId);
  const pair=samePair(moment,actorId,targetId)?moment:null;
  const intention=own?.wish==='desire'?stepKey(own.step):null;
  const step=stepKey(deferred?.step)||intention||stepKey(gestureSteps[pair?.kind])||
    (scores.boundaries>0?'ask':stepKey(planStep))||(scores.trust>0&&voice==='quiet'?'hold':styleSteps[voice]);
  const style=callbacks[voice];
  const opening=deferred?style.later:returning?style.back:own?.wish==='desire'?style.wish:
    pair?style.shared:scores.resentment>0?style.hurt:voices[voice];
  const local=typeof venue==='string'&&Object.hasOwn(suggestions,venue)?suggestions[venue]:
    shore?suggestions.shore:seated?'Ha leülnénk egymás mellé,':walk?suggestions.outdoors:null;
  const phrase=line=>style.tone?style.tone+' '+line:line;
  // The invitation already established who is speaking and to whom. Keep
  // the question in that same voice without repeating the stage direction.
  const here=venue==='home'&&step==='privacy';
  const options=voice==='brief'?(here?shortHere:shortSteps[step]):
    (here?hereInPrivate:firstSteps[step]).map((line,i)=>
      !here&&i===0&&styleSteps[voice]===step?style.start:phrase(line));
  if(local&&!here&&voice!=='brief')options.push(phrase(local+' '+localQuestion[step]));
  return {voice,step,gesture:chooseInvitationLine(opening,seed,recent,'gesture'),
    followup:chooseInvitationLine(options,seed,recent,'followup',style.tone)};
}

export const resting=activity=>/alszik|lepihen|szundít|csak pihen|egyedül szeretne|magányra vágyik|kimerült/iu.test(activity||'');
export function desireDecision({profile,own,deferred,baseWish,attraction,activity,seed,seeking,actorId,targetId,moment,returning}){
  if(['rest','finish'].includes(baseWish)||resting(activity))return false;
  if(deferred)return deferred.kind==='intimacy';
  if(own)return own.wish==='desire';
  const shared=samePair(moment,actorId,targetId);
  if(baseWish==='again')return !!returning||shared;
  if(baseWish==='lead')return shared&&moment.kind==='you';
  if(baseWish==='game')return shared&&moment.kind==='tease';
  if(baseWish!=='pleasure')return false;
  if(scale01(profile,'reward')>=.6||scale01(profile,'directness')>=.7||attraction>0)return true;
  // Many established men have a biography but no numeric communication
  // scales. A separate, stable choice about this partner and moment keeps
  // those men active without writing a personality or a lasting attraction.
  if(!seed||!String(profile?.values?.identity?.value||'').trim())return false;
  const interest=.16+.33*(scale01(profile,'reward')??.5)+.2*(scale01(profile,'openness')??.5);
  return draw(seed+'|interest')<interest+(seeking ? .15 : 0);
}
