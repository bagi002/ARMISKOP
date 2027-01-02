# Ekonomija: analiza i plan refaktorisanja

Tiket: [#1161](https://github.com/bagi002/ARMISKOP/issues/1161). Verzija koda: 2.30.2. Scenario mjerenja: Balkanika 1945 (`balkan-1950`).
Čitljivija verzija sa grafikonima i računicom koju možeš sam pomjerati: <https://bagi002.github.io/ARMISKOP/ekonomija/>.

Ovo je analiza i plan. Kod igre, zahtjevi i dijagrami ovim tiketom nisu mijenjani.

## 1. Ukratko

**U kodu postoji greška koja SFRJ oduzima skoro polovinu svega što zaradi.** Savezni ministar podigne fabriku, grad ili univerzitet, a republički ga u istom potezu vrati na staro stanje, jer piše preko zastarjelog broja. U tri izmjerene partije tako nestane 112–122 mil. EUR od oko 247 mil. EUR prihoda. Sa ispravkom je prihod SFRJ 1967. 52 % veći.

**Ekonomija ima jedan recept za sve.** Gradi fabrike dok svi ne rade, poslije toga sve daj univerzitetima. Kad radnika ponestane, rast stane: sa +77 % u prvih pet godina na +7 % u posljednjih.

**Države ne rastu, nego otimaju jedna od druge.** Broj rođenih je zajednički za cijeli svijet. Zato ispravka greške SFRJ donese prihod, a susjedi izgube gotovo isto toliko: zbir svih šest država ostane isti.

**Mir, trgovina i znanje ne vrijede ništa trajno.** Trgovinski sporazum ne donosi nijedan EUR, a znanje nestaje kad inženjer ode u penziju.

**Šta se predlaže.** Pet pravila koja su isprobana: narod raste iz svoje države, selo umjesto nezaposlenih, infrastruktura pomaže fabrikama, tehnologija ostaje, trgovina donosi prihod objema stranama. Nijedno nema propisan udio ni gornju granicu.

**Da li to radi.** Isprobano na istim partijama u izdvojenoj kopiji:

| 1967. | Danas | Samo ispravka | Svi prijedlozi | Stvarno |
|---|---|---|---|---|
| Godišnji prihod svih šest država | 64,4 mil. | 63,8 mil. | 128,9 mil. | |
| Godišnji prihod SFRJ | 12,4 mil. | 18,9 mil. | 30,9 mil. | |
| Stanovništvo SFRJ od 1952. | −10 % | +20 % | +18 % | +16 % |
| Rast po stanovniku od 1952, prosjek država | +38 % | +32 % | +98 % | +107 % |
| Zbir vojnih poena | 123.800 | 120.900 | 134.600 | |

Vojska poraste oko 9 %, a prihod 100 %, i redoslijed vojski ostaje sličan. Ali proba nije gotovo rješenje: AI ministri ne znaju za nova pravila i previše daju univerzitetima, a Albanija i dalje zaostaje. Nalazi su u poglavlju 9.3.

## 2. Kako je mjereno

- **Danas:** tri cijele partije od po 100 poteza (1945–1970) u kojima AI vodi sve države, sadašnjim kodom.
- **Proba:** iste partije u kopiji igre izvan projekta. Svaki prijedlog ima svoj prekidač, pa se može uključiti sam ili sa ostalima. Partija je ponovljiva: kopija sa isključenim prekidačima daje potpuno iste brojeve kao sadašnji kod.
- **Stvarnost:** stanovništvo i BDP po stanovniku iz skupa podataka Gapminder za 1952. i 1967. Za Jugoslaviju je sabrano pet republika, jer Makedonije u tom skupu nema.
- Sve je proračun bez servera. Aplikacija nije pokretana.

„BDP“ u igri je ono što država uplati u kasu u jednom potezu. Kad piše godišnji, to je zbir četiri poteza. Ograničenja mjerenja su u poglavlju 12.

## 3. Kako novac danas teče

| Dio prihoda svih država | 1945–50 | 1951–56 | 1957–62 | 1963–69 |
|---|---|---|---|---|
| Profit fabrika | 22 % | 40 % | 49 % | 56 % |
| Porez gradova | 52 % | 44 % | 38 % | 34 % |
| Teritorija | 26 % | 15 % | 13 % | 11 % |
| Trgovina, krediti i pomoć zajedno | oko 0,1 % | oko 0,1 % | oko 0,1 % | oko 0,1 % |
| **Ukupno, mil. EUR** | **154,8** | **257,0** | **316,7** | **423,1** |

| Dio rashoda svih država | 1945–50 | 1951–56 | 1957–62 | 1963–69 |
|---|---|---|---|---|
| Ulaganje u univerzitete | 6,5 % | 36,3 % | 47,6 % | 52,3 % |
| Održavanje univerziteta | 1,3 % | 4,1 % | 8,6 % | 10,8 % |
| Fabrike | 60,2 % | 26,9 % | 17,8 % | 8,2 % |
| Infrastruktura | 19,6 % | 21,0 % | 14,0 % | 15,2 % |
| Nabavka oružja | 8,6 % | 5,1 % | 4,4 % | 4,7 % |
| Održavanje vojske | 2,0 % | 3,9 % | 5,1 % | 6,2 % |

Prihod ima tri izvora i svi su upisani kao fiksni iznosi:

| Izvor | Pravilo | Mjesto u kodu |
|---|---|---|
| Teritorija | 2 EUR po km², isto 1945. i 1970. | `backend/src/services/territoryIncomePolicy.js:1` |
| Porez | 2 EUR po zaposlenom, 1 EUR po nezaposlenom | `shared/economy/employmentPolicy.js:3` |
| Fabrika | 1,2 × nivo^0,25 EUR po radniku, sav profit ide državi | `shared/economy/factoryPolicy.js` |

**Posljedica.** Jedini način da prihod raste jeste da neko dobije posao u fabrici ili da fabrika digne nivo. Kad svi rade, prihod stane. Zato rast po pet godina ide ovako: **+77 %, +39 %, +19 %, +18 %, +7 %**.

## 4. Greška: savezna ulaganja se brišu

Ovo nije pitanje balansa nego greška u kodu. Najviše pogađa SFRJ, jer je ona jedina konfederacija u scenariju.

**Šta se dešava.** Svi ministri industrije rade redom u istom potezu. Stanje fabrika se za sve njih učita **jednom, prije prvog** (`backend/src/services/government/ministerTurnService.js:38`). Ministar zatim upisuje cijeli novi iznos poena, a ne samo dodatak (`backend/src/services/government/ministerTurnExecutors.js:30–33`). Kad savezni ministar podigne fabriku, a poslije njega republički doda jedan poen, republički upiše svoj broj preko starog stanja i savezno ulaganje nestane. Novac je potrošen.

Jedna ista fabrika u partiji 1:

| Potez | Ko ulaže | Plaćeno | Poeni prije | Poeni poslije |
|---|---|---|---|---|
| 13 | savezni ministar | 61.800 EUR | 104 | 310 |
| 13 | republika | 600 EUR | **102** | **104** |
| 14 | savezni ministar | 61.800 EUR | 103 | 309 |
| 14 | republika | 300 EUR | **102** | **103** |
| 15 | savezni ministar | 61.800 EUR | 104 | 310 |
| 15 | republika | 600 EUR | **102** | **104** |

**Fabrike.** Svako ulaganje je zabilježeno u bazi, pa je gubitak tačno izmjeren:

| Partija | Uloženo u fabrike | Kupljeno poena | Poništeno | Izgubljen novac | Dio ukupnog prihoda SFRJ |
|---|---|---|---|---|---|
| 1 | 100,7 mil. EUR | 353.000 | 234.100 (66 %) | oko 67 mil. EUR | 27 % |
| 2 | 100,9 mil. EUR | 343.100 | 216.400 (63 %) | oko 64 mil. EUR | 26 % |
| 3 | 99,2 mil. EUR | 339.600 | 218.700 (64 %) | oko 64 mil. EUR | 26 % |

**Infrastruktura i univerziteti.** Isti obrazac upisa postoji i za njih (`ministerTurnExecutors.js:46–53` i `:59–74`), ali se ulaganja ne bilježe po gradu. Zato je poređeno koliko je država platila i koliko bi koštalo ono što stvarno ima. Kod svih drugih država te dvije brojke se slažu, kad se uračuna redovno propadanje. Kod SFRJ ne:

| SFRJ, prosjek tri partije | Plaćeno | Ostalo | Nestalo |
|---|---|---|---|
| Fabrike (izmjereno) | 100 mil. EUR | 35 | **65** |
| Infrastruktura (procjena) | 55 mil. EUR | 31 | **24** |
| Univerziteti (procjena) | 37 mil. EUR | 10 | **27** |

Zajedno je to **112–122 mil. EUR po partiji, odnosno 45–49 % svega što SFRJ zaradi za 25 godina.** Zato joj broj fabrika stoji, nezaposlenost ostaje oko 40 % do kraja pedesetih, a susjedi su za to vrijeme već zaposlili sve. U ispravljenoj partiji plaćeno i dobijeno se i kod SFRJ poklapa kao kod ostalih.

Ručno ulaganje igrača nije pogođeno, jer ono čita svježe stanje. Pogođen je ministar sa uključenim mandatom.

**Ispravka.** Stanje se učita ponovo za svakog ministra, pa drugi vidi šta je prvi uradio i ne plaća isto dvaput. U probi je to jedan red koda. Pravila se ne mijenjaju.

## 5. Nalazi po oblastima

### 5.1 Fabrike i radnici

- Fabrika se isplati za **16–18 poteza na svakom nivou od 1 do 10**, dok u gradu ima nezaposlenih. Nije važno gdje se gradi i da li je velika ili mala.
- Kad svi u gradu rade, viši nivo **ne vraća ništa**. Veća zarada po radniku je manja od skupljeg održavanja: fabrika nivoa 5 gubi oko 1.500 EUR po potezu, a nivoa 10 oko 2.700 EUR.
- Zato ministar industrije staje čim nezaposlenost padne (`shared/government/industryMinisterPlanner.js`), a novac odlazi u univerzitete.
- Cijena nove fabrike raste 50 % za svaku postojeću **u istom gradu**. Država sa mnogo malih gradova zato gradi mnogo jeftinih fabrika nivoa 1–3. SFRJ na kraju ima 128 gradova i 158–185 fabrika prosječnog nivoa 3, a Rumunija 28 gradova i 37–43 fabrike nivoa 8–9.
- Ljudi bez posla u fabrici vode se kao nezaposleni: 1945. ih je 92 % u svakoj državi. U stvarnosti je većina tih ljudi radila na selu. U Jugoslaviji je od poljoprivrede živjelo [oko 61 % ljudi 1953, a 38 % 1971](https://src-h.slav.hokudai.ac.jp/publictn/acta/16/caslav/caslav-H.html).

### 5.2 Stanovništvo

- Broj rođenih se računa **za cijeli svijet odjednom**: umrli + 0,1 % (`shared/economy/populationPolicy.js:12`). Zatim se dijeli gradovima prema kvadratu infrastrukture i zaposlenosti.
- Zato država može da raste samo na tuđi račun. Ako SFRJ 1951. podigne infrastrukturu za 10 poena u svim gradovima (1,46 mil. EUR), poslije 40 poteza ima **22.662 stanovnika više, a ostale države zajedno tačno 22.662 manje**.
- SFRJ je u partijama od 1952. do 1967. izgubila **oko 10 %** stanovnika. Stvarna Jugoslavija je u istom razdoblju porasla oko 16 %.
- Prihod po stanovniku, rat i životni standard ne utiču na rađanje. Smrtnost je ista u najbogatijoj i najsiromašnijoj državi (0,6 % po potezu).
- Selidbe se brzo gase: 4 na 1000 ljudi po potezu do 1950, a 0,6 poslije 1960, jer zavise samo od razlike u nezaposlenosti. Kad svi imaju posao, niko se ne seli u bogatiju državu.

### 5.3 Obrazovanje

- Inženjeri fabrici dižu zaradu najviše za 60 % i štede najviše 40 % radnika, a svaki sljedeći donosi sve manje (`shared/education/engineerSkillPolicy.js`). Veličina fabrike nije važna, pa inženjer u fabrici nivoa 10 vrijedi oko 13 puta više nego u fabrici nivoa 3.
- Kad se učinak popuni, novac i dalje ide u univerzitete. U 1969. svaki novi EUR uložen u obrazovanje vrati najviše 0,07 EUR (mjereno u analizi vlade, #1159), a na njih odlazi više od 60 % svih rashoda.
- Znanje **ne ostaje**. Kad inženjer ode u penziju, njegov učinak nestaje. Država koja je 20 godina školovala ljude nema trajno bolju tehnologiju.
- Znanje se ne širi. Albanija sa jednim univerzitetom nema načina da nešto nauči od razvijenijeg susjeda.

| Cijela partija, prosjek tri | Školovano inženjera | Otišlo u drugu državu |
|---|---|---|
| Rumunija | 2.561 | 0 |
| Grčka | 1.227 | 0 |
| Bugarska | 1.222 | 0 |
| Mađarska | 972 | 0 |
| SFRJ | 399 | 0 |
| Albanija | 93 | 2 |

Odliv mozgova postoji u pravilima, ali se u 25 godina gotovo ne dešava.

### 5.4 Infrastruktura

- Služi samo za privlačenje rođenih. Ne utiče na fabrike, trgovinu, vojsku ni snabdijevanje.
- Računica za SFRJ: 10 poena se vrati za oko 34 poteza ako svaki novi stanovnik nađe posao, a za oko 75 poteza pri sadašnjoj nezaposlenosti.
- Kod ima propisanu granicu 150 (`shared/government/infrastructureCeilingPolicy.js`), upravo zato što je takmičenje u rađanju bez nje rasipanje novca. To je flaster na pravilu iz 5.2.

### 5.5 Trgovina, pomoć i krediti

- U svakoj partiji je sklopljeno 75–79 trgovinskih sporazuma između devet parova država. Njihova ekonomska vrijednost je **nula**: sporazum daje samo 5 % popusta kad jedna država drugoj prodaje oružje (`shared/diplomacy/treatyPolicy.js:33`), plus bolji odnos.
- Transferi među državama su oko 1,2 mil. EUR po partiji, od ukupno oko 1.155 mil. EUR prihoda.
- Posljedica je šira od ekonomije: **mir nema cijenu**. Država koja prekine odnose ili uđe u rat ne gubi nikakav prihod, pa ni AI ni igrač nemaju ekonomski razlog da čuvaju susjeda.

### 5.6 Vojska i proizvođači oružja

- Za vojsku se po partiji potroši 122–143 mil. EUR, odnosno 10–13 % prihoda. Od toga 52–67 mil. ode kompanijama za oružje.
- Kompanije nemaju državu, radnike ni fabriku na mapi. Oko 76 % novca koji dobiju pretvori se u trošak proizvodnje i nestane iz svijeta. Nijedna država od proizvodnje oružja nema posao ni porez.
- Stvarna Jugoslavija je na odbranu davala [oko 22 % nacionalnog dohotka 1952, a ispod 6 % do 1968](https://apps.dtic.mil/sti/pdfs/AD0742397.pdf). U igri je udio vojske 1969. isti kao 1945. (oko 11 % rashoda), jer ga država ne mjeri prema opasnosti. To rješava plan vlade (#1159).

### 5.7 Rat

- Okupirani grad daje 30 % prihoda (`shared/economy/occupationPolicy.js:1`), ljudi bježe, a vojnici nestaju iz stanovništva.
- Fabrike, univerziteti i infrastruktura nikad ne stradaju. Poslije rata grad radi kao da ga nije ni bilo.
- U tri partije nije bilo nijednog rata, pa su ovi nalazi iz koda, a ne iz mjerenja.

### 5.8 Velike, male i konfederacija

- Svaka država kreće sa 3 stanovnika po km² i istim prihodom po stanovniku (oko 7 EUR godišnje). Razlike prave samo greška iz poglavlja 4, broj gradova i sreća u rasporedu fabrika.
- **Krajem 1956. SFRJ ima 41 % nezaposlenih, a svi ostali 3–5 %.** U partiji 1 broj fabrika joj je od 1947. do 1959. tačno isti: 127. Savezni ministar sve to vrijeme ulaže oko 1,4 mil. EUR po potezu u iste fabrike, a one ne rastu (poglavlje 4).
- Republike daju saveznoj državi 84–99 % svega što potroše, pa same gotovo ništa ne grade.
- Albanija dostigne puno zaposlenje do kraja 1956. i poslije toga raste oko 1 % godišnje. Ima jedan univerzitet i nijedan izvor rasta osim njega.

### 5.9 Kasa i dugovi

- Budžet smije u minus bez kamate. To je ranija odluka vlasnika i ovdje se ne mijenja.
- „BDP“ je isto što i prihod države, jer privatnog dijela ekonomije nema. Zato procenti „vojska od BDP-a“ zvuče ogromno: to je procenat državne kase, a ne svega što narod napravi.

## 6. Igra i stvarnost, 1952–1967.

Igra ne mora da kopira istoriju. Poređenje služi da se vidi gdje pravilo daje pogrešan red veličine ili pogrešan smjer.

| Država | Stanovništvo: igra | stvarno | BDP po stanovniku: igra | stvarno | Ukupan BDP: igra | stvarno |
|---|---|---|---|---|---|---|
| SFRJ | −10 % | +16 % | +52 % | +120 % | +37 % | +154 % |
| Bugarska | +17 % | +14 % | +25 % | +128 % | +45 % | +160 % |
| Grčka | +19 % | +13 % | +29 % | +141 % | +54 % | +172 % |
| Albanija | +8 % | +55 % | +24 % | +72 % | +35 % | +162 % |
| Rumunija | +6 % | +16 % | +69 % | +106 % | +79 % | +139 % |
| Mađarska | +12 % | +8 % | +30 % | +77 % | +47 % | +91 % |

- **Rast je prespor**, i to najviše kasnije. Stvarni BDP po stanovniku se u 15 godina uglavnom više nego udvostručio. U igri je porastao za četvrtinu do polovine, a samo u Rumuniji više.
- **Stanovništvo ide u pogrešnom smjeru.** SFRJ, na početku najmnogoljudnija, smanjuje se, a stvarna je rasla kao i ostale. Albanija je stvarno rasla najbrže od svih, a u igri raste sporije od Grčke.
- **Nema sustizanja.** U stvarnosti su Bugarska, Grčka, Rumunija i Jugoslavija po stanovniku rasle brže od bogatije Mađarske. U igri najbrže raste Rumunija, koja je već najbogatija, jer prva napuni univerzitete.
- Stvarni podaci su procjene. Za Jugoslaviju je sabrano pet republika, bez Makedonije.

## 7. Koje odluke igrač stvarno ima

| Odluka | Izgleda kao izbor | Šta stvarno jeste |
|---|---|---|
| Koja fabrika | velika ili mnogo malih, koji grad | svejedno: sve se vraćaju za 16–18 poteza dok ima nezaposlenih |
| Fabrika ili univerzitet | dva puta razvoja | redoslijed je zadat: fabrike do pune zaposlenosti, poslije toga univerziteti |
| Koliko obrazovanja | dugoročno ulaganje | vrijedi dok se učinak ne popuni, a onda je novac bačen |
| Infrastruktura | razvoj grada | takmičenje za iste bebe, dobitnik uzima od susjeda |
| Trgovinski sporazum | partner i interes | potpiši sve, ne košta ništa i ne donosi ništa |
| Rat ili mir | cijena rata | rat košta vojsku, ali ne i trgovinu, fabrike ili puteve |

Ispravan recept je isti za svaku državu i svaku partiju. To je glavna slabost ekonomije kao igre: **nije preteška ni prelaka, nego nema razloga da dvije države igraju različito.**

## 8. Prijedlozi

Nijedan prijedlog nema propisan udio ni granicu. Svaki je pravilo po kojem rezultat slijedi iz stanja države. Brojevi u formulama su početne vrijednosti iz probe i mijenjaju se na jednom mjestu.

### P0. Ispravka saveznih ulaganja

Opisana u poglavlju 4. Sve ostalo se mjeri tek sa njom.

### P1. Narod raste iz svoje države

- **Pravilo.** Rođeni zavise od sopstvenog stanovništva i toga koliko ljudi živi na selu. Umrli zavise od infrastrukture, koja ovdje znači zdravstvo, vodu i puteve. Zajednička svjetska kasa rođenih se ukida.
- **U probi.** Rođeni = stanovnici × (0,65 % + 0,15 % × udio sela). Umrli = stanovnici × 0,9 % ÷ (1 + infrastruktura ÷ 100).
- **Igrač odlučuje.** Da li gradi život kod kuće ili pušta ljude da odlaze. Ulaganje koristi njemu, a ne šteti susjedu.
- **Igrač vidi.** Jednu rečenicu uz stanovništvo: „+0,3 % po potezu: zdravlje diže, grad spušta rađanje“.
- **U punoj izvedbi još.** Selidba prema višem prihodu po stanovniku, a ne samo prema poslu. Time odliv ljudi i inženjera postaje stvaran.
- **Posljedica za kod.** Granica infrastrukture 150 više nije potrebna jer nestaje razlog zbog kojeg je uvedena.

### P2. Selo umjesto nezaposlenih

- **Pravilo.** Ko ne radi u fabrici, radi na zemlji. Zemlja donosi sve manje što je više ljudi na njoj, pa višak ljudi sa sela vrijedi više u fabrici.
- **U probi.** Prihod sela = 5 EUR × km² × (seljaci ÷ 3 po km²)^0,4. To zamjenjuje i 2 EUR po km² i porez nezaposlenih, a zbir na početku partije je gotovo isti kao danas.
- **Igrač odlučuje.** Koliko brzo prazni selo. Država sa mnogo zemlje i malo ljudi živi drugačije od guste države.
- **Igrač vidi.** „Selo 41 %, fabrike 56 %, bez posla 3 %“ umjesto „nezaposlenost 92 %“. Nezaposleni su samo oni koji su izgubili posao u fabrici.
- **U punoj izvedbi još.** Ljudi idu u fabriku samo dok tamo zarađuju više nego na zemlji, pa se selo nikad potpuno ne isprazni.

### P3. Infrastruktura pomaže fabrikama

- **Pravilo.** Fabrika u gradu sa boljim putevima i strujom daje više. Svaki sljedeći poen daje manje od prethodnog.
- **U probi.** Množilac zarade = (infrastruktura ÷ 60)^0,25: na 30 je 0,84, na 60 je 1, na 150 je 1,26.
- **Igrač odlučuje.** Nova fabrika ili bolji grad za postojeće. To je prvi stvarni izbor između te dvije kase.
- **Veza.** Slaže se sa prijedlogom iz #1079 da infrastruktura služi i snabdijevanju vojske.

### P4. Tehnologija koja ostaje

- **Pravilo.** Država ima nivo tehnologije koji množi zaradu fabrika i sela. Raste od sopstvenih inženjera i od trgovine sa naprednijom državom. Ne pada kad inženjer ode u penziju i nema gornju granicu, ali je svaki sljedeći korak teži.
- **U probi.** Po potezu raste za 0,01 × √(nivoi inženjera na 1000 ljudi ÷ 10) ÷ tehnologija, plus 2 % razlike do najnaprednijeg trgovinskog partnera. Ko nema nijednog inženjera ne može ništa preuzeti.
- **Igrač odlučuje.** Sopstvena nauka ili oslonac na partnera. Mala država dobija put koji danas nema.
- **Igrač vidi.** Jedan broj uz državu: „Tehnologija 1,42; Rumunija 1,67“, i od čega je porasla.
- Postojeći učinak inženjera u fabrici ostaje kakav jeste.
- Kompanije za oružje već imaju svoju tehnologiju izrade. Zato se ova u prikazu zove „tehnologija države“.

### P5. Trgovina donosi prihod objema stranama

- **Pravilo.** Svaki trgovinski sporazum donosi prihod prema veličini obje ekonomije i odnosu dvije države. Manja država dobija srazmjerno više. Sporazum, a time i prihod, prestaje ratom, sankcijama ili raskidom.
- **U probi.** Svaka strana dobija 2 % × (2ab ÷ (a + b)) × (1 + odnos ÷ 100), gdje su a i b prihodi dvije države.
- **Igrač odlučuje.** Koga čuva kao partnera i koliko ga košta da ga izgubi.
- **Igrač vidi.** Red „Trgovina“ u prihodu, po partneru, i iznos koji nestaje ako objavi rat.
- **Veza.** #1079 predlaže 5 % profita fabrika manje države za obje strane. Ovdje je osnovica cijeli prihod, a rezultat zavisi i od odnosa. Treba izabrati jedno pravilo, a ne uvesti oba.

### P6. Rat ostavlja trag, a oružje negdje nastaje

- Borba u gradu i okupacija spuštaju poene fabrika i infrastrukture, srazmjerno jačini borbi. Obnova je odluka igrača.
- Kompanije proizvode u fabrikama država: dio cijene ugovora postaje posao i prihod grada u kojem se proizvodi. Država bez industrije kupuje u inostranstvu, a država sa njom dio novca zadržava.
- **Nije isprobano.** U mjerenim partijama nema ratova, a drugi dio dira ranije odluke o kompanijama (`Docs/analysis/reforma_nabavke_i_proizvodjaci.md`: kompanije su samostalne i nisu državne). Traži odluku vlasnika.

### P7. Različit početak

Države danas počinju jednake. U Gapminderu je 1952. BDP po stanovniku bio od 1.601 (Albanija) do 5.264 (Mađarska), a Jugoslavija je imala oko 3.030.

- Scenario dobija početne fabrike, infrastrukturu i tehnologiju po državi. To su podaci scenarija, a ne novo pravilo.
- Mapa bez tih podataka radi kao danas.
- **Nije isprobano.** Dira samo nove partije.

### P8. Prihod države i životni standard

- Danas država uzme sve što narod napravi. Prijedlog je da se razdvoji **proizvodnja** (BDP) od **prihoda države**, a igrač bira koliki dio uzima.
- Veći dio znači više novca za fabrike i vojsku sada, a niži standard: sporiji rast naroda, više odlazaka i slabiju podršku.
- To je najveća moguća dobit za igru, jer daje stalnu odluku bez tačnog odgovora. Istovremeno je i najveći zahvat, jer mijenja sve cijene.
- **Nije isprobano.** Ima smisla tek poslije P1–P5 i nove vlade.

## 9. Proba

Tri kolone: **danas** (sadašnji kod), **ispravka** (samo P0) i **sve** (P0–P5 zajedno). Iste tri partije, prosjek. Prihod je godišnji, u milionima EUR.

### 9.1 Sve zajedno

| Država | Prihod 1967: danas | ispravka | sve | Vojska: danas | ispravka | sve |
|---|---|---|---|---|---|---|
| SFRJ | 12,4 | 18,9 | 30,9 | 32.300 | 31.800 | 35.200 |
| Bugarska | 9,0 | 7,8 | 16,8 | 15.800 | 15.500 | 16.800 |
| Grčka | 9,6 | 8,1 | 15,9 | 15.100 | 15.400 | 17.700 |
| Albanija | 1,6 | 1,3 | 2,3 | 16.900 | 15.400 | 17.300 |
| Rumunija | 23,9 | 20,8 | 47,9 | 26.000 | 25.200 | 27.300 |
| Mađarska | 7,9 | 6,9 | 15,1 | 17.800 | 17.700 | 20.300 |

| Država | Stanovništvo 1952–67: danas | ispravka | sve | stvarno | Po stanovniku: danas | ispravka | sve | stvarno |
|---|---|---|---|---|---|---|---|---|
| SFRJ | −10 % | +20 % | +18 % | +16 % | +52 % | +11 % | +77 % | +120 % |
| Bugarska | +17 % | +1 % | +18 % | +14 % | +25 % | +28 % | +96 % | +128 % |
| Grčka | +19 % | +2 % | +18 % | +13 % | +29 % | +29 % | +98 % | +141 % |
| Albanija | +8 % | −7 % | +10 % | +55 % | +24 % | +25 % | +39 % | +72 % |
| Rumunija | +6 % | −6 % | +18 % | +16 % | +69 % | +67 % | +158 % | +106 % |
| Mađarska | +12 % | −1 % | +17 % | +8 % | +30 % | +31 % | +120 % | +77 % |

**Šta se promijenilo:**

- **Sama ispravka samo premjesti novac.** SFRJ dobije 52 %, a svih pet susjeda izgubi 12–16 %, jer se bore za isti broj rođenih. Zbir ostane isti. SFRJ sa njom naraste uglavnom do 1953, pa od 1952. do 1967. po stanovniku dobije samo 11 %.
- **Sa svim prijedlozima zbir prihoda je dvaput veći**, i nijedna država ne gubi.
- **Stanovništvo raste svuda**, a ne na račun druge države. SFRJ ide sa −10 % na +18 %, a stvarna je imala +16 %.
- **Rast se sporije gasi.** Zbir prihoda po razdobljima 1945–49, 1949–54, 1954–59, 1959–64. i 1964–67. danas raste +77, +39, +19, +18 i +6 %. Sa prijedlozima raste +107, +58, +37, +39 i +16 %.
- **Redoslijed vojski ostaje sličan.** SFRJ i Rumunija su i dalje na vrhu, a pojedine države imaju 2–17 % više poena. Dodatni novac uglavnom ide u razvoj: vojska uzima oko 7 % rashoda u posljednjih pet godina, a danas oko 11 %.

### 9.2 Svaki prijedlog sam

Prihod 1967. u odnosu na partiju u kojoj je popravljena samo greška. Partija 1, po jedno igranje.

| Prijedlog | SFRJ | Bugarska | Grčka | Albanija | Rumunija | Mađarska |
|---|---|---|---|---|---|---|
| P1 sopstveno stanovništvo | +5 % | +21 % | +28 % | +21 % | +39 % | +40 % |
| P2 selo | −3 % | −10 % | −4 % | −3 % | −7 % | +1 % |
| P3 infrastruktura i fabrike | +20 % | +25 % | +22 % | +18 % | +13 % | +32 % |
| P4 tehnologija | +17 % | +23 % | +30 % | +10 % | +22 % | +32 % |
| P5 trgovina | +9 % | +10 % | +8 % | +16 % | +3 % | +16 % |
| sve zajedno | +65 % | +110 % | +96 % | +73 % | +122 % | +119 % |

- **P3 (infrastruktura) i P4 (tehnologija)** dižu sve države, a najviše Mađarsku.
- **P5 (trgovina)** najviše vrijedi manjima: Albanija i Mađarska dobiju +16 %, a Rumunija +3 %.
- **P1 (stanovništvo)** najviše pomaže onima koji danas gube rođene u korist SFRJ.
- **P2 (selo)** sam spušta prihod razvijene države, jer su joj sela prazna, a danas ipak dobija 2 EUR po km². Zato u planu ide poslije infrastrukture i trgovine.
- Zajedno daju više nego pojedinačno, jer se množe: više ljudi radi u boljim gradovima sa boljom tehnologijom.

### 9.3 Šta proba još ne rješava

- **Univerziteti uzimaju oko 80 % rashoda** od 1963. do 1967. (danas 61–64 %). Ministar obrazovanja ne zna za novu tehnologiju, pa ulaže i kad mu se ne vraća. To rješava nova računica ministra, korak 7 i plan vlade (#1159).
- **Albanija i dalje zaostaje.** Po stanovniku raste 39 %, a stvarna je 72 %. Razlika između najbogatije i najsiromašnije države raste sa 1,9 na 2,2 puta. Tome treba različit početak (P7) i jače učenje od partnera.
- **Rumunija i Mađarska rastu brže od stvarnih**: +158 % i +120 % po stanovniku, a stvarno je bilo +106 % i +77 %. Brojevi u formulama još nisu konačni.
- **Ministar infrastrukture i dalje staje na 150**, pa proba ne pokazuje šta bi bilo bez te granice.
- **Selo se u probi potpuno isprazni.** Puna izvedba mora pustiti ljude da ostanu na zemlji dok im je to bolje.
- **Nije bilo ratova**, pa prekid trgovine i ratna šteta nisu izmjereni.

## 10. Plan

Svaki korak je zaseban tiket i zaseban PR, i igra poslije svakog radi. Fajlovi ostaju ispod 200 linija.

| Korak | Šta | Glavna mjesta | Rizik | Zavisi od |
|---|---|---|---|---|
| **1. Ispravka saveznih ulaganja** (P0) | svaki ministar vidi svježe stanje; test sa konfederacijom i republikom koje ulažu u istu fabriku, grad i univerzitet | `ministerTurnService.js`, `ministerTurnExecutors.js` | mali | – |
| **2. Mjerač ekonomije** | skripta koja odigra iste partije i ispiše tabelu iz poglavlja 9; koristi se poslije svakog koraka | `backend/scripts/` | mali | – |
| **3. Sopstveno stanovništvo** (P1) | rođeni i umrli po državi, selidba prema standardu, uklanjanje granice infrastrukture | `populationPolicy.js`, `worldMigrationPolicy.js`, `simulationCityPopulationTurnModel.js`, `infrastructureCeilingPolicy.js` | srednji | 1, 2 |
| **4. Infrastruktura i fabrike** (P3) | množilac zarade, nova računica ministra infrastrukture | `infrastructurePolicy.js`, `simulationCityEconomyModel.js`, `infrastructureMinisterPlanner.js` | srednji | 2 |
| **5. Trgovina** (P5) | prihod po partneru, prikaz gubitka pri objavi rata, AI ga računa u odluci o ratu i sporazumu | `treatyPolicy.js`, `territoryIncomePolicy.js`, `stateIncomePolicy.js`, `foreignTreatyPolicy.js` | srednji | 2 |
| **6. Selo** (P2) | prihod sela, raspodjela rada, prikaz umjesto nezaposlenosti | `employmentPolicy.js`, `territoryIncomePolicy.js`, `laborMarketPolicy.js`, ekrani Narod i Ekonomija | veliki | 3, 4, 5 |
| **7. Tehnologija** (P4) | nivo po državi, rast, preuzimanje od partnera, nova računica ministra obrazovanja | nova `shared/education/stateTechnologyPolicy.js`, `educationTurnService.js`, nova tabela | srednji; nova tabela | 5 |
| **8. Različit početak** (P7) | podaci po državi u scenariju Balkanika 1945 | `backend/src/presets/maps/balkan-1950.json` i stvaranje partije | mali; samo nove partije | 7 |
| **9. Rat ostavlja trag** (P6, prvi dio) | šteta na fabrikama i infrastrukturi, obnova | `occupationPolicy.js`, obračun bitaka | srednji | 4 |
| **10. Vojna industrija** (P6, drugi dio) | tek poslije odluke vlasnika | kompanije i nabavka | veliki | odluka, 6 |
| **11. Država i standard** (P8) | tek poslije odluke vlasnika; posebna analiza brojeva | cijela ekonomija | veliki | 3–7, #1159 |

Korak 1 vrijedi uraditi odmah i nezavisno od svega ostalog.

### Kako se slaže sa planom AI vlade (#1159)

| Ekonomija | Veza sa vladom |
|---|---|
| Korak 1 | Uraditi **prije** svakog novog mjerenja vlade. Brojke SFRJ u analizi #1159 mjerene su sa ovom greškom, pa ih treba ponoviti. |
| Korak 3 | Rješava „trku za stanovnike“ iz poglavlja 9.3 te analize. Uraditi prije njenog koraka 4. |
| Koraci 4, 5 i 7 | Svaki dodaje i funkciju „koliko donosi sljedeći EUR“, koju ministar koristi u svojoj ponudi. Ako se vlada radi prva, korist ministara bi se pisala dvaput. |
| Korak 7 | Daje obrazovanju trajnu vrijednost, pa premijer dobija smislenu ponudu za višak novca. |
| Korak 5 | Daje ministru spoljnih poslova mjerljivu korist mira. |
| Nezavisni od vlade | 1, 2, 8 i 9 |

Predloženi zajednički redoslijed: ekonomija 1 → vlada 1 i 2 → ekonomija 2–7 → vlada 3–10 → ekonomija 8–11.

### Zahtjevi i dijagrami po koracima

| Korak | Novi softverski zahtjevi | Mijenjaju se | Nasljeđuje |
|---|---|---|---|
| 1 | svježe stanje za svakog ministra | REQ-SW-312, REQ-SW-461 | REQ-003, REQ-011 |
| 3 | rođeni i umrli po državi | REQ-SW-115, REQ-SW-210, REQ-SW-759 | REQ-007, REQ-034 |
| 4 | uticaj infrastrukture na fabrike | REQ-SW-112, REQ-SW-114 | REQ-003, REQ-007 |
| 5 | prihod od trgovine, cijena rata | REQ-SW-365, REQ-SW-124 | REQ-043 |
| 6 | selo i raspodjela rada | REQ-SW-114, REQ-SW-216, REQ-SW-713 | REQ-007, REQ-003 |
| 7 | tehnologija države | REQ-SW-244 | REQ-003 |
| 8 | početno stanje po državi | – | REQ-003 |
| 9 | ratna šteta | REQ-SW-130 | REQ-032 |

REQ-034 danas kaže da svjetska selidba slijedi nezaposlenost i da je najviše 0,5 % stanovnika grada po potezu. REQ-007 kaže da budžet raste za 2 × broj teritorija. Sadržaj ta dva zahtjeva mijenja samo vlasnik, pa koraci 3 i 6 traže njegovu potvrdu. Uz svaki korak ažuriraju se runtime, class i block dijagram.

### Kako se svaki korak provjerava

1. Jedinični testovi za pravilo: više infrastrukture ne uzima stanovnike susjedu, bolji odnos daje više trgovine, država bez inženjera ne preuzima tehnologiju.
2. Mjerač iz koraka 2: iste tri partije prije i poslije.
3. Sačuvana partija: učita se, odigra se potez i prihod nijedne države ne padne samo zbog novog pravila.
4. Vojna ravnoteža: odnos vojski prije i poslije. Ako svi zarađuju više, svi imaju i veće vojske, pa se provjerava odnos, a ne ukupan broj.

### Uticaj na postojeće partije

- **Korak 1** ne mijenja sačuvane podatke. Ako u tvojoj partiji savezna industrija ima uključen mandat, od sljedećeg poteza ulaganja počinju da ostaju i SFRJ počinje brže da raste.
- **Koraci 3–7** važe od prvog sljedećeg poteza. Tehnologija kreće od 1. Trgovina i infrastruktura odmah povećaju prihod.
- **Selo (korak 6) samo za sebe spušta prihod** razvijene države, jer su joj sela prazna, a danas ipak dobija 2 EUR po km². Zato ide tek poslije infrastrukture i trgovine, koje to nadoknade.
- **Korak 8** ne dira postojeće partije.

## 11. Šta ne raditi

- **Hranu, robu i zalihe po gradu.** Mnogo klikova, malo odluka. Selo iz P2 daje isti smisao jednim brojem.
- **Propisane udjele i gornje granice** za rast, trgovinu ili vojsku. Ako nešto raste previše, mijenja se pravilo koje ga pravi.
- **Podizanje iznosa bez promjene pravila**, na primjer 3 umjesto 2 EUR po radniku. Svi bi bili bogatiji, a igra bi imala isti recept.
- **Sve odjednom.** Svaki korak mijenja računicu ministara, pa se mora mjeriti posebno.

## 12. Ograničenja

- Mjeren je samo scenario Balkanika 1945 u kojem AI vodi sve države, bez rata. Igrač mijenja sliku.
- AI ministri u probi ne znaju za nove koristi. Ministar infrastrukture i dalje staje na 150, a ministar obrazovanja ne računa tehnologiju. Prava izvedba zato može dati i drugačiji raspored novca.
- Pojedinačni prijedlozi su odigrani po jednom, a zbir i ispravka po tri puta. Razlike od nekoliko procenata ne treba čitati kao dokaz.
- Brojevi u formulama su podešeni prema redu veličine stvarnog rasta, ne prema pojedinačnim državama.
- Gapminder daje procjene BDP-a, a one su za socijalističke zemlje nesigurne. Služe kao mjera reda veličine.
- P6, P7 i P8 nisu isprobani.
- Probni kod nije dio projekta i ne treba ga prenositi.

## 13. Otvorena pitanja za vlasnika

1. **Da li da ispravku saveznih ulaganja uradimo odmah, kao poseban bug?** Preporuka: da. Mala je i najviše pomaže upravo SFRJ.
2. **Da li prihvataš da stanovništvo raste po državi, a ne iz zajedničke svjetske kase?** Preporuka: da. Selidba prema standardu traži i tvoju izmjenu REQ-034.
3. **Da li „nezaposlene“ u prikazu zamjenjuje „selo“?** Preporuka: da, jer 92 % nezaposlenih 1945. nije tačna slika. Prihod sela zamjenjuje „2 × broj teritorija“ iz REQ-007, pa i taj zahtjev treba izmijeniti.
4. **Smiju li kompanije za oružje proizvoditi u fabrikama država?** Preporuka: da, uz to da kompanija ostaje samostalna i da je država samo domaćin.
5. **Da li želiš odluku „koliko država uzima“ (P8)?** Preporuka: da, ali kao zasebnu veliku cjelinu poslije nove vlade.
6. **Da li države u Balkaniki 1945 kreću različito razvijene?** Preporuka: da, za nove partije.
