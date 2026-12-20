# Terv: történetszálak (NEXT_GEN 3.4), utána idővonalak (3.6) és tevékenységek (3.7)

2026-11-24, Claude. **Csak terv, kód még nincs.** A 6. fejezet döntései után kezdem.

## 1. Cél és elfogadás

Ma a játékmester minden körben egymástól független eseményeket gyárt. Ígéret (`world_threads`) és
rejtett esemény (`hidden_events`) már van, de olyan, több napon át haladó ív nincs, amelynek a végét
Palor dönti el.

Kész, ha (NEXT_GEN „done when” alapján, szintetikus adattal, próbaszolgáltatón):
1. egy szál elindul, legalább három fokozaton át halad több játéknapon, és Palor egy döntése zárja le;
2. **kikapcsolt világmotor mellett is** halad, pusztán Play-beszélgetésekből (ma ez az alapállapot);
3. a napló szálanként csoportosít; Palor csak azt látja, amit átélt vagy hallott;
4. visszatekerés és visszavonás a szál állapotát is pontosan visszaállítja; export/restore megőrzi;
5. Play-ben nincs új fizetős hívás.

## 2. Amire épül (meglévő kód)

| Meglévő | Mit ad a szálnak |
|---|---|
| `app/hidden-events.mjs` | Feltételfa (`all/any/not`, nap, napszak, szint, dimenzió, tudás, ígéret) és kiértékelő; „MOST TÖRTÉNIK VELED” promptsor; napszakonként egy megnyitás. **A fokozatok feltételei ugyanezt használják**, egy új `stage` levéllel. |
| `world-engine.mjs` `simulateDay` + `gmPrompt` | A GM-kör; a súlyos esemény `proposed`, a tulajdonos dönt. Ide kerül az „AKTÍV SZÁLAK” blokk. |
| Mentési pont összegző hívása (`play-mode.mjs`) | Már kinyeri az emlékeket és ígéreteket; **egy mezővel bővül** (melyik írott kijárat történt meg). |
| `world-fact-gate.mjs` | Forráshoz kötött, ujjlenyomatos javaslat → jóváhagyás → atomikus írás nyugtával. A szál lezárása és a súlyos fordulat ezen megy át. |
| `world-rewind.mjs` | `rewound_at` oszlopok, kompenzáló visszatekerés, védett visszavonás. A szál lépései ugyanígy. |
| `world-social.mjs` (`world_knowledge`) | Ki mit tud. Palor naplója és a szereplők promptja ezen szűr. |
| Pop-up sztorik A–D gráfja, `narrative.matchWritten` | Szabad szöveg illesztése írott kijárathoz – ugyanaz a minta a fokozat-kijáratokhoz. |

Külső minta (kód nélkül): Concordia (a GM lépteti a jelenetet), storyletek / SimpleQBN (fokozat =
előfeltétel + hatás). Új függőség nincs.

## 3. Felépítés

### 3.1 Adat (új, visszafordítható migráció: `051-story-threads`)

- **`story_threads`**: `id`, `title`, `premise` (1–2 mondat), `character_ids_json` (meglévő
  szereplők, Palor nélkül), `status` (`draft` · `proposed` · `active` · `faded` · `resolved` ·
  `archived`), `private` (titkos szál), `source_json` (miből született: profilmező, esemény,
  beszélgetés – kitalált forrás nem lehet), `actor`, időbélyegek.
- **`story_thread_stages`**: `id`, `thread_id`, `ord`, `title`, `brief` (vázlat annak a szereplőnek,
  akié a fokozat – nem kész próza), `character_id`, `condition_json` (a hidden-events fája),
  `serious` (0/1), `exits_json`: 1–4 **írott kijárat**, pl.
  `{"id":"help","label":"Palor kisegíti","to":"stage-4"}` vagy `{"…","end":"kibékülnek"}`.
- **`story_thread_steps`** (csak hozzáírás): `thread_id`, `from_stage`, `to_stage`/`ending`,
  `exit_id`, `cause` (`play` · `world` · `owner`), `source_id` (beszélgetés vagy esemény),
  `world_day`, `slot`, `created_at`, `rewound_at`.
  **A szál aktuális állapota mindig a legutolsó, vissza nem tekert lépésből számolódik**, ezért a
  visszatekerés csak `rewound_at`-ot állít; semmi sem íródik felül.

### 3.2 Hogyan halad egy szál

**a) Play-ben (motor nélkül is).** Amikor Palor egy résztvevővel beszél, és az aktív fokozat
feltétele teljesül, a fokozat vázlata bekerül a szereplő promptjába (mint a rejtett eseménynél:
fokozatosan, a saját szavaival, nem mondja, hogy ez „esemény”). Napszakonként és szereplőnként egy
fordulat; ha rejtett esemény is nyílna, **a szál az elsőbb** (6. fejezet, D-T5). A mentési ponton
az összegző hívás egy plusz mezőt ad: `thread_exit` = az írott kijáratok egyike vagy `null`. A
kijárat-azonosítót kód ellenőrzi; ismeretlen vagy bizonytalan → nincs lépés.

**b) Világkörben (ha a motor fut).** A GM prompt kap egy rövid blokkot: aktív szálak, jelenlegi
fokozat, kijáratok (szálanként kb. 150–300 token). A GM egy eseményhez `thread_step`-et csatolhat;
csak létező kijárat, szálanként körönként legfeljebb egy lépés. A Palort érintő kijáratokat a GM
nem választhatja – azokat Palor dönti el Play-ben.

**c) A tulajdonos** az Alkotói oldalon kézzel is léptethet, visszaléphet (új lépéssel), elhalványíthat.

**Súlyos fokozat és lezárás**: a fact gate-en át javaslat lesz, a tulajdonos fogadja el (mint ma a
súlyos események). Hétköznapi fokozatlépés azonnal érvényes (D-T2).

**Elhalványulás**: ha egy szál N játéknapig nem lép (alap: 14), `faded` lesz – nem törlődik, a
tulajdonos újraindíthatja.

### 3.3 Ki írhat szálat

1. A tulajdonos az Alkotói stúdióban (Élő világ → Szálak): cím, alaphelyzet, fokozatok, kijáratok.
2. **AI-javaslat gombra**: a résztvevők profiljának céljai/konfliktusai/félelmei és a legutóbbi
   események alapján `proposed` vázlat, minden állítás mellett a forrásmezővel. Amit a forrás nem
   támaszt alá, nem kerülhet bele. Világhívás, a napi kereten belül, előzetes költségbecsléssel.
   A tulajdonos szerkeszti és jóváhagyja. **Automatikusan induló szál nincs** (D-T1).

Mindkét út: csak létező szereplő; új szereplőt nem hoz létre; karakterpolitika-ellenőrzés; semmi
nem ír kánont vagy megjelenést.

### 3.4 Napló és tudáshatár

- A szál lépéseiből született események `thread_id`-t kapnak. A napló új nézete szálanként
  csoportosít: cím, fokozatsáv (✓ ✓ ● ○), az idetartozó események.
- **Palor nézete**: csak azok a lépések, amelyeknél jelen volt, vagy amelyekről `world_knowledge`
  szerint hallott. Titkos (`private`) szál címét sem látja, amíg ki nem derül.
- **Alkotói nézet**: teljes szál, minden fokozat, a javaslatok és forrásaik.
- Egy szereplő promptjába csak a saját fokozatának vázlata kerül, a többi résztvevőé nem.

### 3.5 Visszatekerés, export

`story_thread_steps` és az új szálak/javaslatok bekerülnek a `rewind` / `undo` / „újabb írás
blokkolja a visszavonást” ellenőrzésbe, és az export/restore-ba. A szál definíciója (fokozatok)
tulajdonosi szerkesztés, ezt a visszatekerés nem érinti; a haladás igen.

## 4. Lépések (mindegyik külön működő kör, code checkpoint előtte, tesztek + DECISIONS után)

| # | Tartalom | Méret |
|---|---|---|
| T1 | Migráció, `app/story-threads.mjs` (CRUD, állapot a lépésekből, `stage` feltétellevél, kézi léptetés), rewind/undo/export, tesztek | M |
| T2 | Alkotói szerkesztő (Élő világ → Szálak), magyar szövegek az i18n-ben, mobil 375 px | M |
| T3 | Play-integráció: fokozat-vázlat a promptba; `thread_exit` mező a mentési összegzőben; súlyos/lezáró lépés a fact gate-en | M |
| T4 | Napló szálanként; Palor-nézet tudáshatárral | M |
| T5 | GM-integráció (blokk a promptban, `thread_step` validálása, Palort érintő kijárat tiltva) | M |
| T6 | AI-javaslat gomb forrás-hivatkozással, költségbecsléssel | M |

T1–T4 után a szál már teljesen játszható kikapcsolt motorral. T5–T6 ráépülés.

**Tesztek** (szintetikus Aladár/Béla/Csaba, próbaszolgáltató): háromfokozatú szál végigjátszása
Play-beszélgetésekből; ismeretlen kijárat → nincs lépés; súlyos lezárás javaslatként vár; rewind a
2. fokozatra, undo vissza, újabb írás blokkolja az undo-t; export/restore egyezés; Palor naplója
nem mutat titkos szálat; a nem résztvevő szereplő promptjában nincs vázlat; GM nem választhat
Palort érintő kijáratot; elhalványulás N nap után; teljes Windows-csomag zöld.

**Költség**: Play-ben nulla új hívás (meglévő összegző +1 mező, kb. +100 kimeneti token).
Világkörben a GM prompt szálanként +150–300 bemeneti token. Az AI-javaslat gomb egy hívás,
gombnyomásra, becsléssel.

## 5. Utána: 3.6 és 3.7 (vázlat, külön terv lesz)

- **3.6 Idővonalak**: a visszatekerés ma „törlés helyett jelöl”. Elágazásnál a jelölt sorok egy
  `branch_id`-hez tartoznak, nem eltűnnek; ágak közt váltani és naplót összehasonlítani lehet.
  Minta: Graphiti érvényességi ablakai. A 3.4 lépéstáblája már így készül, hogy ezt ne kelljen
  átírni. Méret: L.
- **3.7 Tevékenységek**: a tulajdonos D2-döntése nélkül nem kezdem (csak beszélgetés, vagy idő /
  energia / pénz is).

## 6. Döntések a tulajdonostól (javaslatom vastagon)

| # | Kérdés | Javaslat |
|---|---|---|
| D-T1 | Ki indíthat szálat? | **Csak te, vagy te hagyod jóvá az AI-javaslatot**; automatikus indítás nincs |
| D-T2 | Mi lép érvénybe magától? | **Hétköznapi fokozatlépés igen; súlyos fordulat és lezárás jóváhagyásra vár** |
| D-T3 | Egyszerre hány aktív szál? | **3** |
| D-T4 | Hány lépés nélküli nap után halványul el? | **14 játéknap** |
| D-T5 | Ha ugyanabban a napszakban szál és rejtett esemény is nyílna? | **A szál az elsőbb**, a rejtett esemény a következő napszakra marad |
| D-T6 | Palor láthatja-e a naplóban egy szál címét, mielőtt bármit megtudott róla? | **Nem** |
