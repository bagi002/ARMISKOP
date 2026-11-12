# Planovi proširenja ARMISKOP

Datum: 03.10.2026.

Ovo je plan, nije implementacija. Kod, baza, requirements i dijagrami nisu
mijenjani. Svaka tema prolazi uobičajeni put iz `AGENTS.md`: čovjek piše
high-level requirement (za svaku temu ispod je dat predlog teksta), AI piše
softverske requirements sa `refines`, ažurira runtime, class i block dijagram,
pa implementira i postavlja status "In Review".

Brojevi u planu su početne vrijednosti za kalibraciju, osim gdje je
naveden postojeći kod. Jedan potez je tri mjeseca.

## Sadržaj

1. Puna zaposlenost: analiza, korekcije i nove mehanike
2. AI komandant UN vojske
4. Vojno školstvo: akademije, oficiri i generali
5. Civilno školstvo: univerziteti i inženjeri
6. Prirodne katastrofe
7. Ideja: troškovi održavanja vojske
8. Ideja: starosna struktura stanovništva
9. Ideja: događaji sa odlukom
10. Ideja: industrijske grane fabrika
11. Redosled, zavisnosti i otvorena pitanja

Tema 3 (Hronika: vijesti posle svakog poteza) je implementirana
(REQ-SW-238..242, opis u `README.md`) i uklonjena iz plana; brojevi ostalih
tema su zadržani zbog međusobnih referenci. Teme koje pominju Hroniku
upisuju svoje događaje u postojeće izdanje.

Teme 7–10 su dodate kao ideje: razrađene su do istog nivoa kao ostale, ali
su nastale posle prvog plana i imaju više otvorenih pitanja.

Teme 4 i 5 su namjerno razdvojene u dvije mehanike. Dijele samo zajednički
temelj (kadar kao osoba sa imenom, godinama, nacionalnošću i iskustvom), a
imaju odvojene requirements, ekrane i obračun. Civilna se može uvesti bez
vojne i obrnuto.

---

## 1. Puna zaposlenost

### 1.1 Kako radi danas

Pravila su u `shared/economy/` i koriste ih i backend i frontend.

- **Kapacitet fabrike** (`factoryPolicy.js`): `1500 + 7.5 × prag XP nivoa`,
  gdje je prag `50 × L × (L − 1)`. To daje `1500 + 375 × L × (L − 1)` radnih
  mjesta.

  | Nivo | Radna mjesta | XP do nivoa | Cijena XP-a |
  |---|---:|---:|---:|
  | 1 | 1 500 | 0 | 0 |
  | 5 | 9 000 | 1 000 | 300 000 EUR |
  | 8 | 22 500 | 2 800 | 840 000 EUR |
  | 10 | 35 250 | 4 500 | 1 350 000 EUR |
  | 15 | 80 250 | 10 500 | 3 150 000 EUR |

- **Zapošljavanje** (`employmentPolicy.js`): ako je zbir kapaciteta fabrika
  u gradu veći od broja stanovnika, sve fabrike dobijaju isti udio
  `stanovnici / kapacitet`. Nema prioriteta po nivou ni po profitu.
- **Svi stanovnici su radna snaga.** Nema djece, penzionera ni vojske.
  Nezaposlenost od 0% znači da radi baš svaki stanovnik grada.
- **Porez**: 2 EUR po zaposlenom, 1 EUR po nezaposlenom. Fabrika daje
  1.5 EUR profita po radniku.
- **Pad XP-a**: fabrika svaki potez gubi 1.5% XP-a, bez obzira na to koliko
  je popunjena.
- **Rođeni** (`populationPolicy.js`): svjetska stopa je slučajna između 0.3%
  i 0.9% po potezu, prosjek 0.6%. Rođeni se dijele gradovima po težini
  `(infrastruktura / 100)² × (1 − 0.75 × nezaposlenost) × √stanovnici`.
- **Umrli**: ravnih 0.6% u svakom gradu.
- **Selidba unutar države**: seli se 2% nezaposlenih iz gradova koji su bar
  5 procentnih poena iznad prosjeka države.
- **Svjetska selidba** (`worldMigrationPolicy.js`): iz gradova iznad
  svjetskog prosjeka nezaposlenosti A odlazi najviše 0.5%; odredišta su
  gradovi ispod prosjeka, sa težinom `A − u`.

### 1.2 Šta se dešava kad država uloži u fabrike

**Faza 1: rast.** Svaka nova fabrika ili nivo pretvara nezaposlenog
(1 EUR poreza) u zaposlenog (2 EUR poreza + 1.5 EUR profita). Dobit po
radnom mjestu je 2.5 EUR po potezu. Ulaganje se jasno isplati.

**Faza 2: zasićenje.** Jedna fabrika nivoa 10 zapošljava 35 250 ljudi.
Država od 50 000 km² počinje sa 150 000 stanovnika u četiri grada. Dvije
ili tri jače fabrike pokrivaju cijeli glavni grad. Nezaposlenost brzo
pada na 0%.

**Faza 3: prazan kapacitet.** Posle 0% svako novo ulaganje samo razvlači
iste radnike na više mjesta. Profit grada ostaje isti, a pad XP-a raste
sa ukupnim XP-om. Jedan XP poen praga daje 7.5 radnih mjesta, odnosno
11.25 EUR po potezu kad je popunjen. Održavanje tog poena košta
`0.015 × 300 = 4.5 EUR` po potezu. **Ispod 40% popunjenosti svaki dodatni
XP gubi novac.** Igrač to vidi samo kao popunjenost na kartici fabrike,
dok tabela grada i dalje prikazuje uspjeh: 0% nezaposlenih.

**Faza 4: zamrznuto tržište rada.** Baš kad je ljudi najmanje, tokovi
ljudi staju:

- selidba unutar države seli 2% *nezaposlenih*, a njih više nema;
- svjetska selidba vuče u grad sa težinom `A − u`; kad većina svijeta
  ima malu nezaposlenost, A je mali i tokovi su zanemarljivi; kad je svijet
  na 0%, svjetska selidba potpuno staje;
- slobodna radna mjesta ne privlače nikoga, jer nijedna formula ne gleda
  slobodan kapacitet.

**Faza 5: nulti zbir.** Očekivani broj rođenih (0.6% svijeta) jednak je
broju umrlih (0.6% svakog grada). Svjetsko stanovništvo u prosjeku ne
raste, samo slučajno osciluje. Grad sa 0% nezaposlenih privlači više
rođenih, ali samo na račun drugih gradova. Radna snaga svijeta je
praktično fiksna, a kapacitet fabrika raste bez granice.

### 1.3 Problemi

| # | Problem | Posljedica |
|---|---|---|
| P1 | Cijelo stanovništvo je radna snaga | 0% je dostižno i nerealno brzo |
| P2 | Pod-popunjenost se dijeli ravnomjerno | Nova fabrika "krade" radnike od stare, jaka fabrika nema prednost |
| P3 | Pad XP-a ne zavisi od popunjenosti | Prazan kapacitet tiho jede budžet |
| P4 | Slobodna mjesta ne privlače ljude | Nestašica rada nema mehanizam izlaza |
| P5 | Svjetsko stanovništvo je nulti zbir | Rast je moguć samo otimanjem rođenih od drugih |
| P6 | UI slavi 0% | Igrač ne vidi da je prešao granicu isplativosti |

### 1.4 Korekcije

Korekcije su male i čuvaju postojeće simulacije: početna vrijednost svake
nove konstante treba da daje isti rezultat kao danas za grad koji nije
u nestašici rada.

**K1. Radna snaga.** Samo dio stanovnika je radno sposoban: početno 60%.
Ostali (djeca, penzioneri, studenti, vojska) plaćaju porez kao danas
nezaposleni, 1 EUR. Nezaposlenost se računa u odnosu na radnu snagu.
Uvodi se i **frikciona nezaposlenost** od 3%: grad ne može spustiti
nezaposlenost ispod nje, jer ljudi uvijek mijenjaju posao.
Oficiri iz teme 4 izlaze iz radne snage.
Ako se uvede tema 8 (starosna struktura), fiksni udio od 60% zamjenjuje
stvarni broj radno sposobnih iz starosnih grupa.

**K2. Prioritet zapošljavanja.** Kad kapacitet premaši radnu snagu,
radnici prvo idu u fabrike višeg nivoa (veća plata, vidi M1), pa redom
naniže. Fabrika najnižeg nivoa ostaje prazna, a ne sve fabrike po malo.
Igrač tako vidi koja je fabrika višak.

**K3. Pad XP-a po popunjenosti.** Pad ostaje 1.5%, ali se dijeli na
dva dijela: 1.0% uvijek (starenje opreme) i 0.5% puta popunjenost
(habanje u radu). Prazna fabrika i dalje gubi XP, samo sporije.
Dodaje se akcija **"Konzerviši fabriku"**: fabrika ne radi, ne gubi XP
osim 0.25% i ne daje profit. Isti princip već postoji za linije AI
kompanija.

**K4. Slobodna mjesta privlače.** Svjetska selidba i selidba unutar države
dobijaju drugi kanal odredišta: težina je broj slobodnih radnih mjesta
grada. Izvor ostaje nezaposlenost iznad prosjeka. Ljudi tako idu tamo gdje
ima posla i kad je prosječna nezaposlenost niska.

**K5. Upozorenje i prognoza.** Prije ulaganja u fabriku UI prikazuje:
"Ovaj nivo dodaje 9 750 mjesta, grad ima 1 200 slobodnih radnika.
Očekivana popunjenost novog dijela: 12%." Grad i država dobijaju
pokazatelj **nestašice rada** (slobodna mjesta / radna snaga), pored
nezaposlenosti.

### 1.5 Nove mehanike vezane za fenomen

**M1. Plate i tržište rada.** Svaki grad ima indeks plate, početno 1.0.
Kad su slobodna mjesta veća od nezaposlenih, plata raste do 5% po
potezu, a kad ima viška radnika, pada. Viša plata smanjuje profit fabrike
po radniku (`1.5 × (2 − plata)`, najmanje 0.5 EUR), ali povećava porez po
zaposlenom (`2 × plata`). Država tako ne gubi novac u nestašici, ali gubi
motiv da gradi još fabrika. Tržište samo traži ravnotežu.

**M2. Dnevne migracije.** Radnici iz grada sa nezaposlenošću mogu raditi
u gradu iste države na udaljenosti do 6 ćelija na mapi. Do 30%
nezaposlenih izvornog grada popunjava slobodna mjesta odredišta. Porez
ostaje gradu u kom žive, profit ide fabrici. Mapa već ima udaljenosti
ćelija, pa ne treba novi model prostora.

**M3. Program radne imigracije.** Država otvara program sa kvotom ljudi
po potezu i cijenom po imigrantu (vize, smještaj). Imigranti dolaze iz
gradova svijeta sa najvećom nezaposlenošću i **zadržavaju nacionalnost**,
kao i danas pri selidbi. Država dobija radnike, ali mijenja nacionalni
sastav gradova, što može otvoriti prag za ustanak ili izuzetak od kazne
okupacije. Izvorna država gubi stanovnike, ali i nezaposlene.

**M4. Automatizacija.** Fabrika može uložiti u automatizaciju (nivo 0–5):
svaki nivo smanjuje potreban broj radnika za 10% uz isti profit po
kapacitetu. Preklapa se sa vještinom racionalizacije iz teme 5 (vidi
11.2). Ovo je glavni
izlaz iz nestašice rada: rast bez novih ljudi.

**M5. Populaciona politika.** Država plaća dodatak po rođenom djetetu u
svojim gradovima. Iznos množi težinu za rođene u njenim gradovima
(npr. ×1.5 pri 50 EUR po rođenom). Svjetski fond rođenih ostaje isti,
pa je ovo i dalje nadmetanje sa drugim državama, ali svjesno i plaćeno.
Opciono: dio dodatka povećava i svjetsku stopu rođenih, da rast svijeta
ne bude čisto nulti zbir.

### 1.6 Gdje se dira kod

- `shared/economy/employmentPolicy.js`: radna snaga, frikciona
  nezaposlenost, prioritet po nivou.
- `shared/economy/factoryPolicy.js`: podijeljen pad XP-a, konzervacija.
- `shared/economy/worldMigrationPolicy.js` i `migrationPolicy.js`: kanal
  slobodnih mjesta.
- Nova pravila: `laborMarketPolicy.js` (plata), `commutePolicy.js`,
  `immigrationProgramPolicy.js`, `automationPolicy.js`, `birthSupportPolicy.js`.
- `backend/src/repositories/simulationEconomyTurnRepository.js`: redosled
  obračuna (plata posle zapošljavanja, prije poreza).
- Frontend: stranica grada, stranica države, kartica fabrike, statistika
  (novi pokazatelji nestašica rada i plata).

### 1.7 Predlog high-level teksta (za čovjeka)

> Tržište rada: samo dio stanovnika je radna snaga i nezaposlenost ne može
> pasti ispod prirodnog minimuma. Kada fabrike imaju više mjesta nego
> radnika, prvo se popunjavaju jače fabrike, plate rastu, a slobodna mjesta
> privlače radnike iz drugih gradova. Država može konzervisati fabriku,
> automatizovati proizvodnju, otvoriti program radne imigracije i plaćati
> dodatak za rođene.

### 1.8 Kandidati za softverske requirements

- Radna snaga i frikciona nezaposlenost (K1).
- Prioritet zapošljavanja po nivou fabrike (K2).
- Pad XP-a po popunjenosti i konzervacija fabrike (K3).
- Slobodna radna mjesta kao odredište selidbe (K4).
- Prognoza popunjenosti i pokazatelj nestašice rada (K5).
- Indeks plate grada (M1), dnevne migracije (M2), program imigracije (M3),
  automatizacija (M4), dodatak za rođene (M5).

---

## 2. AI komandant UN vojske

### 2.1 Kako radi danas

- UN je posebna država (`is_un_entity = 1`) bez igrača. Njen budžet je UN
  trezor; trigger drži trezor i budžet sinhronizovanim.
- UN vojsku kreira bilo ko (`POST /un/armies`, u multiplayeru `allowAny`).
- UN vojska kupuje oružje istim ugovorima sa AI kompanijama i plaća iz
  trezora. Za firme je UN kupac klase A.
- UN jedinice ulaze u bitku samo na stranu za koju važi usvojena
  rezolucija o mandatu.
- **U multiplayeru UN vojskom ne može upravljati niko.** Pravilo pristupa
  za vojsku (`paramArmy`) traži da vojska pripada igraču koji šalje zahtjev,
  a UN država nema igrača. UN vojska zato posle kreiranja ostaje zamrznuta.
- Ne postoji budžet po UN vojsci. Svako ko upravlja vojskom troši cijeli
  trezor.

### 2.2 Cilj

AI komandant vodi UN vojsku: nabavlja naoružanje u okviru odobrenog
budžeta, gradi strukturu jedinica i drži snagu u odnosu na vojske svijeta.

- **Multiplayer:** komandant je uključen podrazumijevano i jedini upravlja
  UN vojskom. Igrači je vide i mogu je poslati u bitku pod mandatom, ali
  ne mijenjaju njenu strukturu ni nabavku.
- **Obična simulacija:** komandant se uključuje i isključuje po UN vojsci.
  Game master može i dok je uključen ručno ispraviti strukturu, a
  komandant poštuje zaključane djelove.

### 2.3 Odobren budžet: nova UN mjera

Rezolucija dobija mjeru **"Budžet UN vojske"**:

- izabrana UN vojska;
- iznos po potezu i broj poteza (1–40), ili jednokratan iznos;
- opciono: **ciljna snaga** kao procenat svjetskih poena (vidi 2.4) i
  doktrina (vidi 2.6).

Usvojena mjera rezerviše iznos u trezoru. Komandant troši samo iz
rezervisanog okvira te vojske; neiskorišćen dio prelazi u sledeći potez.
Ako trezor nema dovoljno novca, isplata okvira kasni, isto kao danas
ekonomska pomoć. Bez usvojenog budžeta komandant samo reorganizuje i
povlači zastarjelo, ne kupuje.

### 2.4 Mjera snage: vojske svijeta

Komandant svaki potez računa:

- **svjetsku referencu**: zbir poena svih državnih vojski i prosjek
  pet najjačih država;
- **ciljnu snagu**: procenat iz rezolucije (podrazumijevano 5% svjetskih
  poena), ali najmanje 50% prosjeka najslabije polovine država, da UN može
  zaštititi malu državu;
- **ciljni sastav po kategorijama**: ako postoji aktivan mandat, sastav
  prati vojsku strane protiv koje UN djeluje (npr. protivnik ima mnogo
  aviona, pa UN traži više PVO); bez mandata sastav prati svjetski prosjek
  kategorija;
- **jaz**: ciljni poeni po kategoriji minus postojeći, uz naoružanje koje
  je već naručeno, a nije isporučeno.

### 2.5 Petlja odlučivanja po potezu

Komandant radi posle obračuna poteza, kao sjednica uprave AI kompanija
(`runCompanyBoardMeeting`), jednom po vojsci i potezu.

1. **Procjena.** Snaga, jaz po kategoriji, stanje naoružanja, obaveze
   otvorenih ugovora.
2. **Povlačenje.** Naoružanje sa stanjem ispod 40% se povlači, osim ako
   je jedinica u aktivnoj bici.
3. **Modernizacija ili nabavka.** Za svaku kategoriju sa jazom poredi
   poene po EUR: modernizaciju postojećeg steka i najbolje ponude
   kompanija. Bira jeftinije po poenu.
4. **Pregovor.** Traži ponude kroz postojeći servis pregovora, prihvata
   najbolju varijantu po poenima po EUR koja staje u okvir. Najviše tri
   nova ugovora po potezu, da ne isprazni kapacitet tržišta za države.
5. **Raspored.** Isporuka ide po šablonu strukture (2.6).
6. **Dnevnik.** Svaka odluka se upisuje sa razlogom, kao sažetak uprave
   kompanije: "Kupljeno 24 PVO Strela M2: jaz PVO 1 800 poena, protivnik
   iz mandata ima 40 aviona."

Odluke su determinističke (seed po vojsci i potezu) i ponovljive.

### 2.6 Struktura i doktrina

Šablon strukture UN vojske:

- `Rezerva` (postojeća podrazumijevana grupa);
- holdinzi po rodu: **Kopnene snage**, **Vazduhoplovstvo**, **PVO**;
- jedinice unutar holdinga, imenovane redom ("UN brigada 1",
  "UN eskadrila 2"), sa ciljnom veličinom (npr. do 600 poena ili 60
  komada); kad jedinica preraste veličinu, komandant otvara novu.

Doktrina (parametri iz rezolucije ili GM-a):

| Parametar | Opseg | Značenje |
|---|---|---|
| Kvalitet ili količina | 0–1 | Bira skuplje modele ili više jeftinih |
| Rezerva okvira | 0–50% | Dio budžeta koji ostaje neutrošen |
| Horizont isporuke | 1–16 poteza | Najduži prihvatljiv rok ugovora |
| Veličina jedinice | 200–2 000 poena | Kada se otvara nova jedinica |

### 2.7 Ljudske korekcije u običnoj simulaciji

- Game master može mijenjati strukturu, kupovati i premještati i kada je
  komandant uključen.
- Grupa ili stek može se **zaključati**. Komandant zaključane djelove ne
  premješta, ne povlači i ne modernizuje.
- Ručna kupovina troši isti okvir UN vojske, da komandant ne prekorači
  budžet.
- Isključivanje komandanta ne briše strukturu ni ugovore.

### 2.8 Multiplayer

- Nova pravila pristupa: mutacije UN vojske odbijaju se porukom "UN vojskom
  upravlja AI komandant". Slanje UN jedinica u bitku pod mandatom ostaje
  dozvoljeno igraču koji ima državu na strani mandata.
- Komandant je uključen bez mogućnosti isključivanja. Doktrina se mijenja
  samo rezolucijom, glasanjem.

### 2.9 Veza sa temom 4

Kad postoje oficiri, članice UN mogu **ustupiti oficira UN-u** na
određen broj poteza. Komandant raspoređuje najbolje ustupljene oficire na
komandna mjesta UN vojske po istim pravilima kao države.

### 2.10 Podaci, API i ekrani

- Tabele: `simulation_un_army_commanders` (vojska, uključen, doktrina,
  poslednji potez), `simulation_un_army_budgets` (okvir iz rezolucije,
  rezervisano, potrošeno), `simulation_un_commander_log`,
  `simulation_army_locks` (zaključane grupe i stekovi).
- API: `GET/PATCH /un/armies/:armyId/commander`,
  `GET /un/armies/:armyId/commander/log`, `POST/DELETE` zaključavanja.
- Ekrani: kartica "AI komandant" na stranici UN vojske (prekidač, okvir,
  ciljna i trenutna snaga po kategoriji, dnevnik), ikonica katanca na
  kartici grupe u org-chartu, nova mjera u formi rezolucije.

### 2.11 Predlog high-level teksta (za čovjeka)

> UN vojskom može upravljati AI komandant. Komandant iz budžeta koji
> rezolucijom odobri UN nabavlja i modernizuje naoružanje, povlači
> zastarjelo i gradi strukturu jedinica, tako da UN vojska drži zadatu
> snagu u odnosu na vojske svijeta i na protivnika iz mandata. U
> multiplayeru komandant je uvijek uključen i jedini upravlja UN vojskom.
> U običnoj simulaciji uključuje se po vojsci, a game master može ručno
> ispravljati i zaključati djelove strukture.

### 2.12 Kandidati za softverske requirements

- UN mjera "Budžet UN vojske" i okvir po vojsci.
- Ciljna snaga i sastav prema vojskama svijeta i mandatu.
- Petlja odlučivanja komandanta i dnevnik.
- Šablon strukture i doktrina.
- Zaključavanje grupa i stekova.
- Pravila pristupa za UN vojsku u multiplayeru.

---

## Zajednički temelj tema 4 i 5: kadar

Obje mehanike rade sa osobama, pa dijele jedan model kadra. Sve ostalo
(škole, karijere, dodjele, bonusi) je odvojeno.

**Kadar** ima:

- ime i prezime iz generatora imena (novi `shared/naming/personNamePolicy.js`,
  deterministički po seed-u, po uzoru na generator imena gradova);
- godinu rođenja i godine;
- nacionalnost: bira se slučajno, ponderisano nacionalnim sastavom grada
  u kom je škola;
- vrstu (oficir ili inženjer), obrazovanje, iskustvo (XP), staž u
  potezima, osobine;
- status: na školovanju, slobodan, dodijeljen, penzionisan, poginuo,
  zarobljen, emigrirao;
- poslodavca (država) i dodjelu (jedinica, grupa, vojska, fabrika, grad).

Kadar ima platu po potezu, pa veliki kadar košta. Kadar stari i odlazi u
penziju (oficiri sa 60, inženjeri sa 65 godina, uz malu slučajnu
razliku). Kadar ne mijenja nacionalnost.

Ako država izgubi grad sa školom, škola prelazi okupatoru zatvorena, a
studenti i kadeti se vraćaju u kadrovsku rezervu matične države.

Napomena (07.10.2026.): tema 5 ne koristi ovaj zajednički model.
Inženjeri nemaju platu, zvanja ni ručnu dodjelu, imaju vještine, rade
10 godina od diplome i posle penzije se brišu (bez arhive), imaju
nacionalnost države univerziteta i ime iz baze od 40 srpskih imena i
40 prezimena (vidi 5.5). Zajednički model ostaje osnova za oficire iz
teme 4.

---

## 4. Vojno školstvo: akademije, oficiri i generali

### 4.1 Cilj

Vojska dobija ljude koji je vode. Država ulaže samo u vojne akademije.
Akademije školuju oficire, oficiri napreduju kroz čin, staž i iskustvo, a
država ih raspoređuje na komandna mjesta: jedinice, holdinge i vojske.

### 4.2 Vojna akademija

- Gradi se u gradu države. Cijena gradnje je reda veličine fabrike
  (npr. 120 000 EUR), održavanje po potezu.
- Ima **nivo** iz XP-a, po istom obrascu kao fabrika (ulaganje XP-a, pad
  XP-a po potezu). Nivo određuje kapacitet klase i kvalitet nastave.
- **Klasa**: svaki potez upisuje se `5 × nivo` kadeta. Školovanje traje
  4 poteza (jedna godina).
- **Kvalitet** = nivo akademije + bonus od infrastrukture grada. Kvalitet
  pomjera početne sposobnosti diplomaca.
- Opcioni nastavak: **Generalštabna škola** (nadogradnja akademije od
  nivoa 5). Oficir sa činom majora ili više ide na kurs od 2 poteza i
  dobija skok sposobnosti i uslov za generalski čin.

### 4.3 Oficir

Diplomac postaje **potporučnik** sa:

- tri sposobnosti od 0 do 100: **Napad**, **Odbrana**, **Organizacija**;
  početno `30 + kvalitet akademije + slučajno ±15`;
- šansom od 30% za jednu osobinu pri diplomi.

Osobine (primjeri):

| Osobina | Efekat |
|---|---|
| Tenkista | +manevarska snaga jedinice |
| Branilac | +odbrana na sopstvenoj teritoriji |
| Artiljerac | +kopneni fond kad jedinica ima artiljeriju |
| Pilot | +vazdušni fond |
| Logističar | manji gubici pri povlačenju, jeftinija modernizacija jedinice |
| Hrabar | veći raspon sreće u oba smjera |
| Oprezan | manji gubici, sporiji prodor |
| Omiljen | brže sticanje iskustva podređenih |

### 4.4 Činovi i napredovanje

| Čin | Najmanji staž u činu | Najmanje XP-a |
|---|---:|---:|
| Potporučnik | 0 | 0 |
| Poručnik | 4 | 50 |
| Kapetan | 8 | 150 |
| Major | 8 | 300 |
| Potpukovnik | 8 | 500 |
| Pukovnik | 8 | 800 |
| General-major | 12 | 1 200 + Generalštabna škola |
| General-potpukovnik | 12 | 1 700 |
| General-pukovnik | 12 | 2 300 |
| General armije | 16 | 3 000 |

- XP se stiče stažom (malo, svaki potez), komandovanjem u bici (mnogo,
  svaki krug), pobjedom i kursom.
- Kad oficir ispuni uslove, država ga **unapređuje** jednim klikom.
- Broj generala je ograničen piramidom: najviše jedan general na svakih
  2 000 poena vojske države, najmanje jedan. To sprečava "vojsku generala".

### 4.5 Komandna mjesta

| Mjesto | Preporučen čin |
|---|---|
| Jedinica do 500 poena | Kapetan ili major |
| Jedinica preko 500 poena | Potpukovnik ili pukovnik |
| Holding | General-major ili general-potpukovnik |
| Holding koji sadrži holdinge | General-potpukovnik ili general-pukovnik |
| Vojska | General-pukovnik ili general armije |

- Komandant ispod preporučenog čina daje upola manji bonus. Mjesto bez
  komandanta nema kaznu. Postojeće simulacije se tako ne mijenjaju dok
  država ne postavi oficire.
- Jedan oficir drži jedno mjesto.

### 4.6 Efekat u bici

Efekat ulazi kao množilac na ulazu kruga, pored sreće, i ne mijenja
postojeće formule štete, gubitaka i fronta.

- Za svaku angažovanu jedinicu računa se **komandni množilac**: komandant
  jedinice puni efekat, komandant nadređenog holdinga 50%, komandant
  vojske 25%.
- Napad: `(Napad − 50) / 50 × 5%` na ATK jedinice; Odbrana isto na DEF;
  Organizacija smanjuje gubitke pri povlačenju i ubrzava popunu.
- Osobine dodaju svoje efekte.
- Strana dobija prosjek množilaca ponderisan poenima jedinica.
- **Ukupni efekat strane je ograničen na ±10%**, manje od raspona sreće
  (±15%), da general pomaže, ali ne odlučuje sam.
- Množioci se upisuju u snimak kruga i prikazuju u prozoru "Obračun
  bitaka". Uvodi se nova verzija pravila (`battle-v6`); stari krugovi se
  ne preračunavaju, po istom principu kao do sada.

### 4.7 Rizik u bici

- Kad jedinica u krugu izgubi više od 25% poena, komandant ima malu
  šansu da pogine (2–5%).
- Kad je jedinica uništena ili strana potpuno izgubi bitku, komandant
  može biti zarobljen.
- Zarobljeni oficir je predmet nove mirovne odredbe **"Razmjena
  zarobljenika"**.
- Svaka pogibija, zarobljavanje i unapređenje generala je događaj za
  hroniku.

### 4.8 Ratni heroj

Oficir sa tri osobine i bar pet dobijenih bitaka postaje **ratni heroj**.
Daje bonus iskustva svim oficirima vojske kojom komanduje. Kasnije, uz
unutrašnju politiku, heroj može postati lider ili pokušati puč, ali to
nije dio ovog plana.

### 4.9 Multiplayer i UN

- Igrač vidi i unapređuje samo svoje oficire. Tuđi komandanti se vide u
  detalju bitke (ime i čin), bez sposobnosti.
- Država može ustupiti oficira UN-u (tema 2.9).

### 4.10 Podaci, API i ekrani

- Tabele: `simulation_personnel` (zajednički kadar),
  `simulation_military_academies`, `simulation_officer_ranks` (istorija
  činova), `simulation_command_assignments` (oficir → jedinica, grupa ili
  vojska).
- Pravila u `shared/personnel/`: `officerRankPolicy.js`,
  `academyPolicy.js`, `commandEffectPolicy.js`, `officerTraitPolicy.js`.
- Borba: novi `backend/src/combat/commandModifierPolicy.js`, poziva se
  tamo gdje se danas primjenjuje sreća.
- Ekrani: stranica **"Kadrovi"** (kartica Oficiri: tabela sa činom,
  sposobnostima, stažom, dodjelom, dugmetom "Unaprijedi"), panel
  akademije na stranici grada, mjesto komandanta na kartici grupe u
  org-chartu vojske, komandanti u detalju bitke.

### 4.11 Predlog high-level teksta (za čovjeka)

> Država gradi vojne akademije u svojim gradovima. Akademije svake godine
> školuju oficire sa imenom, nacionalnošću, sposobnostima i osobinama.
> Oficiri napreduju kroz činove prema stažu i iskustvu, a država ih
> postavlja za komandante jedinica, holdinga i vojski. Komandant
> umjereno utiče na ishod bitke, stiče iskustvo, može poginuti ili biti
> zarobljen.

### 4.12 Kandidati za softverske requirements

- Model kadra i generator imena (zajedničko sa temom 5).
- Vojna akademija: gradnja, nivo, klase, kvalitet.
- Oficir: sposobnosti, osobine, činovi, napredovanje, piramida.
- Komandna mjesta i dodjela.
- Komandni množilac u bici (`battle-v6`).
- Pogibija, zarobljavanje i mirovna odredba razmjene.
- Stranica "Kadrovi" i prikaz u vojsci i bici.

---

## 5. Civilno školstvo: univerziteti i inženjeri

Razrađeno 06.10.2026, revidirano 07.10.2026. prema smjernicama
korisnika: bez gornjih granica (broj inženjera po univerzitetu i po
fabrici, nivo inženjera), bez arhive penzionisanih, uz različite
vještine inženjera. UI/UX je ravnopravan dio mehanike (5.11).
Brojke su početne vrijednosti za kalibraciju i oslanjaju se na postojeća
pravila fabrika (`shared/economy/factoryPolicy.js`: izgradnja 60.000,
300 po poenu XP-a, pad XP-a 1,5% po potezu, 1,5 profita po radniku).

### 5.1 Cilj

Država gradi i održava univerzitete i bira im profil. Univerziteti
školuju inženjere različitih vještina. Inženjeri sami traže posao u
fabrikama svoje države, napreduju radom (brže u većim fabrikama) i
fabrikama smanjuju potreban broj radnika, povećavaju profit, pojeftinjuju
ulaganje ili usporavaju propadanje. Inženjeri
iz siromašnih država odlaze tamo gdje su traženiji i gdje je bogatije.

### 5.2 Univerzitet

- U gradu može biti 0, 1 ili više univerziteta (kao fabrike).
- **Izgradnja:** 150.000; svaki sledeći univerzitet u istom gradu
  poskupljuje za 50% osnovne cijene (150.000, 225.000, 300.000, ...).
- **Nivo:** iz XP-a, istim pragovima kao fabrika (prelaz sa L na L+1
  traži 100 × L poena); poen XP-a košta **400** (fabrika 300). Nivo
  nema gornju granicu.
- **Održavanje** ima dva dijela, pa univerzitet nije jeftin:
  - pad XP-a 1,5% po potezu (bez ulaganja nivo vremenom pada);
  - fiksni trošak iz budžeta svakog poteza: `2.500 + 1.500 × nivo`.

| Nivo | Održavanje po potezu | Profit fabrike istog nivoa (poređenja radi) |
|---:|---:|---:|
| 1 | 4.000 | 2.250 |
| 3 | 7.000 | 5.625 |
| 5 | 10.000 | 13.500 |

  Univerzitet se isplati tek kad se nakupi više inženjera (posle
  nekoliko godina), ne odmah.
- **Profil:** "Opšti" (svaka vještina 25%) ili jedna od četiri vještine
  iz 5.4 (ta vještina 50%, ostale po 16,7%). Profil se mijenja besplatno u
  svakom trenutku i važi za buduće diplomce.
- **Okupacija:** univerzitet u okupiranom gradu je zatvoren: ne daje
  inženjere i ne naplaćuje održavanje, a XP mu i dalje pada. Oslobađanjem
  grada ponovo radi.
- **Ime:** po uzoru na imena fabrika ("Univerzitet u Kragujevcu",
  "Tehnički univerzitet u Kragujevcu", ...), može se preimenovati.

### 5.3 Proizvodnja i nivo inženjera

**Broj diplomaca** po potezu: `E = 0,2 × nivo^0,8`, bez gornje granice.

| Nivo univerziteta | E po potezu | Godišnje (4 poteza) |
|---:|---:|---:|
| 1 | 0,20 | ~0,8 |
| 3 | 0,48 | ~1,9 |
| 5 | 0,72 | ~2,9 |
| 10 | 1,26 | ~5 |
| 20 | 2,19 | ~8,8 |

- Cijeli dio od E daje sigurne inženjere, a decimalni dio je šansa za
  još jednog (E = 2,19 znači 2 sigurna i 19% šanse za trećeg).
- Slučajnost je deterministička: seed iz simulacije, poteza i
  univerziteta, pa isti obračun uvijek daje isti rezultat.

**Početni nivo** inženjera raste sa nivoom univerziteta bez gornje
granice, uz rasipanje:

`L0 = 1 + floor(U × (0,3 + 0,4 × r))`, gdje je U nivo univerziteta, a
r slučajan broj između 0 i 1.

| Nivo univerziteta | Mogući početni nivo | Prosjek |
|---:|---:|---:|
| 1 | 1 | 1 |
| 3 | 1–3 (najčešće 2) | 2 |
| 5 | 2–4 | 3 |
| 10 | 4–7 | 5,5 |
| 20 | 7–14 | 10,5 |

**Napredovanje** je iskustvom, bez gornje granice nivoa:

- Svaki potez na poslu inženjer dobija `10 + 2 × nivo fabrike` XP-a.
  Nezaposleni ne dobijaju XP.
- Prelaz sa nivoa L na L+1 traži `40 × L` XP-a, pa je svaki sledeći
  nivo sporiji, ali nijedan nije zabranjen.
- Primjer za inženjera početnog nivoa 3 kroz 40 poteza:

| Fabrika u kojoj radi | XP po potezu | Nivo na kraju vijeka |
|---|---:|---:|
| nivo 1 | 12 | 6 |
| nivo 5 | 20 | 7 |
| nivo 10 | 30 | 8 |

  Veće fabrike zato "odgajaju" bolje inženjere.

### 5.4 Vještine inženjera

Svaki inženjer ima jednu vještinu, dodijeljenu pri diplomi prema profilu
univerziteta. Efekat važi za fabriku u kojoj radi.

| Vještina | Efekat na fabriku |
|---|---|
| Racionalizacija | manje radnika potrebno za isti učinak |
| Produktivnost | veći profit |
| Razvoj | jeftiniji poen XP-a pri ulaganju u fabriku |
| Održavanje | sporiji pad XP-a fabrike |

**Jačina efekta.** Za svaku vještinu se sabiraju nivoi svih inženjera
te vještine u fabrici: `S = zbir nivoa`. Efekat je:

`efekat = Max × (1 − e^(−S / K))`

Nema ograničenja broja inženjera ni njihovog nivoa: svaki novi inženjer
i svaki novi nivo uvijek nešto dodaju, ali sve manje. Efekat se samo
približava vrijednosti Max, jer fabrika ne može raditi bez radnika ili
ulaganje biti besplatno.

| Vještina | Max | K | S = 3 (jedan nivoa 3) | S = 15 | S = 60 |
|---|---:|---:|---:|---:|---:|
| Racionalizacija (−radnika) | 40% | 30 | 3,8% | 15,7% | 34,6% |
| Produktivnost (+profit) | 60% | 30 | 5,7% | 23,6% | 51,9% |
| Razvoj (−cijena poena) | 50% | 30 | 4,8% | 19,7% | 43,2% |
| Održavanje (−pad XP-a) | 80% | 20 | 11,1% | 42,2% | 76,0% |

**Kako se efekti primjenjuju:**

- **Racionalizacija:** fabrika traži `kapacitet × (1 − R)` radnika, a
  profit računa kao da ima `radnici / (1 − R)` radnika (najviše do
  kapaciteta). Puna fabrika daje isti profit sa manje ljudi, a
  oslobođeni radnici idu u druge fabrike grada. Najkorisnije kad
  nedostaje radne snage.
- **Produktivnost:** profit fabrike × (1 + P); važi i uz kaznu okupacije
  i nepunu popunjenost.
- **Razvoj:** cijena poena XP-a za tu fabriku je `300 × (1 − D)`;
  računa se u trenutku ulaganja, prema inženjerima koji su tada u
  fabrici.
- **Održavanje:** pad XP-a fabrike je `1,5% × (1 − O)`.

Primjer: fabrika nivoa 5 (13.500 profita) sa produktivnim inženjerima
nivoa 6, 4 i 3 (S = 13) dobija `60% × (1 − e^(−13/30)) = 21,1%`, oko
**+2.850** po potezu.

### 5.5 Inženjer

- **Ime i prezime:** slučajan izbor iz baze od 40 imena i 40 prezimena
  (`shared/naming/engineerNamePolicy.js`), deterministički po seed-u.
  - Imena: Marko, Nikola, Stefan, Luka, Lazar, Milan, Dragan, Nemanja,
    Aleksandar, Vuk, Miloš, Dušan, Petar, Jovan, Filip, Bojan, Đorđe,
    Uroš, Ognjen, Vladimir, Ana, Milica, Jelena, Marija, Jovana, Teodora,
    Ivana, Dragana, Sanja, Katarina, Tamara, Nevena, Sara, Mina, Tijana,
    Bojana, Danica, Vesna, Isidora, Kristina.
  - Prezimena: Jovanović, Petrović, Nikolić, Marković, Đorđević,
    Stojanović, Ilić, Stanković, Pavlović, Milošević, Popović, Đukić,
    Kostić, Lazić, Mitrović, Živković, Tomić, Ranković, Vasić, Savić,
    Kovačević, Lukić, Radović, Obradović, Simić, Božić, Milić, Filipović,
    Vuković, Antić, Todorović, Babić, Matić, Mladenović, Stevanović,
    Janković, Ristić, Gajić, Perić, Zorić.
- **Nacionalnost:** nacionalnost države u kojoj je univerzitet. Ne
  mijenja se ni posle seljenja.
- **Radni vijek:** 10 godina (40 poteza) od diplome. Posle toga inženjer
  odlazi u penziju i **briše se iz baze**; nema arhive. Država pamti samo
  zbirni broj penzionisanih po potezu (za statistiku i Hroniku).
- **Status:** zaposlen (fabrika) ili nezaposlen.
- **Bilježi se:** vještina, nivo i XP, univerzitet, potez diplome,
  država porijekla, država rada, fabrika, potez dolaska u fabriku i
  državu, nezaposlen od i kratka karijera (poslednjih 5 promjena:
  zaposlenje, prelazak, seljenje, napredovanje), koja se briše zajedno
  sa inženjerom.
- **Plata ne postoji:** jedini trošak države je održavanje univerziteta.

### 5.6 Privlačnost fabrike

Fabrika nema gornju granicu broja inženjera. Umjesto mjesta, svaka nova
osoba u fabrici smanjuje njenu privlačnost, pa se inženjeri sami
raspoređuju srazmjerno veličini fabrika:

`P(e, f) = B(f) / (1 + n(f) + n_s(f))`

- `B(f) = 10 × nivo fabrike + 0,1 × popunjenost radnicima (%)`;
- `n(f)` = broj inženjera u fabrici (bez inženjera e);
- `n_s(f)` = broj inženjera iste vještine kao e u fabrici, pa se ista
  vještina računa dvostruko i inženjeri radije idu tamo gdje njihove
  vještine nema (raznolikost timova).

Fabrike u okupiranim gradovima se ne razmatraju. Primjer: puna fabrika
nivoa 5 ima B = 60; bez inženjera P = 60, sa 4 inženjera druge vještine
P = 12, a sa 4 inženjera od kojih je 1 iste vještine P = 10.

### 5.7 Traženje posla i prelazak između fabrika

Svakog poteza, posle diplomiranja i penzionisanja, radi se jedan **krug
zapošljavanja** u tri koraka.

**1. Gubitak posla (prinudno):**

- Ako je fabrika zatvorena ili srušena, svi njeni inženjeri postaju
  nezaposleni.
- Ako grad fabrike pređe pod drugu državu (okupacija ili mir),
  inženjeri čija nacionalnost nije nacionalnost nove države postaju
  nezaposleni u državi u kojoj su radili; ostali ostaju.
- Pad nivoa fabrike nikog ne otpušta; samo joj smanjuje privlačnost.

**2. Ko traži posao ("tražioci"):**

- svi nezaposleni (novi diplomci su nezaposleni u državi univerziteta);
- zaposleni inženjer koji želi da pređe, ako važi sve od sledećeg:
  - u trenutnoj fabrici je najmanje **4 poteza**;
  - neka druga fabrika u njegovoj državi ima `G = P_nova / P_trenutna
    ≥ 1,5`, gdje je `P_trenutna` privlačnost sadašnje fabrike računata
    bez njega;
  - prođe šansu `min(30%, 20% × (G − 1))` (G = 1,5 daje 10%, G = 2 daje
    20%, G ≥ 2,5 daje 30%).

**3. Raspodjela:**

1. Tražioci se slažu po nivou opadajuće, zatim po dužem stažu (raniji
   potez diplome), zatim po ID-u. Najbolji biraju prvi.
2. Svaki tražilac ide u fabriku sa najvećim `P(e, f)` u državi u kojoj
   radi; pri jednakom P manji ID fabrike. Posle svakog izbora P te
   fabrike se odmah preračunava za sledeće.
3. Zaposleni prelazi samo ako je i u tom trenutku G ≥ 1,5; inače ostaje.
4. Nezaposlen ostaje samo inženjer čija država nema nijednu fabriku van
   okupiranih gradova; brojač nezaposlenosti raste.

Nema istiskivanja i nema otkaza zbog prenatrpanosti: posao se nikad ne
gubi zbog drugog inženjera, a raspored se popravlja postepeno kroz
prelaske.

### 5.8 Seljenje (odliv mozgova)

Inženjer razmatra seljenje ako važi sve od sledećeg:

1. BDP po stanovniku države u kojoj je ispod **75%** svjetskog prosjeka
   (postojeći `gdpPolicy`, BDP poslednjeg poteza);
2. u toj državi je najmanje 4 poteza (od diplome ili poslednjeg
   seljenja);
3. postoji država sa većim BDP-om po stanovniku u kojoj bi imao
   `P ≥ 2 × P_kod_kuće` (`P_kod_kuće` je privlačnost trenutnog posla
   bez njega, a 0 ako je nezaposlen).

Šansa po potezu: **25%** za nezaposlenog, **10%** za zaposlenog.
Odredište je država sa najvećim P među takvima, pri jednakom P bogatija.
Tamo se odmah zapošljava u toj najboljoj fabrici. Konfederacije i UN
nisu odredišta. Inženjer zadržava nacionalnost; lista pokazuje i
državu porijekla i državu rada.

### 5.9 Redosljed u obračunu poteza

U istoj transakciji, poslije obračuna prihoda i ekonomije (prihod se računa
na stanju prije poteza, sa inženjerima koji su već radili u fabrici):

1. budžet države i ekonomija: efekti vještina (racionalizacija i
   produktivnost u profitu, održavanje u padu XP-a fabrika);
2. naplata održavanja univerziteta iz budžeta i pad XP-a univerziteta;
3. penzionisanje (brisanje) inženjera kojima je isteklo 40 poteza;
4. diplomiranje novih inženjera (vještina, nivo, ime);
5. gubitak posla, krug zapošljavanja iz 5.7, zatim seljenje iz 5.8;
6. XP i napredovanje zaposlenih;
7. upis prihoda poteza u statistiku. Razvoj se primjenjuje pri ulaganju
   tokom poteza.

### 5.10 Podaci, kod i API

- Tabele: `simulation_universities` (grad, ime, XP, profil, potez
  gradnje), `simulation_engineers` (ime, prezime, vještina, nivo, XP,
  nacionalnost, univerzitet, država porijekla, država rada, fabrika,
  potez diplome, potez dolaska u fabriku i državu, nezaposlen od,
  karijera JSON). Zbir penzionisanih po državi i potezu ide u
  postojeću statistiku poteza.
- Pravila u `shared/education/`: `universityPolicy.js` (cijena, nivo,
  održavanje, proizvodnja, profil), `engineerPolicy.js` (početni nivo,
  XP i napredovanje, vijek), `engineerSkillPolicy.js` (vještine i
  efekti), `engineerJobMarketPolicy.js` (privlačnost, krug
  zapošljavanja i prelazak), `engineerMigrationPolicy.js`.
- Backend: repozitorijumi univerziteta i inženjera, korak poteza
  `turnEducation`, efekti u `resolveCityEconomy` (profit, potreba za
  radnicima), u padu XP-a fabrika i u cijeni ulaganja.
- API: `POST /simulations/:id/cities/:cityId/universities`,
  `POST .../universities/:universityId/invest`,
  `PATCH .../universities/:universityId` (ime, profil),
  `GET /simulations/:id/engineers?stateId=&status=&skill=&level=&q=`,
  `GET /simulations/:id/engineers/:engineerId`.

### 5.11 UI/UX

Cilj: igrač u svakom trenutku vidi šta mu univerziteti i inženjeri
donose, bez računanja napamet. Koriste se postojeći obrasci
(`HeroKpiStrip`, kartice, segmentirani prekidači, donut grafikoni) i
paleta aplikacije.

**Vizuelni jezik vještina** (isti svuda):

| Vještina | Boja | Ikona |
|---|---|---|
| Racionalizacija | plava | zupčanik |
| Produktivnost | zelena | strelica gore |
| Razvoj | narandžasta | ključ |
| Održavanje | siva | štit |
Nivo inženjera je bedž sa brojem; boja bedža prati raspon (1–3, 4–6,
7–9, 10+), bez ograničenja broja.

**Stranica "Inženjeri"** (nova stavka menija simulacije):

- KPI traka: ukupno, zaposleni, nezaposleni, prosječan nivo, odliv i
  priliv u poslednjoj godini.
- Prekidač prikaza: tabela ili kartice.
- Tabela: ime i prezime (inicijali u krugu boje vještine), vještina,
  nivo sa trakom XP-a do sledećeg, nacionalnost, država rada, fabrika i
  grad (link), status, preostali vijek (traka 40 poteza).
- Filteri kao "čipovi": država, vještina, status, raspon nivoa; pretraga
  po imenu; sortiranje po svakoj koloni; stanje filtera ostaje u URL-u.
- Klik na inženjera otvara bočni panel: osnovni podaci, doprinos
  fabrici ("daje +4,1% profita"), karijera (poslednjih 5 promjena),
  procjena nivoa na kraju vijeka.
- Prazno stanje: objašnjenje i dugme "Izgradi univerzitet" koje vodi na
  grad.

**Stranica grada, panel "Univerziteti":**

- kartica po univerzitetu: ime (uređivanje u mjestu), nivo i traka XP-a,
  profil (padajući izbor sa opisom vještina), održavanje po potezu;
- "Šta daje": očekivani diplomci po potezu i godišnje, raspon početnog
  nivoa (mali stubičasti prikaz), raspodjela vještina po profilu;
- ulaganje XP-a sa pregledom "posle ulaganja": novi nivo, novo
  održavanje, novi broj diplomaca;
- poslednji diplomci (imena i nivoi);
- gradnja novog univerziteta sa jasnom cijenom i upozorenjem o
  održavanju.

**Fabrike:**

- Red fabrike: inicijali inženjera u krugovima boje vještine (do 5,
  zatim "+N") i zbir efekata ("−8% radnika, +12% profita").
- Detalj fabrike, kartica "Inženjeri": trake efekata po vještini prema
  Max, i red "sledeći inženjer ove vještine nivoa 3 bi dodao +x%", da se
  vidi opadajući efekat.
- Pri ulaganju u fabriku cijena prikazuje popust od razvoja
  ("300 → 252 po poenu").

**Stranica države**, kartica "Obrazovanje": univerziteti, ukupno
održavanje, inženjeri po vještini (donut), odliv i priliv po potezu
(mali linijski grafikon), BDP prema pragu od 75% svjetskog prosjeka,
upozorenje kad je država ispod praga ("Rizik odliva mozgova").

**Statistika:** nova metrika "Inženjeri" (po državi i po vještini) i
"Odliv/priliv" u postojećem prikazu serija.

**Hronika:** "Diplomirao prvi inženjer nivoa 10", "Odliv mozgova: 3
inženjera napustila državu X", "Država X sada ima najviše inženjera",
"U penziju otišlo 12 inženjera države Y".

**Objašnjivost:** svaka formula ima tooltip sa ulaznim brojevima
("P = 52 / (1 + 3 + 1) = 10,4"), da igrač razumije zašto je inženjer
izabrao fabriku ili se odselio.

**Multiplayer:** lista inženjera je javna; gradnja, profil i ulaganje
samo u sopstvenim gradovima (pravilo kao za fabrike). Igrač dobija
obavještenje kad mu inženjer ode u drugu državu.

**Odzivnost:** na uskom ekranu tabela prelazi u kartice, a bočni panel
u prozor preko cijelog ekrana.

---

## 6. Prirodne katastrofe

### 6.1 Cilj

Svijet ima sopstveni ritam. Katastrofe pogađaju gradove bez obzira na rat,
stvaraju troškove i odluke, i pune hroniku.

### 6.2 Vrste

| Vrsta | Najava | Glavna šteta |
|---|---|---|
| Zemljotres | nema | stanovništvo, infrastruktura, fabrike |
| Poplava | 1 potez | infrastruktura, rad fabrika u tom potezu |
| Suša | 1 potez | rođeni, svjetska selidba iz regiona |
| Požar | nema | infrastruktura, mala šteta fabrikama |
| Oluja | 1 potez | infrastruktura duž obale ili ravnice |
| Klizište | nema | infrastruktura jednog grada |

### 6.3 Gdje i koliko često

- Pri generisanju mape ćelije dobijaju **zone rizika** (seizmička,
  rečna, sušna, šumska), deterministički po seed-u mape. Postojeće mape
  dobijaju zone pri prvom učitavanju.
- Svaki potez seed `disaster-<simulacija>-<potez>` odlučuje da li ima
  katastrofe. Podrazumijevano očekivanje: jedna katastrofa na četiri
  poteza u cijelom svijetu.
- **Jačina** 1–5, trougaona raspodjela (jake su rijetke).
- **Područje**: krug ćelija oko centra; poluprečnik raste sa jačinom.
  Pogođeni su gradovi u krugu, centar najjače.

### 6.4 Šteta po jačini

| Vrsta | Jačina 1 | Jačina 5 |
|---|---|---|
| Zemljotres | 0.1% stanovnika, −10% infrastrukture, −5% XP fabrika | 2% stanovnika, −50% infrastrukture, −30% XP fabrika |
| Poplava | −5% infrastrukture, fabrike −20% rada u potezu | −30% infrastrukture, fabrike −80% rada u potezu |
| Suša | rođeni −20% u regionu 2 poteza | rođeni −60% u regionu 4 poteza, dvostruka svjetska selidba |
| Požar | −3% infrastrukture | −20% infrastrukture, −10% XP fabrika |

Bitka čija zona preseca područje katastrofe preskače taj krug ili dobija
umanjene fondove obje strane (bira se pri requirementu).

### 6.5 Ublažavanje

- Visoka infrastruktura smanjuje žrtve (npr. infrastruktura 200 prepolovi
  žrtve zemljotresa).
- Inženjeri vještine održavanja iz teme 5 smanjuju štetu na svojoj
  fabrici (za isti procenat kao pad XP-a).
- Država može uložiti u **civilnu zaštitu** (fond po potezu) koji smanjuje
  štetu u svim njenim gradovima, do −40%.
- Najavljene katastrofe (poplava, suša, oluja) daju potez za pripremu:
  država može platiti hitne mjere za pogođeni grad (manja šteta).

### 6.6 Odgovor posle katastrofe

- **Obnova**: infrastruktura izgubljena u katastrofi može se vratiti
  4 poteza po 50% redovne cijene.
- **UN hitna pomoć**: automatski se otvara predlog rezolucije sa mjerom
  "Ekonomska pomoć" za pogođenu državu. U običnoj simulaciji GM ga
  prihvata jednim klikom, u multiplayeru se glasa.
- Pomoć druge države ide postojećim transferom budžeta (grant) sa oznakom
  "humanitarna pomoć", što se vidi u hronici.

### 6.7 Podešavanja i uloga game mastera

- Prekidač po simulaciji i učestalost: isključeno, rijetko, normalno,
  često.
- U običnoj simulaciji GM može ručno izazvati katastrofu (vrsta, jačina,
  centar na mapi) i otkazati najavljenu.
- U multiplayeru katastrofe su automatske, bez ručnih alata (GM alati su
  isključeni).

### 6.8 Mjesto u potezu

Katastrofa se obračunava posle bitaka, a prije budžeta i ekonomije
poteza, da porez i profit tog poteza već osjete štetu. Najave se upisuju
na kraju poteza za sledeći potez.

### 6.9 Podaci, API i ekrani

- Tabele: `simulation_disasters` (potez, vrsta, jačina, centar,
  poluprečnik, status: najavljena, izvršena, otkazana),
  `simulation_disaster_damages` (grad, vrsta štete, iznos),
  `simulation_map_hazard_zones`; podešavanja u tabeli simulacija.
- Pravila u `shared/disasters/`: `disasterRollPolicy.js`,
  `disasterDamagePolicy.js`, `hazardZonePolicy.js`.
- API: `GET /disasters`, `POST /disasters` (samo obična simulacija),
  `DELETE /disasters/:id` (otkazivanje najave), `PATCH` podešavanja.
- Ekrani: sloj "Rizici i katastrofe" na mapi, baner na stranici
  pogođenog grada sa štetom i dugmetom obnove, stranica "Katastrofe" sa
  istorijom, događaji u hronici.

### 6.10 Predlog high-level teksta (za čovjeka)

> U svijetu se dešavaju prirodne katastrofe (zemljotres, poplava, suša,
> požar, oluja, klizište) u zonama rizika na mapi. Katastrofa ima jačinu
> i područje i pogađa stanovništvo, infrastrukturu i fabrike gradova u
> tom području. Neke katastrofe se najavljuju potez ranije. Država
> ublažava štetu infrastrukturom i civilnom zaštitom, a posle katastrofe
> može jeftinije obnoviti grad i dobiti UN pomoć. Katastrofe se mogu
> isključiti po simulaciji.

### 6.11 Kandidati za softverske requirements

- Zone rizika na mapi.
- Izbor katastrofe, jačina, područje i najava.
- Šteta po vrsti i jačini.
- Ublažavanje i civilna zaštita.
- Obnova i automatski predlog UN pomoći.
- Podešavanja i GM alati.
- Prikaz na mapi, gradu i stranici katastrofa.

---

## 7. Ideja: troškovi održavanja vojske

### 7.1 Kako radi danas

Održavanje postoji samo kod AI kompanija (linije, skladište, podrška).
Država kupljeno naoružanje drži zauvijek bez troška; isto važi za UN
vojsku. Jedini stalni trošak vojske je starenje, a ono smanjuje snagu, ne
budžet. Plan u temi 4 uvodi plate oficira (inženjeri iz teme 5 nemaju
platu, država plaća održavanje univerziteta), pa bi bez
ove teme ljudi koštali, a tenkovi ne.

### 7.2 Pravilo

Svaki stek naoružanja košta po potezu:

`održavanje = količina × cijena novog komada × stopa kategorije × dodatak za starost`

- **Cijena novog komada** je cijena po baznim parametrima steka
  (`base_attack/defense/health`, postojeća formula cijene). Modernizacija
  podiže i održavanje.
- **Stopa kategorije** (početno): oklopna vozila, artiljerija i tenkovi
  1.5%, PVO 2%, helikopteri i avioni 2.5%.
- **Dodatak za starost**: `1 + 0.5 × (1 − stanje)`. Staro naoružanje
  vrijedi manje, a održavanje mu raste, do +37.5% pri najnižem stanju
  od 25%.

Red veličine: tenk 100/100/100 košta 25 500 EUR, održavanje mu je oko
380 EUR po potezu. Sto takvih tenkova je oko 38 000 EUR po potezu. Država
od 50 000 km² sa 150 000 stanovnika ima bruto prihod reda 300 000 do
500 000 EUR, pa takva vojska troši oko desetine prihoda.

### 7.3 Status spremnosti jedinice

Svaka jedinica (grupa tipa jedinica) ima status. Holding prenosi izabrani
status na sve svoje jedinice.

| Status | Održavanje | U bici | Prelaz u aktivno |
|---|---:|---|---|
| Aktivna | 100% | puna snaga | — |
| Rezerva | 30% | 60% ATK i DEF prvi krug, pa puna snaga | 1 potez |
| Konzervacija | 10% | ne može u bitku | 2 poteza |

- Aktivacija košta jednokratno 5% vrijednosti naoružanja jedinice.
- Jedinica u aktivnoj bici mora biti aktivna; prelaz u rezervu ili
  konzervaciju je blokiran dok je angažovana, isto kao danas brisanje.
- U konzervaciji starenje teče upola sporije (oprema je uskladištena).
  Pravilo starenja ostaje isto, samo se računa sa umanjenim protokom
  vremena za te stekove.

### 7.4 Neplaćeno održavanje

Održavanje je obavezno i naplaćuje se u koraku budžeta, kao UN taksa:
budžet smije otići u minus. Svaka vojska ima **spremnost** od 0 do 100%:

- u potezu kada je budžet države posle održavanja negativan, spremnost
  svih njenih vojski pada za udio neplaćenog dijela (najviše 20% po
  potezu);
- kada država ponovo plaća, spremnost raste 10% po potezu;
- spremnost množi ATK i DEF vojske na ulazu u krug bitke.

Spremnost ne dira starenje ni stanje steka, pa postojeće pravilo da se
umanjenja stanja ne gomilaju ostaje netaknuto.

### 7.5 Veze sa drugim temama

- **AI komandant UN-a (2)** plaća održavanje iz okvira UN vojske i
  koristi rezervu i konzervaciju kada okvir ne pokriva sve.
- **Generali (4)**: osobina Logističar smanjuje održavanje jedinice kojom
  komanduje za 10%.
- **Hronika**: država koja ne plaća održavanje, pad spremnosti ispod
  50%, velika demobilizacija.
- **Prodaja i povlačenje** odmah gase održavanje tih komada; mirovna
  odredba razoružanja ga smanjuje.
- Spremnost ulazi u bitku istom verzijom pravila kao komandni množilac
  (`battle-v6`), pa ove dvije stvari idu zajedno.

### 7.6 Kompatibilnost

Prekidač po simulaciji. Za nove simulacije podrazumijevano uključen; za
postojeće isključen dok ga GM ne uključi, da se budžeti starih
simulacija ne promijene preko noći.

### 7.7 Podaci, kod i ekrani

- Kolona `readiness_status` na `simulation_army_groups`, kolona
  `readiness` na `simulation_armies`, tabela
  `simulation_army_upkeep_turns` (država, vojska, potez, iznos, plaćeno).
- Pravilo `shared/weapons/upkeepPolicy.js`, oslonjeno na postojeću formulu
  cijene, da koeficijenti ne postoje dva puta.
- Obračun u koraku budžeta poteza, posle prihoda, prije UN takse.
- Ekrani: "Održavanje / potez" u komandnoj traci vojske, oznaka statusa na
  kartici jedinice u org-chartu i akcija "Promijeni status", rashodi vojske
  na kartici Ekonomija države, novi pokazatelj u statistici.

### 7.8 Predlog high-level teksta (za čovjeka)

> Naoružanje košta održavanje svaki potez, srazmjerno vrijednosti,
> kategoriji i starosti. Jedinica može biti aktivna, u rezervi ili u
> konzervaciji: rezerva i konzervacija su jeftinije, ali traže vrijeme
> za aktivaciju i slabije su ili nedostupne za bitku. Država koja ne
> plaća održavanje gubi spremnost vojske.

### 7.9 Kandidati za softverske requirements

- Održavanje po steku i kategoriji.
- Status spremnosti jedinice i aktivacija.
- Spremnost vojske i neplaćeno održavanje.
- Prekidač po simulaciji.
- Prikaz u vojsci, državi i statistici.

---

## 8. Ideja: starosna struktura stanovništva

### 8.1 Kako radi danas

Grad ima jedan broj stanovnika i sastav po nacionalnostima. Svi
stanovnici su radna snaga, umiru istom stopom od 0.6% i rađaju se iz
svjetskog fonda. Nema djece ni penzionera.

### 8.2 Model

- Svaki grad ima **starosne grupe od po 5 godina**: 0–4, 5–9, …, 80–84 i
  85+, ukupno 18 grupa.
- Starosna struktura se vodi po gradu, ne po nacionalnosti: pretpostavka
  je da sve nacionalnosti u gradu imaju istu piramidu. Tako je 18 redova
  po gradu umjesto 18 po svakoj nacionalnosti.
- Svaki potez 1/20 svake grupe prelazi u sledeću (5 godina = 20 poteza).
  Raspodjela je cjelobrojna, metodom najvećeg ostatka koja već postoji.
- Za prikaz i pravila grupe se sabiraju u tri kategorije: **djeca**
  (0–17), **radno sposobni** (18–64), **penzioneri** (65+).

### 8.3 Rođenja i smrtnost

- Rođeni ulaze u grupu 0–4. Svjetski fond rođenih i podjela po gradovima
  ostaju kao danas, samo se računaju na broj žena u grupama 20–44 umjesto
  na cijeli grad (pola grupe, bez posebnog modela pola).
- Smrtnost zavisi od grupe: niska kod mladih, visoka kod starih. Konstante
  se kalibrišu tako da početna piramida daje prosjek od 0.6%, isti kao
  danas.
- Početna piramida za nove i postojeće simulacije je ista standardna
  piramida stabilnog stanovništva.

### 8.4 Radna snaga i porez

- **Radna snaga** = radno sposobni × stopa učešća (početno 85%), umjesto
  fiksnih 60% iz korekcije K1.
- Nezaposlenost se računa u odnosu na radnu snagu.
- Djeca ne plaćaju porez. Penzioneri primaju **penziju** iz budžeta
  države (početno 0.5 EUR po potezu), novi rashod.
- Porez po zaposlenom i nezaposlenom se kalibriše tako da država na
  startu ima isti porez kao danas. Razlika se vidi tek kroz vrijeme:
  država koja stari plaća više penzija i ima manje radnika.

### 8.5 Selidbe, rat i katastrofe

- Selidbe zbog posla (unutar države, svjetska, program imigracije) nose
  uglavnom ljude od 18 do 39 godina. Izvorni grad stari brže, a odredište
  se podmlađuje. To je realan "odliv mladih".
- Iseljavanje iz okupacije i izbjeglice nose sve grupe srazmjerno.
- Zemljotres i druge katastrofe ubijaju srazmjerno, a epidemije, ako se
  uvedu, više pogađaju stare.

### 8.6 Veze sa drugim temama

- **Akademije (4)** isto; grad koji stari ima manje kadeta.
- **Kadar** ima godine iz iste skale, pa se penzionisanje oficira
  poklapa sa piramidom (inženjeri iz teme 5 rade fiksnih 10 godina).
- **Dodatak za rođene (M5)** dobija pravu, odloženu posljedicu: dijete
  rođeno danas ulazi u radnu snagu za 18 godina (72 poteza).
- **Hronika**: "Penzioneri prešli 25% stanovništva", "Najmlađa država
  svijeta".
- **Statistika**: starosna piramida države i svijeta, udio radno sposobnih
  kroz vrijeme.

### 8.7 Podaci, kod i ekrani

- Tabela `simulation_city_age_groups` (grad, grupa, broj), snimak po državi
  u statistici poteza.
- Pravilo `shared/economy/agePolicy.js` (starenje, smrtnost po grupi,
  početna piramida); izmjene u `populationPolicy.js`,
  `employmentPolicy.js` i modelu stanovništva poteza.
- Ekrani: piramida na stranici grada i države (pored kartice
  Nacionalnosti), kolona "Udio radno sposobnih" u tabeli gradova, penzije
  u strukturi rashoda države.

### 8.8 Predlog high-level teksta (za čovjeka)

> Stanovništvo grada ima starosnu strukturu po grupama od pet godina.
> Ljudi stare, rođeni ulaze u najmlađu grupu, a smrtnost zavisi od
> godina. Radnu snagu čine samo radno sposobni, djeca ne rade, a
> penzioneri primaju penziju od države. Selidbe zbog posla nose uglavnom
> mlade. Univerziteti i akademije upisuju mlade iz svog grada.

### 8.9 Kandidati za softverske requirements

- Starosne grupe grada i starenje po potezu.
- Smrtnost po grupi i rođeni iz grupa 20–44.
- Radna snaga, porez i penzije.
- Starosni profil selidbi.
- Početna piramida i prevod postojećih simulacija.
- Piramida u prikazu i statistici.

---

## 9. Ideja: događaji sa odlukom

### 9.1 Cilj

Hronika javlja šta se desilo. Događaji sa odlukom traže od države da
izabere šta će uraditi. Svaki događaj je kratka situacija sa dva ili tri
izbora i jasnom cijenom. Potez tako ima sadržaj i kada nema rata.

### 9.2 Okidači

Događaj nastaje iz stanja igre, ne nasumično iz praznog:

- svaki šablon ima **uslov** (npr. fabrika nivoa 8+ u gradu sa platom
  iznad 1.2), **težinu**, i **hlađenje** po državi (isti šablon ne dolazi
  češće od jednom u 8 poteza);
- posle poteza svaka država dobija 0–2 događaja; izbor je deterministički
  po seed-u simulacije, poteza i države.

### 9.3 Primjeri šablona

| Događaj | Uslov | Izbori |
|---|---|---|
| Štrajk u fabrici | fabrika visokog nivoa, plata raste (M1) | povisi plate (−profit 4 poteza); razbij štrajk (fabrika ne radi 1 potez, −XP); čekaj (50% šanse za oba) |
| Protest nezaposlenih | nezaposlenost grada iznad 30% | javni radovi (trošak, +infrastruktura); obećanje (ništa sad, protest se vraća jači) |
| Ponuda za kupovinu fabrike | država u minusu | prodaj AI kompaniji (novac odmah, fabrika nestaje); odbij |
| Odliv mozgova | inženjeri spremni za seljenje (5.8) | jednokratni podsticaj (trošak, seljenje blokirano 8 poteza); pusti ih da odu |
| General traži unapređenje mimo reda | general sa osobinom Hrabar, rat traje | unaprijedi (preskače staž); odbij (šansa da ode u penziju) |
| Izum na univerzitetu | fakultet nivoa 5+, doktor nauka | finansiraj (trošak, trajni bonus fakulteta); prodaj patent AI firmi (novac) |
| Najava poplave | tema 6 | evakuacija (trošak, manje žrtava); nasipi (veći trošak, manja šteta infrastrukturi); ništa |
| Veterani traže penzije | velika vojska u rezervi (tema 7) | isplati (trošak); demobiliši jedinicu (manje održavanje, manja vojska) |
| Starenje grada | penzioneri iznad 30% (tema 8) | dodatak za rođene u tom gradu; program imigracije |
| Nesreća u akademiji | akademija | istraga (trošak); zataškaj (ništa, rizik u hronici) |

### 9.4 Efekti

Efekti koriste samo postojeće poluge, sa liste dozvoljenih tipova:

- promjena budžeta države;
- promjena infrastrukture grada ili XP-a fabrike;
- privremeni množilac na porez, profit, rođene ili spremnost vojske,
  sa trajanjem u potezima;
- izmjena kadra (XP, osobina, unapređenje, odlazak);
- odloženi efekat koji se izvršava u zadatom potezu (npr. "protest se
  vraća za 4 poteza").

Novi tip efekta zahtijeva izmjenu requirementa; šabloni se ne smiju
širiti mimo liste.

### 9.5 Tok

- Događaji se generišu posle commit-a poteza, zajedno sa hronikom.
- Država ima rok do sledećeg poteza. Ako ne izabere, primjenjuje se
  **podrazumijevani izbor** šablona (obično "čekaj" ili "ništa").
- Izbor se primjenjuje odmah i atomski; odloženi efekti idu u tabelu
  zakazanih efekata.
- Ishod javnih događaja ulazi u hroniku narednog poteza.

### 9.6 Obična simulacija i multiplayer

- **Obična:** game master vidi listu "Događaji svijeta" za sve države,
  bira izbore ili pušta podrazumijevane. Može isključiti kategorije
  događaja ili sve.
- **Multiplayer:** svaki igrač dobija događaje samo svojih država u traci
  igrača, sa oznakom na dugmetu. Izbori su privatni. "Spreman" sa
  neodlučenim događajem traži potvrdu da važi podrazumijevani izbor.

### 9.7 Podaci, kod i ekrani

- Šabloni u kodu: `shared/events/eventCatalog.js` (uslov, težina,
  hlađenje, izbori, efekti), `shared/events/eventEffectPolicy.js`.
- Tabele: `simulation_state_events` (instanca, država, potez, izbori,
  status, izabrano, rok), `simulation_scheduled_effects`,
  `simulation_temporary_modifiers`.
- API: `GET /events`, `POST /events/:eventId/decision`.
- Ekrani: prozor "Odluke" posle prozora hronike, oznaka broja neodlučenih
  događaja u meniju simulacije, istorija odluka na stranici države.

### 9.8 Predlog high-level teksta (za čovjeka)

> Posle poteza država može dobiti događaj koji proističe iz njenog stanja
> (štrajk, protest, izum, ponuda, najava katastrofe) sa dva ili tri
> izbora i jasnim posljedicama. Ako država ne izabere do sledećeg poteza,
> važi podrazumijevani izbor. Game master u običnoj simulaciji odlučuje
> za sve države ili isključuje događaje; u multiplayeru svaki igrač
> odlučuje za svoje države.

### 9.9 Kandidati za softverske requirements

- Katalog šablona sa uslovima, težinom i hlađenjem.
- Izbor događaja po državi i potezu.
- Lista dozvoljenih efekata, privremeni množioci i zakazani efekti.
- Rok i podrazumijevani izbor.
- Prikaz i odlučivanje u običnoj simulaciji i multiplayeru.

---

## 10. Ideja: industrijske grane fabrika

### 10.1 Kako radi danas

Sve fabrike imaju ista pravila. Ime ("Čeličana Iskra", "Fabrika
elektronike Zora") dolazi iz skupa vrsta u `factoryNamePolicy.js`, ali je
samo kozmetika.

### 10.2 Grane

| Grana | Profit po radniku | Radna mjesta | Osjetljivost |
|---|---:|---:|---|
| Metalurgija | ×1.2 | ×0.9 | zemljotres |
| Mašinogradnja | ×1.1 | ×1.0 | — |
| Hemija | ×1.3 | ×0.7 | požar (dvostruka šteta) |
| Elektronika | ×1.5 | ×0.6 | traži infrastrukturu grada 100+ |
| Prehrambena | ×0.8 | ×1.3 | suša |
| Laka industrija | ×0.7 | ×1.5 | — |

Konstante su birane tako da prosjek grana daje približno današnji
profit, pa postojeća ekonomija ne puca.

Ključna razlika je **radno ili kapitalno intenzivna** grana:

- laka i prehrambena industrija zapošljavaju mnogo ljudi za malo
  profita po radniku: dobar izbor kada je nezaposlenost visoka;
- elektronika i hemija daju mnogo profita sa malo ljudi: izlaz iz
  nestašice rada iz teme 1.

Tako izbor grane postaje odgovor na stanje tržišta rada, a ne samo
"gradi još nivoa".

### 10.3 Izbor i promjena grane

- Grana se bira pri gradnji fabrike; predlog imena prati granu.
- Postojeće fabrike dobijaju granu po vrsti iz imena: Čeličana, Livnica i
  Rudnik su metalurgija; Hemijska industrija, Rafinerija i Papirnica su
  hemija; Fabrika elektronike i Kablovi su elektronika; Mlin, Pivara i
  Duvanska industrija su prehrambena; Fabrika obuće i Tekstilni kombinat
  su laka industrija; ostalo je mašinogradnja. Preimenovane fabrike bez
  prepoznatljive vrste dobijaju mašinogradnju.
- **Prestrukturiranje** u drugu granu košta 30% XP-a fabrike.

### 10.4 Klasteri

- Tri ili više fabrika iste grane u istom gradu: +5% profita tim
  fabrikama.
- Pet ili više fabrika iste grane u državi: dodatnih +3%.
- Gradovi tako dobijaju identitet ("čelični grad", "grad elektronike"),
  a hronika to može da prati.

### 10.5 Inženjeri po granama

Veza sa temom 5: svaka grana ima jednu ključnu vještinu inženjera. U
toj vještini zbir nivoa S (5.4) se računa × 1,5, pa grana prirodno
traži svoj profil univerziteta.

| Grana | Ključna vještina |
|---|---|
| Metalurgija | Održavanje |
| Mašinogradnja | Racionalizacija |
| Hemija | Razvoj |
| Elektronika | Razvoj |
| Prehrambena | Produktivnost |
| Laka industrija | Racionalizacija |

Automatizacija (M4) je najefikasnija u elektronici i mašinogradnji, a
najslabija u lakoj industriji.

### 10.6 Kasnije faze (van prve verzije)

AI kompanije kupuju poluproizvode od grana država: metalurgija za tenkove
i oklopna vozila, elektronika za PVO i avione. Država sa jakom granom
dobija prihod, a firme niži trošak. Ovo je prirodna veza ekonomije
država i tržišta oružja, ali dira troškove firmi, pa ide posebno.

### 10.7 Podaci, kod i ekrani

- Kolona `branch` na `simulation_factories`, prevod postojećih fabrika po
  vrsti iz imena.
- Pravilo `shared/economy/factoryBranchPolicy.js` (množioci, klasteri,
  prestrukturiranje, ključna vještina); izmjene u
  `factoryPolicy.js` i `employmentPolicy.js` kao množioci.
- Ekrani: izbor grane u kartici "Nova fabrika", ikonica grane u redu
  fabrike, filter po grani na stranici Fabrike, oznaka klastera na
  stranici grada, struktura industrije po granama u statistici.

### 10.8 Predlog high-level teksta (za čovjeka)

> Svaka fabrika pripada industrijskoj grani (metalurgija, mašinogradnja,
> hemija, elektronika, prehrambena i laka industrija). Grane se razlikuju
> po profitu po radniku, broju radnih mjesta i osjetljivosti na
> katastrofe. Više fabrika iste grane u gradu i državi daje bonus.
> Fabrika može promijeniti granu uz gubitak iskustva. Inženjeri daju
> najveći bonus u granama kojima odgovara njihova vještina.

### 10.9 Kandidati za softverske requirements

- Grane i njihovi množioci.
- Izbor grane pri gradnji i prevod postojećih fabrika.
- Prestrukturiranje.
- Klasteri.
- Ključna vještina inženjera po grani.
- Prikaz u fabrikama, gradu i statistici.

---

## 11. Redosled, zavisnosti i otvorena pitanja

### 11.1 Predloženi redosled

| Faza | Tema | Zašto tad |
|---|---|---|
| 1 | Puna zaposlenost: korekcije K1–K5 (1) | Popravlja ekonomiju prije nego što univerziteti dodaju bonuse |
| 2 | Prirodne katastrofe (6) | Samostalna, koristi samo gradove i mapu |
| 3 | Industrijske grane (10) | Samostalna; daje osnovu za raspored inženjera |
| 4 | Starosna struktura (8) | Zamjenjuje fiksnu radnu snagu iz K1; univerziteti i akademije upisuju mlade |
| 5 | Civilno školstvo (5) | Samostalno; univerziteti, inženjeri sa vještinama (revidirano 07.10.2026.) |
| 6 | Nove mehanike tržišta rada M1–M5 (1) | Automatizacija se usklađuje sa racionalizacijom iz teme 5 |
| 7 | Događaji sa odlukom (9) | Najbogatiji kad postoje plate, kadar, katastrofe i grane |
| 8 | AI komandant UN vojske (2) | Samostalan, ali zahtijeva novu UN mjeru i pravila pristupa |
| 9 | Održavanje vojske (7) i vojno školstvo (4) | Oba diraju ulaz u bitku (`battle-v6`), pa idu zajedno i posljednja |

AI komandant se može pomjeriti ranije ako je multiplayer prioritet, jer
popravlja zamrznute UN vojske. Održavanje bez spremnosti u bici (samo
trošak i statusi) može ići i ranije, uz ekonomske faze.

### 11.2 Zavisnosti

- Sve teme šalju događaje u već implementiranu Hroniku.
- Tema 5 ne zavisi ni od jedne druge teme.
- Automatizacija (M4) iz teme 1 se preklapa sa vještinom
  racionalizacije iz teme 5; pri razradi M4 treba odlučiti da li je
  zamjenjuje ili dopunjuje.
- Kadeti (tema 4) izlaze iz radne snage tek kad postoji K1 ili tema 8.
- Tema 8 zamjenjuje fiksni udio radne snage iz K1.
- Ustupanje oficira UN-u traži i temu 2 i temu 4.
- Spremnost vojske iz teme 7 i komandni množilac iz teme 4 dijele novu
  verziju pravila bitke.
- Događaji (9) koriste stanja iz tema 1, 4, 5, 6, 7, 8 i 10, ali rade i
  sa podskupom šablona.

### 11.3 Pitanja za odluku

1. Da li kadeti i oficiri treba da plaćaju porez kao nezaposleni, ili
   da budu potpuno van poreza?
2. Da li plata (M1) treba da dira porez po zaposlenom ili samo profit
   fabrike?
3. UN komandant: da li smije sam da pošalje UN jedinice u bitku pod
   mandatom, ili to uvijek radi igrač ili GM?
4. Da li je ograničenje komandnog efekta od ±10% po strani prihvatljivo,
   ili treba manje?
5. Katastrofa u zoni bitke: preskočen krug ili umanjeni fondovi?
6. Imena kadra: jedan zajednički skup imena, ili skup po nacionalnosti
   (svaka država dobija svoj "jezik" imena)?
7. Održavanje vojske u postojećim simulacijama: isključeno dok ga GM ne
   uključi, ili odmah uključeno uz prelazni period?
8. Da li stopa održavanja treba da bude ista za sve države, ili da zavisi
   od ekonomije (npr. skuplje u državi sa višim platama)?
9. Starosna struktura: da li je dovoljno da sve nacionalnosti u gradu
   dijele istu piramidu, ili je bitno pratiti starost po nacionalnosti?
10. Penzija: fiksan iznos po penzioneru, ili procenat prihoda koji država
    bira kao politiku?
11. Događaji: koliko događaja po državi i potezu je prijatno, i da li
    game master u običnoj simulaciji treba da ih dobija za sve države ili
    samo za izabrane?
12. Grane: da li prevod postojećih fabrika po imenu odgovara, ili sve
    postojeće fabrike treba da krenu kao mašinogradnja?
