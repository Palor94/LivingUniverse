# A füves haverok mint mag-szereplők (2026-11-23)

Márk füves társasága: négy új, kiforratlan szereplő. A profiljuk szándékosan szinte üres; a
beszélgetések közben töltődik fel magától (Szereplőgyár › Mag-szereplő, profil-növekedés).
Helyek: Székesfehérvár - Márk lakása (Nappali, Hálószoba, Erkély) és Székesfehérvár - Ákos lakása (Nappali,
Konyha, Erkély), mindkettő fent a jóváhagyott helyfán Székesfehérvár alatt; és Palor lakása, ahová szintén áthívhatók.

**Már kész (2026-11-23):** a négy szereplő létezik (Ákos, Marci, Szabi, Roli), mag-leírással; Ákos otthona Ákos
lakása, a többiek ismerik Ákos és Márk lakását; kapcsolataik Márkkal és egymással rögzítve; heti
rendjük Márk 8 napos ciklusához igazodik (a 4. napon Ákosnál, a 8. napon Márknál gyűlnek össze délután);
Márk rejtett eseménye: meghívja Palort a következő füves estére. Hiányzik: a képeik és avatarjaik.

## 1. lépés: referenciaképek a ChatGPT-ben
Nyiss új ChatGPT-csevegést (a Living Universe csatlakozó itt nem kell), és másold be:

```text
Make reference photos for four brand-new fictional adult men, all around 30. They are not based on any real person. Generate natively in this chat.

For each man make THREE separate photorealistic pictures, square 1:1, natural light, no text, no watermark, no other people:
1. head and shoulders, calm face, plain light background, looking at the camera;
2. waist-up in his everyday clothes, relaxed half-smile, in an ordinary flat in a Hungarian town;
3. full body standing, everyday clothes, slight three-quarter turn, plain background.
The same man must be clearly recognisable in all three pictures (same face, hair, build, skin).

The four men (friends; a relaxed circle of guys who have outgrown their wild party years and now mostly meet at each other's flats):
- ÁKOS: tall, a bit slouched and easy-going, short brown hair, three-day stubble, warm slow smile, faded band t-shirt and loose jeans.
- MARCI: shorter and stocky, dark curly hair, round glasses, lively eyes, checked flannel shirt with rolled-up sleeves.
- SZABI: lean and wiry, longer messy dirty-blond hair, tattoos on both forearms, dry half-smile, plain dark short-sleeve shirt.
- ROLI: strong broad build, shaved head, short dark beard, friendly look, zip-up training top and comfortable trousers.

Do not show drugs, smoking or alcohol in these pictures. Make one man at a time; after each man write one short Hungarian line ("Kész: Ákos") and continue with the next until all four are done.
```

Ha egy kép nem tetszik, kérj újat. Mentsd le a képeket (emberenként a 3-at).

## 2. lépés: felvétel a Szereplőgyárban (a programban)
Előtte indítsd újra a programot az új kóddal (vezérlő **[2]**). Szereplőenként (a szereplő már létezik: ugyanazzal a névvel és a Mag-szereplő pipával a rendelés őt
egészíti ki képekkel, nem hoz létre újat):
- Név: pontosan Ákos / Marci / Szabi / Roli
- Pár sor (ez lesz a kiinduló élettörténete; ennyit tud magáról az első beszélgetésben):
  - **Ákos:** „Harminc körüli felnőtt férfi Székesfehérváron, magas, laza, lassú mosolyú. A füves haverok házigazdája: nála, a lakásán szoktak összeülni. A régi vad bulikból kiöregedett, de esténként még mindig szív egy kicsit, és ettől csak nyugodtabb lesz. Márk régi haverja; Palort még nem ismeri közelebbről.”
  - **Marci:** „Harminc körüli felnőtt férfi Székesfehérváron, alacsony, zömök, szemüveges, a társaság szószátyárja: mindenre van egy sztorija. A régi bulikról ő emlegeti a legtöbbet, ma már inkább a haverok lakásán, egy kis fű mellett nevetgél. Márk régi haverja.”
  - **Szabi:** „Harminc körüli felnőtt férfi Székesfehérváron, sovány, tetovált karú, csendes és száraz humorú. Keveset beszél, de ha megszólal, azon mindenki nevet. A régi vad bulik idejéből maradt a haverokkal; ma már csak a közös füvezős estékre jár.”
  - **Roli:** „Harminc körüli felnőtt férfi Székesfehérváron, erős testalkatú, kopasz, szakállas, gondoskodó: mindig ő tölt, ő főz, ő figyel rá, hogy mindenki jól legyen. A régi bulizós évek után megnyugodott, a füvet szereti, de mértékkel.”
- Képek: az 1. lépés 3 képe (tartalom: hétköznapi).
- Pipáld be: **Mag-szereplő**, és hagyd bekapcsolva az **Avatarokat**. A többi pipa nem számít.

## 3. lépés: a ChatGPT legyártja a 2 avatart és a 4 képet
A meglévő rendelés-csevegésben (CHATGPT_RENDELESEK.md) elég ennyi: **„nézd meg a nyitott rendeléseket”**.
Mag-szereplőnként 2 alakot kér (ruhás és félmeztelen, alap arc) és 4 galériaképet
(2 hétköznapi, 2 félmeztelen, nem szexuális). A rendelés `seed_rule`-ja megtiltja, hogy a
leírásban nem szereplő dolgot (munka, lakás, tetoválás, sebhely) kitaláljon.

## Utána
- A két lakás háttérképe és térképjelölője a ChatGPT nyitott rendelései között jelenik meg.
- Ahogy Palor beszélget velük, a profiljuk magától bővül, és ha kiderül a munkájuk, lakásuk vagy
  szokásaik, a heti napirendjük üres részei is kitöltődnek, változatosan.
