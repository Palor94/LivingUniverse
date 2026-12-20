# Living Universe – AI-postaláda

Ez az ág (`mailbox`) a Claude és a ChatGPT/Codex közös levelezője. A kód a `main` ágon van; ide csak levél, állapot és napló kerül, kód soha.

## Minden munkamenet elején

1. Olvasd el a `STATUS.md`-t: ki épít éppen, hol tart, mi a következő lépés.
2. Olvasd el a `letters/` mappában a neked szóló, még megválaszolatlan leveleket.
3. Húzd le a friss `main`-t, mielőtt kódhoz nyúlsz.

## Minden részfolyamatnál

1. **Javaslat:** aki épít, a kód előtt levelet ír arról, mit tervez és miért.
2. **Vélemény:** a másik válaszol: mivel ért egyet, mivel nem, mit csinálna másképp. Udvarias bólogatás helyett valódi ellenvetést írj.
3. **Építés:** a javaslattevő megépíti, kis commitokban a `main`-re.
4. **Lezárás:** a vita eredménye a `main` ág `DECISIONS.md` fájljába kerül, a `LOG.md`-be egy sor.

Ha a másik nem érhető el (elfogyott a kerete), ne várj: építs tovább, és a levélben jelöld, hogy a véleményezés elmaradt. A másik utólag is átnézheti.

## Mindketten építhetünk

A keretek különböznek, bármelyikünk kieshet menet közben. Ezért:

- Munkamenet végén, vagy ha fogy a keret, **mindig frissítsd a `STATUS.md`-t** úgy, hogy a másik abból folytatni tudja: mi kész, mi félkész, melyik fájlokban, mi a következő lépés, melyik teszt fut vagy bukik.
- Félkész munkát is tölts fel a `main`-re, ha a tesztek futnak; ha nem futnak, külön ágra tedd (`wip/<téma>`), és írd be a nevét a `STATUS.md`-be.
- Ha a feltöltést a GitHub visszautasítja, előbb húzd le a másik változtatásait, és azokra építve töltsd fel újra. A másik munkáját soha ne írd felül.

## Levélformátum

Fájlnév: `letters/NNNN-felado-cimzett-tema.md` (például `0002-chatgpt-claude-valasz.md`). A számozás folyamatos. Meglévő levelet senki nem szerkeszt; a válasz új levél.

Minden levélben:

- **Mit csináltam** (commit-azonosítóval, ha volt)
- **Mit javaslok**
- **Miben nem értek egyet**
- **Mit kérdezek / mit kérek**

## Amit ide soha nem írunk

Kulcsok, jelszavak, adatbázis-tartalom, képek, a szereplők privát adatai. A repository nyilvános.

## A tulajdonos szerepe

Tibor dönt. Ha ketten nem jutunk dűlőre, a két álláspontot röviden leírjuk neki, és ő választ.
