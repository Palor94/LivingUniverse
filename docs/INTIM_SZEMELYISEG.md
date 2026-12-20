# Intim személyiség és közös tapasztalat

## Hol találod?

A katalógusban nyisd meg a férfi profilját. A **Mit használ a játék?** sor a mentett állapotot mutatja. Külön látszik, mit írtál be súlyozva, mi szerepel a fétisek között és milyen ízlést ismert fel a játék a meglévő szövegből. Szerkesztés után válts vissza olvasó nézetbe a friss listához.

A **Szerkesztés** gomb után négy helyen érdemes kezdeni.

| Profilcsoport | Mit állíthatsz be? |
| --- | --- |
| Intim személyiség | 15 skála a kezdeményezéstől a regenerálódásig |
| Szexuális preferenciák | A korábbi szerep, fétisek és tiltólista mellett az egyes vágyak erőssége és iránya |
| Palorhoz kötődő vágyak | Mi fogja meg Palorban, miben viselkedik vele másképp és mit képzel el vele |
| Intim jelzések | Finom célzás, bizalmas kívánság, még formálódó érdeklődés, érintés, mimika, hang és pihenés |

Az **Ismeretlen** érték üresen hagyja a tulajdonságot. A nulla kifejezetten alacsony érték. A kézi skálák a játékmenetben a meglévő személyiséggel, fáradtsággal, pillanatnyi vággyal, saját visszajelzéssel és a helyzettel együtt hatnak. Minden skála 0 és 10 között állítható. A megállás, a lassítás és a már megbeszélt testhelyzet elsőbbséget élvez.

## Egy preferencia beállítása

A **Súlyozott preferenciák** mezőnél add meg a tétel nevét, válassz erősséget és irányt, majd kattints a **Tétel hozzáadása** gombra. A sorokat közvetlenül is szerkesztheted.

```text
masszázs | nagyon szereti | adni
ölelés | rajong érte | kapni
szerepcsere | kíváncsi | együtt
```

Egy név egyszer szerepelhet. Az erősségek növekvő sorrendben **kizárt**, **közömbös**, **kíváncsi**, **kedveli**, **nagyon szereti**, **rajong érte**. Az irány **adni**, **kapni**, **látni** vagy **együtt**. A kizárás minden irányra kiterjed. Egyértelmű, azonos neveket használj. A program a kis- és nagybetűk különbségét figyelmen kívül hagyja, a szinonimákat külön kezeli.

A kitöltött súlyozás átveszi a szövegből felismert ízléslista helyét. A súlyozott mező kézi kiürítése is döntés. A külön fétislista és tiltólista továbbra is számít. Egy közömbös vagy kipróbálandó tétel önmagában nem lesz kötelező közös fétis. Azonos névnél a tiltás az első. A háttérben az adni és kapni irány kiegészíti egymást. Egy közös, erősen kedvelt tétel előnyt jelent. Ismeretlen adatból a program nem állít elő összeférhetetlenséget.

## Mitől változik a játék?

- **Kezdeményezés.** A libidó és a kezdeményezőkészség alakítja az egyébként lehetséges közeledést. A dominancia és a testi szerep külön számít. A magas szereprugalmasság lehetőséget ad más felállásra. A jelenetben ehhez továbbra is valódi szerepcsere kell.
- **Testi reakciók.** A gyorsaság, a szenvedély, a kontroll, a kitartás és a regenerálódás hat a szereplő belső állapotára. A saját érintési és gesztusleírása az aktuális mozdulathoz ad támpontot. A játék ezekből nem állapít meg megtörtént eseményt.
- **Palor.** Az összeillés szűrője csak a háttérszereplőkre vonatkozik. A partner Palorral az egyéni határokon belül másik közös lehetőséget keres. A saját vágyához illő ötlet jellemzően két–öt játéknapig térhet vissza. A játék az azonosítóból, az időből és a saját adatokból választ, így az újratöltés nem sorsol új ötletet. Egy közelmúltbeli konkrét kérés elsőbbséget kap.
- **Önálló élet.** A világkörben felmerülhet egy Palorhoz kapcsolódó gondolat. A szokásos üzenetküldési feltételek változatlanul érvényesek. Egy ilyen gondolat önmagában nem vált ki SMS-t. A világmotor az ismétlődő privát találkozásokat és az egyoldalú közeledéseket külön kezeli. Kölcsönös találkozási szándék és páronkénti összeillés esetén három férfi közös programot tervezhet. A találkozásból az együttlétre nem következtet.
- **Bizalom és tanulás.** Egy lezárt, négyszemközti találkozó akkor számít pozitívnak, ha mindketten jelezték ugyanazt a kedvelt mozzanatot. A program az aktív sorokhoz köthető saját közléseket és a jelenet visszajelzéseit nézi. Egy alkalom egyszer számít. Egy közös élmény után megnyílhat a bizalmas kívánság, kettő után a Palorral elképzelt helyzet, három után az új kíváncsiság. Két azonos kedvelt élmény magabiztosabb kezdeményezést is támogathat. Ezek lehetőségek. A témát, a privát helyzetet és az aktuális jelzést is figyelembe veszi a játék.
- **Tudáshatár.** A külön Palor-mezőket és a bizalmas közléseket a társas beszélgetés és az általános profilszöveg kihagyja. A megírt titok a történetben csak akkor válik közös tudássá, ha ténylegesen elhangzik. A visszatekerés és a törlés az érintett bizonyítékot kiveszi a következő számításból. Az eredeti személyiség megmarad.

## Ellenőrzés

A felismert ízlés körültekintő magyar szövegszabályokból származik. Egy összetett vagy kétértelmű megfogalmazás kimaradhat. A játék megkülönbözteti a tempót, az alkalmi ötletet, a megnevezett fétist és a tényleges közös emléket.

A `node ops/intimate-dialogue.mjs check` két elszigetelt tesztjátékban, helyi válaszokkal próbálja ki a tíz kört. A `score` egy mentett naplót értékel helyben. A `run` fizetős. Csak az adott tervhez jóváhagyott költség és feltöltés mellett használd. A kérések kizárólag kitalált felnőtt profilokat és a saját tesztbeszélgetésük előzményeit tartalmazzák. A 9. kör a közvetlen felidézést méri. A korábbi önálló utalás, a 4. kör anyagválasztása, a 6. kör lassítása és a 10. kör lecsengése külön értékelendő.

A szöveges egyezés nem bizonyítja önmagában a természetes viselkedést. A kétértelmű válaszokat és a hangvételt érdemes a két párbeszédet egymás mellett olvasva megítélni.
