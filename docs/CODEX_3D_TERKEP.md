# Codex-feladat: 3D világtérkép (rézkarc-stílus), 1. lépés

Ezt másold be a Codexnek. (2026-12-07)

```text
Feladat: a Living Universe Játék világtérképe kapjon egy új, valódi 3D nézetet three.js-sel, rézkarc / tollrajz stílusban (krém papír, vonalkázott dombok és mezők, apró rajzolt házcsoportok), amelyben a kamera finoman odaúszik a kiválasztott településhez. Inspiráció: a chartogne-taillet.com térképnézete – csak a hangulat és a technika (magasságtérképes terep, vonalkázó shader, kamera-átúszás), a kódját, rajzait, hangjait NE másold.

Olvasd el előbb: AGENTS.md, DECISIONS.md (a 2026-11-14 utáni bejegyzések), docs/JATEK_TERV_2026-11-14.md.

A mostani térkép (ezek maradnak, ne töröld):
- app/public/play-map.js: SVG világtérkép. A P(lon,lat) vetítés, a PLACES (települések helye), a HILLS (Vértes, Bakony), a BALATON, VELENCE, DANUBE vonalak, a countrySide() (Káloz határa: erdő, tó, hegy, erdei parkoló) és a Pécs-tábla itt vannak – ezekből építsd a 3D tájat, hogy a két nézet ugyanazt a világot mutassa.
- app/public/play.js: renderMap() rajzolja a térképet, fitMaps() méretezi; a település-kattintás openTown(id), a régióé (Káloz határa) is openTown.
- app/place-network.mjs: TOWNS (valódi koordináták), isRegion.

Mit csinálj elsőként (1. lépés, próbaváltozat):
1. three.js: a tulajdonos jóváhagyta egy fájl letöltését. Töltsd le a hivatalos npm-csomagból a `three` egy rögzített, legalább két hete megjelent verziójának `build/three.module.min.js` fájlját (és ha kell, az `examples/jsm/controls/OrbitControls.js`-t), tedd az app/public/vendor/three/ mappába a LICENSE-szel együtt, és írd be a verziót egy README-be. Ne adj hozzá npm-függőséget, ne tölts be semmit CDN-ről futás közben: a program internet nélkül is működjön.
2. Új modul: app/public/play-map3d.js. Domborzat: saját, kódból előállított magasságtérkép a play-map.js adataiból (dombok a HILLS ellipszisein, a Káloz melletti erdőség és hegy a countrySide adatai szerint, a Balaton, a Velencei-tó és a Duna mélyebben, vízfelülettel). Külső domborzati adatot NE tölts le.
3. Stílus: saját ShaderMaterial – papírszín, a lejtő és a fény szerinti vonalkázás (hatching), tollvonal-szerű körvonalak, fák apró rajzolt pöttyökként (InstancedMesh), településenként néhány rajzolt házcsoport. Napszak: az este és az éjszaka sötétebb, meleg ablakfényekkel (a mostani SVG TINT logikája szerint).
4. Jelölők: minden PLACES-beli településnek és Káloz határának legyen kattintható jelölője névszalaggal (DOM-overlay vagy sprite, de a szöveg olvasható maradjon), és mutassa, hány szereplő van ott (a mostani peopleIn adatból). Kattintásra a kamera 1–1,5 mp alatt odaúszik, utána hívja a meglévő openTown(id)-t (ez indítja az utazási ablakot is). A „★ itt vagy” jelölés Palor településén.
5. Kezelés: egérrel/ujjal forgatás és közelítés korlátok között (ne lehessen a táj alá vagy túl messzire), billentyűzettel is elérhető jelölők. prefers-reduced-motion esetén nincs úszás, csak váltás.
6. Kapcsoló: a világtérképen egy kis „3D” gomb vált a régi SVG és az új 3D nézet között; a választás localStorage-ben maradjon meg (try/catch-csel). Ha a WebGL nem elérhető vagy hibázik, automatikusan maradjon a régi térkép.
7. Teljesítmény: tableten is folyékony legyen (cél 30+ fps); a 3D jelenetet a nézet elhagyásakor szabadítsd fel (dispose), ne fusson a háttérben.
8. Szerver: az új statikus fájlokat engedélyezd a szerver statikus listáján (app/server.mjs, ahol a '/play-map.js' is szerepel). Az oldal CSP-je nem enged inline style attribútumot: stílust CSS-osztállyal vagy element.style-lal adj.

A tulajdonos további engedélyei (2026-12-07):
- Teszteléshez használhatod a játék valódi adatait és szereplőit: a sandbox (`npm run sandbox`, port 4327) az élő adatok friss másolatán fut, a valódi helyekkel, szereplőkkel, képekkel – ezen próbálj ki mindent.
- Minden eszközt megkaphatsz, ami a térképnézethez, az áttűnésekhez és az élő világ megjelenítéséhez kell: ingyenes, nyílt forrású könyvtárak, fontok, textúra-készítő vagy képfeldolgozó eszközök letölthetők és telepíthetők (csak a projekt mappájába vagy a %LOCALAPPDATA%\LivingUniverse alá). Minden letöltött dolgot a verziójával és a licencével írj be a vendor README-be és a DECISIONS.md-be. Fizetős szolgáltatást, fizetős API-hívást ne használj.
- WebGL: ez nem letölthető program, hanem a böngésző és a videokártya-illesztő része. Ha a böngésző nem ad WebGL-t, ellenőrizd a böngésző hardveres gyorsítás beállítását és a videokártya-illesztőt, és írd le a tulajdonosnak, mit kell bekapcsolnia vagy frissítenie; ha végső esetben szoftveres WebGL kell (például a Chrome SwiftShader), azt tesztelni használhatod. A játékban WebGL hiányában maradjon a régi térkép.

A teljes cél (lépésenként, minden lépés végén tesztelve a sandboxban):
1. A fenti próbaváltozat (3D táj, rézkarc-stílus, jelölők, kamera-átúszás, kapcsoló a régi térképpel).
2. Áttűnések: a térkép megnyitásakor a táj „kirajzolódik”; napszakváltáskor vízfesték-átfestés egy saját festőmaszk mentén; felhők és köd; település kiválasztásakor finom átúszás a település nézetbe.
3. Élő világ a térképen: a szereplők a valódi helyük szerint látszanak a településeken (kis portré-jelölők, mint most); amikor valaki helyet vált, a jelölője átúszik; Palor útja utazáskor végigfut a térképen (biciklivel, autóval, vonattal más-más jelöléssel, a vasútvonalak a valódi MÁV-vonalak szerint: Budapest–Gárdony–Székesfehérvár–Balaton, Budapest–Sárbogárd–Pécs, Székesfehérvár–Sárbogárd).
4. Káloz határa részletesen 3D-ben: a tó a tóparttal, az erdei parkoló, a nagy erdő és a hegy, közelíthetően.
A következő lépést csak akkor kezdd el, ha az előző a sandboxban jól működik.

Szabályok:
- Ne nyisd meg az élő játékot (port 4317): a megnyitás előreviszi az órát és fizetős világköröket indíthat. Kipróbálni csak a sandboxban szabad: `npm run sandbox` (port 4327).
- Ne változtass adatot, profilt, kánont; ez csak megjelenítés.
- Kód-ellenőrzőpont előtte: `node ops/code-checkpoint.mjs create --label before-3d-map`.
- `npm test` fusson le hiba nélkül; adj hozzá egy egyszerű tesztet (a modul betölthető, a jelölők a PLACES szerint jönnek létre, WebGL nélkül a régi térkép marad).
- A kódkommentek rövidek, angolul, dátummal (2026-12-07). Írj egy rövid bejegyzést a DECISIONS.md végére.
- A végén magyarul, röviden: mi készült el, hogyan kapcsolható be, mit mértél a sandboxban (fps a laptopon), és mi maradt a következő lépésre.

Hangokat és zenét csak akkor adj hozzá, ha a tulajdonos külön kéri.
```
