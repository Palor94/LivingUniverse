> Frissítés: az ezt követő javítások és ellenőrzések állapota a [javítási jegyzőkönyvben](UI_FIXES_50_2026-11-27.md) található. Az alábbi szöveg a korábbi állapotot rögzíti.

# Márkó – heti sprite-csomag és ellenőrzés

2026-11-27. Karakter: `a3959a61-2ec4-4ba9-853d-edb2d292496e`.

## Elkészült képek

10 új, aktívan használt, átlátszó hátterű tevékenységpóz készült. Az autóápoló kép első változatát külön, megőrzött fájl mellett Mercedesre javítottam, így 11 új PNG van. A rendszer a frissebb `autoapolas-2.png` változatot használja. A korábbi hat ülő/fekvő, ruhás/félmeztelen/boxeres kép is megmaradt és be van kötve.

| Tevékenység | Aktív fájl | Illesztett helyszín |
|---|---|---|
| Alvás boxerben | fekvo-alvas.png | Márkó szobája, ágy |
| Telefonozás boxerben | ulo-telefon.png | Márkó szobája, ágy széle |
| Zuhanyzás, átlátszatlan fürdőnadrágban | allo-zuhany.png | Sanyi fürdőszobája és kerti zuhanyzója |
| Törölközés | allo-torolkozes.png | Fürdőszoba, kerti zuhanyzó, edzőtermi öltöző |
| Edzés félmeztelenül | allo-edzes.png | Kálozi edzőterem |
| Építkezési munka | allo-epitkezes.png | Balatoni szállodaépítkezés |
| Műhelymunka félmeztelenül | allo-szereles.png | Kálozi műhely |
| Kirándulás | seta-kirandulas.png | Kirándulóhely a hegyekben |
| Társasági beszélgetés sörrel | allo-tarsasag.png | Kálozi kocsma, Sanyi udvara |
| Régi ezüst Mercedes ápolása | autoapolas-2.png | Sanyi udvara |
| Pihenés háromféle ruházattal, meglévő képek | fekvo-ruhas / fekvo-felmeztelen / fekvo-boxer | Márkó ágya |
| Ülés háromféle ruházattal, meglévő képek | ulo-ruhas / ulo-felmeztelen / ulo-boxer | Sanyi nagyszobájának kanapéja |

Fájlmappa: `20_SHARED_MEDIA/Szereplő-alakok/Márkó/pózok/`.

20 helyszín–póz összeállítás, 11 helyszínen. Az előnézeteket a valódi helyszínképekből, böngészőben komponáltam: `output/marko-weekly-2026-11-27/index.html`. A `placements.json` tartalmazza a helyszín- és háttérazonosítókat, a pontos pozíciókat és az előnézet fájlját.

## Működés

Az `app/public/marko-room-poses.js` Márkó már meglévő napirendi aktivitására és saját, végrehajtott beszélgetési mozdulataira választ képet. Nem írja át a napirendet, a ruházati nyilvántartást vagy a világállapotot. Más szereplő mondata, feltételes/negált cselekvés és helyszínváltás előtti mondat nem váltja Márkó pózát. A rögzített ruházattal ellentétes kép helyett az alap sprite-választás marad érvényben. Felállás, átülés és felöltözés megszüntetheti a korábbi pózt.

A pozíciók konkrét háttérképhez kötöttek. A széles alvó- és autóápoló póz telefonon a háttérrel együtt távolodik, szükség esetén sötét képsávokkal, így nem vész el a figura feje vagy lába. Az explicit közeli nézőpont továbbra is közelkép. Az új modul az asztali és az azonosítást igénylő mobilfelületen is kiszolgálható; új magyar nézőpontfeliratokat kapott.

## Ellenőrzés

- 26/26 célzott teszt: napirend/póz, csoportos és régi mondatok, ruházat, hiányzó kép, eltérő háttér, széles figura kamerája, korábbi szobapózok, sprite-katalógus, mobil importlánc, statikus verziózás.
- Edge-ben 11 helyszín × 2 méret: 1366×900 és 375×812. Valódi háttér- és sprite-fájlokkal, elkülönített katalógusmásolaton, mesterségesen beállított jelenléttel/aktivitással. A mérés: `output/marko-weekly-2026-11-27/browser/report.json`; ez UI-teszt, nem egy teljes hét élő szimulációja.
- A sprite-katalógus beolvasása hibamentes volt. Az eredeti képek megmaradtak.
- Nem futott fizetős Grok-beszélgetés. A teljes projekt tesztkészlete helyett a változást érintő teszteket futtattam.

## Határok és eredet

A csomag a heti rutin fő tevékenységeit és az azokkal egyező alkalmi eseményeket fedi le. Tetszőleges új eseményhez nincs univerzális új póz: ilyenkor a meglévő kifejezés-sprite marad. A furgonos utazáshoz nem készült új belsőtér-háttér vagy vezetőpóz. Más napszakhoz tartozó, eltérő képhez külön kalibráció kell. A zuhanyüveg, takaró és bútor előtérmaszkja továbbra sincs megvalósítva.

A generálás az OpenAI beépített `image_gen.imagegen` eszközével történt. A pontos modellverziót az eszköz nem közölte. Márkó meglévő jóváhagyott forrásképe volt az identitásreferencia; az autó javítása az első új kép szerkesztése. Fájlhash-ek, forrásmédia-ID, canon-revízió, generált eredeti fájlnevek és rövid brief-összefoglalók: `output/marko-weekly-2026-11-27/provenance.json`. Ezek megjelenítési eszközök, egyik sem lett kanonikus referenciává előléptetve.

Az [50 pontos UI-audit](UI_AUDIT_50_2026-11-27.md) kiinduló megállapításait külön kell kezelni: a 39. és 41. pont Márkóra vonatkozó részét megoldja a csomag; a 40., 42., 43. pontot Márkó saját új ágában kezeli. A többi szereplő általános pózválasztása, a háttér-fingerprint és a takarási maszkok továbbra is külön feladatok. Az 50 tétel nem 50 elvégzett javítás.
