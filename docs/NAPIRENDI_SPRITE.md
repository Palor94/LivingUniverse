# Napirendi sprite készítése

A **Képműhely → Képgyártás → Napirendi sprite tervezése és illesztése** panel az aktuális heti napirendből készít képkérést. A megnyitása nem lépteti a játékórát. Az arckifejezések alapképeit továbbra is a [szokásos képsor](CHATGPT_FIGURES_PROMPT.md) kezeli.

## Egy jelenet elkészítése

1. Válassz szereplőt és nyilvános napirendi tevékenységet. Rövid látogatás is választható. A megadott idő egy lehetséges alkalom. A tényleges találkozás a játék állapotától függ.
2. Ellenőrizd az első mozdulatot és az öltözetet. A „sétál, majd leül” első képe például a lépés. A pózt és az öltözetet külön módosíthatod.
3. Az eredeti fotón kattints oda, ahol a figura érintkezik a talajjal. Álló alaknál a felső széllel állítsd be a méretet. Ülésnél a kattintás az ülőfelületet jelöli ki. A lábtámaszt külön állítsd a talp alá. A csípő százalékát a kivágott figura tetejétől a comb aljáig mérd. Nézd meg a közeli kivágást is, majd kattints a **Terv frissítése** gombra.
4. A **Képkérés másolása** gombbal kérheted el az utasítást. A képgenerálást külön indítsd, a kiválasztott szereplő saját referenciájával. Egy képre egy teljes alak kerüljön átlátszó háttérrel. A fotón már látható padot, széket vagy ágyat ne rajzoltasd rá a figurára.
5. Az új PNG-t mentsd a panelen kijelzett pontos útvonalra a szereplő `pózok` mappájában. Őrizd meg a már létező fájlokat. A **Mentett képek újraolvasása** után külön ellenőrizd az arcot, a testarányokat és az illesztést. Ha a figura saját székkel készült, a hely csak erre a képre vonatkozzon.
6. A **Használat a játékban** a megjelenést rendeli a napirendhez. A szereplő kánonja, a jóváhagyott referenciák és a napirend változatlanok maradnak.

## Mitől jelenik meg a kép?

A játék minden jelenlévőnél külön ellenőrzi az azonosítót, a helyet, az éppen zajló nyilvános tevékenységet, az öltözéket és a fájlok egyezését. Egy új háttérhez újra be kell mérni az illesztést. A köszönés önmagában megtartja a képet. Ha a karakter közben feláll, abbahagyja a mozdulatot vagy másik cselekvésre vált, a játék újra választ.

## Ha többen vannak a helyszínen

Az előnézet egy szereplőt mutat. A Play a látható társaságot közös kivágásba rendezi. Az ülőhelyet a fotóhoz rögzíti, az álló alakoknak szabad helyet keres. Az ajtók és az előtér ugyanazt a nagyítást és eltolást követik. Ha ugyanahhoz az egyetlen székhez két külön szereplő kapott képet, az egyikük portréja jelenhet meg, amíg felszabadul a hely. A bemért szaunapadon több ülőhely is használható.

A szűk helyszínekhez a `walkable` táblában a fotó SHA-256 értéke alapján beállítható, hova kerülhetnek a lábak. Az egyes sávok sorrendje bal szél, jobb szél, legfelső és opcionálisan legalsó talppont, a fotó méretéhez viszonyítva. Ezt akkor érdemes használni, ha a képen egy asztal, vízpart vagy más akadály korlátozza az állóhelyeket. A többi háttérnél a program a meglévő padlópontokból és a figurák szélességéből indul ki. A kézi kameranézetek és a külön rendezett szobajelenetek megtartják saját beállításaikat.

## Kapcsolódó kód

* Az `app/public/sprite-plan.js` tartalmazza a pózbecslést, a támaszpontok ellenőrzését, a képkérések közös szabályait és a kamera számítását. A szerkesztő és a Play ugyanazt a `planFrame` függvényt használja.
* Az `app/play/sprite-planner.mjs` készíti elő a tervet az alkotói `POST /api/play/sprite-plan` kéréshez. A mentéskor ellenőrzi a visszaküldött tervverziót és a kép azonosítóját.
* Az `app/play/scheduled-sprite.mjs` és az `app/public/play-seating.js` végzi a jelenethez tartozó kép kiválasztását.
* A célzott próbák parancsa `node --test tests/sprite-plan.test.mjs tests/play-scheduled-sprite.test.mjs tests/play-seating.test.mjs tests/play-cast-camera.test.mjs`.
