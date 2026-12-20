# Beszélgetési pillanatképek a Playben

2026. december 20. · Windows laptop, helyi katalógus, Microsoft Edge

## Mi változott játék közben?

- A **Külső jegyek és referenciák a Sogni-képhez** részben szereplőnként látható, milyen adatot és kivágást használ a kérés. A felismerhető arcforma, haj, szakáll, testalkat, méretek és jellegzetes jegyek mellé odaírjuk a forrást. A bizonytalan vagy tagadott állításokat kihagyjuk. A képrendelés nem módosítja a kánont.
- Az eredeti beszélgetéssorhoz tartozó öltözet, arckifejezés, tekintet, elhelyezkedés és kézmozdulat segíti a beállítást. Ha ismert a két szereplő testhelyzete és egymáshoz viszonyított helye, a támogatott pózokhoz az ismert méreteket követő vázlat is készülhet. Közös kép esetén előnyt kap a szereplő saját, jóváhagyott kivágása.
- Az előkészítés összevonja a fájlok elérhetőségének ellenőrzését. Két képet tud párhuzamosan olvasni. Egy rendelésen belül újrahasználhatja a kivágást, és minden átadásnál ellenőrzi a forrás elérhetőségét és ujjlenyomatát.
- Az elkészült egyképes rendelést a szerver helyezi el. A Play értesítést kap, kapcsolatkimaradáskor állapotlekéréssel folytatja. Az állapotlekérés nem indít új fizetős munkát. Több változatból továbbra is lehet választani.
- A kép az eredeti sorhoz kötődik. Ha közben folytatódott a beszélgetés, a program az összes köztes lépésen ellenőrzi, illik-e még a mostani pillanathoz. Megfelelő katalóguskép is megjelenhet. Egy később beérkező régebbi rendelés nem írja felül az újabbat.

| Jelenetpont | Megjelenés |
| --- | --- |
| 90–100 | Automatikusan megjelenhet, szoros egyezés |
| 75–89 | Automatikusan megjelenhet kisebb eltérésekkel |
| 60–74 | Megnyitható előnézet |
| 0–59 vagy kizáró eltérés | Az eredeti pillanatnál marad |

A pontszám a helyzet folytonosságát jelzi. Az arckifejezés vagy a kéztartás módosulása kisebb eltérés lehet. A résztvevők cseréje, helyszínváltás, egyértelműen eltérő testhelyzet, átöltözés vagy leállítás megszakítja a folytonosságot. Az eredetileg múltbeli sorra kért kép az előzményben marad.

A kész kép helyi vizsgálata külön kezeli az arcot, a testet és a jelenetet. Bizonytalan azonosításnál vagy takarásnál nincs személyazonossági igazolás. Az ismeretlen eredmény önmagában nem tiltja a helyzet alapján megfelelő kép megjelenését. Részleges képi egyezésnél legfeljebb 70 pont adható. Egyértelmű ütközésnél nincs automatikus megjelenítés.

## Mérések

| Vizsgálat | Korábban | Új változat |
| --- | ---: | ---: |
| 6 azonos valódi bemenet helyi feldolgozása a szolgáltatói hívás határáig, 3 futás mediánja | 39,321 s | 8,538 s |
| 4 mesterséges PNG azonos próbája, 5 futás mediánja | 10,123 s | 2,702 s |
| Felismert külső jegyek ugyanannak a két szereplőnek az éles előnézetében | 4 + 3 | 7 + 7 |
| Jóváhagyott kivágások ugyanott | 1 + 2 | 2 + 2 |
| Előre ismert jegyek felismerése mesterséges profilban | 5/17 | 17/17 |
| Automatikus megjelenés egy válasznyi szimulált késéssel, 79 mentett helyzet | 20 | 29 |
| Korábbi ténylegesen késő képek az akkori csatolási időpontban, 5 vizsgálható eset | 3 | 3 |

**Sebesség.** A három, azonos bemenetű mérés eredménye előtte 37,427 / 39,321 / 39,893 s, utána 8,113 / 8,538 / 10,190 s volt. A helyi rész mediánja 78,3%-kal csökkent. Az átadandó képbájtok sorrendje és együttes ujjlenyomata egyezett. A mérésben a jelenetleírás már rendelkezésre állt, az árajánlat és a képszolgáltató válaszát helyi tesztkód adta. Az új képelemzés a visszaérkezés után fut, ennek ideje külön értendő.

**Megjelenítés.** A 79 pár az egymást követő, teljes állapottal mentett személyes beszélgetési fordulókból állt. Az első fordulóra feltételezett képet a következő válasznál vizsgáltuk. 23 szoros, 6 közeli egyezés, 2 előnézet és 48 előzményben maradó eset adódott. A korábban megjelenő 20 mind megmaradt. A helyszín, a szereplők és az álló/ülő testhelyzet külön-külön kikényszerített változtatásakor mindhárom csoportban 79/79 volt a kizárás. Ezek szimulált döntések. A tényleges december 19-i öt késésből három továbbra is megfelelt, kettő az előzményben maradt.

**Képtartalom.** Hat december 19-i kész képet helyben vizsgáltunk meg. Mind a haton két ember és két arc volt észlelhető. A 12 arcból 5 kapott valószínű egyezést, 7 bizonytalan maradt. A testarányokat ezeken a felvételeken nem lehetett megbízhatóan összehasonlítani. Mind a hat összesített eredmény bizonytalan. A helyi ellenőrzés ideje 6,932–10,688 s, mediánja 7,748 s volt. Az eredményekből nem következik az újonnan generált képek vizuális minősége.

## Integráció és ismételhetőség

Az éles kiszolgáló az újraindítás után egészséges állapotot jelzett és az új profilfeldolgozót használta. Az éles böngészős előnézet kizárólag helyi olvasási kérésekkel megjelenítette mind a 14 jegyet és betöltötte mind a négy kivágást. A generálások, beszélgetéssorok, kánonrevíziók és csatolt jelenetek száma változatlan maradt.

A katalógus elkülönített másolatán egy korábban elkészült képet adtunk vissza a szolgáltató helyén. Közben egy válasszal előreléptettük a beszélgetést. A kép az eredeti sorhoz kapcsolódott, és a következő válasznál is megjelent az aktuális jelenetként. Az éles játékba nem került tesztrendelés.

Az utolsó ilyen futásban az aktuális kiválasztás négy jóváhagyott referenciát használt, mindkét arcot kivágással. Az előkészítés és az indítás 8,956 s volt. A képet 14 másodperces mesterséges várakozás után adtuk vissza, közben betöltődhettek a helyi modellek. A visszaadástól az ellenőrzéssel együtt befejezett csatolásig 10,210 s telt el. A jelenet folytonossága 100 pontot kapott, a képi azonosítás bizonytalan maradt. Ez az egy futás a teljes helyi folyamatot vizsgálja, a fenti hatbemenetes sebességpróba pedig azonos eredeti referenciákkal hasonlítja össze a két változatot.

Három különálló Edge-próbában az értesítés, az oldal újranyitása és az értesítés nélküli állapotlekérés is működött. A két megszakításos próba elveszített egy-egy lekérdezést. Mindhárom esetben egyszer indult a tesztgenerálás és egyszer történt csatolás. Az azonos böngészőlapon folytatott próbákban megmaradt a beírt szöveg és látszott az F9 időmérése.

| Helyi parancs a projektkönyvtárból | Mit ellenőriz? |
| --- | --- |
| `node ops/test.mjs` | Teljes tesztkészlet, 2173 siker, 0 hiba, 0 kihagyás |
| `node ops/verify-snapshot-fit.mjs` | A pillanatnyi katalógus olvasása és a késési próbák összesítése, új rendelés nélkül |
| `node ops/verify-picture-completion.mjs` | Elkülönített Edge-próbák mesterséges képekkel |
| `node tests/generation-reference-fixture.mjs` | Öt helyi sebességmérés mesterséges referenciákkal |

A Play **F9** panelje a legutóbbi Sogni-kérés elérhető részidőit mutatja. A kattintástól az első látható képig tartó idő ugyanazon az oldalon mérhető, és tartalmazhatja a kézi választásra fordított időt is. A fenti helyi mérések során nem volt külső feltöltés vagy fizetős generálás.

## Külön engedélyezett éles Sogni-próba

Egy fizetős Seedream 5.5 rendelés történt, 1536 × 1024 képponton, hat ellenőrzött bemenettel, a katalógus elkülönített másolatából. Az első és a közvetlenül beküldés előtti ajánlat egyaránt 20,4 Spark (0,102 USD) volt. A szolgáltatói válasz nem tartalmazott külön végleges költséget. Egyetlen kép érkezett, újraküldés nélkül. A jóváhagyott ruhás változat a korábbi jelenetleírást használta az öltözet pontosításával. Új Grok-hívás nem történt.

| Mérési pont | Eltelt idő a rendelés indításától |
| --- | ---: |
| Helyi előkészítés kész | 8,091 s |
| Beküldés a szolgáltatóhoz | 12,195 s |
| A szolgáltató visszaigazolta a feladatot | 14,229 s |
| A teljes PNG visszaérkezett | 48,366 s |
| A kép a beszélgetéshez került | **57,924 s** |

A szolgáltatói visszaigazolás és a kép elkészülte között 32,854 s telt el. A helyi képelemzés 6,778 s-ot vett igénybe. A teljes időbe az Edge újranyitása nem tartozik bele. A hat december 19-i rendelésnél a kérés és a helyi regisztrálás közötti idő mediánja 125,862 s volt. Az új futásban ugyanez a szakasz körülbelül 49,4 s. Az eltérő jelenetleírási és jóváhagyási idő, a változó szolgáltatói terhelés és az egyetlen új minta miatt ez tájékoztató összehasonlítás.

**Játékbeli ellenőrzés.** A fizetős futásban a kép a kiválasztott sorhoz került, a következő válasznál is aktuális maradt, 100 jelenetponttal. Az első böngészős mérés a rendelési példány azonosítóját kereste. A Play a közös jelenetnek saját médiaazonosítót ad. A visszakapott PNG-t ezért új fizetős hívás nélkül ismét végigvezettük az elkülönített mentésen. A közös példány bájtra egyezett az eredetivel, pontosan egy sorhoz kapcsolódott, és Edge-ben a teljes Play nézetben 861 × 574 képponton megjelent. Az éles mentés, katalógus és kánon változatlan maradt.

**Képi eredmény.** A két szereplő állva, egymás felé fordulva látható a hálószobában. A ruhák, a mosoly és a kézben tartott pohár megfelelnek a kérésnek. A két észlelt alak befoglaló téglalapjának magassága 921 és 862 képpont. A 6,8%-os különbség közel van a profilok szerinti 6,9%-hoz. A perspektíva és a testtartás miatt ebből nem következnek pontos testméretek.

Azonos jóváhagyott arckivágásokkal, azonos helyi eljárással újramérve az első szereplő legjobb arckoszinusz-hasonlósága 0,336-ról 0,400-ra változott, a másodiké 0,503-ról 0,396-ra. A normál képelemzés is mindkettőt bizonytalannak értékelte. A szemből készült referencia és az oldalnézet összevetése korlátozott. A jelenet és a megjelenítés sikerét a próba igazolta, az arckép hűségének általános javulása nyitott kérdés maradt.

## Arcegyezés három új változatban

Az arcegyezési fejlesztéssel bővített tesztkészletben 2197 ellenőrzésből 2197 sikerült. Az újraindított éles alkalmazás állapotjelzése rendben volt. Az éles felület kódjával, a három helyben betöltött próbaképpel ellenőriztük az ajánlást és a megjelenítést.

Egy újabb, külön jóváhagyott Sogni Seedream 5.5 rendelés három 1536 × 1024 képpontos változatot adott vissza. Mindkét ajánlat a teljes rendelésre 61,2 Spark (0,306 USD) volt. A válaszban külön végleges elszámolás nem szerepelt. Nem indult további rendelés, újrapróbálás vagy Grok-hívás. A hat bemenet bájtjai és sorrendje megegyezett az első ruhás próba bemeneteivel.

A képkérés név és képsorszám alapján köti össze a szereplőket a saját portréjukkal, testreferenciájukkal és ruhás figurájukkal. A szabadon megválasztható kameránál közelebbi, háromnegyedes nézetet kér. A kifejezetten megadott testhelyzet, nézőpont, képkivágás és mozdulat elsőbbséget élvez. A próba során a hosszú nadrágot leíró angol kifejezés tévesen egész alakos beállítást váltott volna ki. A javítás után ellenőriztük a ténylegesen átadott képleírást.

| Kép | Első szereplő | Második szereplő | Az arcok szélessége a szereplők sorrendjében | Valószínű egyezés |
| --- | ---: | ---: | ---: | ---: |
| Korábbi ruhás próba | 0,400 | 0,396 | 63 és 59 px | 0/2 |
| **Első változat** | **0,508** | **0,649** | **129 és 134 px** | **2/2** |
| Második változat | 0,478 | 0,663 | 127 és 149 px | 1/2 |
| Harmadik változat | 0,489 | 0,592 | 120 és 120 px | 1/2 |

A táblázat ugyanazokat a feltöltéshez előkészített portrékivágásokat használja mind a négy kép újraméréséhez. A pontok az InsightFace helyi koszinuszhasonlóságai. A Play a jóváhagyott eredetiből helyben vágja ki a referenciát, ezért néhány ezred eltérés előfordul. Az első változatnál a Play 0,511 és 0,649 értéket mért. Az összes minősítés megegyezett a két mérésben. A küszöb 0,50, a kétirányú különbség követelménye 0,05 maradt. Az eredmény tájékoztató jellegű, a testalkatot külön ellenőrizzük.

**Mit mutat a próba?** Mind a hat új arc nagyobb és erősebb egyezést adott a saját korábbi eredményénél. Egy képen mindkét arc átlépte a küszöböt. A másik két változaton az első szereplő továbbra is erősen oldalról látszik. A harmadikon az előírt ing is hiányzik. Ezt a ruházati eltérést a helyi elemző nem jelezte. A közelebbi képkivágás miatt a teljes testmagasság és a lábak aránya nem ellenőrizhető. Egyetlen szereplőpár három képe alapján más helyzetek sikeraránya még nem ismert.

**Megjelenítés.** A három PNG 58,119 másodperc alatt érkezett meg, a helyi ellenőrzések a rendelés indításától számított 96,292 másodpercnél értek véget. Edge-ben a három képhez hat külön értékelés tartozott. A Play csak az első változatot ajánlotta az arcok alapján. Az elkülönített visszajátszás során az első kép kiválasztása az eredeti sorhoz egyetlen csatolást hozott létre. Egy válasszal később is megjelent a Playben. Az éles mentésbe egyik próbakép sem került.

**Helyi gyorsítás.** A három visszakapott képen az összevetések összes ideje helyi visszajátszásban 39,807 másodpercről 27,178 másodpercre változott. A hat arcpontszám változatlan maradt. A helyi folyamat egy rendelésen belül újrahasználhatja a jóváhagyott referenciák méréseit. Minden felhasználás előtt ellenőrzi a forrást és annak ujjlenyomatát. A második portré, ha használható, kizárólag helyi ellenőrzéshez szolgál. Az első portré gyenge eredményét nem javíthatja felül. A kánon nem változik.
