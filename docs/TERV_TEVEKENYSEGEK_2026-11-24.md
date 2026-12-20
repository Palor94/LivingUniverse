> A1–A4 megvalósítva 2026-11-24. A katalógus az Élő világ → Tevékenységek fülön szerkeszthető. Az első mentés után a helyi adatbázisban tárolt változat érvényes; a JSON a kezdeti alaplista.

# Terv: közös tevékenységek (NEXT_GEN 3.7)

2026-11-24, Claude. **Csak terv, kód még nincs.** A tulajdonos D2-döntése (2026-11-24): választható
közös cselekvések rövid jelenetként, **erőforrások nélkül**. Nincs energia, pénz vagy pontszám; csak
a játékóra telik (D1).

## 1. Cél és elfogadás

Ma Palor egy szereplővel beszélgethet, és elmehetnek együtt valahová („Menjünk”). A cél: Palor
**közösen csinálhasson valamit** a szereplővel (edzés, főzés, kávézás, séta, segítség a munkában).
Ez egy rövid jelenet, ami után az idő előrébb jár, és a következményei ugyanúgy maradnak meg, mint
egy beszélgetésé.

Kész, ha (szintetikus adattal, próbaszolgáltatón):
1. a beszélgetőképernyőn a „Csináljunk valamit” gomb csak az adott helyhez, napszakhoz és
   kapcsolathoz illő tevékenységeket kínálja;
2. a választás után a szereplő a saját természete szerint elfogadja vagy elutasítja, és egy rövid
   jelenet leírja, mi történt;
3. elfogadáskor a játékóra a tevékenység idejével (pl. 60 perc), elutasításkor csak egy sorral lép;
4. a mentési pont a tevékenységből is emléket, kapcsolatváltozást és szállépést adhat, a meglévő
   szabályokkal (napi emelkedési korlát, D-T2);
5. nincs új fizetős hívásfajta: egy tevékenység egy beszélgetési válasz árába kerül.

## 2. Amire épül

| Meglévő | Mit ad |
|---|---|
| Play-beszélgetés (`talkOnce`) és a mentési pont összegzője | A tevékenység egy különleges beszélgetési kör; az emlékek, a szintek, a tapasztalatok és a szállépések a meglévő úton jönnek. |
| Játékóra (`gameClock.advance`, D1, „C” szünetkorlát) | A tevékenység ideje percben, ugyanúgy, mint a várakozás vagy az utazás. |
| Helyszínfajták (`place-network.mjs`: otthon, szórakozóhely, természet, munkahely, bolt…) | Ebből dől el, mi illik az adott helyhez. |
| Kapcsolati szint, intimitási szakasz | Egyes tevékenységekhez barátság kell; intim jelenet csak a meglévő intimitási szabályokon át lehet. |
| Jelenetkép-választó (`sceneFor`) | A tevékenység szövege a kép-választás kontextusába kerül; új képrendszer nem kell. |
| Sztoriszálak (T3) | Ha a futó fokozat kijárata illik a tevékenységhez, a mentési pont azt is választhatja. |

## 3. Felépítés

### 3.1 Tevékenységkatalógus (adat, nem kód)

`app/play/activities.json`, a tulajdonos szerkesztheti. Egy elem:

```json
{"id":"edzes","label":"Edzünk együtt","kinds":["leisure"],"names":["edzőterem","fitness"],
 "minutes":60,"slots":["reggel","delutan","este"],"min_level":0,
 "hint":"közös edzés; ki hogyan bírja, segítenek egymásnak"}
```

- `kinds`/`names`: melyik helyfajtán vagy milyen nevű helyen érhető el (bármelyik egyezés elég).
- `minutes`: mennyi játékidő telik el elfogadáskor (15–180).
- `slots`: melyik napszakban; `min_level`: legalább milyen szint kell Palorral.
- `hint`: rövid vázlat a modellnek, nem kész szöveg.
- Opcionális `work:true`: csak ott, ahol a szereplő dolgozik (a `world_places` munkahelye).

**Kezdő készlet (javaslat, 12 db, a 6. fejezetben jóváhagyásra):** kávézunk / iszunk egyet
(szórakozóhely), edzünk (edzőterem), úszunk (strand, uszoda), sétálunk (természet, park),
futunk egyet (természet), főzünk (otthon, konyha), filmet nézünk (otthon, este), segítek a
házimunkában (otthon), segítek a munkádban (munkahely, `work:true`), bevásárolunk (bolt),
eszünk valamit (étterem, büfé), beülünk egy meccsre / koncertre (stadion, koncert).

### 3.2 A menet

1. **Kínálat.** `GET /api/play/activities?character_id=…`: a katalógusból az a néhány, ami
   Palor jelenlegi helyére, a napszakra és a szintre illik. Ha nincs ilyen, a gomb nem látszik.
2. **Választás.** A választás egy beszélgetési kör a meglévő úton (`/api/play/talk`, új mező:
   `activity_id`). Palor sora egy rövid, dőlt szöveg lesz („*Edzünk együtt?*”). A szereplő
   promptja kap egy blokkot: „KÖZÖS TEVÉKENYSÉG, AMIT PALOR JAVASOL”, a vázlattal és az idővel.
3. **Elfogadás vagy elutasítás.** A szereplő a természete, a hangulata és a kapcsolatuk szerint
   dönt. A válasz JSON-ja egy mezővel bővül: `"activity":"accepted"|"declined"`. Ismeretlen
   érték → elutasításnak számít (nem telik el a tevékenység ideje).
4. **A jelenet.** Elfogadáskor a válasz egy rövid jelenet (3–6 mondat, harmadik személyben vagy
   a szereplő szavaival), ami a közös időt sűríti, majd egy saját mondat a végén. Ugyanaz a hívás,
   nagyobb kimeneti kerettel.
5. **Idő.** Elfogadáskor a játékóra `minutes` perccel lép (`reason:'activity'`), különben a
   szokásos 4 perccel. A napszakváltás és a világkör a meglévő szabályok szerint jön.
6. **Következmények.** A beszélgetés folytatódik; a mentési ponton a meglévő összegző dönt az
   emlékekről, a szintváltozásról, a tapasztalatokról és a szállépésről. A tevékenység neve
   bekerül az összegző bemenetébe, hogy tudja, mi történt.

### 3.3 Határok

- Intim tevékenység **nincs** a katalógusban: az intimitás a meglévő intim módon és szakaszokon
  át megy. Egy tevékenység legfeljebb ahhoz vezethet, ha a szabályok amúgy is engedik.
- Palort a játékos viszi: a jelenet nem írja le, mit gondol vagy érez Palor, csak amit tesz.
- Új szereplő nem jelenhet meg; új életrajzi tény nem születik (a meglévő `FACT_RULES`).
- Csoportos beszélgetés: az első körben nem (később bővíthető).
- Visszatekerés: a tevékenység a beszélgetés része, így a meglévő visszatekerés kezeli; a
  játékóra visszalépését a meglévő `gameClock.rewindTo` intézi.

## 4. Lépések

| # | Tartalom | Méret |
|---|---|---|
| A1 | Katalógus + illesztési szabályok + `GET /api/play/activities` + tesztek (hely, napszak, szint, munkahely) | S |
| A2 | Beszélgetési integráció: `activity_id`, prompt-blokk, `accepted/declined`, idő, összegző bemenete + tesztek | M |
| A3 | Felület: „Csináljunk valamit” gomb és lista a beszélgetőképernyőn (1366/375 px) | S |
| A4 | Alkotói szerkesztés: a katalógus listája és szerkesztése az Élő világ oldalon | S |

A1–A3 után a funkció játszható; az A4 kényelmi lépés (addig a JSON-fájl szerkeszthető).

**Költség:** új hívásfajta nincs; egy tevékenység egy beszélgetési válasz (kicsit nagyobb kimeneti
kerettel, kb. +200 token).

## 5. Ami kimarad

Energia, pénz, fáradtság, készségek, pontszámok – a D2-döntés szerint nincsenek. Ha később kellenek,
ez a felépítés bővíthető anélkül, hogy a tevékenységeket át kellene írni.

## 6. Döntések a tulajdonostól (javaslatom vastagon)

| # | Kérdés | Javaslat |
|---|---|---|
| E1 | A 3.1 kezdő készlete (12 tevékenység) | **Így induljon; később bővíted** |
| E2 | Elutasíthatja-e a szereplő? | **Igen, a természete és a kapcsolatuk szerint** |
| E3 | A tevékenységek ideje | **Tevékenységenként rögzítve (15–180 perc), nem a modell dönti el** |
| E4 | Indítható-e beszélgetés nélkül, a helyszín nézetéből? | **Igen: a választás elindítja a beszélgetést** |
