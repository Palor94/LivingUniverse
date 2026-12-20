# Beszélgetési állapot és szerepberagadás — megvalósítás

2026-11-24

Az alábbi leírás az első megvalósítás és aktiválás történeti állapota. A későbbi cél/próbálkozás-visszacsatolás, történetfokozat-követés, személyiségvédelem, 730 tesztes ellenőrzés és fizetős Grok-próbák aktuális összefoglalója: [CONVERSATION_MODEL_VALIDATION_2026-11-24.md](CONVERSATION_MODEL_VALIDATION_2026-11-24.md). A valódi próbákban továbbra is jelentkezett szerepberagadás; az alábbi helyi teszteredmény nem bizonyította a beszélgetési minőség megoldását.

## Mi változott

A javítás a beszélgetés közben megőrzi a szereplő szándékainak állapotát. Különbséget tesz a program által egyszer felkínált cél, a ténylegesen kimondott kérés, a megválaszolt kérés és az elengedett próbálkozás között. Ezek beszélgetési állapotok: nem írják át a személyiséget, a kanont, a beleegyezést, az emlékeket vagy a kapcsolat pontszámait.

Az `app/conversation-flow.mjs` a meglévő `memo_json` mezőben tárolja az állapotot, szereplőnként stabil szándékazonosítókkal, pontos idézetekkel és a rendelkezésre álló saját sorazonosítóval. Nincs új adatbázistábla vagy telepített csomag. A fő válasz és az állapot egy tranzakcióban mentődik. A félretett válaszváltozat nem módosít állapotot; a meglévő kör-visszavonás a teljes korábbi állapotot visszaállítja. A normál újranyitás megőrzi az adatokat. A világ-visszatekerés meglévő beszélgetés-kezelése érvényes marad, új külön állapottábla nélkül.

Az egyszer már felkínált háttércél nem kerül minden körben újra aktív utasításként a modell elé, akkor sem, ha egy régebbi modell kihagyja az új `flow` mezőt. A programjelzés önmagában nem jelenti, hogy a kérés ténylegesen elhangzott. A fő hívás `flow` elemei csak ismert megszólalótól és az aktuális saját válaszban vagy játékosi sorban pontosan megtalálható idézettel érvényesek. Ismeretlen azonosító, kitalált idézet vagy tiltott állapot nem írható be. Ez az idézet létezését ellenőrzi; a szemantikai értelmezést továbbra is a modell javasolja.

## Felhasznált meglévő kód

Az `app/vendor/yarn-saliency.mjs` a Yarn Spinner `BestLeastRecentlyViewedSaliencyStrategy` algoritmusának JavaScript-átültetése. Forrás: [Yarn Spinner, rögzített verzió](https://github.com/YarnSpinnerTool/YarnSpinner/blob/d2cf8cc586fed35f5385c6245d422e7c92b89d70/YarnSpinner/Saliency/BestLeastRecentlyViewedSaliencyStrategy.cs). Az MIT-licenc és az eredeti szerzői jogi jelzés a fájlban szerepel.

A választás először kizárja a nem alkalmazható lehetőségeket, majd a használati számláló és a specifikusság alapján választ. A lekérdezés nem módosít állapotot; használat csak az elfogadott körnél rögzül. Az algoritmus számlálót használ, nem tényleges eltelt időt. A személyiség, szándék és alkalmazható lépés elválasztását az Ensemble vizsgált felépítése is indokolta, de abból nem került át kód. C#-motort, általános ügynökkeretrendszert vagy GPL/AGPL-kódot nem emeltünk be.

## A beszélgetési módok együtt kezelése

- Kétszemélyes és telefonos beszélgetésben az új választás a meglévő célblokkot vezérli. A tárolt kívánság külön, másodszor nem ismétlődik meg állandó célként.
- Vendégeknél saját azonosító és saját kérésállapot készül. Egy vendég szövege nem igazolhatja a partner saját kérését.
- A teljes csoportos mód megtartja a korábbi megszólított/legtöbb ideje hallgató szereplő választását. Ehhez kapcsolódnak az önálló szándékok és az eddig csak kétszemélyes útvonalon létező javítóellenőrzés.
- A fő és a csoportos javítóág felismeri, ha a modell a korábbi szándékazonosítót új kérésként próbálja felvetni, akkor is, ha más szavakat használ. Az egész kör legfeljebb egyszer írható újra; hibás, csonka vagy üres javítás nem válthatja fel az érvényes első választ. Az újraírás látja az előző változatot is, külön megjelölve, hogy az nem új esemény.
- A külön játékosoldali javaslatkészítő megkapja a már felvetett/lezárt kérések összefoglalását, hogy a javaslatok ne indítsák ugyanazt újra.

Az `agendaCandidates` az időkorlátot a célválasztásnál is érvényesíti; a régi kívánságot nem lehet a másik útvonalon korlátlanul visszaemelni. A csoportos célblokk is megkapja a játékos aktuális és korábbi határhúzását.

## Előzmények és költségkeret

A friss előzmény legfeljebb tíz teljes játékosi körből áll, nem húsz külön megszólalásból. A vendégsorok így nem szorítják ki pusztán a számukkal a korábbi választ. Ehhez 18 000 karakteres szövegkeret tartozik, teljes körök elhagyásával. Az új dinamikus állapotblokk legfeljebb 4 800 karakter; a megjelenítés rövidítése nem törli a teljes tárolt szándéklistát. Szereplőnként legfeljebb hat háttércél és tizennyolc beszélgetésben keletkezett kérés, valamint összesen hat rövid csillagos narrációs előzmény marad meg.

Nincs új kötelező modellhívás. A fő válasz JSON-ja hordozza a változásokat. A meglévő `reply_guard` beállítás szabályozza a legfeljebb egy javítást, most a teljes csoportnál is; a korábbi külön javaslathívás megmarad. A hosszabb bemenet és a metaadatnak fenntartott kimenet növelheti a hívás árát. A fő kimeneti keret 860 token, vendégenként további 360, közös tevékenységnél további 250; a teljes csoporté 650 + résztvevőnként 160. A meglévő napi költségfoglalás ezeket a tényleges kereteket használja. Bizonytalanul számlázott hibára nincs automatikus újrapróbálás.

## Ellenőrzés

- Új állapot- és algoritmustesztek: alkalmasság, használati számláló, lezárt szándék megőrzése több mint harminc körön át, más megfogalmazású újrafelvetés, hamis/idegen idézet elutasítása, elavult cél kizárása, narráció és határhúzás, teljes körös előzmény és méretkorlát.
- Tényleges HTTP-útvonalon, szintetikus szolgáltatóval: harminc körös kétszemélyes beszélgetés, visszavonás és szerver-újranyitás; vendéges szemantikai javítás; huszonhat körös csoport; közös csoportos javítási keret. A kétszemélyes és a csoportos alapút egy fő hívást használt körönként. A hibás próbaváltozat nem került a tárolt beszélgetésbe.
- A teljes Windows-tesztcsomag: **698/698 sikeres**, kihagyás nélkül. A harminchelyzetes elfogadási mátrix is sikeres. Becsült legnagyobb bemenete 4 370 token; az új protokollra dokumentált tesztplafon 4 608, a korábbi 4 096 helyett. Ez tesztbecslés, nem minden valódi beszélgetés globális tokenkorlátja.
- `git diff --check` sikeres. Az angol összehasonlító teszteszköz az új állapotprotokollt is kezeli; az éles nyelv magyar marad.

Éles modellhívás, fizetős próba, új szereplő vagy élő emlékjavítás nem történt. A tesztek az állapotkezelést és a hívási útvonalat igazolják, nem húszpercnyi valódi Grok-beszélgetés élvezetességét. Ha a modell téves új azonosítót ad ugyanannak a másként fogalmazott kérésnek, vagy kihagyja a metaadatot, nincs általános determinisztikus szemantikai garancia; a korábbi szövegismétlés-figyelő ilyenkor is megmarad. A lezárt kérés a jelen beszélgetésre vonatkozik, nem tiltja a karakter tartós vágyát vagy a játékos új, közvetlen kezdeményezésére adott választ.

## Aktiválás

Az aktiválás megtörtént a program saját újraindító útvonalán, miután a foglaltsági és munkajelzések üresek voltak (0 futó, 0 beragadt munka). Az új folyamat betöltési ideje 2026-11-24 17:12, budapesti idő szerint. A forrásellenőrzés 0 betöltetlen változást jelzett; a kezdőlap és a Play-modul HTTP 200 választ adott. Az újraindítás óta új alkalmazáshiba nem szerepelt a naplóban. Ez helyi aktiválási ellenőrzés, nem éles beszélgetési minőségmérés. A régi beszélgetés az első következő körben kap új állapotot; a rendszer nem talál ki utólagos szándéklezárásokat a teljes régi átiratból.
