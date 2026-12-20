// Key by prop.kind. Two rooms share a wall hotspot, but only one has a lake photo.
// Each route pairs Palor's invitation with the man's next gesture, a reply and a topic.
export const otherHomePaths={
  bottle:{
    topic:'a kék kulacs mint jel az edzőpadnál',
    subject:/kulacs|edzőpad|súlyzósor|sorozatod/iu,
    cue:'az edzőpad végére bök, aztán a tükörből keresi a tekinteted.',
    routes:[
      ['Vezess le velem egy kicsit. Mutasd, melyik nyújtás esik a legjobban!',
        'lassan kifújja a levegőt, leengedi a vállát, és int, hogy csináld utána.',
        'Jó így a tartásom? Nézz meg oldalról is!', 'közös nyújtás a sorozatok után'],
      ['Találjunk ki egy jelet arra is, ha inkább kettesben folytatnád az edzés után.',
        'a tükörbe néz, két ujját a halántékához emeli, és alig észrevehetően rád kacsint.',
        'Vettem a jelet. Merre menjünk innen?', 'egy kettőtöknek szóló jel az edzés végére']
    ]
  },
  frame:{
    topic:'a tóparti fotó helye a falon',
    subject:/tópart|tavi kép|tavi fotó|képkeret|fényképkeret/iu,
    cue:'a falra pillant, aztán az ujjaiból keretet formál, és azon át néz rád.',
    routes:[
      ['Ha elvinnél a tóhoz, hol állnál meg velem először? Rajzold ide a tenyerembe!',
        'a saját tenyerén végigvezet egy kanyart, aztán a kezed felé nyúl.',
        '*Kinyitom a tenyerem.* Innen indulunk. Hol érjük el a vizet?', 'a tóhoz vezető út Palor tenyerébe rajzolva'],
      ['A következő képen te is legyél rajta. Na, mutasd, melyik a jobbik profilod!',
        'félprofilba fordul, kihúzza magát, de a komoly ábrázatot csak egy pillanatig bírja.',
        'Pont ezt a vigyort akartam elkapni. Csináljunk egyet itt is?', 'egy játékos portré ötlete a tóparton']
    ]
  },
  towel:{
    topic:'válllazítás a kanapén edzés után',
    subject:/törölköző|válllazít|vállad|vállam|szkander/iu,
    cue:'megmasszírozza a vállát, és a szürke párna mellé int.',
    routes:[
      ['Ma én lazítanám ki a vállad. Megmutatod, hol érzed leginkább az edzést?',
        'kissé hátat fordít, két ujjal megérinti a lapockája szélét, és hátrapillant rád.',
        'Itt, az ujjaid alatt? Szólj, mekkora erővel jó!', 'hol esne jól neki egy kis vállmasszázs'],
      ['Egy menet szkander? Aki veszít, a következő meccsen a másik csapatának szurkol.',
        'behajlítja a karját, megfeszíti a bicepszét, és kihívóan felvonja a szemöldökét.',
        'Akkor azt is mondd meg, kinek kell majd szurkolnom, ha kikapok!', 'szkanderfogadás a következő focimeccsre']
    ]
  },
  cable:{
    topic:'az egykezes fogás a sárgával jelölt kábeltekercsen',
    subject:/kábel|sárga pánt|sárga jelölés|hurkokat/iu,
    cue:'egyik kezét a háta mögé dugja, a másikkal a dívány felé int. Már vigyorog.',
    routes:[
      ['Állj mögém, és vezesd a kezem! Azt akarom érezni, mikor fordítasz a csuklódon.',
        'a kezed mellé tartja a tenyerét, és lassan befelé fordítja a csuklóját.',
        'Várj, ezt még egyszer! A kisujjadnál fut ki a hurok?', 'a kábel feltekerésének kézmozdulata'],
      ['Versenyezzünk, tesó. Te egy kézzel, én kettővel. A nyertesé az első szám a kocsiban.',
        'három ujját feltartva elkezd visszaszámolni, de egynél megáll, és rád vigyorog.',
        'Na, mit tennél be az Astrában, ha te nyernél?', 'egykezes verseny a zeneválasztásért']
    ]
  },
  mug:{
    topic:'egy közös kávészünet a munkája mellett',
    subject:/kék bögr|bögrém|kávészünet|második kávé|reggeli kávé/iu,
    cue:'megnézi az időt, aztán a terítő szabad széle mellé mutat.',
    routes:[
      ['Egy kávényi időre kiszöktetnélek az udvarra. Hová tegyem a két széket?',
        'kinéz az udvarra, aztán két ujját szorosan egymás mellé teszi.',
        'Ilyen közel? Akkor egy széken is elférünk.', 'két egymás mellé húzott szék az udvaron'],
      ['Játsszunk hibakeresőt! Mondj egy gépes rejtélyt, amit egy kávé alatt megfejthetek.',
        'felmutat három ujjat, aztán egyet behajt, és kíváncsian vár.',
        'Csak kettőt kérdezhetek? Jó, akkor először is, bekapcsol egyáltalán?', 'egy rövid számítógépes fejtörő kávé mellé']
    ]
  },
  toast:{
    topic:'két szelet vajas pirítós és egy közös reggeli',
    subject:/pirítós|reggelit|reggeliz|vajas keny|ropogósabb/iu,
    cue:'két szeletet rajzol az ujjával a levegőbe. A nagyobbiknál magára bök.',
    routes:[
      ['Csukott szemmel is megmondanád, melyik pirult meg jobban? Én adom az első falatot.',
        'lehunyja a szemét, de az egyik szemhéja alól rögtön kikukucskál.',
        'Láttam ám! Most én csukom be a szemem, és te etetsz.', 'kóstoló csukott szemmel a kétféle pirítósból'],
      ['Legközelebb én állok a tűzhelyhez. Mit kérsz a pirítós mellé egy rendes lábnapon?',
        'előbb két ujját emeli fel, végigmér, aztán még kettőt melléjük nyit.',
        'Négy tojás kettőnknek, vagy az csak a te adagod?', 'kiadós reggeli egy edzésnapra']
    ]
  },
  record:{
    topic:'melyik lemezt hallgatná egy hosszú műszak után',
    subject:/lemez|kedvenc számod|zené[td]|fejhallgató|műszak utáni list/iu,
    cue:'az üveges szekrény felé néz, és a térdén halkan kopogni kezd az ujjaival.',
    routes:[
      ['Dúdold el az elejét! Ha három hangból kitalálom, ma csak Palor vagyok neked.',
        'három hangot dúdol, aztán összeszorítja a száját, hogy véletlenül se folytassa.',
        'Szabad még egy hangot kérnem, vagy akkor már megint doktor úr leszek?', 'zenei találós kérdés arról, hogy Palornak vagy doktor úrnak szólítod'],
      ['Válassz egy lassút, amire itt is elférünk. Az első lépést rád bízom.',
        'a talpával kétszer megadja az ütemet, aztán tenyérrel felfelé feléd nyújtja a kezét.',
        '*A tenyerébe teszem a kezem.* Mutasd, merre indulunk!', 'egy lassú tánc, amelyben ő vezethet']
    ]
  }
};
