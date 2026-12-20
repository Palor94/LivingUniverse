# Szexjelenetek: testhelyzet-követő és javaslatok (2026-11-30)

A tulajdonos kérése: hatékony testhelyzet-követő, és javaslatok, hogyan legyenek a szexjelenetek
jobbak, érdekesebbek és élvezetesebbek. Hangulatban a Robin Morningwood Adventure (könnyed,
humoros, bara stílusú 18+ meleg RPG) a minta: a hangulatát és a műfaj eszközeit vesszük át, nem a
szereplőit, a történetét vagy a grafikáját.

**Beleegyezés, cenzúra, erkölcsi szabályok:** a lenti javaslatok egyike sem változtat ezeken. A
meglévő szabályok (például az ALAPSZABÁLY, a Palor megállására vonatkozó szabály, a képoldali
elutasítás-ellenőrzés) változatlanok. Ezekhez csak a tulajdonossal egyeztetve nyúlunk.

## 1. Elkészült: testhelyzet-követő

- **Nincs új modellhívás.** Szexjelenetben a Palor-oldali javaslathívás, amely minden válasz után
  már amúgy is fut, előbb kitölti a `body` állapotot, és csak utána írja a javaslatokat.
- **Szerkezetes állapot** (`app/play/body-tracker.mjs`, a `memo_json.body` mezőben):
  - szereplőnként: testhelyzet (fix lista, például hanyatt fekszik vagy négykézláb), viszony a
    másikhoz (felül, alul, mögötte), min van, láb, kéz;
  - érintkezések: ki, mivel, kinek melyik testrészét (például Pákozdi → Palor: behatol
    (pénisz → ánusz));
  - a póz neve.
- **Igazolt adatok.** Minden szereplőbejegyzéshez és érintkezéshez szó szerinti idézet kell a
  sorokból, a név a jelenet szereplője kell legyen, az értékek pedig fix listából jönnek. A program
  minden mást eldob, és ilyenkor a régi állapot marad.
- **Egy állapot mindenhová.** Ezt kapja a partner következő válasza („TESTHELYZET MOST”), a
  javaslatíró és a Sogni-pillanatkép Grok-leírása is. A régi, narrációból kiolvasott póz
  ilyenkor kimarad, mert az okozta a „felette térdelek” hibát.
- **Testhelyzet panel** a Ruházat felett, minden intim jelenetben. Szabad szöveggel javíthatod;
  a javításod az érvényes, amíg egy újabb, igazolt frissítés át nem veszi.
- **Ismert korlátok:**
  - Csoportos jelenetben még nem fut.
  - Ha a javaslathívás ki van kapcsolva (`palor_suggestions: inline`), a követő sem fut.
  - A követés minősége a Groktól függ; az idézetkényszer a kitalálást szűri, a tévedést nem
    mindig.

## 2. Javaslatok, fontossági sorrendben

### Gyors nyereségek (kevés munka, nincs vagy alig van többletköltség)

1. **Pózgombok.** A tempógombok (Lassabban, Folytassuk, Álljunk meg) mellett egy sor pózgomb:
   Lovaglás, Kutyapóz, Misszionárius, Állva a falnál, 69, Szopás, Kanál. Egy kattintás Palor
   narrált lépése, és a követőt közvetlenül, idézet nélkül állítja be, mert a játékos döntése.
   Ez adja a legjátékosabb érzetet, és a követő is ebből lesz a legpontosabb.
2. **Bővebb testi állapot a követőben:**
   - izgalmi szint szereplőnként;
   - nedvek és nyomok: hol van ondó, izzadság, kipirulás, harapásnyom;
   - kimerültség a csúcs után.
   A válaszok és a képek is ebből dolgoznának, például az elélvezés utáni képen ott van, ahol a
   szöveg szerint lennie kell. Ez a mostani hívásban elfér, nincs új hívás.
3. **Pajzán-humoros hangnem** mint választható beállítás (humoros, romantikus vagy nyers). A
   Robin Morningwood-érzés nagy része a könnyed, kétértelmű, cukkolós beszéd. Csak promptszöveg,
   nincs többletköltség.
4. **Partner-kezdeményezés a saját vágyaiból.** A szereplők profiljában már vannak explicit
   preferenciák (`sexual_penis_use`, `sexual_anal_use` és társaik). A követővel együtt a partner
   konkrétan kezdeményezhet pózváltást vagy új aktust aszerint, amit szeret. A kezdeményezés
   iránya már létezik az intimitási ívben, csak a konkrét pózt nem tudta eddig.
5. **Érzéki változatosság.** A válaszok körönként más érzékre fókuszáljanak (hang, illat, íz,
   tapintás, látvány), és a követett pózból vegyenek konkrét testi részletet. Ez a monoton,
   ismétlődő szexszöveg ellen hat.

### Képek

6. **Jelenetcsomag képekhez.** A már meglévő, korlátos munkamenet-engedéllyel (2026-11-17,
   scoped session) egy szexjelenetre egyszer engedélyezhetsz például legfeljebb 6 képet,
   legfeljebb X dollárért. Pózváltáskor és a csúcson a program ezen belül magától kér egy
   pillanatképet, a követett pózzal. Nem kell minden képhez kattintani, a keret és a költség fix.
7. **Nézőpont és képkivágás választása** pillanatképenként: Palor szemszöge (POV), közeli vagy
   teljes alak. A műfajban a POV-képek a legkeresettebbek.
8. **Pózvezérlés a Sogninál.** Ha a szolgáltató tud pózreferenciát fogadni (például
   OpenPose-vázat), a követett pózból készülhetne vázrajz, így a kép pontosan azt a pózt mutatná.
   Előbb ki kell deríteni, hogy a Sogni ezt támogatja-e; ez fizetős próbát igényelne, csak
   engedéllyel.
9. **Rövid mozgó jelenetek (kép→videó)** a csúcspontokhoz, ha a szolgáltató tud ilyet. Kutatás
   és költségbecslés kell hozzá, fizetős.
10. **Póz szerinti alakok a közeli nézetben.** A fekvő és ülő pózok már léteznek egyes
    szereplőknél (Márkó, Dezső). A követő alapján a program a megfelelő pózú alakot választaná,
    és szereplőnként pótolhatók a hiányzó pózok és arckifejezések (élvezet, orgazmus).
    Képgenerálás, fizetős, csak engedéllyel.

### Játékmenet (Robin Morningwood-szerű)

11. **Emlékek és gyűjtemény.** Szereplőnként a szexjelenetek galériája a pillanatképekkel,
    feloldható mérföldkövekkel (például „első alkalom”) és egy gyűjthető kártyával minden új
    partnerért. A mérföldkövek és az album már részben megvannak, ezekre lehet építeni.
12. **Vetkőzős minijáték** tevékenységként, például vetkőzős kártya vagy póker. A ruházat-követő
    már tudja, mi kerül le; a játék vége vezethet át a jelenetbe.
13. **Csábítási kihívások** a meglévő történetszálakra építve, például „Csábítsd el X-et a
    strandon”, jutalom képpel vagy kártyával.

## 3. Javasolt sorrend

1. Pózgombok (1.), majd a bővebb testi állapot (2.). Mindkettő a most elkészült követőre épül.
2. Pajzán-humoros hangnem (3.) és partner-kezdeményezés (4.).
3. Jelenetcsomag képekhez (6.) a nézőpontválasztással (7.).
4. Emlékek és gyűjtemény (11.), utána a minijáték (12.).
5. Kutatás: pózvezérlés (8.) és videó (9.), csak becsléssel és engedéllyel.
