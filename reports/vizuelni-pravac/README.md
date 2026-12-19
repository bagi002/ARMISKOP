# Probni ekrani za izbor vizuelnog pravca (#624)

Otvori [index.html](./index.html) u pregledaču. Svijetla traka na vrhu nije dio igre. Ona bira pravac, stanje podataka i način igre. Dugme „Sadašnji ekran“ prikazuje isti ekran iz izdanja 2.1.1.

Sva tri pravca čitaju iste podatke iz partije Balkan 1950, potez 210: 15 država, tri otvorene ponude i pet kasa. Za probu su dodati ministar odbrane, dvije uključene smjernice, nacrt smjernice, igrači mrežne igre i duga imena.

## Preporuka

**Komandni sto.** Vlasnik je 19.12.2026. prepustio izbor, uz uslov da igra izgleda kao strateška i da nema dugih, jednoličnih stranica sa skrolom. Konačnu potvrdu daje pregledom probe.

- **Bez skrola na 1366 × 768.** Sva četiri ekrana staju cijela, i sa dugim imenima i bez otvorenih odluka.
- **Svaki ekran ima svoj lik.** Središte je mapa sa redom odluka, Odnosi su registar i dosije u boji izabrane države, Ekonomija je obračun sa trakom podjele priliva, Odbrana su smjernice sa važećim pravilom i nacrtom u istom redu.
- **Dubina.** Tabele su udubljene, ploče stoje iznad stola, a izabrani red i dugmad iznad ploča. Svjetlo uvijek pada odozgo.
- **Jezik strateške igre.** Kase, smjernice i sporazumi nose simbole u okviru žetona, kao jedinice na mapi. Uska slova, traka resursa sa promjenom po potezu i zasječena dugmad čine istu cjelinu.
- **Boje.** Podloga je kaki-grafit umjesto zelene, narandžasta označava komandu i izbor, a crvena samo gubitak.

Terenski atlas (raniji prijedlog u sadašnjim bojama) i Radni dosije ostaju u probi radi poređenja. Radni dosije je bolji u jednom: svako odredište je uvijek ispisano lijevo, pa je do Odbrane jedan klik umjesto dva. Cijena je 206 px širine na svakom ekranu, i registar od 15 država tada traži listanje.

### Šta je vlasnik odbio

Reljef Balkana, jednolične zelene podloge, crtane marke i naslikane scene. Ni jedno od toga nije ostalo u preporučenom pravcu.

## Mapa

Vlasnik je 19.12.2026. odbio reljefnu podlogu Balkana iz prve skice, jer igra ima više mapa. Postojeće mape su dobre i ne preuređuju se. Središte u Komandnom stolu i Atlasu zato pokazuje postojeću mapu igre bez izmjena (u probi je to snimak). Ostali ekrani nemaju kartografske ukrase.

## Prije i poslije, 1366 × 768

| Ekran | Izdanje 2.1.1 | Komandni sto | Terenski atlas | Radni dosije |
| --- | --- | --- | --- | --- |
| Središte | ![Prije](slike/prije-srediste.webp) | ![Komandni sto](slike/komanda-srediste.webp) | ![Atlas](slike/atlas-srediste.webp) | ![Dosije](slike/dosije-srediste.webp) |
| Odnosi | ![Prije](slike/prije-odnosi.webp) | ![Komandni sto](slike/komanda-odnosi.webp) | ![Atlas](slike/atlas-odnosi.webp) | ![Dosije](slike/dosije-odnosi.webp) |
| Ekonomija | ![Prije](slike/prije-ekonomija.webp) | ![Komandni sto](slike/komanda-ekonomija.webp) | ![Atlas](slike/atlas-ekonomija.webp) | ![Dosije](slike/dosije-ekonomija.webp) |
| Odbrana | ![Prije](slike/prije-odbrana.webp) | ![Komandni sto](slike/komanda-odbrana.webp) | ![Atlas](slike/atlas-odbrana.webp) | ![Dosije](slike/dosije-odbrana.webp) |

Meni mrežne igre u Komandnom stolu: [slika](slike/komanda-meni-mp.webp).

## Proba tri zadatka

Zadaci su prođeni skriptom koja klikće u Chromeu, za Samostalnu i Mrežnu igru. Broj klikova je isti u oba načina. Proba sa igračem tek predstoji.

| Zadatak | Izdanje 2.1.1 | Komandni sto i Terenski atlas | Radni dosije |
| --- | --- | --- | --- |
| Ući u pregovore i odgovoriti | „Prihvati“ je 1111 px od vrha Odnosa, registar 1621 px | 2 klika iz Središta, dugme do 458 px | 2 klika, dugme na 460 px |
| Naći uzrok manjka i sačuvati raspodjelu | Početni prikaz Ekonomije ga ne pominje. Iznos je u tabu Budžeti, 1873 px od vrha | 3 klika, uzrok do 131 px | 3 klika, uzrok na 233 px |
| Uporediti važeću smjernicu i nacrt | Fioka široka 560 px, uređivač ispod nosioca | 2 klika iz menija, obje vrijednosti u istom redu | 1 klik iz menija, dvije naspramne strane |

Radnja se završava potvrdom na istom ekranu. Iz nje se ide na sljedeću ponudu, u istoriju resora ili nazad u Središte, gdje je riješena stavka nestala iz reda odluka.

U ovoj partiji kasi Vojska nedostaje 124.189 EUR, a Središte i zaglavlje države pokazuju samo zbir od +1.567.906 EUR. To treba riješiti u #630 i #631 bez obzira na izabrani pravac.

### Odredišta iz pet ulaza

| Odredište | Ulaz | Komandni sto i Atlas | Dosije |
| --- | --- | --- | --- |
| Odnosi | Država | 2 klika, 1 unutar Države | 1 klik |
| Ekonomija | Država | 2 klika, 1 unutar Države | 1 klik |
| Odbrana | Vojska | 2 klika, 1 unutar Vojske | 1 klik |

### Stanja, veličine i čitljivost

- **Bez odluke:** Središte kaže da ništa ne čeka, pokazuje prvi sljedeći rok i vodi u sporazume.
- **Duga imena:** nazivi do 52 znaka prelaze u drugi red i radnja ostaje vidljiva.
- **Završeno raspuštanje konfederacije (#620):** nalazi se samo u Arhivi, kao sklopljen red.
- **1920 × 1080 i uvećanje 125%:** nema vodoravnog pomjeranja stranice. Glavna radnja je vidljiva na svim probnim ekranima. Na 125% sa dugim imenima lista u Odnosima se pomjera 5 px.
- **Uvećanje 150%:** stranica se pomjera vodoravno 179 px. To treba riješiti u #625.
- **Kontrast teksta:** najmanje 4,59:1 u Komandnom stolu, 4,88:1 u Atlasu i 6,89:1 u Dosijeu. Boje su u Komandnom stolu računate nad najsvjetlijim dijelom ploče, a zaglavlje dosijea nad bojama svih 15 država.
- **Tastatura:** meni se otvara tipkom Enter, Esc ga zatvara i vraća fokus na ulaz. Pretraga zadržava fokus dok se registar sužava.

Roza tema nije prikazana u probi.

## Prijedlog izmjene REQ-002

Sadržaj high-level zahtjeva mijenja vlasnik, pa `high_level_requirements.yaml` nije diran. Uz Komandni sto predlaže se ovaj tekst:

```yaml
    Aplikacija treba da ima ozbiljan i moderan desktop dizajn, samo za PC, bez prilagođavanja mobilnim uređajima.
    - Samostalna i obična Mrežna igra imaju isti okvir: gornju traku sa ulazima Središte, Mapa, Država, Vojska i Svijet,
      stanjem partije i krajem poteza odnosno spremnošću.
    - Središte prikazuje postojeću mapu partije i red odluka po roku. Izgled nije vezan za jednu mapu ili scenario.
    - Radni ekran počinje predmetom koji traži odluku. Rok, posljedica i glavna radnja su u prvom prikazu na 1366 × 768.
      Završeni poslovi su u arhivi.
    - Izmjena se prikazuje uporedo: šta važi sada i šta je nacrt, prije potvrde.
    - Radni ekran na 1366 × 768 staje bez listanja cijele stranice. Liste se pomjeraju samo kad podataka ima više nego mjesta.
    - Podloge su tamne, kaki-grafitne, u slojevima: udubljene tabele, ploče i uzdignute komande. Tekst je u papirnom tonu.
      Narandžasta označava glavnu radnju i izbor, a crvena rat, gubitke i greške.
    - Kase, smjernice, sporazumi i jedinice koriste isti jezik taktičkih simbola u okviru.
    - Status uz boju uvijek ima tekst ili ikonu. Boje država ostaju iz scenarija.
    - Naslovi, glavni meni i veliki iznosi koriste Barlow Condensed, sav ostali tekst Source Sans 3. Dugmad i natpisi nisu ispisani velikim slovima.
      Fontovi se isporučuju uz igru i rade bez interneta.
    - Roza tema ostaje dostupna. Hronika zadržava novinski format.
```

## Odluka vlasnika

| Pitanje | Odluka |
| --- | --- |
| Pravac | izbor prepušten 19.12.2026, izabran Komandni sto; čeka potvrdu na probi |
| Jednolične zelene podloge, marke, naslikane scene | odbijene 19.12.2026. |
| Duge stranice sa skrolom | ne smiju ostati, 19.12.2026. |
| Izmjena REQ-002 | čeka |
| Reljefna podloga Balkana | odbijena 19.12.2026. |
| Preuređenje postojećih mapa | ne radi se, 19.12.2026. |

## Fontovi

Barlow Condensed je isporučen u `fontovi/` pod licencom SIL OFL 1.1 (`BarlowCondensed-OFL.txt`). Source Sans 3 i Source Serif 4 se čitaju iz igre.
