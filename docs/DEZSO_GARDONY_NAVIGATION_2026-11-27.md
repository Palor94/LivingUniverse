# Dezső képei, Gárdony helyszínkorlátozás, közvetlen kórházi belépés

## Gárdony nudi – mind a nyolc szereplő

A tulajdonos külön megerősítette: Bertalan, Géza, Imre, Zsigmond, Lajos, Kálmán, Olivér és Dénes kizárólag a Gárdonyi nudin, illetve annak Nádas részén jelenjen meg. Moon Ihan nem tagja ennek a körnek.

Az általános heti rutin korábban fehérvári parkba, boltba és kávézóba is elhelyezte őket. A nyolc élő napirend javítva, egyenként mind a 84 kétórás cella megmaradt. A térképen kívüli pihenési időszakok és az érvényes szezonális bejegyzések megmaradtak; a más városba mutató blokkok a gárdonyi strandra kerültek.

Az új `allowed_location_ids` mező korlátozza a napirend szerkesztését, a ciklusokat, a javaslatok helyeit, a rutin újragenerálását, a találkozókat, az idehívást és az együtt utazást. A megjelenítés utolsó ellenőrzése a régi eseményeket, napi terveket és időpontokat is kiszűri. A véletlen találkozások sem vihetik ki a szereplőt a kijelölt helyszínekről. A korlátozás nem új karakteréletrajz és nem referencia-jóváhagyás.

Élő ellenőrzés: a fehérvári Parkban csak Moon Ihan maradt; a nyolc érintett ekkor a Gárdonyi nudin volt. Az összes érintett napirend visszaolvasva és ellenőrizve.

Visszaállítható adatbázismentések a helyi `desktop-catalogue` mappában:

- `scope-backup-1795797078991/universe.sqlite` – az első négy módosítása előtt.
- `scope-backup-1795797299085/universe.sqlite` – a további négy módosítása előtt.

Részletes előtte/utána napirendek és naplók: `output/dezso-weekly-2026-11-27/location-scope/`, illetve `location-scope-remaining/`. Az alkalmazás saját előző napirend funkciója is megtartja az előző változatot.

## Dezső – nyolc új, háttérhez illesztett sprite

| Helyszín | Póz |
| --- | --- |
| Orvosi szoba | Munkaruhában, kartonra jegyzetelve |
| Referáló | Munkaruhában, kávésbögrével |
| Ügyeletes szoba | Az ágy szélén ülő, fáradt pihenés |
| Kórházi folyosó | Papírokkal, tarkóját vakarva |
| Edzőterem | Sportöltözetben, kézisúlyzókkal |
| Budapesti kávézó | Székhez illesztett, beszélgető ülő póz |
| Duna Szauna | Törölközőben a felső padon, lábai az alsó padon |
| Budapesti bolt | Bevásárlótáskával és listával |

A képek a `20_SHARED_MEDIA/Szereplő-alakok/Dezső/pózok/` mappában vannak. A generálási kérések, az útvonalak és a bemeneti/kimeneti SHA-256 ujjlenyomatok a `output/dezso-weekly-2026-11-27/provenance.json` fájlban szerepelnek. A generátor a beépített `image_gen.imagegen`; a pontos modellverziót az eszköz nem adja vissza. A meglévő generált figura csak megjelenítési identitásútmutató volt, nem történt kanonikus referencia-promóció.

Az automatikus kiválasztás a karakterhez, a tényleges tevékenységhez, a ruházati állapothoz és az adott háttér byte-azonosságához kötött. A többi szereplő illesztése megmarad. A mobilkamera a háttérrel együtt méretezi és mozgatja a figurát, helyet hagyva a felső vezérlőknek és az alsó navigációnak.

Mind a nyolc beillesztett kompozíció vizuálisan átnézve; az átlátszó szélek rendben. Előnézet: `output/dezso-weekly-2026-11-27/index.html`. Az asztali és telefonos alkalmazásnézetekben 16 eset ellenőrizve, JavaScript-hiba nélkül. A jelenlét és aktivitás ezekben tesztadatként beállított, a háttér és a sprite tényleges katalóguseszköz. Az élő napirendet a vizuális teszt nem módosítja.

### A három újrapróbált, továbbra is hiányzó kép

A tulajdonos kifejezett kérésére a korábbi három kérés változatlan prompttal és bemenettel egyszer újra elküldve. Mindhárom ismét `moderation_blocked`, `sexual` kategóriájú elutasítást kapott:

- Átöltözés fecske alsónadrágban: bemeneti elutasítás, `0af02b0b-150e-47b2-991d-5a244ea94317`.
- Alsónadrágos, falnak dőlő öltözői pihenés: bemeneti elutasítás, `91e9aed3-539b-4367-80f5-fa206c1b96ff`.
- Intim területén kitakart zuhanyozás: kimeneti elutasítás, `d837fc8c-8a71-4606-90d3-b4f3df68683a`.

Ezekhez nincs új képfájl; a műszak utáni napirend megmaradt, a hiányzó pózoknál a korábban bevezetett portrévisszaesés működik. Nem történt promptátfogalmazás vagy más szolgáltatóra váltás az elutasítás megkerülésére. A korábban elkészült álló törölközős öltözői kép megmaradt.

## Kórház – közvetlen belépés

A térképes szobaválasztó felugró lista eltávolítva. A kórház jelölője egyből a folyosót nyitja meg. A kórház belépési pontját a folyosó adja akkor is, ha a helyszínfában az orvosi szoba vagy más helyiség előbb szerepel. A meglévő otthoni nappali, szállásrecepció és egyéb belépési szabályok megmaradtak. A belépési pont nélküli csoport saját teljes helyszíntérképet nyit, nem kis felugró listát.

Asztali és telefonos böngészőben valódi kattintás és valódi utazási API-kérés tesztelve az izolált katalógusmásolaton: 2/2 esetben közvetlenül a folyosó és annak háttere jelent meg, felugró szobalista nélkül. A felhasználó élő játékállását ez a teszt nem mozdította el.

## Ellenőrzések

- 38 célzott helyszín-, napirend-, ruházat-, kamera-, mobil- és navigációs teszt sikeres.
- A kórházi változtatás után 20 kapcsolódó belépési, utazási és pózteszt sikeres (részben átfedő tesztkészlet).
- 16 háttér/sprite böngészőnézet, 2 kórházi kattintási folyamat és 2 tényleges szereplőlistát mutató helyszínnézet ellenőrizve.
- Nem történt commit vagy push.
