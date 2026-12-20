# Mi történt, amíg Palor távol volt?

## Kipróbálás

Érdemes egy olyan kocsmát vagy kávézót választani, ahol legalább két szabad férfi van. Palor menjen át egy másik helyiségbe, töltsön ott néhány játékpercet, majd térjen vissza. A legtöbb lehetőséghez három férfi kell, köztük valaki, aki már ismeri Palort.

- Két perc elteltével két férfi beszélgetésbe merülhet. Két ismeretlen be is mutatkozhat. Az ismeretség megmarad, mindketten kapnak saját emléket.
- Három perc után egy ismerős keresheti Palort. Amikor Palor újra ott van, külön is megszólíthatja.
- Hat perc után a páros játékot kezdeményezhet. Palor megtippelheti, melyikük nevet először, vagy páros-e a csak ezután megmutatott ujjak száma. A tipp pillanatában a játék helyben kiértékeli a kört. A nyertes kérdezhet a következő beszélgetésben.
- A „Most kihagyom” bezárja a helyzetet. A következő beszélgetéshez a megszokott Play-szolgáltató tartozik, a helyi történésekhez és a tipphez nem szükséges modellhívás.

Az első változat azokat a társas helyeket követi, ahonnan Palor kilépett. Legfeljebb nyolc helyet követ egyszerre. Az események az utazással, a várakozással, a beszélgetésekkel és az önálló tevékenységekkel haladnak. A visszatérésre legfeljebb 90 játékperc van ugyanazon a játéknapon. A látható helyzet legfeljebb 25 percig tart. Az időközben távozó, külön beszélgető vagy kötött programot kezdő férfiak kiesnek. Aki magánprogramon van, dolgozik, alszik vagy úton van, kimarad. Az otthoni fürdéshez a napirend a rendelkezésre álló időpontok közül kerüli a társas helyszínen töltött időt.

## Karakterprofil

A Szellemprofil „Vágy, kötelesség és változás” csoportja nyolc lehetséges belső indítékot tartalmaz. Az elfogadott mezőkből a játék az adott megszólaláshoz illőt emelheti ki. A kapcsolat közös előéletét a tényleges találkozások adják. Az értékrend lehetséges változása írói irány, a játék ezt a profilmezőt magától nem írja át.

## Ellenőrzés

A `node --test tests/play-room-life.test.mjs tests/hygiene.test.mjs` külön tesztadatbázissal ellenőrzi a találkozást, a távollétet, a megszólítást, a játék eredményét, a régi ablakból érkező ismételt tippet és a napirendet. A `node ops/verify-room-life.mjs` laptopméretű Edge-ablakokkal ellenőrzi az érkezést, a kattintásokat, az újratöltést és a csoportos beszélgetést. Mindkét ellenőrzés helyi próbaválaszokat használ.
