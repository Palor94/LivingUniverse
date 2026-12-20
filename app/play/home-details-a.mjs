// Coordinates are fractions of the uncropped photograph.
const item=(id,x,y,title,detail,...lines)=>({id,x,y,title,detail,lines});
export const detailsA=[
  {
    prop:{kind:'plant',x:.81,y:.488,width:.055,color:'#ae6546'},
    objects:[
      {...item('sideboard',.789,.52,'Alacsony szekrény','A tévé alatti szekrény szélét délután éri a nap.',
        'Mit szólna hozzá, ha holnapra ide tennénk egy kis cserepet a hajtásnak?',
        'Ránézésre megmondja, mikor kell locsolni, vagy néha maga is elfelejti?',
        '*Közelebb hajolok a levelekhez.* Ebből kérhetek majd egy hajtást?'),
        done:{detail:'Új cserép áll a szekrényen. A hajtás levelei a fény felé fordulnak.',
          lines:['Látom, helyet kapott a hajtás. Maradt még egy nekem is?', 'Hogy döntötte el, melyik ágat vágja le?']}},
      item('sofa',.637,.707,'Világos kanapé','A szélső párna mellett éppen egy embernyi hely van.',
        'Szabad ideülnöm? Ígérem, nem kérdezek az osztályról.', 'Szokott egyáltalán itt ülni úgy, hogy nem veszi fel a telefont?'),
      item('garden',.091,.348,'Kerti ajtó','A nyitott ajtóból a kertre látni.',
        'Mutat valamit a kertből, amire most büszke?', 'Kimegyünk egy percre? Bent mindig én beszélek többet.'),
      item('books',.512,.343,'Könyvespolc','Az ablak mellett könyvek és apró tárgyak sorakoznak.',
        'Melyiket olvasná újra, ha csak egyet választhatna?', 'Mutasson egyet, amin maga is nevetett.'),
      item('screen',.756,.343,'Televízió','A fekete képernyőn visszaverődik az ablak fénye.',
        'Megnéznénk egy régi autós filmet? Maga mondja meg, mit figyeljek.', 'Ma este mire lenne kedve, filmre vagy csendre?')
    ]
  },{
    prop:{kind:'tools',x:.36,y:.259,width:.11},
    objects:[
      {...item('wall',.358,.252,'Üres falrész','A kép és a lámpa között egy deszkányi hely maradt.',
        'Tegyük fel holnap ide a kis szerszámtartót. Tartsam addig, amíg bejelölöd?',
        'Mit használsz annyit, hogy karnyújtásnyira kellene lennie?',
        '*A fal felé fordulok.* Mutasd, te hova tennéd.'),
        done:{detail:'A deszkán ott sorakoznak a kéziszerszámok. A fogó külön kampót kapott.',
          lines:['Egész egyenes lett. Vagy csak jól állok hozzá?', 'Melyik szerszámot vetted le róla legelőször?']}},
      item('picture',.216,.19,'Tájkép','Egy keskeny keretben fás táj látszik az ágy felett.',
        'Te választottad ezt a képet?', 'Ha el lehetne innen szökni egy napra, ilyen helyre mennél?'),
      item('duvet',.188,.583,'Szürke ágytakaró','A takaró széle lelóg a faágy végén.',
        'Leülhetek egy kicsit? Mesélj, mi volt ma a gyárban.', 'Át tudsz állni a korai kelésről, ha végre szabadnapod van?'),
      item('television',.709,.372,'Tévé','A kis tévé az ággyal szemben áll.',
        'Mi szól nálad, amikor csak szerelsz és fél füllel figyelsz?', 'Mutass valamit, aminek szerinted én is neki tudnék állni.'),
      item('cupboard',.894,.426,'Szekrény','A két zsalus ajtó majdnem a mennyezetig ér.',
        'Ezt is te raktad össze?', 'Fogadjunk, hogy fejből tudod, melyik polcon van a tartalék csavar.')
    ]
  },{
    prop:{kind:'map',x:.869,y:.601,width:.093,angle:5,tilt:48},
    objects:[
      {...item('desk',.842,.608,'Íróasztal','A lámpa mellett egy füzetnek is maradt hely.',
        'Rajzolj holnapra egy kis útvonalat az asztalodra. Jelöld be, hol érdemes veled megállni!',
        'Melyik utcába mennél akkor is, ha nem várna ott csomag?',
        'Hány kapucsengőt tudsz már fejből?'),
        done:{detail:'A rajzon kanyargó út fut egy bekarikázott pontig.',
          lines:['Ez a bekarikázott hely lesz a mi megállónk?', 'Mutasd, hol vágnád le az utat, ha késésben volnánk.']}},
      item('bag',.903,.843,'Futártáska','A sötét táska az asztal alatt pihen.',
        'Mi az az egy dolog, amit sosem veszel ki belőle?', 'Összepakoljunk együtt reggelre?'),
      item('lamp',.458,.439,'Olvasólámpa','A fekete lámpa az ágy felé hajlik.',
        'Mi volt az utolsó üzenet, amitől itt elnevetted magad?', 'Ha holnap nem csörögne az ébresztő, meddig aludnál?'),
      item('leaves',.185,.202,'Futónövény','A levelek hosszan lelógnak az ágy felett.',
        'Ki locsolja, amikor egész nap kint vagy a furgonnal?', 'Egyszer majd megmutatod, hogy kell ebből hajtást szedni?'),
      item('chair',.734,.659,'Forgószék','A széket félig kitolták az asztal mellől.',
        'Ideülök, jó? Innen látom az arcod, amikor mesélsz.', 'Hány kilométer után esik jól végre kiszállni a kocsiból?')
    ]
  },{
    prop:{kind:'bottle',x:.853,y:.516,width:.033,color:'#346377'},
    objects:[
      {...item('bench',.854,.575,'Edzőpad','A pad vége szabad. Innen látni a teljes súlyzósort.',
        'Legközelebb tegyél ide egy kék kulacsot, arról rögtön megtalállak.',
        'Hány sorozatod van még? Megvárlak.', 'Mutatsz egy gyakorlatot, amit te is csak sokadik próbára szerettél meg?'),
        done:{detail:'A pad végén már messziről látszik a kék kulacs.',
          lines:['Működött a jel. Hamarabb kiszúrtam a kéket, mint téged.', 'Mennyi időnk van a következő sorozatig?']}},
      item('weights',.158,.587,'Kézi súlyzók','Párosával sorakoznak a fekete súlyzók.',
        'Melyiket választod egy hosszú ügyelet után?', 'Számoljak neked, vagy attól csak elveszted a fonalat?'),
      item('mirror',.198,.271,'Tükörfal','A tükörből a terem túlsó vége is látszik.',
        'Mióta tudod, hogy innen figyellek?', 'A mozdulatot nézed benne, vagy azt is, ki jön mögötted?'),
      item('window',.93,.305,'Magas ablak','A gépek mellett világos sávot hagy a kinti fény.',
        'Van még kedved egy kis sétához edzés után?', 'Melyik napszakban van itt a legnagyobb nyugalom?'),
      item('machine',.568,.35,'Csigás gép','Két fekete oszlop között futnak a kötelek.',
        'Te is néha csak azért jössz, hogy egy óráig ne csörögjön a telefon?', 'A konditeremben is szeretsz társaságban lenni?')
    ]
  },{
    prop:{kind:'frame',x:.614,y:.354,width:.107,angle:-2},
    objects:[
      {...item('wall',.614,.356,'Hely a falon','Az ablak és az ajtó közé épp beférne egy fénykép.',
        'Holnapra tegyük ki ide a tavi képet a kirándulásról. Választasz hozzá keretet?',
        'Melyik képet mutatnád meg elsőnek a telefonodról?',
        'Ha te építenéd ezt a szobát, mit hagynál egészen máshol?'),
        done:{detail:'A keskeny keretbe egy tóparti kép került.',
          lines:['Most már innen is látni a tavat. Visszamennél velem?', 'Mit nem látni ezen a képen, amire mégis jól emlékszel?']}},
      item('window',.469,.298,'Ablak','A fehér függöny mögött fák látszanak.',
        'Mennyivel előbb kelsz, ha a brigáddal indulsz?', 'Mi hiányzik innen, amikor napokig máshol dolgozol?'),
      item('bedside',.24,.534,'Éjjeli lámpa','A kis lámpa közvetlenül a párna mellett áll.',
        'Elalvás előtt még átnézed az autóhirdetéseket?', 'Egy órát kapunk, és egyikünk telefonja sem csörög. Mit csinálunk?'),
      item('landscape',.087,.267,'Tájkép','Fák és egy rét, sötét fakeretben.',
        'Melyik túrán nevettél eddig a legtöbbet?', 'Ha te választod az útvonalat, merre indulnánk?'),
      item('heater',.438,.653,'Radiátor','A radiátor fölött széles az ablakpárkány.',
        'Hol szoktad kiszárítani a bakancsod egy esős nap után?', 'Na és ma hány rétegben indultál el az építkezésre?')
    ]
  }
];
