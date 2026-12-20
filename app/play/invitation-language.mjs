import {draw} from '../wants.mjs';
import {chooseInvitationLine} from './desire.mjs';

// Use only the character's own speech fields. An accent, a borrowed word or
// an occasional silence is not a switch of language or a ban on speech.
const speechFields=profile=>['play_voice','speech'].map(k=>String(profile?.values?.[k]?.value||'').normalize('NFC').trim());
export function speechMode(profile){
  const fields=speechFields(profile);
  if(fields.some(s=>/(?:^|[.!?;]\s*)(?:egyáltalán |soha )?nem (?:beszél|szólal meg)\s*(?:$|[.;:!—–-]|,\s*(?:csak|gesztusokkal|jelekkel))|(?:csak|kizárólag) (?:gesztusokkal|testbeszéddel|jelekkel) kommunikál/iu.test(s)))return 'gesture';
  for(const s of fields){
    if(/nem (?:csak|kizárólag|mindig) angolul/iu.test(s))continue;
    if(/(?:^|[\s,;])(?:csak|kizárólag|mindig) angolul (?:beszél|szólal meg|kommunikál)|a szavai angolok/iu.test(s))return 'english';
    if(/^angol(?:ul| nyelven) beszél(?:[.,!;]|$)/iu.test(s)&&!/magyarul/iu.test(s))return 'english';
    if(/(?:^|[\s,])angol(?:ul)? /iu.test(s)&&/magyarul csak (?:akkor )?(?:szól|beszél|válaszol).*?ha (?:muszáj|kell)/iu.test(s))return 'english';
  }
  return 'default';
}

const ordinary={
  offer_seat:['Odébb húzódik, és a mellette felszabadult helyre mutat.','A helyet mutatja maga mellett.','Would you care to sit with me?','Want to sit here with me?'],
  challenge:['Két ujjával a szemére mutat. Összeszorítja a száját, hogy el ne nevesse magát, és kihívóan néz rád.','Kihívóan néz rád.','Shall we see who laughs first?','Think you can keep a straight face longer than me?'],
  company:['A többiek felé fordul, aztán barátságosan maga mellé int.','A többiek felé int.','Would you like to join us?','Coming to join us?'],
  closeness:['Rád mutat, aztán magára. Két ujját egymás mellé zárja, és vár.','A szemedbe néz.','Could I have a moment alone with you?','Can we have a minute, just us?'],
  lead:['A mellkasára teszi a kezét, aztán előremutat. Kérdőn néz rád.','Magára mutat.','May I take the lead this time?','How about I go first?'],
  walk:['Két ujjal lépéseket utánoz a tenyerén, majd az útra mutat.','Az út felé biccent.','Would you join me for a walk?','Want to take a walk with me?'],
  date:['A lába elé mutat, majd egy kis kört rajzol a levegőbe. Egy újabb találkozót javasol ugyanitt.','Elmosolyodik.','Would you like to meet here again?','Same place next time?']
};
const englishOpen={
  formal:['I find you very attractive. Would you like to go to bed with me?','I’d like to make love to you. Would you like that, too?','I’ll be direct. I want you. Do you feel the same?'],
  warm:['I want you. How about you?','I’d love to go to bed with you. Are you up for it?','You’re turning me on. Want to spend some time alone with me?'],
  private:['I’d like a moment alone with you. Would that suit you?','Could we find a quiet spot, just the two of us?','May I have a word with you in private?'],
  later:['I still want you. Is now a better time?','We left it for later. Would you like to pick it up now?','I’d still like to make love to you. How do you feel about it now?'],
  back:['I liked hearing you say yes last time. Do you still want me?','I’ve been thinking about you. Would you like to go to bed with me?','I want you again. How do you feel today?']
};
const questions={
  kiss:['May I kiss you?','How about a slow kiss?','Would you like a kiss first?'],
  hold:['May I put my arms around you?','How about a hug first?','Would you like me to hold you for a while?'],
  slow:['Can we take it slowly?','No rush. Shall we start with a hug?','I’d like to take my time. Is that all right with you?'],
  lead:['Would you like me to go first?','May I take the lead?','How about I start with a kiss?'],
  follow:['Will you show me how you’d like to start?','Would you like to go first?','Can I follow your lead?'],
  play:['How about a staring contest?','Want to play a little game?','Shall we take turns sharing a wish?'],
  ask:['What would feel good right now?','How would you like to start?','What are you in the mood for?'],
  touch:['May I hold your hand?','Could I touch your arm?','Where would you like me to touch you?'],
  privacy:['Would you rather stay here or move a little further away?','Where would you feel comfortable?','Would you like to pick the spot?'],
  here:['Are you comfortable here?','Shall we stay right here for a while?','Do we have a little time to ourselves?']
};
// A gesture is witnessed in the same third-person narration as the ordinary
// seat offer. No quoted inner monologue, spoken words or enacted touch.
const gestures={
  open:['Végignéz rajtad. A tekintete a szádon időzik, majd újra a szemedet keresi.','Lassan feléd fordul. Az ajkába harap, és egy lépésnyire tőled megáll.','Közelebb hajol, de marad köztetek egy kis távolság. A szemedből próbál olvasni.'],
  private:['Elkapja a tekinteted, majd diszkréten félreint.','Kicsit oldalra fordul, és kérdő pillantással hív maga mellé.','Rád néz, aztán a többiektől távolabb int a fejével.'],
  later:['Újra a tekintetedet keresi. Feléd nyújtja a kezét, tenyérrel felfelé, és vár.','Óvatos biccentéssel tér vissza ahhoz, amit későbbre hagytatok.','Újra feléd fordul. Egy pillanatig a szádra néz, majd kérdőn felvonja a szemöldökét.'],
  back:['Amikor újra meglát, felderül az arca. Hosszan a szemedbe néz.','Megint rajtad időzik a tekintete. Egészen lassan feléd hajol.','Az ismerős arc láttán elmosolyodik. Rád néz, aztán a saját ajkára mutat.'],
  kiss:['A saját ajkára mutat, majd kérdőn rád néz.','Kissé oldalra billenti a fejét. A szádra néz, és vár.','Csókra formálja az ajkát, aztán mozdulatlan marad.'],
  hold:['Lassan kitárja a karját, és vár.','Két karjával ölelést jelez, a tekintetedet keresi.','Megérinti a saját vállát, majd széttárja a karját feléd.'],
  slow:['Lassú mozdulattal ereszti le a tenyerét, majd nyugodtan vár.','Lassan kifújja a levegőt. Feléd fordítja a tenyerét, és időt hagy.','Finoman lelassítja a mozdulatát, és kérdőn rád pillant.'],
  lead:['Magára mutat, majd feltartja a mutatóujját. Ő kezdene.','A mellkasára teszi a tenyerét. Egy apró biccentéssel jelzi, hogy szívesen vezetne.','Maga felé int, majd az első lépést utánozza az ujjaival. Várja a jelzésedet.'],
  follow:['Nyitott tenyérrel feléd int, átengedné a kezdést.','Rád mutat, majd kissé hátrébb húzódik, teret hagyva neked.','Fél lépést hátrál, és feléd tárja a kezét. Rád bízná az első lépést.'],
  play:['Két ujjával a szemére mutat, és játékosan felvonja a szemöldökét.','Elfojt egy mosolyt, mintha próbára tenné, meddig bírja nevetés nélkül.','Játékosan kihúzza magát, és farkasszemet nézne veled.'],
  ask:['Kérdőn széttárja a kezét. A te jelzésedet várja.','Feléd fordítja mindkét tenyerét, és kíváncsian figyel.','Kissé félrebiccenti a fejét. Rád mutat, majd vár.'],
  touch:['Feléd nyújtja a tenyerét, és megáll, mielőtt elérne.','Felemeli a kezét, majd a te kezedre néz.','A saját alkarján mutatja meg a mozdulatot. Utána kérdőn néz rád.'],
  privacy:['Körbenéz, majd feléd tárja a tenyerét. A választást rád bízná.','Oldalra mutat, aztán kérdőn visszanéz rád.','A tekintetével csendesebb helyet keres, de még nem indul el.'],
  here:['Maga mellé mutat, és kérdőn rád néz. Maradna.','Lassan körbemutat, és finoman biccent. Neki itt jó.','A lába elé mutat, majd rád néz. Itt maradna veled.']
};

export function adaptInvitation({profile,kind,words,seed,recent=[],aside=false,privateLeisure=false,returning,deferred}){
  const mode=speechMode(profile);
  if(mode==='default')return words;
  const formal=speechFields(profile).some(s=>/udvarias|hivatalos|üzleti|kimért/iu.test(s));
  if(kind!=='intimacy'){
    if(!Object.hasOwn(ordinary,kind))return words;
    const [silent,direction,polite,warm]=ordinary[kind];
    return {...words,gesture:mode==='gesture'?silent:direction+' „'+(formal?polite:warm)+'”'};
  }
  const step=aside?'privacy':words.step;
  const next=step==='privacy'&&privateLeisure&&!aside?'here':typeof step==='string'&&Object.hasOwn(questions,step)?step:'ask';
  const context=aside?'private':privateLeisure&&deferred?'later':privateLeisure&&returning?'back':null;
  if(mode==='english')return {...words,step,
    gesture:chooseInvitationLine(englishOpen[context||(formal?'formal':'warm')],seed,recent,'gesture'),
    followup:chooseInvitationLine(questions[next],seed,recent,'followup')};
  const select=(key,field)=>{
    const fresh=gestures[key].filter(line=>!recent.slice(0,2).some(r=>r[field]===line));
    return fresh[Math.floor(draw(seed+'|'+field)*fresh.length)];
  };
  return {...words,step,gesture:select(context||'open','gesture'),followup:select(next,'followup')};
}
