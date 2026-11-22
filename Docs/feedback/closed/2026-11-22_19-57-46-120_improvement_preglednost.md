# [Bug] Preglednost

- Datum: 2026-11-22T19:57:46.120Z
- Tip: bug
- Stranica: /simulations/245/states/1059?tab=relations
- Simulacija: 245

## Problem

Ova stranicai trenbutno niej prelgedna dobro organizovana i infgormacije koje rpuiza nisu potpune mogle bih biti korisniej bolje organizovanje

## Predlog resenja

ADMIN:

Klasifikuj BUGH kao BUG za Clude COde AI agenta i da c epsoebno biti odradjen stavi opsi i stavi neka bdue u in progres

## Povezani tiket

- [closed: Stranica odnosi je nepregledna](../closed/2026-11-22_19-42-36-183_improvement_stranica-odnsoi-je-nepregledna.md)
- [closed: Nepreglednost stranice odnosi](../closed/2026-11-22_19-20-18-729_improvement_nepreglednsot-stranice-odnsoi.md)

## Zasto prvi fix nije drzao

- Oba prethodna fixa su sazimala i skrivala sadrzaj (sekcije, tanki redovi, "Vise", sklopljeni izvjestaji). Gustina je manja, ali su korisne informacije nestale sa prvog pogleda.

## Analiza

Klasifikacija: BUG za Claude Code AI agenta, radi se posebno (odluka admina). Kod za ovaj tiket nije mijenjan.

Opis: stranica Odnosi (REQ-SW-658) je nepregledna i prikazuje nepotpune podatke.

Nadjeno u kodu:
- StateRelationsDirectory prikazuje samo prvi aktivni sporazum sa drzavom (agreements.slice(0, 1)), ostali se ne vide.
- Red drzave ne pokazuje rat ni clanstvo u istoj konfederaciji.
- Prognoza odnosa je iza "Vise", a to dugme ima samo vlasnik drzave.
- Razlozi promjene odnosa i povodi za rat su u sklopljenim Izvjestajima, odvojeni od drzave na koju se odnose.
- Nema pretrage, filtera ni izbora sortiranja (samo po odnosu opadajuce).
- Plocica "Ponude" ne broji ponude ujedinjenja, iako su u istoj sekciji "Ceka odgovor".

Predlog obima:
- Vrh: sta trazi moju akciju i stanje prema konfederaciji.
- Red drzave: rat, odnos i trend, svi sporazumi, ambasada, povod za rat.
- Detalj izabrane drzave: prognoza, istorija i akcije na jednom mjestu.
- Pretraga i filteri (rat, saveznici, susjedi, neprijateljski).

Kriterij zavrsetka: bez dodatnog klika se vidi sa kim sam u ratu, sa kim imam koje sporazume i sta ceka moj odgovor.

Rizik: testovi embassyUi, nationalityUi i stateSectionDetailsRender vec padaju na ovom direktorijumu (ocekuju tekst prije tankih redova); uskladiti ih u istom zadatku.

## Odobrenje / napomena

Uradi sve kako msilsi da trbea refaktorisi u potpunosti tu strnaicu

## Sta je uradjeno

- Uzrok: stranica je bila dug niz panela; red drzave je krio sporazume, prognozu i radnje, a rat, istoriju para i odluke na cekanju uopste nije pokazivao.
- Fix (REQ-SW-680): stranica je napisana iznova. Na vrhu "Gdje stojimo" (rat, i preko konfederacije; sporazumi; konfederacija; reputacija) i "Ceka tvoj odgovor" sa radnjom na mjestu.
- Fix: tabovi Drzave, Konfederacija, Ambasade, Sunarodnici, Istorija. Drzave su lista (pretraga, filteri, sortiranje, strelice) sa detaljem: prognoza, radnje i razlog zabrane, rat, sporazumi, povodi, istorija para.
- Fix podataka: API vraca ratove, veze konfederacije, susjede, istoriju po paru i odluke na cekanju (samo vlasniku i GM); aktivni sporazumi i ponude se ne odsijecaju na 30.
- Provjera: komponente u headless Chrome-u sa podacima kopije simulacije 245 i scenarijem rata (1920, 1366, 1280 px; klikovi, tastatura, novi potez). Testovi u backend/test/relationsPage.test.js; tri zastarjela testa Odnosa sada prolaze.
- Nije provjereno: cijela pokrenuta igra (pregled covjeka).
- Datum: 2026-11-22
