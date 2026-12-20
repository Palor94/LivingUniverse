# Gárdonyi visszatérés próba

Indítás: `node ops/gardony-trial.mjs`, majd http://127.0.0.1:4337.

Ez előre megírt, helyi összehasonlító prototípus, nem a Play motor két éles ága. Nincs modellhívás. A próba kezdetén az aktuális katalógus online SQLite-másolata és a meglévő Imre azonosítója kerül a helyi próbamappába. A mentett első találkozás a próba története, nem korábbi valódi játékesemény. Nem állít vagy módosít karakteréletrajzot.

1. Az első találkozásnál egyszer válassz helyet. Ebből készül a közös, hash-sel azonosított mentés.
2. Játszd végig A-t, majd B-t. Először azonos válaszokat válassz.
3. A felidézi a korábbi választást; B ugyanarra emlékszik, és saját programot is kezdeményez.
4. Próbáld ki a másik hely választását és az elköszönést is az ág újrakezdésével.
5. Mindkét befejezés után ments egy konkrét pillanatot és a következő próba ötletét.

A és B külön eseménylistát kap. Az újrakezdés nem törli a másik ágat vagy a már mentett értékelést. A visszajelzés pillanatképet őriz mindkét ágról. A világadatbázis, a kánon és az eredeti média változatlan. A privát mentések a `%LOCALAPPDATA%/LivingUniverse/playtests/gardony-return-v1` mappában maradnak, Git és OneDrive nélkül.

Korlát: ez a jelenetvezetés gyors összehasonlítása. A teljes Play mentés/visszatekerés, valódi modellmemória, csoportos tudáshatár, válaszidő és sprite-illesztés ellenőrzése külön következő munka. A kiválasztott irányt az élő Playbe csak ezekkel együtt érdemes átvinni.
