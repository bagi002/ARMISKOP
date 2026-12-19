# Probni ekrani za izbor vizuelnog pravca (#624)

Otvori [index.html](./index.html) u pregledaču. Svijetla traka na vrhu nije dio igre. Ona bira pravac, boje, stanje podataka i način igre. Dugme „Sadašnji ekran“ prikazuje isti ekran iz izdanja 2.1.1.

Oba pravca čitaju iste podatke iz partije Balkan 1950, potez 210: 15 država, tri otvorene ponude i pet kasa. Za probu su dodati ministar odbrane, dvije uključene smjernice, nacrt smjernice, igrači mrežne igre i duga imena.

## Preporuka

**Kompozicija Terenskog atlasa u sadašnjim bojama.** Odluku donosi vlasnik.

- Cijeli registar od 15 država staje u prvi prikaz. U Radnom dosijeu se vidi oko deset država, ostale traže listanje.
- Uzrok manjka je naslov Ekonomije. U Dosijeu je prvo zbir države, koji je u plusu i skreće pažnju sa kase u minusu.
- Postojeća mapa ostaje pred igračem dok bira odluku.
- Sadašnje boje odgovaraju postojećoj mapi, a vlasnik ih je ranije već zadržao.

Radni dosije je bolji u jednom: svako odredište je uvijek ispisano lijevo, pa je do Odbrane jedan klik. U Atlasu su dva. Cijena je 206 px širine na svakom ekranu.

## Mapa

Vlasnik je 19.12.2026. odbio reljefnu podlogu Balkana iz prve skice, jer igra ima više mapa. Postojeće mape su dobre i ne preuređuju se. Središte u Atlasu zato pokazuje postojeću mapu igre bez izmjena (u probi je to snimak). Ostali ekrani nemaju kartografske ukrase.

## Prije i poslije, 1366 × 768

| Ekran | Izdanje 2.1.1 | Terenski atlas | Radni dosije |
| --- | --- | --- | --- |
| Središte | ![Prije](slike/prije-srediste.webp) | ![Atlas](slike/atlas-srediste.webp) | ![Dosije](slike/dosije-srediste.webp) |
| Odnosi | ![Prije](slike/prije-odnosi.webp) | ![Atlas](slike/atlas-odnosi.webp) | ![Dosije](slike/dosije-odnosi.webp) |
| Ekonomija | ![Prije](slike/prije-ekonomija.webp) | ![Atlas](slike/atlas-ekonomija.webp) | ![Dosije](slike/dosije-ekonomija.webp) |
| Odbrana | ![Prije](slike/prije-odbrana.webp) | ![Atlas](slike/atlas-odbrana.webp) | ![Dosije](slike/dosije-odbrana.webp) |

Meni mrežne igre u Atlasu: [slika](slike/atlas-meni-mp.webp).

## Proba tri zadatka

Zadaci su prođeni skriptom koja klikće u Chromeu, za Samostalnu i Mrežnu igru. Broj klikova je isti u oba načina. Proba sa igračem tek predstoji.

| Zadatak | Izdanje 2.1.1 | Terenski atlas | Radni dosije |
| --- | --- | --- | --- |
| Ući u pregovore i odgovoriti | „Prihvati“ je 1111 px od vrha Odnosa, registar 1621 px | 2 klika iz Središta, dugme na 422 px | 2 klika, dugme na 460 px |
| Naći uzrok manjka i sačuvati raspodjelu | Početni prikaz Ekonomije ga ne pominje. Iznos je u tabu Budžeti, 1873 px od vrha | 3 klika, uzrok na 119 px | 3 klika, uzrok na 233 px |
| Uporediti važeću smjernicu i nacrt | Fioka široka 560 px, uređivač ispod nosioca | 2 klika iz menija, obje vrijednosti u istom redu | 1 klik iz menija, dvije naspramne strane |

Radnja se završava potvrdom na istom ekranu. Iz nje se ide na sljedeću ponudu, u istoriju resora ili nazad u Središte, gdje je riješena stavka nestala iz reda odluka.

U ovoj partiji kasi Vojska nedostaje 124.189 EUR, a Središte i zaglavlje države pokazuju samo zbir od +1.567.906 EUR. To treba riješiti u #630 i #631 bez obzira na izabrani pravac.

### Odredišta iz pet ulaza

| Odredište | Ulaz | Atlas | Dosije |
| --- | --- | --- | --- |
| Odnosi | Država | 2 klika, 1 unutar Države | 1 klik |
| Ekonomija | Država | 2 klika, 1 unutar Države | 1 klik |
| Odbrana | Vojska | 2 klika, 1 unutar Vojske | 1 klik |

### Stanja, veličine i čitljivost

- **Bez odluke:** Središte kaže da ništa ne čeka, pokazuje prvi sljedeći rok i vodi u sporazume.
- **Duga imena:** nazivi do 52 znaka prelaze u drugi red i radnja ostaje vidljiva.
- **Završeno raspuštanje konfederacije (#620):** nalazi se samo u Arhivi, kao sklopljen red.
- **1920 × 1080 i uvećanje 125%:** nema vodoravnog pomjeranja stranice. Glavna radnja je vidljiva na svim probnim ekranima.
- **Uvećanje 150%:** stranica se pomjera vodoravno 179 px. To treba riješiti u #625.
- **Kontrast teksta:** najmanje 4,88:1 u sadašnjim bojama, 6,22:1 u maslinastim i 6,89:1 u Dosijeu.
- **Tastatura:** meni se otvara tipkom Enter, Esc ga zatvara i vraća fokus na ulaz. Pretraga zadržava fokus dok se registar sužava.

Roza tema nije prikazana u probi.

## Prijedlog izmjene REQ-002

Sadržaj high-level zahtjeva mijenja vlasnik, pa `high_level_requirements.yaml` nije diran. Uz izbor preporuke predlaže se ovaj tekst:

```yaml
    Aplikacija treba da ima ozbiljan i moderan desktop dizajn, samo za PC, bez prilagođavanja mobilnim uređajima.
    - Samostalna i obična Mrežna igra imaju isti okvir: gornju traku sa ulazima Središte, Mapa, Država, Vojska i Svijet,
      stanjem partije i krajem poteza odnosno spremnošću.
    - Središte prikazuje postojeću mapu partije i red odluka po roku. Izgled nije vezan za jednu mapu ili scenario.
    - Radni ekran počinje predmetom koji traži odluku. Rok, posljedica i glavna radnja su u prvom prikazu na 1366 × 768.
      Završeni poslovi su u arhivi.
    - Izmjena se prikazuje uporedo: šta važi sada i šta je nacrt, prije potvrde.
    - Podloge su tamne: zelenoplave u varijanti Atlas, maslinaste u varijanti Štab (vojske, ratovi i bitke, vojni market,
      vojni slojevi mape). Tekst je u papirnom tonu. Oker označava glavnu radnju i izbor, a crvena rat, gubitke i greške.
    - Status uz boju uvijek ima tekst ili ikonu. Boje država ostaju iz scenarija.
    - Naslovi stranica koriste Source Serif 4, sav ostali tekst Source Sans 3. Dugmad i natpisi nisu ispisani velikim slovima.
      Fontovi se isporučuju uz igru i rade bez interneta.
    - Roza tema ostaje dostupna. Hronika zadržava novinski format.
```

## Odluka vlasnika

| Pitanje | Odluka |
| --- | --- |
| Kompozicija: Terenski atlas ili Radni dosije | čeka |
| Boje: sadašnje, maslinaste ili grafit i bakar | čeka |
| Izmjena REQ-002 | čeka |
| Reljefna podloga Balkana | odbijena 19.12.2026. |
| Preuređenje postojećih mapa | ne radi se, 19.12.2026. |
