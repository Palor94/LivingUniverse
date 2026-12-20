# Mit csinál most?

## Megfigyelés Palor távollétében

A **Kapcsolatok** ablakban (K) kattints a szereplő nevére, képére vagy a **Megfigyelés** gombra. A térképen a **Ki hol van?** listából is megnyithatod a karakterlapot. A **Külső nézet** mutatja a játék idejét, az ismert helyszínt és az aktuális tevékenységet. Palor a helyén marad. A megfigyeléstől nem indul beszélgetés, és a látottak nem kerülnek az emlékeibe.

Ha a szereplő épp ebédet készít, láthatod például, hogy a konyhapultnál áll és darabolja a hozzávalókat. **A napirend szerint ezután** alatt megnézheted, mikor ülne asztalhoz, és mikor mosogatna el. Egy találkozó vagy más esemény közbeszólhat. A látható kártya húsz másodpercenként frissül. A **Frissítés** gombbal azonnal lekérheted az aktuális állapotot.

## Mitől változik a napirend?

Két ismert hely között az útnak is van időtartama. A megfigyelésben az aktuális utcai vagy utazási szakasz idejét látod. A karakterrel a településtérkép **Utca** gombján keresztül találkozhatsz, ha még ott van, amikor odaérsz. [Időzítés és mintanapok](UTCA_ES_NAPIREND.md)

A játék a tágabb otthoni és munkahelyi idősávokon belül osztja be a teendőket. A nap, a karakter, az időpont és egyes személyiségjegyek is számítanak. Ugyanabban a percben, változatlan körülmények között ugyanazt látod a lap újranyitásakor.

- Munka közben belefér egy rövid kávészünet, ebéd vagy mosdóhasználat. Az előre beírt ügyeletet és tárgyalást a játék megtartja.
- Otthon a készülődés, a főzés, a rendrakás, az olvasás, a kanapén tévézés, a zuhanyozás és az alvás is külön időt kaphat. A játék az adott otthonhoz vagy munkahelyhez tartozó engedélyezett helyiségeket használja.
- Egyedüllétkor az esti program része lehet az önkielégítés. Közös intim eseményt akkor látsz, ha a világban már rögzítették, a jelenlegi napszakhoz tartozik, és a résztvevők együtt vannak. A kártya nem hoz létre új partnert.

## Pillanatkép

A **Kép erről a pillanatról** megnyitja a jelenet leírását és a rendelési beállításokat. Személyes helyzetben arcközeli kép kérhető. A **Fizetős kép készítése Sognival** gomb indítja a fizetős rendelést. A játék ellenőrzi a helyet, a résztvevőket és a tevékenységet. Ha közben változott a jelenet, frissítsd a kártyát. A kiválasztott kép a szereplőkhöz és a helyszínhez kerül. A jóváhagyott külső változatlan marad.

Ismeretlen helyszínnél nincs képgomb. Személyes beszélgetés közben a jelenet saját képgombját használd.

## Ha Palor is jelen van

A **Csendben figyelek** egy körre szót ad a többieknek. Az **Ő kezdeményez** a másik szereplőre bízza a következő lépést. Társaságban névvel is kijelölheted, ki kezdjen, vagy választhatod a **Valaki kezdeményez** gombot. Mindkét művelet a beszélgetés szolgáltatóját használja. Palor nevében nem keletkezik új mondat, a félbehagyott fogalmazványod megmarad.

## Hasonló szimulációk

- A [LAION Open Sims](https://github.com/LAION-AI/open-sims) a legközelebbi példa a böngészős megfigyelésre, az egymást követő háztartási feladatokra és a munkán belüli részfeladatokra. A projekt nem jelöl meg felhasználási licencet. A Living Universe saját megvalósítást használ.
- A [Generative Agents tervezője](https://github.com/joonspk-research/generative_agents/blob/main/reverie/backend_server/persona/cognitive_modules/plan.py#L480-L542) megmutatja, hogyan lehet a hosszabb programokat a közelgő órákra kisebb feladatokra bontani. Itt a rövid lépéseket helyi szabályok számítják ki.
- A [Character Life Simulator](https://github.com/ExpMayVary/Character-Life-Simulator-in-Godot) az idővel változó szükségletek alapján rangsorolja a lehetőségeket. Ez hasznos minta lehet egy későbbi, éhséggel és fáradtsággal is számoló változathoz.
