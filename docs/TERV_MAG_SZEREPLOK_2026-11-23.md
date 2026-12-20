> **Megvalósítva 2026-11-23** (Claude): app/profile-growth.mjs, character-orders.mjs seed:true, schedules.grow; lásd DECISIONS.md. Az alábbi a kiinduló terv.

# Terv: „mag-szereplők” a Szereplőgyárban (2026-11-23, javítva 21:45)

Cél: a szereplő pár mondattal és pár képpel indul (a Szereplőgyár mostani űrlapja szerint,
1–12 kép), a profilja üres marad, és a megismerkedés közben töltődik. A ChatGPT csak a kevés,
előre meghatározott képet gyártja le. Első felhasználás: Ákos, Marci, Szabi, Roli
(`docs/CHATGPT_FUVES_HAVEROK_2026-11-23.md`; ott a referenciaképeket a tulajdonos tölti fel).

## Ami már megy kód nélkül
- Név + leírás + 1–12 kép, `profile:false` (a profil lépés `skipped`), így az ábrák és a galéria
  nem várnak a profilra (character-orders.mjs, `create`, `profileReady`).
- Az arcellenőrzés a feltöltött képekhez mér.

## Mi hiányzik (kis módosítás, character-orders.mjs)
1. **Mag-mód kapcsoló** az űrlapon és a `create(body)`-ban: `seed:true`. A jelző a rendelés
   lépéseiben tárolódik (`steps.seed`), és a `readiness`/`profileGaps` az üres profilt ilyenkor
   nem jelzi hibának.
2. **Kisebb ábrakészlet:** csak `dressed/alap` és `shirtless/alap` (2 ábra). Ma az `AVATAR_COUNT` a
   három sor összes kifejezése (ruhás, félmeztelen, intim). Seed-nél a `want` és az
   ellenőrzési ciklus (`ORDER_OUTFITS`, `rowExpressions`) a kisebb készletet használja.
3. **Négy galériakép tartalmi szinttel:** 2 ruhás (`non_intimate`) és 2 félmeztelen
   (`shirtless`). A szabad darabszámú ág (`gallery_count`) most egy szinten dolgozik, ezért a
   seed 4 darabos készlete külön, rögzített listából jön (mint a `GALLERY_SCENES`), szintenként.
4. **HOW-szöveg a ChatGPT-nek** a seed-rendeléshez: a személyazonosság a feltöltött képekből és a
   leírásból jön; semmit nem talál ki, amit a leírás nem támaszt alá; nem intim.

## Profil-növekedés (külön, 2. kör)
- Meglévő: `first-meetings.mjs` javaslatot ad az első Palor-találkozás után (esemény + kapcsolati
  sor, a tulajdonos fogadja el); a „life” rendelés (`createLife`) további képeket gyárt, ha a
  profilban van rutin, szokás, lakás.
- Hiányzik: beszélgetés utáni profil-javaslat (1–3 igazolható mező, soha nem ír felül, a
  tulajdonos fogadja el), `profile_growth_suggestions` tábla és gomb a profil oldalon.

## Tesztek (character-orders.test.mjs mintájára)
- `seed` rendelés képekkel, `profile:false`-szal létrejön; az üres profil nem hiba.
- Az ábra-lépés pontosan 2 ábrára `done`; a galéria pontosan 4 képre, 2+2 szinttel.
- Képek nélkül a seed is hibát ad (a kép marad kötelező).
- Női vagy kiskorú szó elutasítva. A teljes Windows-csomag (621 teszt) zöld.
