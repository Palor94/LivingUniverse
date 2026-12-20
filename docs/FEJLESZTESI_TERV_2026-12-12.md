# Living Universe · 20 fejlesztési javaslat

2026. december 12. · A fejlesztés előtti vizsgálat és a hozzá tartozó javaslatok. A sorszámok és a mérések az akkori állapotra vonatkoznak.

[A húsz pont megvalósítása, kipróbálása és ellenőrzése](MEGVALOSITAS_2026-12-12.md)

**Elsőként két gárdonyi látogatást kötnék össze.** Ha Palor a parton azt írja, hogy „Kettesben maradnánk egy kicsit?”, annak legyen hatása arra, hogy ki indul el vele, ki mit tud a történtekről, és legközelebb ki hívja félre a másikat. Az első próbát a meglévő szereplőkkel, helyszínekkel és képekkel végezném.

## Mi indokolja ezt a sorrendet?

| Megfigyelés | Következtetés a tervhez |
|---|---|
| A helyi katalógusban 40 beszélgetés és 1088 aktív sor szerepelt. 15 beszélgetés legalább 30 soros volt, a leghosszabb 111. | A visszatérés és a hosszú jelenet minőségét külön is mérném. |
| 82 engedélyezett alkalmi történetből 22 különbözőt indítottak el. A 27 indításból 24 lezárult. A külön kezelt, tartós történetszálak táblája üres volt. | Egyetlen, végigjátszható szálat próbálnék ki. Ezekből az adatokból nem következik, melyik történet tetszett a játékosnak. |
| 76 szereplőhöz összesen 262 érvényes bejegyzés tartozott a személyes célok történetében. | Van miből egyéni kezdeményezést építeni. Ezek között korábbi és lezárult célok is lehetnek. |
| A katalógus másolatán 10 bemelegített mérésből a Play áttekintés mediánja 17 ms, a helyszíné 19,8 ms, az utazási kérésé 183,4 ms volt. | A párbeszéd ritmusát külön vizsgálnám. Az itt mért idők csak a helyi kérésekre vonatkoznak. |

A számozás a javasolt játékélményt követi. A **ráfordítás** egymáshoz viszonyított becslés. A kis feladat egy jól körülhatárolt javítás, a közepes több meglévő funkció összekötése, a nagy több állapotot, mentést vagy megjelenítési módot érintő munka.

## I. Legyen miért visszamenni ugyanahhoz a férfihoz

### 1. Gárdonyban a második találkozást a partner is alakítsa

**Új játékélmény · közepes.** A part és a nádas már őriz közös mondatokat. A visszatéréskor a férfi ajánljon fel valamit abból kiindulva, amit tényleg együtt csináltak. Ha Palor legutóbb őt követte, ezúttal kérheti, hogy Palor mutasson egy helyet. Ha a társaságban maradtak, ott folytatódjon a játék. Búcsú után maradjon természetes az újrakezdés.

**Próba.** Ugyanabból a mentésből három első este, majd három visszatérés. A felkínált cselekvés is térjen el. A visszatekerés törölje az elhagyott ág következményeit az aktív történetből. A tartós szálat a tulajdonos indítja el.

[Parti jelenet](../app/play/beach-encounter.mjs#L29) · [Történetszálak szabályai](../app/story-threads.mjs#L1) · [Korábbi próba](GARDONY_RETURN_TRIAL.md)

### 2. A saját szavakkal beírt választás is számítson

**Javítás · közepes.** A parti döntést felismerő függvény a felkínált mondatot azonosította, a „Kettesben maradnánk egy kicsit?” változatot kihagyta. A párbeszédben ettől még válaszolhat rá a férfi. A helyszín saját emléke viszont elveszítheti ezt a döntést. Az egyértelmű átfogalmazást az eredeti mondattal, a beszélővel és a hallgatókkal együtt őrizném meg.

**Próba.** Gomb, saját szöveg és későbbi visszavonás. A „Ma inkább ne menjünk félre” ne váljon meghívássá. A kérdésből ne keletkezzen automatikusan elfogadás vagy utazás.

[Felismerés](../app/play/beach-encounter.mjs#L21) · [Döntés mentése](../app/play/venue-episodes.mjs#L98)

### 3. Hosszú beszélgetésben is a mostani mondat kapjon választ

**Minőségi fejlesztés · közepes.** A játék már összefoglalja a múltat, és vissza tud idézni közös mondatokat. A nyitva maradt kérdést, a teljesített ígéretet és a közben megváltozott kérést külön kezelném. Így egy régi ötlet nem írja felül Palor legutóbbi döntését.

**Próba.** 30, 60 és 110 soros magyar próbajelenet két különböző férfival. Ugyanaz a kérdés hangozzon el egy összefoglalás előtt és után. Külön értékelném, hogy megválaszolta-e, emlékezett-e a változásra, és név nélkül felismerhető-e, ki beszél. A szimulált modell csak az átadott információt ellenőrzi.

[Beszélgetési előzmény](../app/play-mode.mjs#L2114) · [Közös mondatok](../app/play/pair-memory.mjs#L5) · [Hosszú párbeszéd tesztje](../tests/long-talk-voice.test.mjs#L61)

### 4. A férfi vágyából legyen konkrét meghívás

**Új játékélmény · közepes.** A program tudja, kinek mihez van kedve, és követ hosszabb távú célokat is. Egy megfelelő helyzetben a férfi ajánlhasson hozzá ténylegesen elérhető programot. Az egyik például nyilvánosan kér visszavágót, a másik ugyanarra az estére négyszemközti találkozót szervez. A hangnemet a saját személyisége és a közös múlt adja.

**Próba.** Két eltérő profil, azonos hely és napszak. Legyen különbség a felajánlott programban. Az elfogadás induljon el a valódi útvonalon vagy foglaljon időpontot. Palor csak a férfi által elárult indokot lássa.

[Személyes célok](../app/wants.mjs#L1) · [Meghívási feltételek](../app/play/lifelike.mjs#L62) · [Időpontok](../app/play/appointments.mjs#L3)

### 5. Az együttlét utáni reggel is legyen játszható

**Új játékélmény · közepes.** A játék már kezeli az újratalálkozást, az egyszeri alkalmat és a diszkréciót. A búcsú alapján másnap legyen lehetőség rövid üzenetre, közös reggelire vagy későbbi találkozóra. Az egyik férfi egy közös poént folytathat, a másik rögtön időpontot mondhat. Közös ébredés csak igazoltan együtt töltött éjszaka után jelenjen meg.

**Próba.** Azonos este három lezárással. Kölcsönös terv után legyen folytatás, egyszeri alkalom után maradjon el az automatikus újabb ajánlat, magánügyet a társaság később se emlegessen.

[Megállapodások](../app/play/agreements.mjs#L3) · [Korábbi élmények](../app/play/pair-memory.mjs#L16)

## II. A társaságban is lehessen dönteni

### 6. A „Mondd vagy mutasd” kapjon valódi tétet

**Új játékszabály · közepes.** Kálozon a szerepcsere és a szabadon írt tét már létezik. Most Palor választhat az „Eltaláltad” és a „Mellé” között. Aki éppen feladja a kérdést, a tipp előtt rögzítse magában, melyik lehetőséget választotta. Találatkor a győztes adhassa a következő játékos feladatot, a vesztes később visszavágót kérhessen.

**Próba.** Ugyanaz a mentés két ellentétes tippel. A válasz maradjon azonos, az eredmény változzon. A tét csak akkor teljesüljön, ha ténylegesen eljátszották. Kilépni bármikor lehessen.

[Játékmenet és tét](../app/play/venue-episodes.mjs#L95) · [Eredményválasztás](../app/play/venue-episodes.mjs#L133)

### 7. A társaságból együtt lehessen továbbindulni

**Bővítés · nagy.** A közös indulás jelenleg kizárja a csoportos beszélgetést. Palor kiválaszthassa, hogy a partról kit hív a nádasba. Mindegyikük önállóan feleljen. A célban a ténylegesen megérkezett résztvevőkkel, a korábbi beszélgetéshez kapcsolódva folytatódjon a jelenet.

**Próba.** Két meghívottból az egyik jön, a másik marad. Ellenőrizni kell a helyüket, az eltelt időt és az újranyitott beszélgetést. Ha mindenki marad, ne induljon el senki automatikusan.

[Közös indulás](../app/play-mode.mjs#L1371) · [Meghívás a felületen](../app/public/play.js#L3050)

### 8. A távozó csak arra emlékezzen, amit hallott

**Folytonossági javítás · nagy.** A szerver körönként figyeli a jelenlévőket, lezáráskor viszont az eredeti névsort és közös szöveget használja. Ez téves emlék kockázata. Minden megszólaláshoz elmenteném, ki hallhatta. Az emlék, a vélemény és a későbbi felidézés is ebből készüljön. A helyszíni döntéseknél már van hasonló szűrés.

**Próba.** Palor három férfival beszélget. Egyikük távozik, majd elhangzik egy bizalmas mondat. A távozó később emlékezhet a közös beszélgetés elejére, a folytatáshoz csak hiteles későbbi forrásból juthat hozzá. Ezt a 7. pont előtt építeném meg.

[Jelenlévők](../app/play-mode.mjs#L2505) · [Csoportos lezárás](../app/play-mode.mjs#L2676) · [Hallgatóság szerinti szűrés](../app/play/venue-episodes.mjs#L63)

### 9. Csoportban is legyen világos, ki beszél és kihez szól Palor

**Kezelési javítás · közepes.** Az első válasz már írás közben látszik, a többi később érkezik meg. Beszélőnként külön buborékot, a névre koppintva címzést adnék. Az intim csoportos jelenetben is elérhető legyen a Lassabban, Folytatás és Állj. A szöveges megállást már kezeli a szerver.

**Próba.** Három egymást követő megszólalás olvasható sorrendben maradjon. A közvetlenül megszólított férfi tudja, hogy neki szólt a kérdés. Az Állj azonnal és új modellhívás nélkül hasson, a késve befutó válasz se indítsa újra a jelenetet.

[Folyamatos megjelenítés](../app/play-mode.mjs#L2581) · [Tempógombok](../app/public/play.js#L2285) · [Csoportos teszt](../tests/play-group.test.mjs#L108)

### 10. A Duna Szaunában két törzsvendég együtt is hívhassa Palort

**Új történet · közepes.** A szereplőknek van saját magánéletük, és a régi öltözőkulcs már elővehető. Egy visszavágóra a kulcsot adó férfi felajánlhatná, hogy ezúttal hárman játsszanak. Palor választhatna a közös játék, a kettesben maradás és a későbbi időpont között.

**Próba.** A meghívás csak a két férfi tényleges szándéka és összeegyeztethető időbeosztása mellett jelenjen meg. A harmadik fél ne ismerje eleve a kulcs történetét. Aki nem vette át a kulcsot, annak más indítás járjon.

[A férfiak saját találkozásai](../app/private-life.mjs#L34) · [A kulcs átadása](../app/play/venue-episodes.mjs#L87)

## III. A kép kövesse a történetet

### 11. Korábbi mondathoz az akkori jelenet tartozzon

**Folytonossági javítás · nagy.** A régi szöveg visszakereshető, a képhez használt helyszín és napszak viszont a beszélgetés adataiból érkezik. A képleírást a mentőfüggvény a legutolsó sorhoz köti. A helyet, időt, résztvevőket, ruházatot és testhelyzetet változáskor rögzíteném, a sorokhoz pedig hozzákapcsolnám a rájuk érvényes állapotot.

**Próba.** Délutáni parti mondat, este helyszínváltás a nádasba, majd a korábbi mondat kiválasztása. A rendelési előnézetben a parti állapot szerepeljen. Régi, hiányos adatoknál látszódjon, mi bizonytalan. A próba képmegrendelés nélkül is lefuttatható.

[Mentés](../app/play-mode.mjs#L1682) · [Korábbi mondat és hely](../app/scene-images.mjs#L137)

### 12. Csak a helyzethez illő, betöltött fotó váltsa fel a figurákat

**Javítás · közepes.** A képrendező már szűr a cselekvésre. A képen szereplő férfiak szerepeit is kiolvassa, de a rangsorban nem ellenőrzi, ki mit tesz. A jelenetben ismert szerepekkel ellentétes képet kizárnám. Az új képet előbb betölteném, a látott képek albumába pedig csak sikeres megjelenítés után kerüljön be, a megfelelő személyekhez.

**Próba.** Ugyanaz a pár két felcserélt szerepű képen, majd egy hibás és egy három másodpercet késő kép. A megfelelő fotó nyerjen. Ha nincs megfelelő kép, a figurák maradjanak láthatók. A hibás kép egyik férfi albumában se jelenjen meg.

[Képrangsor](../app/media-director.mjs#L228) · [Fotóváltás](../app/public/play.js#L2494) · [Látott képek](../app/play-mode.mjs#L2472)

### 13. Az arcot és a testalkatot külön értékeljük a figuráknál

**Minőségi javítás · közepes.** A figuráknál az automatikus választás elfogadhatja az első arcegyezést, miközben a testalkat ismeretlen. Az értékelő nézetben a jóváhagyott arc- és testreferenciák mellett mutatnám a jelölteket. Külön látszódjon az egyezés, az eltérés és az, ami a képből nem dönthető el.

**Próba.** Két hasonló arcú, eltérő testarányú alak és egy részben takart kép. Az arc egyezése ne fedje el a testalkat eltérését. A bizonytalan jelölt kerüljön felülvizsgálatra. A kép kiválasztása ne módosítsa a kánont.

[Figuraválasztás](../app/play-image-worker.mjs#L208) · [Összehasonlító értékelés](../app/identity-quality.mjs#L47) · [Vizuális alapelvek](VISUAL_IDENTITY.md)

### 14. Több alakot lehessen egyszerre igazítani a szobaképen

**Szerkesztőfejlesztés · közepes.** A meglévő szerkesztő egy alakot mutat, a pozíció százalékos mezőkben állítható, a takarást szövegként lehet szerkeszteni. A képen közvetlenül lehessen húzni és méretezni a férfiakat, kijelölni az ágy szélét, a padlót és az előtérben álló bútort. A szerkesztés közben a laptopon látható játékbeli kivágás jelenjen meg.

**Próba.** Egy ülő és egy álló férfi ugyanabban a szobában. A talp érjen a padlóra, az ülő alak illeszkedjen a bútorhoz, és a párbeszéd ne takarja az arcokat. A korábbi illesztés maradjon visszaállítható.

[Jelenlegi illesztő](../app/public/room-calibration.js#L11)

### 15. A kálozi utcán tényleg lehessen összefutni valakivel

**Új játékélmény · nagy.** A világ nyilvántartja a séta irányát, előrehaladását és a megálló párokat. A bejárható 3D szakaszon jelenleg négy rögzített hely és egységes 1,82 méteres alakmagasság szerepel. A megjelenítés kövesse a sétát és az ismert testmagasságot. Két ismerős álljon meg beszélgetni, Palor pedig odaléphessen vagy elsétálhasson mellettük.

**Próba.** Ugyanaz a két férfi legyen ugyanott a helyszínadatokban és az utcán. Megálláskor lehessen csatlakozni, továbbhaladáskor a megszólítás is kövesse őket. Ismeretlen magasságból ne keletkezzen új profiladat.

[Séták és megállások](../app/play/street-walks.mjs#L46) · [3D elhelyezés](../app/public/play-walk.js#L103)

## IV. Kiszámítható utazás és megbízható működés

### 16. Ugyanaz az út minden képernyőn ugyanannyi ideig tartson

**Javítás és bővítés · közepes.** A részletes útvonalat jelenleg a legalább 900 pixel széles asztali nézet kéri. A teszt egyik gyalogútja így 39 perc, a másik számítással 35. Egységesíteném az útvonalat és az érkezési időt. Ismert találkozónál Palor lássa, odaér-e, és írhasson, ha késik.

**Próba.** Azonos indulással, úti céllal és közlekedési móddal 899, 900 és 1366 pixeles ablakban is egyezzen az előrejelzés és az óra tényleges változása. A térkép nézegetése ne indítson utazást. Mások titkos programja maradjon rejtve.

[Nézetfeltétel](../app/public/play.js#L90) · [Utazási kérés](../app/public/play.js#L1095) · [A két időérték](../tests/play-neighborhood-server.test.mjs#L86) · [Érkezési idő](../app/public/play-neighborhood.js#L152)

### 17. A válaszjavaslatok ne tartsák fel a következő üzenetet

**Sebességjavítás · közepes.** A december 6–12. közötti napló 104 folyamatosan érkező Grok-hívásánál az első szövegrész mediánja 1,23 másodperc, a teljes hívásé 4,44 másodperc volt. Ez a szolgáltató ideje. A felületre kerülő olvasható mondat és a következő küldési lehetőség később is érkezhet. A külön kért javaslatokra néha még a partner válasza után is vár a program.

**Próba.** Gépelni most is lehet, a küldés vár a kérés végéig. Külön mérném az első olvasható mondatig és az újabb küldés lehetőségéig eltelt időt. Amint a válasz és a folytatáshoz szükséges állapot, köztük a testhelyzet rögzült, a küldés legyen elérhető. Egy öt másodpercet késő javaslat ne írja felül a piszkozatot, és ne jelenjen meg egy újabb kör alatt.

[Időmérés](../app/dev-tools.mjs#L66) · [Külön javaslatkérés](../app/play-mode.mjs#L2444) · [Megjelenítés](../app/public/play.js#L183) · [Küldés](../app/public/play.js#L2727)

### 18. A nyitva felejtett játék valóban pihenjen

**Működési javítás · kis.** A percenkénti üzenetellenőrzés és az éjszakai háttérképek előtöltése játékaktivitásnak számíthat. Ez megújíthatja a világmotor 20 perces időablakát a „csak játék közben” beállításnál. A szerver a játékos döntéseit különböztesse meg az automatikus olvasásoktól.

**Próba.** Fél óra tétlenség szimulált órával, bekapcsolt üzenetellenőrzéssel. A 20 perces időablak járjon le, az első valódi lépés élessze fel a játékot. A beállított folyamatos működés maradjon külön kezelve. Tényleges többletköltséget a vizsgálat nem mutatott ki.

[Üzenetellenőrzés](../app/public/play.js#L489) · [Előtöltés](../app/public/play.js#L1158) · [Aktivitásjelzés](../app/play-mode.mjs#L3023) · [Időablak](../app/world-engine.mjs#L149)

### 19. A böngészős próba a ténylegesen megnyílt képernyőt ellenőrizze

**Tesztjavítás · kis.** Az asztali próba 20 másodperc után hibát jelzett. Két ismétlésben a legelső településgomb 0 × 0 pixeles volt, miközben a beszélgetés mezője már látszott. A próba megnyitáskor külön kezelje a térképet, a helyszínt és a folytatott beszélgetést.

**Próba.** Mindhárom indulási állapotot ellenőrizd a laptopon teljes és csökkentett ablakmérettel. A térképi próba ténylegesen jusson el a jelölőig. Dupla kattintásra egy üzenet maradjon, frissítés után ugyanaz a jelenet térjen vissza.

[Böngészős útvonalak](../ops/ui-journeys.mjs#L71) · [Laptopos képernyőképek](../ops/ui-shots.mjs)

### 20. Szűnjön meg a téves Tailscale-kiesésjelzés

**Igazolt hiba · kis.** A közvetlen ellenőrzés működő kapcsolatot mutatott, a napló több mint 11 napos kiesést jelzett. Az állapotlekérő szöveget ad át, a naplózó ugyanitt egy objektum állapotmezőjét keresi. Emiatt a működő kapcsolat is ismeretlenként kerülhet a naplóba. Egységesíteném az adatátadást, az ismeretlen állapotot pedig elkülöníteném a kieséstől.

**Próba.** A két valódi modult együtt vizsgálva a működő, leállított, újra működő sorozat egy lezárt kiesést adjon. A történeti napló maradjon meg, a hibás mérés időszaka legyen megjelölve. Ez a jelzés önmagában nem bizonyít tényleges hálózati kiesést.

[Állapot átadása](../app/system-status.mjs#L81) · [Naplózás](../app/job-ledger.mjs#L90) · [Jelenlegi tesztadat](../tests/job-ledger.test.mjs#L13)

## Javasolt első fejlesztési kör

**A játékban** a 2. és 8. ponttal kezdenék. Ezekre építeném az 1. pont első két látogatását egy már meglévő partnerrel. A 7. ponttal nyitnám meg a társaságból induló változatot. A döntő próba az, hogy a második délutánon a férfi olyasmit ajánl-e, amit éppen a közös múltjuk indokol, és Palor valóban megteheti-e.

**A működésben** a 18–20. pont rövid javításait ugyanebben a körben végezném el. A következő nagyobb döntést a 3. és 17. pont hosszú beszélgetési próbája alapján hoznám meg.

## Az ellenőrzés határai

- A helyi forrásokat a még nem véglegesített változtatásokkal együtt vizsgáltam. A katalógusból összesített darabszámokat, az AI-naplóból időadatokat használtam. Az adatbázis épségellenőrzése rendben volt.
- Mind a 290 tesztfájl lefutott. Az 1129 automatizált teszt sikeres volt, kihagyás nélkül. A külön Edge-próbában 21 lépés sikerült, egy időtúllépés és négy kihagyás volt. A kihagyások két térképjelölőre és a külön mobiloldal két megnyitására vonatkoztak.
- A célzott telefonos próbában 390 pixelen a folytatott intim jelenet elrejtette a várakozási menüt. Nyitott beszélgetés nélkül a menü és az alvás elérhető volt. Ez helyi böngészős ellenőrzés, fizikai telefonos teszt nem történt.
- A böngészős próbák a katalógus másolatán, szimulált szolgáltatóval futottak. A személyes magyar hang, a jelenetek élvezhetősége és a képek tényleges hasonlósága külön játékpróbát igényel. Nem indult fizetős modellhívás, képgenerálás vagy médiafeltöltés.
