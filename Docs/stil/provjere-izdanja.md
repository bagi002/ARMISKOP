# Provjere i povratak izdanja Komandnog stola

Postupak važi za svaku cjelinu iz #623. Zahtjev je REQ-SW-1286, a mjerila izgleda su u [vodiču stila](komandni-sto.md). Dokaz i ishod provjere ostaju na GitHub tiketu cjeline.

## Priprema i odgovornost

1. Izvršilac provjeri tip i prioritet tiketa, postavi postojeću oznaku `U radu: <ime>` i preuzme zadatak kada je prethodni izvršilac završio ili predao rad. U komentaru navede preuzeti opseg i prethodni PR ili commit ako ih ima.
2. Izvršilac zabilježi verziju i commit kandidata, obuhvaćene module i rute, povezane stare ulaze i tačne uslove probne partije. Za prije i poslije koristi istu sačuvanu partiju, potez, ulogu, državu i početni URL. Za radnje koje upisuju podatke koristi zasebne kopije istog početnog stanja. Ako format partije traži migraciju kod kandidata, migrira se njegova kopija.
3. Izvršilac ili drugi pregledač ponovi glavnu radnju, povezanu navigaciju i predviđeni povratak. Na tiketu zabilježi dokaz i ishod za tačan commit i opseg. Izvršilac potom vodi izdanje prema CONTRIBUTING.md. Izvršilac ukloni svoju oznaku `U radu` kada preda rad. Oznake pregleda na PR-u slijede pravila repozitorijuma.

## Zajedničke provjere

Iz root foldera pokreni `npm --prefix backend run test:ui-release`. Paket obuhvata izolaciju stilova i portale, stanje i tastaturu zajedničkih komponenti, isti sadržaj Odnosa, nastavak partije, navigaciju, prečice i oporavak veze. U paket su uključeni i uređivanje budžeta i mandata, kabinet, karta, vojni registri, nabavka, registri Svijeta, UN, Statistika, Hronika, ulaz i tutorijal. Testna provjera radi na Node.js 20 kao i na CI-ju. Dodatne provjere pogođenog modula i njihove ishode zabilježi na tiketu.

| Opseg | Šta uporediti | Dokaz na tiketu |
| --- | --- | --- |
| Svaki izmijenjeni ekran | Popunjeno, prazno i greška gdje su primjenjivi. Uključi dugo ime, otvoren i završen predmet te samu radnju ili razlog zašto je nedostupna. | Isti ulaz i podaci, radnja i rezultat prije/poslije. Priloži par snimaka glavne radnje i ciljana odstupanja. Za ostale slučajeve zabilježi rezultat testa ili korake i ishod. |
| Obje palete na 1920 × 1080, preko cijelog ekrana i zoom 100% | Radna površina ispunjava ekran. Glavna radnja je u prvom prikazu, a stranica nema vodoravno pomjeranje. Provjeri odabir, čitljivost, Tab, Enter, Esc i povratak fokusa. | Paleta, izmjerena širina prikaza i stranice, radnja i odredište fokusa. Lokalni skrol tabele ili karte je dozvoljen. |
| Zajednički ulaz ili navigacija | Samostalna, obična Mrežna i postojeća GM partija. Za navigaciju prođi stare URL-ove, prečice, ulaz iz povezanih ekrana i povratak na aktivni izbor. | Po jedan red rezultata za svaki režim i svaki pogođeni ulaz, s očekivanim i stvarnim URL-om. |
| Ulaz ili stanje veze | Otvori partiju s drugog LAN uređaja, provjeri lokalne resurse, prekini vezu klijenta i obnovi je. Provjeri stanje veze, isti potez i isto igračko mjesto. | Zapiši uređaj, ishod učitavanja, ponašanje pri prekidu i stanje po oporavku. |

Zabilježi `prošlo`, `potrebna ispravka`, `nije primjenjivo` s razlogom ili `nije provjereno` za svaki red. Ponovi pogođene provjere kad se kandidat promijeni. Uz objavu zabilježi otvorene nalaze i neizvršene provjere.

## Mjerenje prvih zadataka

Polazna verzija je tag `v2.0.0`. Ponovi svaki zadatak na kandidatu s istim podacima, ulogom, ciljem i početnim mjestom. Probu prvo zabilježi na 2.0.0, pa odredi cilj poređenja za tu cjelinu. Sačuvaj sirova mjerenja, a za više pokušaja prikaži medijanu vremena i broj uspješnih povrataka od ukupnog broja pokušaja. Ako polazna verzija nije dostupna ili zadatak na njoj nema ekvivalent, zabilježi konkretan razlog i ostavi cilj bez ocjene do uporedivog mjerenja.

| Zadatak | Početak | Prva ispravna radnja i kraj probe |
| --- | --- | --- |
| Otvori ponudu i vrati se | Kartica polazne države, poznata aktivna ponuda i odabrana druga država | Otvori tačnu ponudu i pokaži uslove. Vrati se na istu državu i prethodni izbor. |
| Objasni manjak | Ista država i potez s unaprijed poznatom kasom u minusu | Pronađi tačan iznos, kasu i stavku koja objašnjava manjak. Vrati se na početni pregled obračuna. |
| Sačuvaj mandat i pronađi izvještaj | Ovlašćena uloga i poznata smjernica Odbrane na kopiji partije | Sačuvaj zadatu izmjenu mandata i potvrdi da je zabilježena. Otvori pripadajući izvještaj i identifikuj izmjenu. |

Pokreni mjerač kada učesnik dobije zadatak i početni prikaz je spreman. Zaustavi mjerenje vremena pri prvoj ispravnoj radnji, a probu nastavi do navedenog kraja. Svako otvaranje nepovezanog odredišta računaj kao jedno pogrešno otvaranje. Ako učesnik odustane ili ne završi zadatak, zabilježi vrijeme i ishod kao neuspjeh. Kod povratka zapiši odakle je krenuo i šta je vraćeno, odnosno šta je pronašao u izvještaju.

| Zadatak i pokušaj | Verzija / commit | Partija, potez i uloga | Sekunde do ispravne radnje | Pogrešna otvaranja | Povratak ili završetak | Dokaz |
| --- | --- | --- | ---: | ---: | --- | --- |
| — | `v2.0.0` ili kandidat | — | — | — | — | — |

## Povratak prikaza

- **Razvojna proba.** U postojećoj partiji otvori ciljni URL. Zabilježi izabranu državu ili predmet i podatke koje prikaz čita. Na `/dev/ui` prebaci samo taj modul na **Postojeći prikaz**, pa ponovo otvori isti URL. Provjeri partiju, izbor, podatke i glavnu radnju. Ponovi sa **Komandni sto**. Ovaj prekidač važi lokalno za pregledač.
- **Povratak u izdanju.** Pripremi izdanje sa isključenim samo pogođenim modulom. Za Odnose ukloni `relations` iz `UI_MODULES` u [uiModules.js](../../frontend/src/utils/uiModules.js). Time se koristi postojeći prikaz čak i ako je u pregledaču sačuvan izbor Komandnog stola. Ostavlja se ista ruta i pozivi API-ja. Na kandidatu za povratak otvori istu testnu partiju sa sačuvanim izborom novog prikaza i ponovi provjere ulaza i glavne radnje. Zabilježi commit i tag izdanja za povratak.
- **Podaci.** Povratak prikaza ne uključuje zamjenu aktivne baze starom kopijom. Ako je izdanje mijenjalo format podataka, izdanje za povratak prvo provjeri nad kopijom partije u trenutnom formatu. Stariju verziju aplikacije smatraj upotrebljivom za povratak tek nakon provjere kompatibilnosti nad tom kopijom.

## Prva cjelina · Odnosi

- Obim demonstracije iz #625 je tab **Odnosi** na kartici države, pripadajuća gornja traka i portali dok je modul aktivan. Ekonomija, Odbrana i ostali moduli imaju zasebne tikete iz #623.
- Razvojni povratak je provjeren na partiji 257, kartici države 1217 i izabranoj državi 1216, na adresi `/simulations/257/states/1217?tab=relations&with=1216`. Oba prikaza zadržala su isti URL, izabranu državu i isti spisak od 15 država. Poređenje radnji i podataka u `uiModulesUi.test.js` pokriva vlasnika i prikaz samo za čitanje. Rezultati su u [PR-u #682](https://github.com/bagi002/ARMISKOP/pull/682).
- Ta provjera je demonstracija povratka prikaza. Zapis o vidljivom izdanju, vremenu na 2.0.0, ponovljenim probama kandidata i njihovom ishodu pripada tiketu cjeline.

## Zapis za GitHub tiket

```markdown
### Opseg i odgovornost

- Izvršilac, pregledač, verzija i commit kandidata
- Izdanje ili tag, obuhvaćeni moduli i rute, povezani stari ulazi
- Partija, potez, država, uloga i početni URL

### Dokazi

- Prije i poslije glavne radnje, popunjeno, prazno i greška
- Prvi prikaz u obje palete, tastatura, povratak i stari URL-ovi
- SP, obični MP i postojeći GM za zajedničke ulaze
- Drugi LAN uređaj, prekid i oporavak veze gdje je primjenjivo
- Komanda, rezultati testova, mjerenja 2.0.0 i kandidata
- Povratak modula na istoj partiji i provjera kandidata za povratak

### Ishod provjere

- Pregledač, pregledani commit i datum
- Provjereni opseg ili konkretna ispravka i provjera za ponavljanje
```
