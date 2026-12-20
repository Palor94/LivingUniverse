# Arcreferenciák a Play beszélgetésképeinél

A képrendelés előnézetében a szereplő neve alatt látszik az összevethető portrék száma és az esetleges bizonytalanság. Ha a tulajdonos korábbi összeállítást választ, a program elrejti az alapértelmezett választásra vonatkozó értékelést. Az árajánlat után rögzített képeket ez az eljárás nem cseréli le.

## Helyi mérés

A gépen meglévő InsightFace SCRFD és ArcFace vizsgálja a jóváhagyott kivágást vagy a teljes képet, az elforgatási információ figyelembevételével. Az ellenőrzés a fájl tartalmát is összeveti a katalógussal. Csak helyben elérhető fájlt olvas. Az eltárolt értékelés nem tartalmaz képeket, arcvektorokat vagy fájlneveket.

- Az összevetéshez egy jól mérhető arc kell legalább 40 képpontos rövidebb oldallal és legalább 0,60 észlelési pontszámmal. A kivágás nélküli, több emberhez kapcsolt képet nem tekintjük egyértelmű portrénak.
- Az elsődleges arcot a szereplőhöz jóváhagyott arcreferenciák közül választjuk. Ugyanannak a fájlnak két kivágása nem független megerősítés. Az egymást támogató portréknál számít az arc mérete, az észlelés bizonyossága és az oldalnézet. A méret előnye 224 képpontnál telítődik.
- A hasonlósági küszöb 0,50, a többi szereplőhöz mért szükséges különbség 0,05 maradt. Ellentmondás esetén a nagyobb arc önmagában nem dönt. A testreferencia és az öltözet külön szerepet kap. A rosszul látható arc önmagában nem zárja ki a testképet.
- Portré nélkül az azonos öltözetű és arckifejezésű figuraváltozatok közül legalább két másik ruhás mimikával lehet összevetést végezni. A figurák hasonlósága nem helyettesíti a jóváhagyott portrét. Az arcérték nem igazolja a testarányokat.
- A külső szolgáltató az eddigi képlimit mellett kapja a megrendelést. A mérésből nem kap arcpontszámot vagy más szereplő képét. Nincs automatikus újrapróbálás, képjóváhagyás vagy kánonmódosítás.

## Frissítés

A projekt könyvtárában a `node ops/measure-play-portraits.mjs` újraméri a helyi állományt. A `node ops/report-play-portraits.mjs` elkészíti a kereshető HTML-jelentést és a Markdown-táblázatot a `%LOCALAPPDATA%\LivingUniverse\desktop-catalogue\portrait-audit` mappában. A személyes jelentés ezen a gépen marad.

A szerver induláskor egyszer olvassa be a mérést. Új mérés a következő újraindításkor lép életbe. Ha megváltozik a szereplő, a jóváhagyott változat, a fájl tartalma, a kivágás vagy a szerep, a régi kulcs nem használható fel. A hiányzó mérés nem indít új arcelemzést rendelés közben. A megváltozott eredetit a küldés előtti ellenőrzés továbbra is letiltja.

## Sebesség

A Windows-segédprogram közvetlenül bájttömbben tartja a fájlt. A kivágás elkészítése egyúttal az eredeti kép dekódolási próbája. A következő lépések ugyanazt a rövid ideig élő folyamatot használhatják a OneDrive-állapot újbóli lekérdezéséhez. Az eredeti fájl elérhetőségét és tartalmát minden átadásnál frissen ellenőrizzük.

A laptopon egy korábbi ruhás rendelés hat eredeti bemenetét adtam át a régi és az új előkészítésnek, külön adatbázismásolaton. A külső árajánlat és a szolgáltatói hívás helyi tesztfüggvény volt. Négy külön folyamat futott, folyamatonként három külön rendeléssel, új–régi–régi–új sorrendben. A háttérben a katalógusvizsgálat és részben a tesztcsomag is futott.

| Mérési pont | Korábbi | Új |
| --- | ---: | ---: |
| Helyi előkészítéstől a szolgáltatói átadásig, hat futás mediánja | 13,14 s | 1,41 s |
| Leggyorsabb és leglassabb minta | 11,42–15,83 s | 1,04–3,35 s |
| Eltérő képadat azonos hat forrással | 0 | 0 |

Az átadott képsorozatok SHA-256 lenyomata mind a tizenkét alkalommal azonos volt. Az időbe nem tartozik bele a külső jelenetleírás, a hálózat, a szolgáltató várólistája, a kép létrehozása és az utólagos képelemzés. A teljes beszélgetésben az előkészítés egy része már korábban is átfedett a leírás idejével.

## Katalógusvizsgálat és minőség

A 2026. december 20-i vizsgálat 127 önálló, aktív szereplőt és 2381 bemenetet érintett. A 2369 különböző fájltartalom és kivágás feldolgozása 12 percet vett igénybe egyszer, a rendelésen kívül. Az összes bemenet közül 2339 esetben volt egy jól mérhető arc, 23 esetben több, 6 esetben gyenge volt az észlelés, 13 esetben nem volt észlelt arc. Egy testkivágásnál az arc hiánya természetes lehet.

Az 51 szereplőhöz tartozó 93 elérhető arcreferenciából 79-en volt egy jól mérhető arc. A ruhás alapbeállításban 38 szereplőnél egy másik kép is alátámasztotta a hasonlóságot, 4 esetben csak egy portré állt rendelkezésre megerősítés nélkül, 7 esetben több arc vagy más szereplőhöz való hasonlóság okozott bizonytalanságot, 2 esetben a portré nem volt mérhető. 76 szereplőnek nem volt használatra jogosult külön portréja.

A portré kiválasztásakor a többi ruhás arckifejezés nem szavazott. Az első változat nyolc cseréjéből kettő rontotta az ezekhez mért hasonlóságot. Ezért azonos erősségű portrébizonyítéknál a program megtartja az eredeti, az alapfigurával már jól egyező portrét, ha a csere az alapfigurával mért hasonlóságot 0,05-nél többel gyengítené. A figura nem jelölhet ki új portrét, és nem írhatja felül az egymást támogató önálló portrék nagyobb számát.

| Ellenőrzés | Korábbi átlag | Új átlag | Javult | Romlott |
| --- | ---: | ---: | ---: | ---: |
| 47 összevethető portré és a többi ruhás arckifejezés | 0,589 | 0,598 | 5 | 1 |
| Ebből a 6 lecserélt portré | 0,493 | 0,562 | 5 | 1 |
| 63 portré nélküli figuraválasztás összevetése egy, a rangsorolásból kihagyott másik öltözetű alapfigurával | 0,886 | 0,900 | 6 | 0 |

Az egyetlen visszaesés 0,337-ről 0,328-ra történt. A választott nézet szemből jobban látszik, de a figurákhoz mért hasonlósága továbbra is gyenge. A második és a harmadik sor eltérő összehasonlítást mér. A 63 próba több változatot is tartalmazhat ugyanattól a szereplőtől. A pontszámok helyi koszinuszhasonlóságok. A szabály finomításához ugyanezt a katalógust vizsgáltuk, így az eredmények nem független adathalmazon mért pontossági adatok. Új, fizetős generálásra ebben a mérésben nem került sor.

## Beépülés

A valódi katalógussal és próbahelyzettel mind a 126 lehetséges partnernél egyezett az előnézet, az előzetes fájlbeolvasás és az előkészítés szereplője és referencia-összeállítása. Tizenkét partnernél változott a kiválasztás, négynél csökkent a képszám, sehol nem nőtt. Az összes vizsgált mimikát és öltözetet együtt tekintve 12 helyen választott másik, azonos öltözetű és arckifejezésű figuraváltozatot.

Az élő helyi szerveren a 38 személyes beszélgetés közül a frissítés előtt és után ugyanaz a 34 adott érvényes előnézetet. A 20 különböző résztvevő azonosítói, sorrendje és a kiválasztott sorok megmaradtak. Tizenhárom beszélgetésben változott legalább egy bemenet. A fennmaradó négy találatnál mindkét alkalommal a jelenet elérhetetlenségét jelezte a program. Az ellenőrzés alatt a kánonváltozatok száma 309, a képrendelések száma 88 maradt.

A korábbi három ruhás Sogni-kép ismételt, elkülönített feldolgozásakor az első képnél mindkét arc elérte a változatlan küszöböt. A másik két képnél az egyik arc oldalnézetből bizonytalan maradt. A teljes jelenet automatikus értékelése továbbra is bizonytalan volt. Kézi választás után az első kép az eredeti sorhoz egyszer kapcsolódott, és a következő, még megfelelő helyzetben is megjelent. Ezt a laptopon az Edge böngészővel ellenőriztem.
