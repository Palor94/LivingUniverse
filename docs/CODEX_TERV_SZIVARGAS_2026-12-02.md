# Living Universe – Codex-terv: kiszivárgó bizalmas dolgok (2026-12-02)

**Cél:** amit Palor bizalmasan mond valakinek, az ritkán, de *ténylegesen* továbbmehet. Ma a `world-social.mjs` `spread()` a privát eseményeket teljesen kiszűri (`shareable()`), ezért soha nem lehet következménye annak, hogy Palor kinek mit mondott el. A tulajdonos azt akarja, hogy legyen: a fecsegő vagy sértett szereplő néha továbbadja, a hallgató később szóba hozhatja, és Palor rájöhet, ki beszélt.

Ez szűk, bővítő változtatás a meglévő 2.5-ös rendszeren („ki mit tud”). Nem új pletykamotor, nincs torzítás (a tulajdonos 2026-11-19-én elvetette).

## 0. Mielőtt hozzányúlsz

A terv a GitHub-mentés (2026-11-23) alapján készült; az élő kód újabb. **Előbb olvasd el az élő változatát:**

- `app/world-social.mjs` – `spread()`, `shareable()`, `knows()`, `draw()`, `overview()`, `rewindAfter()`, `undoRewind()`
- `app/play-mode.mjs` – a beszélgetés lezárása (két `INSERT INTO world_events … 'meeting'` hely, kb. 2370–2470. sor): itt kap egy esemény `private` jelzőt. Az élő kódban a `discretion` megállapodás (`agreements … topic==='discretion'`) is privátá tesz – ez a mentésben még nem volt benne, nézd meg, hogyan működik.
- `app/social-experiences.mjs` – `state(cid,targetId)` (sérelem, számíthatok rá stb.), `heard()`
- `app/world-engine.mjs` – ahol a `social.spread(...)` meghívódik, és az `attentionOf`
- `app/hidden-events.mjs` és `migrations/038-secret-discoveries.*` – a titkos rutinok külön rendszer, **ezekhez ne nyúlj**
- `DECISIONS.md` 2026-11-12, „Beliefs and gossip (2.4, 2.5)” bejegyzés

Ha valami lent nem egyezik az élő kóddal, az élő kód nyer; a szándékot tartsd meg, és írd le a `DECISIONS.md`-be, miben tértél el.

## 1. Mi szivároghat ki és mi nem

Kiszivároghat (és csak ez):
- Palorral folytatott, **lezárt** beszélgetésből lett `meeting` esemény (`payload.with_palor===true`),
- amely azért privát, mert **Palor kérte** (diszkréciós megállapodás) vagy a beszélgetés privátnak jelölte (`data.private===true`).

Soha nem szivárog ki:
- intim jelenet (`intimate`, `intimate_scene`) – ez marad a mai szabály,
- titkos/privát rutin miatt privát esemény (`hiddenEvents.currentFor(...).private`) – az a szereplő saját titka, nem Palor bizalma,
- csoportos beszélgetés,
- visszatekert (`rewound_at`) esemény,
- Palornak (ő a játékos; a „never to Palor” szabály marad).

**Teendő:** a lezáráskor jegyezd fel a privát okát a payloadba: `private_reason: 'agreement' | 'conversation' | 'hidden_routine'`. Több ok esetén a `hidden_routine` nyer (az sosem szivárog). A régi eseményeknél, ahol nincs `private_reason`, **nincs szivárgás** (biztonságos alapértelmezés, nincs visszamenőleges átírás).

## 2. Ki adja tovább, és milyen eséllyel

Csak az eredeti résztvevő (aki Palorral beszélt) adhatja tovább, és csak annak, akivel egy világkörben találkozik – ugyanazokból a `meetings`-ből, mint a mai `spread()`.

Esély egy (találkozás, esemény, hallgató) hármasra, determinisztikusan a meglévő `draw()`-val (`'leak|'+meetingId+'|'+eventId+'|'+listenerId`):

```
p = LEAK_BASE                                   0.04
  + 0.04  ha expressiveness >= 7                (közlékeny)
  + 0.03  ha agreeableness <= 3
  + 0.08  ha resentment(teller → Palor) >= 3    (sértett Palorra)
  - 0.04  ha loyalty(teller → Palor) >= 4
  - 0.03  ha a megállapodás kifejezetten diszkréciós ('agreement')
  levágva [0, LEAK_MAX = 0.20]
```

- Ismeretlen vonásérték nem módosít (csak az alap marad). A vonások 0–10-es skálán vannak, mint az `appraisal.mjs`-ben.
- A sérelem és a „számíthatok rá” a `experiences.state(teller, palorId).scores`-ból jön. Ha nincs `experiences`, csak a vonások számítanak.
- Korlátok: `MAX_LEAKS_PER_ROUND = 1`; egy szereplő egy eseményt összesen legfeljebb `LEAK_PER_EVENT = 1` hallgatónak ad tovább; az esemény legalább `LEAK_MIN_AGE_DAYS = 1` napos legyen (ne aznap este pletykálja el). A szivárgás beleszámít a `MAX_TOLD`-ba.
- A figyelem (`attention.miss`) ugyanúgy érvényes, mint a sima továbbadásnál.
- Konstansok a `world-social.mjs` tetején, exportálva, hogy a tulajdonos hangolhassa. **Nincs be/ki kapcsoló.**

## 3. Mit ír a rendszer

**Új tábla** (új, additív migráció, a következő szabad számmal; `up` és `down` is):

```sql
CREATE TABLE IF NOT EXISTS world_leaks(
  id TEXT PRIMARY KEY,
  event_id TEXT NOT NULL,          -- a bizalmas beszélgetés eseménye
  teller_id TEXT NOT NULL,          -- aki továbbadta
  listener_id TEXT NOT NULL,        -- aki hallotta
  meeting_event_id TEXT NOT NULL,   -- a világköri találkozás
  world_day TEXT NOT NULL,
  revealed_at TEXT,                 -- mikor tudta meg Palor (4. pont)
  revealed_conversation_id TEXT,
  created_at TEXT NOT NULL,
  rewound_at TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS world_leaks_once ON world_leaks(event_id,teller_id) WHERE rewound_at IS NULL;
```

Egy szivárgáskor, egy tranzakcióban:
1. `world_knowledge` sor a hallgatónak (mint ma), hogy a `knows()` és a `knownEvents()` lássa – **de** a hallgató ezt tovább már ne adja: a `spread()` szűrője zárja ki azokat az eseményeket, amelyeket valaki `world_leaks`-ből ismer (a pletyka egy lépésnél nem megy tovább).
2. Emlék a hallgatónak: `${teller} elmondta (${day}), pedig Palor bizalmasan mondta neki: ${title} – ${summary}` (rövidítve, mint ma).
3. Emlék a továbbadónak: `Továbbadtam ${listener}-nak/nek, amit Palor bizalmasan mondott (${day}): ${title}` – így ha Palor szembesíti, a szereplő tudja, mit tett (és a saját jelleme szerint letagadhatja vagy bevallhatja).
4. `world_leaks` sor.

A `social-experiences.heard()` a privát eseményből továbbra se képezzen tapasztalatot – ez maradjon így.

## 4. Amikor Palor rájön

Csak a hallgatónak és a továbbadónak van emléke; mindketten a saját jellemük szerint hozhatják szóba vagy tagadhatják le. Ehhez:

- A hallgató beszélgetési promptja (ahol a többi emlék/visszahívás bekerül) kapjon egy rövid sort, ha Palorral beszél, és van élő `world_leaks` sora róla: „Tudsz valamiről, amit Palor csak ${teller}-nak mondott el; ${teller} adta tovább neked. Te döntöd el, szóba hozod-e.” **Ne kényszerítsd** a felhozást.
- A beszélgetés lezáró JSON-ja kapjon egy opcionális mezőt: `"revealed_leaks": ["leak-id"]` – csak akkor, ha a beszélgetésben ténylegesen elhangzott, hogy a hallgató tudja, vagy hogy ki mondta el neki. A megadható azonosítók listáját a program adja a promptban (mint a `resolves` mezőnél a `social-experiences.mjs`-ben). Ismeretlen azonosító = figyelmen kívül.
- Ugyanez a továbbadóval folytatott beszélgetésben: ha ő vallja be, az is `revealed`.
- Felfedéskor `revealed_at`, `revealed_conversation_id` kitöltése.

## 5. Mit lát a tulajdonos

- **Játékképernyő:** a felfedő beszélgetés lezárása után egy rövid, nem tolakodó jelzés: „Kiderült: ${teller} továbbadta ${listener}-nak/nek, amit bizalmasan mondtál neki.” Felfedés nélkül **semmi** – a játékos ne tudjon arról, amiről Palor sem.
- **Élő világ oldal:** az `overview()` kapjon `leaks` listát (nap, ki, kinek, melyik beszélgetés, felfedve-e). Ez admin-nézet, ide minden bekerülhet.
- i18n: a meglévő `i18n.js` mintájára, magyarul.

## 6. Visszatekerés

A `rewindAfter()` / `undoRewind()` kezelje a `world_leaks` sorokat is, ugyanúgy, mint a `world_knowledge`-et. A két emlék a meglévő emlékvisszatekeréssel menjen (ellenőrizd, hogy a `remember(..., meetingId)` forrása alapján visszatekerődik-e; ha nem, kösd hozzá).

## 7. Tesztek (szintetikus adatokkal)

Új tesztfájl a `tests/` alatt, a meglévő `world-social` tesztek mintájára:

1. Intim beszélgetés soha nem szivárog, akármilyen vonásokkal (p kényszerítve 1-re a teszthez).
2. `hidden_routine` okú privát esemény soha nem szivárog.
3. `private_reason` nélküli régi privát esemény nem szivárog.
4. Csoportos beszélgetés nem szivárog.
5. Determinisztikus: ugyanaz a bemenet → ugyanaz az eredmény; a p-képlet határértékei (0 és `LEAK_MAX`).
6. Korlátok: körönként legfeljebb 1; eseményenként és továbbadónként legfeljebb 1; aznapi esemény nem.
7. A hallgató a kiszivárgott dolgot nem adja tovább (egylépéses).
8. Mindkét emlék létrejön a helyes szöveggel; `heard()` nem ír tapasztalatot.
9. `revealed_leaks`: érvényes azonosító beállítja a `revealed_at`-et, ismeretlen nem.
10. Visszatekerés eltünteti, a visszavonás visszahozza.
11. A meglévő 2.5-ös tesztek változatlanul zöldek.

Futtasd: `npm test -- --changed`, majd a teljes csomagot.

## 8. Dokumentáció

- `DECISIONS.md` új bejegyzés (2026-12-02 vagy a munka napja): „Bizalmas dolgok ritkán kiszivárognak” – a fenti szabályok röviden, a konstansok értékével, és hogy ez módosítja a 2026-11-12-es „never private” szabályt Palor bizalmas beszélgetéseire. Intim jelenet és titkos rutin továbbra sem.
- A belső fejlesztési feladatlistában (dev-tasks) jelöld késznek.

## Nem része ennek a munkának

- Hogy Palor maga is halljon pletykát (2. ötlet) – külön feladat.
- Hogy Palor adja tovább más bizalmát, és az illető megharagudjon rá – külön feladat, később.
- Torzuló pletyka, többlépéses terjedés.
- Bármilyen fizetős hívás vagy modellváltás: ez a munka **nem ad új AI-hívást**; a felfedés a meglévő lezáró hívás JSON-jába kerül.
