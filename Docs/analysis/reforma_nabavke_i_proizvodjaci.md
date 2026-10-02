# AI kompanije za naoružanje: realno tržište, ugovori i agenti koji uče

Datum: 28.09.2026. · Status: **revizija 4 — implementirano, čeka pregled.** · Revizija 4 zamjenjuje LLM direktora klasičnim AI agentom: skupom parametrizovanih pravila i formula koji uči samo korekcijom parametara prema tržištu (odluka GM-a, 1.6 i 9). Dopuna 4.1: misija nema slobodan tekst (samo podaci koje pravila čitaju), parametri nemaju uske raspone nego logičke granice, a agent ih pomjera korak po korak svaki potez uz eksperimente jedan za drugim (9.3, 9.4, 10.2). Revizija 3 je u reviziju 2 ugradila ostale odluke GM-a. Promjene u odnosu na reviziju 1 pobrojane su u odjeljku 2.

> **Cilj:** sedam kompanija za naoružanje, svaka vođena sopstvenim AI agentom, ponaša se kao stvarna firma. Firma proizvodi, razvija nove generacije, ulazi u kategorije i izlazi iz njih, pregovara i odlučuje o ugovorima, upravlja novcem i uči iz rezultata. Tržište koje te firme oblikuju zato postaje realno: nestašice, viškovi, cjenovna konkurencija, čekanje isporuke i tehnološka utrka nastaju iz njihovih odluka, a ne iz scenarija.

**Kako čitati:**

| Dio | Odjeljci | Sadržaj |
|---|---|---|
| A. Koncept | 1–4 | Pregled, potvrđene odluke, korekcije revizije 1, polazno stanje, principi (≈10 min) |
| B. Mehanike kompanije | 5–8 | Šta firma posjeduje, politike ponašanja, ugovori, obračun poteza i sjednica uprave |
| C. AI agent | 9–10 | Parametrizovana pravila i formule, misije, parametri, ulazi i izlazi, korekcija parametara prema tržištu |
| D. UI/UX | 11 | Refaktor Vojnog marketa i novi meni „Kompanije“ sa karticom po kompaniji |
| E. Implementacija | 12–15 | Arhitektura, faze, provjere, requirements i dijagrami |
| Dodaci | A–C | Balansne konstante, provjereni primjeri, fiksna baza naziva |

Svi procenti i iznosi su **početni balans**: jedna verzionisana politika koja se kalibriše scenarijima iz odjeljka 14. Ne predstavljaju tvrdnju o stvarnoj vojnoj industriji. Brojke u primjerima provjerene su izolovanim proračunom, bez pokretanja aplikacije.

---

## 1. Brzi pregled

### 1.1. Ko vodi tržište

- Postoji **sedam stalnih kompanija (C01–C07)**. Samostalne su: nisu državne kompanije ni gradske fabrike. AI upravljanje se ne isključuje, a stari market bot se ukida.
- **GM upravlja državama i odlučuje šta one kupuju. Svaku kompaniju vodi njen AI agent:** proizvodnju, cijene, razvoj, kategorije, ugovore i novac.
- **Agent je klasični AI: skup parametrizovanih pravila i formula**, bez jezičkog modela i neuronske mreže. Pravila računaju troškove, rokove, kapacitet, cijene i korisnost svake opcije, a politika odlučivanja bira opcije prema misiji i parametrima firme. Validator provjerava svaku odluku, pa agent ne može prekršiti pravila igre niti izmisliti novac ili robu.
- **Svaka kompanija ima drugačiju misiju**, npr. „najbolji avioni na tržištu“ ili „najpovoljnije naoružanje“. Misija određuje šta je za tu firmu uspjeh, pa se firme ponašaju različito od prvog poteza (9.3).
- Agent ima **tri sloja podešavanja**:
  - **misiju**, zadatu pri kreiranju: fokus kategorija, pozicije proizvoda, nagib početnih parametara i težine ciljeva (težine mijenja GM). Misija nema slobodan tekst, jer pravila čitaju samo ove podatke;
  - **pravila igre** (globalna politika tržišta, postavlja GM);
  - **parametre**, koje agent sam pomjera korak po korak, gore ili dole, dok tržište i ciljevi to opravdavaju. Nema uskih raspona: granice su samo logičke (npr. avans 0–100%). GM može direktno postaviti vrijednost.

### 1.2. Kako kupuješ

**Svaka nabavka ide kroz ugovor sa jednom kompanijom**, bilo da je roba na stanju ili tek treba da se proizvede. Tendera nema.

1. Na marketu biraš državu za koju kupuješ. Za proizvode svih kompanija vidiš cijenu, zalihu, prvi rok proizvodnje i pouzdanost firme, zajedno sa budžetom i UN ograničenjima te države.
2. Izabereš proizvod, količinu i ciljnu vojsku ili jedinicu, pa tražiš ponudu. Isto možeš pokrenuti i sa stranice vojske.
3. Firma sastavlja **ponudu ugovora prema tome šta ima na stanju i koliko može proizvesti**. Ako ima 30 komada, a tražiš 20, nudi predaju odmah uz punu uplatu. Ako ima 8, nudi 8 odmah i 12 u serijama uz avans i rate, ili sve kasnije po nižoj cijeni. Može ponuditi do tri varijante.
4. O ponudi pregovaraš: mijenjaš količinu, rokove, avans ili popust. Kompanija odgovara kontraponudom ili konačnom ponudom, najviše u tri kruga i uz obrazloženje iz brojki.
5. Potpisuješ ugovor. Roba ulazi u vojsku tek kada se njen dio plati i preda: roba sa stanja pri potpisu, a proizvedene serije po rasporedu. Ako firma kasni, plaća penal. Ako kasniš ti, ugovor se pauzira i tvoja kreditna ocjena kod te firme pada.
6. Firme mogu i same poslati **ponudu ugovora državi**, na primjer državi u ratu ili korisniku starijeg modela. Takva ponuda te ni na šta ne obavezuje dok je ne potpišeš.

### 1.3. Šta kompanije rade same

| Situacija | Ponašanje kompanije |
|---|---|
| Zaliha se ne prodaje | Traži uzrok i pauzira proizvodnju za skladište. Postepeno spušta cijenu ili nudi povoljnije uslove, a praznu liniju stavlja u mirovanje ili konzervaciju. Robu ne briše, nego je prodaje dok god se to isplati. |
| Sve se rasprodaje | Podiže cijenu u granicama i preusmjerava linije. Finansira proširenje, koje košta, traje i postepeno se uhodava. |
| Proizvod zastarijeva ili konkurent ima bolji | Pokreće nasljednika: jeftiniju nadogradnju (novu verziju, npr. T-72A → T-72B) ili novu porodicu (npr. T-80). Zalihu starog modela planski troši, a stari model zadržava kao jeftiniju opciju dok se prodaje. |
| Kupci biraju cijenu umjesto performansi | Razvija ekonomičnu varijantu nižeg troška. |
| Kategorija je privlačna, a firma joj je tehnološki blizu | Ulazi u susjednu kategoriju (npr. tenkovi → oklopna vozila) razvojem kompetencije i nove linije. |
| Kategorija dugo ne donosi novac | Prelazi u „žetvu“: ne pokreće novi razvoj, rasprodaje zalihu, konzerviše ili prodaje linije i izlazi iz kategorije. |
| Konkurent spusti cijenu | Prati ga samo dok nova proizvodnja ostaje profitabilna. Inače nudi bolje uslove ili bolji proizvod, bez cjenovnog rata ispod minimalne marže. |
| Kupac kasni s ratama | Od tog kupca traži veći avans, manje rata ili plaćanje unaprijed. |
| Počne rat ili raste budžet države | Povećava procjenu tražnje za relevantne kategorije i oprezno puni zalihu. Kupce ne izmišlja. |
| Firma ostaje bez novca | Ulazi u krizni režim: reže troškove, rasprodaje zalihu, konzerviše linije, koristi kreditnu liniju i po potrebi prodaje liniju. Firma i dalje ostaje jedna od sedam. |
| Firma ima višak novca | Firma je sama svoj vlasnik i novac ne isplaćuje. Sve iznad rezerve ide u razvoj novog naoružanja, istraživanje i nove linije kada za njih postoji tražnja. |

### 1.4. Kako agent uči

1. **Procjene (svaki potez, računa kod):** tražnja po proizvodu i kategoriji, vjerovatnoća prihvatanja ponuda, pouzdanost svakog kupca, šta kupci najviše cijene (cijena, borbena moć, rok) i koliko javni signali (rat, budžet) zaista najavljuju kupovine.
2. **Korekcija parametara prema tržištu (svaki potez):** ako kupci odbijaju ponude, firma postaje popustljivija; ako se roba rasprodaje, podiže ciljnu zalihu i cjenovni stav; ako zaliha stoji, smanjuje ih; ako kupci kasne sa ratama, traži veći avans. Svaka korekcija je jedan korak, a poslije nje parametar miruje dva poteza da se vidi efekat (10.2-A).
3. **Eksperimenti (jedan za drugim):** agent probno pomjeri parametar najslabijeg cilja, na primjer ciljnu zalihu sa 1,5 na 1,25 poteza. Kod četiri poteza prati rezultat i daje presudu, pa se promjena zadržava ili vraća; vraćeni korak se kasnije proba u suprotnom smjeru (10.2-B).
4. **Kalibracija (kod):** poređenje očekivanog i stvarnog. Ako su ulaganja ostvarila 70% prognozirane prodaje, buduće prognoze se umanjuju.

Sve računa kod, deterministički: isti presjek tržišta i isti parametri daju iste odluke. Dnevnik pokazuje koji podatak je doveo do odluke i zašto se koji parametar pomjerio.

### 1.5. Šta vidiš i kontrolišeš

- **Vojni market** (refaktor) ima kartice Ponude · Pregovori · Ugovori i obaveze · Pregled tržišta · Arhiva. Panel starog bota i generički katalog se uklanjaju.
- **Novi meni „Kompanije“** ima karticu „Industrija“ za poređenje i **po jednu karticu za svaku kompaniju**. Unutar kompanije su Pregled · Proizvodi · Proizvodnja · Ugovori · Finansije · Razvoj · Agent · Uredi.
- U kartici „Agent“ vidiš misiju onako kako je čitaju pravila, uređuješ težine ciljeva (uz pregled najslabijeg cilja prije čuvanja) i po potrebi postavljaš vrijednost parametra. Tu pratiš stanje učenja, korake parametara prema tržištu, eksperimente sa presudama i dnevnik odluka sa obrazloženjima i filterom.

### 1.6. Potvrđene odluke

GM je 28.09.2026. potvrdio sljedeće:

| # | Pitanje | Odluka |
|---:|---|---|
| 1 | Javni signali (ratovi, budžeti, UN mjere, sastav vojski) kao ulaz agenta | **Da**, samo za prognozu; mehanike rata se ne mijenjaju |
| 2 | Kreditna linija kompanija | **Da**, konzervativna i vezana za potpisane ugovore |
| 3 | Penali za kašnjenje kompanije | **Da**: 1% vrijednosti serije po potezu, najviše 5% |
| 4 | Neizvjesnost razvoja | **Ne.** Razvoj je predvidiv: planirani napredak, trajanje i cijena se ostvaruju tačno. |
| 5 | Isplata viška novca | **Ne postoji.** Firma je sama svoj vlasnik, a novac ide u razvoj, istraživanje i nove linije (5.7). |
| 6 | Način nabavke | **Uvijek ugovor sa jednom kompanijom**, i za robu na stanju; **tendera nema**. Proaktivne ponude firmi ostaju, jer i one vode u ugovor sa jednom firmom. |
| 7 | Ciljevi agenata | **Uvijek različiti**: svaka firma ima sopstvenu misiju (9.3) |
| 8 | Vrsta agenta | **Klasični AI: parametrizovana pravila i formule**, bez LLM-a i neuronske mreže; uči samo korekcijom parametara prema tržištu (9, 10). Revizija 3 je predviđala LLM direktora; GM je to promijenio pri implementaciji. |
| 9 | HLR REQ-015/016/022 | Koriguju se na početku implementacije (15) |

---

## 2. Šta je korigovano u odnosu na reviziju 1

| # | Problem u reviziji 1 | Korekcija | Gdje |
|---:|---|---|---|
| 1 | Nije postojala politika nove generacije: kada firma izbacuje noviji model i šta radi sa starim | Životni ciklus proizvoda i pravila nasljednika (nadogradnja, nova porodica, ekonomična i specijalizovana varijanta, kanibalizacija, plansko trošenje zalihe) | 6.5, 6.6 |
| 2 | Ulazak u kategoriju bio je samo ograničenje (4 poteza, jedan u 8), bez razloga i trenutka; izlazak nije postojao | Privlačnost × sposobnost, matrica susjednih kategorija, žetva i izlazak, gubitak znanja | 6.8 |
| 3 | Napredak od +5–10% po verziji nije vezan za tvrde limite statistika kategorije ([marketWeaponModel.js](../../backend/src/models/marketWeaponModel.js)), pa bi proizvodi brzo udarili u plafon | Tehnološki nivo T ∈ [0,1] po kategoriji, opadajući prinos (1 − T), dizajn proizvoda unutar limita | 5.4 |
| 4 | Trošak od 60% osnovne vrijednosti daje ≈40% bruto marže; firme nagomilavaju novac, a širok portfolio ništa ne košta | Trošak 70% (materijal 45% + rad 25%), trošak podrške proizvoda, kriva učenja proizvodnje, reinvestiranje u razvoj | 5.5, 5.7 |
| 5 | Agent je samo odgovarao na GM zahtjev, bez vrijednosti posla, rizika kupca i oportunitetnog troška kapaciteta | Procjena vrijednosti posla, klase rizika kupca, pregovaračka strategija sa rezervacionom cijenom | 6.11, 7.2, 7.3 |
| 6 | Kupovina sa stanja zaobilazila je ugovor, a firma nije mogla da prilagodi uslove svojoj zalihi | Svaka nabavka je ugovor sa jednom firmom, a ponuda se sastavlja iz zalihe i kapaciteta; tendera nema | 1.2, 7.1, 7.4 |
| 7 | Kompanija je obećavala rokove bez posljedice ako ih prekrši | Ograničeni penali i javna pouzdanost isporuka | 7.8 |
| 8 | Učenje je obuhvatalo samo procjene; agent nije „probao pa shvatio“ da li je politika dobra | Procjene, korekcija parametara prema tržištu, eksperimenti politike i kalibracija | 10 |
| 9 | Nije bilo definisano šta je za firmu „dobro“ | Svaka firma ima sopstvenu misiju i težine ciljeva | 9.3 |
| 10 | Zabrana svake veze sa ratom i diplomatijom činila je agente slijepim za očigledne signale | Tržišna inteligencija samo za čitanje: ratovi, budžeti, UN ograničenja, sastav vojski | 6.10 |
| 11 | Firma bez novca je samo stajala | Kreditna linija, krizni režim, prodaja linije | 5.7, 6.13 |
| 12 | Kapacitet profila nije bio vezan za veličinu simulacije (u lokalnoj bazi države imaju ≈0,7–0,8 mil. prihoda po potezu, a vojske 100–200 komada) | Početni kapacitet industrije kao udio ukupnog prihoda država | 5.1 |
| 13 | Donja granica cijene nije bila usklađena sa prodajom trećoj strani po 80% (REQ-SW-152); cijena ispod 80% osnovice omogućava arbitražu | Tvrdi pod od −19% koji GM ne može spustiti | 6.3 |
| 14 | Primjer pregovora (ATK 80 / DEF 70 / HELTH 240, KF 1) krši limite svih KF1 kategorija (HELTH najviše 180) | Tenk ATK 95 / DEF 110 / HELTH 120: ista vrijednost 26.700, rad 325 | 7.10 |
| 15 | Plan je pretpostavljao kupovinu na marketu, a danas se kupuje iz modala na stranici vojske | Dva ulaza (market i vojska), oba vode u isti tok ugovora | 11.4 |
| 16 | Samo jedan razvojni projekat po firmi | Do dva paralelna projekta, od kojih najviše jedan ulazak u kategoriju | 6.6 |
| 17 | Ista pravila bila su ponovljena na više mjesta | Jedno pravilo na jednom mjestu; primjeri u Dodatku B; brojke ponovo provjerene | cijeli dokument |
| 18 | „AI agent“ je bio skup pravila sa istim ciljevima za sve firme i bez učenja parametara | Parametrizovana pravila sa različitom misijom i parametrima svake firme i samostalnom korekcijom parametara (revizija 4) | 9 |
| 19 | Izmišljeni nazivi (Bastion-01 Mk1) nisu djelovali realno | Stvarne oznake naoružanja iz svijeta, sa verzijama i stilom oznaka po firmi | Dodatak C |

**Zadržano iz revizije 1:**

- sedam fiksnih kompanija bez prekidača;
- razdvajanje proizvod / ponuda / serija / nalog;
- godišnji plan po modelu;
- ugovorna cijena kao osnovica × (1 + ograničena korekcija);
- avans, rate i escrow, bez predaje neplaćene robe;
- obustava proizvodnje nije povlačenje robe;
- fiksna baza naziva;
- ponovljiv obračun iz zajedničkog tržišnog presjeka;
- GM korekcija parametra ne gasi učenje.

---

## 3. Polazno stanje aplikacije

| Oblast | Kako radi danas | Izvor |
|---|---|---|
| Kupovina | GM na stranici vojske otvara modal i bira kategoriju, market stavku, grupu i količinu. Backend provjerava budžet, UN ograničenja i raspodjelu, skida cijeli iznos i odmah upisuje komade u vojsku. Market stavci raste `sold_copies`; zaliha ne postoji. | [ArmyWeaponMarketPicker.jsx](../../frontend/src/components/ArmyWeaponMarketPicker.jsx), [simulationArmyStructureWeaponPurchaseRepository.js](../../backend/src/repositories/simulationArmyStructureWeaponPurchaseRepository.js) |
| Market stranica | Katalog sa pretragom i sortiranjem, „Kreiraj naoružanje“, „Povuci iz prodaje“, panel bota (uključi/isključi, osvježi) i istorija povučenog | [SimulationMarketView.jsx](../../frontend/src/components/SimulationMarketView.jsx), [SimulationMarketBotPanel.jsx](../../frontend/src/components/SimulationMarketBotPanel.jsx) |
| Cijena | `(ATK×120 + DEF×90 + HELTH×45) × KF`; KF je 1 za oklopna vozila, artiljeriju i tenkove, a 1,5 za PVO, helikoptere i avione. REQ-SW-092 zabranjuje dodatne faktore. | [weaponPricingPolicy.js](../../backend/src/models/weaponPricingPolicy.js) |
| Borbena moć | Indeks `ATK×1 + DEF×0,8 + HELTH×0,3`. Po jedinici borbene moći ATK je najjeftiniji, a HELTH najskuplji. | [weaponPoints.js](../../shared/weapons/weaponPoints.js) |
| Limiti statistika | Po kategoriji, npr. tenk ATK 35–110, DEF 45–120, HELTH 62–180 | [marketWeaponModel.js](../../backend/src/models/marketWeaponModel.js) |
| UN ograničenja | Zabrana kupovine na marketu, blokirane kategorije, količinski limiti po kategoriji | [unPurchasePolicyModel.js](../../backend/src/models/unPurchasePolicyModel.js) |
| Prodaja trećoj strani | 80% tržišne cijene po komadu (REQ-SW-152) | [simulationArmyWeaponSaleRepository.js](../../backend/src/repositories/simulationArmyWeaponSaleRepository.js) |
| Vrijeme | Potez je 3 mjeseca (REQ-009), godina ima 4 poteza | REQ-009 |
| Market bot | Podrazumijevano isključen; održava katalog iz istorijsko-regionalnog registra (REQ-SW-032…035, 094…096) | [simulationMarketBotMaintenanceRepository.js](../../backend/src/repositories/simulationMarketBotMaintenanceRepository.js) |
| Drugi izvori opreme | Gradske fabrike donose profit ekonomiji, ne proizvode naoružanje. Nova oprema dolazi samo sa marketa; postoje još transferi i mirovni sporazumi. | [simulationFactoryService.js](../../backend/src/services/simulationFactoryService.js) |

**Skala u lokalnoj bazi (samo čitanje):** prosječne cijene po kategoriji kreću se od ≈8 hiljada (oklopna vozila) do ≈54 hiljade (avioni). Prihod države je ≈0,7–0,8 mil. po potezu. Referentne vrijednosti iz Dodatka A padaju u isti raspon, pa model ne mijenja red veličine cijena.

---

## 4. Principi realizma i granice sistema

### 4.1. Principi

1. **Tri nezavisna ograničenja: novac, kapacitet i vrijeme.** Višak jednog ne zamjenjuje drugo. Veliki avans ne završava avion bez linije, a slobodna linija ne radi bez novca.
2. **Nema izmišljene tražnje.** Jedini kupci su države kojima upravlja GM. Signali poput rata i budžeta mijenjaju procjenu tražnje, a nikad samu prodaju.
3. **Ekonomska racionalnost.** Odluke se donose prema budućim novčanim tokovima. Već potrošen novac ne opravdava nastavak projekta, a oportunitetni trošak kapaciteta se računa.
4. **Nepotpune informacije.** Agent vidi svoje podatke i javni presjek tržišta. Ne vidi privatne ugovore, finansije ni planove konkurenata.
5. **Bez nasumične drame.** Prognoze griješe, ali su razvoj, proizvodnja, plaćanja i isporuke predvidivi. Različitost nastaje iz odluka firmi, a ne iz slučajnosti.
6. **Posljedice.** Loša odluka ostavlja zalihu, gubitak, penal ili lošiju reputaciju; dobra donosi novac za rast.
7. **Učenje iz ishoda, ne iz klikova.** Procjene mijenjaju samo završeni događaji: prodaja, isporuka, konačan ishod pregovora, završen projekat.
8. **Objašnjivost.** Svaka odluka ima brojke koje je izračunao kod i obrazloženje sastavljeno iz njih, i GM može pročitati oboje.
9. **Samo izvodljive opcije.** Agent bira samo između opcija koje su pravila ocijenila kao izvodljive, a svaka odluka prolazi validator.

### 4.2. Granice

| Dodir sa aplikacijom | Smjer | Pravilo |
|---|---|---|
| Datum i potez | Čitanje | Obračun kompanija je jedan korak u obračunu poteza |
| Budžet države | Naplata i refundacija | Isključivo kroz servis nabavke |
| UN pravila kupovine | Provjera | Na potpisu i na predaji; agent ih koristi i za procjenu dostupnog tržišta |
| Vojska | Predaja opreme | Jedan servis predaje za kupovinu sa stanja i za ugovorne isporuke |
| Statistika, ratovi, UN mjere | Samo čitanje | Javna tržišna inteligencija (6.10) |

**Ne uvodi se:**

- veza sa gradskim fabrikama, radnicima i porezima;
- vlasništvo država nad kompanijama;
- uticaj kompanija na borbu, diplomatiju ili transport.

Novac koji kompanije troše na proizvodnju ide apstraktnim dobavljačima van sistema. Kamate takođe izlaze iz sistema. Firma nema vlasnika koji povlači novac. Državni prihod se i dalje obračunava po postojećim pravilima.

---

## 5. Model kompanije

### 5.1. Sedam kompanija i veličina industrije

| ID | Radni naziv | Misija (9.3) | Primarna kategorija (T = 0,45, 70% kapaciteta) | Sekundarna kategorija (T = 0,35, 30% kapaciteta) |
|---|---|---|---|---|
| C01 | Atlas | Vodeći proizvođač tenkova | Tenkovi | Oklopna vozila |
| C02 | Vektor | Najpovoljnije naoružanje | Oklopna vozila | Tenkovi |
| C03 | Meridian | Najpouzdaniji partner | Artiljerija | PVO |
| C04 | Orion | Najbrži rast kroz nove kategorije | Artiljerija | Oklopna vozila |
| C05 | Polaris | Najbolji avioni | Avioni | Helikopteri |
| C06 | Titan | Najviše borbene moći za novac u vazduhoplovstvu | Helikopteri | Avioni |
| C07 | Zenith | Najjača protivvazdušna odbrana | PVO | Artiljerija |

Nazivi kompanija su fikcionalni i ne predstavljaju stvarne proizvođače. Proizvodi nose stvarne oznake naoružanja, prema stilu oznaka firme (Dodatak C). GM može preimenovati kompaniju, a njen ID i istorija ostaju isti. Početne kategorije znače samo polazne kompetencije, ne doživotnu zabranu. Kompanija nema T u ostalim kategorijama dok ga ne razvije (6.8).

**Veličina industrije prati veličinu simulacije.** Fiksan kapacitet bi u maloj simulaciji preplavio tržište, a u velikoj stvorio trajnu nestašicu. Zato se kapacitet računa iz prihoda država:

`početni_kapacitet_industrije (vrijednost po potezu) = k_ind × Σ prihod država po potezu pri inicijalizaciji`

- `k_ind` bira GM pri kreiranju simulacije: mala industrija 0,20 · srednja 0,30 (podrazumijevano) · velika 0,45. Kasnije se ne mijenja automatski; industrija dalje raste ili se smanjuje odlukama agenata.
- Svaka kompanija dobija 1/7 kapaciteta. On se dijeli 70/30 između primarne i sekundarne kategorije i pretvara u bodove rada preko referentnog proizvoda kategorije (Dodatak A). Najmanja linija je 25% standardnog modula.
- Postojeća simulacija koristi prihod iz posljednjeg obračunatog poteza.

**Primjer:** pet država sa po 0,8 mil. prihoda po potezu daju 4 mil. Industrija tada ima 1,2 mil. kapaciteta po potezu, a jedna kompanija ≈171.400. Kod C01 to je ≈5,6 referentnih tenkova (120.000 / 21.570) i ≈6,8 oklopnih vozila (51.400 / 7.545) po potezu.

**Početno stanje kompanije:**

- **Novac:** varijabilni trošak dva poteza početnog kapaciteta plus jedna nadogradnja u primarnoj kategoriji. Za C01 to je 2 × 120.000 + 45.297 ≈ 285.300. Novac se daje jednom i ne dopunjava se kada firma posluje loše.
- **Proizvodi:** tri do četiri, pozicionirani prema misiji. Na primjer, Vektor kreće sa ekonomičnim i standardnim proizvodima, a Polaris sa premium avionom i standardnim helikopterom.
- **Zaliha:** jedan potez proizvodnje po proizvodu. Evidentira se kao početna imovina sa proizvodnim troškom, ne kao prodaja.
- **Misija, ciljevi i parametri:** misija (9.3) određuje težine ciljeva i nagib početnih parametara. Ostalo je zajednički šablon (9.4), koji svaki agent dobija kao sopstvenu kopiju.

### 5.2. Šta kompanija posjeduje

| Grupa | Sadržaj |
|---|---|
| Identitet | ID, naziv, profil, agent (misija, ciljevi, parametri), status (zdrava / oprez / krizni režim) |
| Kompetencije | Tehnološki nivo T po kategoriji, vrhunac T, poslednja aktivnost u kategoriji, kriva učenja po porodici proizvoda |
| Linije | Kategorija, nominalni bodovi rada po potezu, stanje, investiciona vrijednost, raspored rezervacija |
| Proizvodi | Porodica i generacija, statistike, nivo L i pozicija, faza životnog ciklusa, statusi proizvodnje i prodaje |
| Zalihe | Fizičke serije: slobodno i rezervisano, datum proizvodnje, proizvodni trošak, stanje |
| Rad | Proizvodni nalozi, razvojni projekti, investicije u toku |
| Tržište | Ponude, pregovori, proaktivne ponude, ugovori |
| Finansije | Račun, rezervacije, kreditna linija, dospjele obaveze, ledger |
| Kupci | Privatna ocjena svakog kupca: vjerovatnoća urednog plaćanja, istorija, postojeći korisnik |
| Reputacija (javna) | Isporuke na vrijeme, otkazi krivicom firme, plaćeni penali |
| Agent | Misija i ciljevi, politike, parametri, procjene, eksperimenti, kalibracija, dnevnik odluka i istorija parametara |

### 5.3. Proizvod, ponuda, serija, nalog

| Pojam | Značenje | Pravilo |
|---|---|---|
| **Proizvod (verzija)** | Specifikacija firme: porodica, generacija, statistike, L, faza | Novi proizvod ima novi ID. Razvoj ne mijenja statistike već izrađenih komada. |
| **Ponuda** | Proizvod koji firma prodaje, sa cijenom, uslovima i prijemom novih poslova | Prazna zaliha ne znači da ponude nema ako firma prima narudžbine |
| **Serija (stack)** | Stvarni komadi iste verzije, stanja i datuma proizvodnje | Serije različite starosti se ne spajaju; zaliha raste samo proizvodnjom, povratom rezervacije ili evidentiranom GM korekcijom |
| **Proizvodni nalog** | Komadi koji tek nastaju, na dodijeljenoj liniji | Djelimičan rad ostaje na tom nalogu i ne prelazi na drugi model |

Svaki proizvod ima jednog proizvođača. Konkurenti ne dobijaju tuđi nacrt i nema licenci među firmama. **Osvježavanje ponude ne stvara komade.** Kupljeno naoružanje u vojskama zadržava svoj naziv i statistike.

### 5.4. Tehnologija i dizajn proizvoda

Revizija 1 je dozvoljavala +5–10% po verziji, ali statistike imaju tvrde limite po kategoriji. Zato se napredak izražava kao **tehnološki nivo T ∈ [0, 1] po kategoriji**, gdje je 0 minimum, a 1 maksimum limita kategorije.

**Nivo proizvoda i pozicija.** Proizvod ima nivo L ≤ T, koji zavisi od pozicije:

| Pozicija | Nivo L | Namjena |
|---|---|---|
| Premium | T | Najbolje performanse koje firma zna da napravi |
| Standardni | T − 0,10 | Glavni proizvod |
| Ekonomični | T − 0,25 (najmanje 0) | Niža cijena i niži trošak, za kupce osjetljive na cijenu |

**Miks statistika.** Agent bira udio svake statistike tako da su `s_ATK`, `s_DEF` i `s_HELTH` unutar [L − 0,20, L + 0,20] ∩ [0, 1] i da im je prosjek L. Statistika se računa kao `min + s × (max − min)` iz limita kategorije. Osnovna vrijednost B dolazi iz postojeće formule cijene, a rad je `W = (ATK + DEF + HELTH) × KF`.

**Dizajn ima ekonomsku posljedicu:**

| Statistika | Cijena po bodu | Rad po bodu | Borbena moć po bodu | Cijena po jedinici borbene moći |
|---|---:|---:|---:|---:|
| ATK | 120 | 1 | 1,0 | 120 |
| DEF | 90 | 1 | 0,8 | 112,5 |
| HELTH | 45 | 1 | 0,3 | 150 |

Proizvod sa naglašenim ATK firmi donosi najveću maržu po jedinici rada. Naglašen DEF kupcu daje najviše borbene moći za novac, uz manju maržu. Naglašen HELTH je najslabiji izbor za obje strane. Agent zato balansira maržu i naučene preferencije kupaca (10.1-D), a ograničenje ±0,20 sprječava ekstremne dizajne.

**Razvoj podiže T sa opadajućim prinosom:**

| Projekat | Promjena T | Tenk pri T = 0,45 (B 20.517) |
|---|---|---|
| Nadogradnja (nova verzija) | `ΔT = 0,08 × (1 − T)` | T 0,494 → B 21.444 (+4,5%) |
| Nova porodica | `ΔT = 0,15 × (1 − T)` | T 0,5325 → B 22.254 (+8,5%) |
| Ekonomična / specijalizovana varijanta | bez promjene T | ekonomični L 0,20 → B 15.252 |
| Ulazak u kategoriju | `T = max(0,25; susjednost × T_izvora)` (6.8) | — |

Tvrda granica je +0,12 T u jednoj kategoriji kroz bilo koja četiri poteza, za projekte i istraživanje zajedno. Što je T bliže 1, napredak je sporiji: konkurenti se vremenom približavaju, a razlika se sve više pravi troškom, cijenom, rokom i pouzdanošću.

**Razvoj je predvidiv.** Planirani napredak, trajanje i cijena projekta ostvaruju se tačno; nema slučajnog kašnjenja ni prekoračenja. Rizik razvoja je poslovni: proizvod može biti loše pozicioniran ili stići poslije konkurentskog.

**Bazno istraživanje.** Pored projekata, firma svakog poteza može ulagati novac u znanje u kategoriji u kojoj ima kompetenciju:

`ΔT = 0,03 × (1 − T) × min(1, √(ulaganje / (0,25 × Q)))`

- Najveći efekat po potezu daje ulaganje od 0,25 Q (za tenkove ≈45.300); više novca ne donosi više znanja.
- Istraživanje ne stvara proizvod: ono podiže T, a nadogradnja ili nova porodica pretvaraju znanje u bolji proizvod (L ≤ T).
- Tvrda granica od +0,12 T kroz četiri poteza važi za sve izvore zajedno.

**Gubitak znanja:** ako firma u kategoriji osam poteza nema ni proizvodnju ni razvoj, T pada 0,01 po potezu, najniže do 0,25. Ponovni ulazak kreće od tog nivoa.

### 5.5. Troškovi

| Trošak | Formula (početni balans) | Napomena |
|---|---|---|
| Materijal | `0,45 × B` | Po komadu |
| Rad | `0,25 × B_ref × (W / W_ref) / E` | Po komadu; B_ref i W_ref su referentni proizvod kategorije (Dodatak A) |
| **Varijabilni trošak** | materijal + rad | Za referentni proizvod iznosi 70% B; tenk 26.700 / W 325 košta 18.365 (68,8%) |
| Kriva učenja E | `E = min(1,10; 1 + 0,03 × log2(kumulativno / probna serija))` | Svako udvostručenje proizvodnje porodice daje +3%. Nova verzija iste porodice zadržava 70% prirasta, nova porodica kreće od 1. Pri 8 × probna serija trošak pada sa 7.000 na 6.794. |
| Priprema | 10% rada linije u potezu za novu porodicu ili restart, 5% za novu generaciju ili varijantu; plaća se kao rad | Ne daje gotove komade; ulazi u rok i maržu serije |
| Održavanje linije | 2% investicione vrijednosti aktivne linije, 0,5% u mirovanju, 0,2% u konzervaciji, po potezu | Skida se jednom po liniji |
| Skladištenje | 0,5% proizvodnog troška svakog gotovog komada na kraju poteza | Važi i za rezervisanu robu koja još nije predata |
| **Podrška proizvoda** | 0,5% investicije standardnog modula kategorije po potezu za proizvod u proizvodnom portfoliju; 0,1% za proizvod koji se samo prodaje sa zalihe; 0 u arhivi | Dokumentacija, inženjering, podrška kupcima. **Ekonomski razlog da firma ne drži previše modela.** |
| Kamata | 2% povučenog kredita po potezu | 5.7 |
| Penali | 1% vrijednosti zakašnjele serije po potezu, najviše 5% | 7.8 |

Trošak se zaključava po nalogu i plaća srazmjerno izvršenom radu. Promjena prodajne cijene ga ne mijenja, a pauza ne naplaćuje isti rad dvaput. Starenje robe ne prepisuje istorijski trošak.

**Cilj kalibracije:** pri iskorišćenosti od 75% i neutralnoj cijeni, operativna marža poslije održavanja i podrške treba da bude ≈20–28% prije razvoja. Kontrola: 12 × 10.000 − 84.000 − 4.480 − 1.120 = 30.400, odnosno 25,3%. Revizija 1 je sa troškom od 60% davala ≈37%.

Model **ne uvodi** zaposlene, poreze, transport, sirovinske nestašice ni inflaciju.

### 5.6. Linije i kapacitet

- Linija ima kategoriju, nominalne bodove rada po potezu, stanje, investicionu vrijednost i raspored. Proizvodi iste kategorije dijele liniju, a bodovi se sabiraju.
- `završeni_komadi = cijeli_dio((preneseni_rad + izvršeni_rad) / W)`. Ostatak ostaje na sljedećem komadu istog naloga.
- Redoslijed rada je: garantovani termini ugovora, zatim proizvodnja za slobodnu zalihu. Neiskorišćen kapacitet se ne prenosi u naredni potez.
- **Standardni modul** kategorije je u Dodatku A (npr. 12 referentnih tenkova ili 4 aviona po potezu). Investicija modula iznosi `2 × Q`, gdje je Q kvartalni varijabilni trošak modula.

| Stanje linije | Održavanje | Povratak u rad | Kada ga agent bira |
|---|---|---|---|
| Aktivna | 2% | — | Postoji ugovor ili opravdana dopuna zalihe |
| Mirovanje | 0,5% | Sljedeći potez, uz pripremu od 10% | Nema posla najmanje jedan potez, ali se posao očekuje |
| Konzervacija | 0,2% | Dva poteza i 5% investicije | Četiri poteza bez posla i nema proizvoda u razvoju za tu kategoriju |
| Prodata | — | Nema; kapacitet nestaje | Konzervacija osam poteza uz žetvu kategorije, ili krizni režim. Firma jednom dobija 30% investicione vrijednosti. |

**Proširenje:**

- Investicija je `2 × dodatni_kvartalni_kapacitet × referentni_varijabilni_trošak` i plaća se pri pokretanju.
- Priprema traje najmanje dva poteza. Prvi operativni potez daje 50% dodatnog kapaciteta, a naredni 100%.
- Održavanje novog modula počinje prvim operativnim potezom.
- Poseban modul ne zaustavlja postojeću liniju. Intervencija na istoj liniji mora unaprijed prikazati zastoj.

**Tvrda ograničenja kapaciteta:**

- Nominalni bodovi rada firme rastu najviše 25% kroz bilo koja četiri poteza. U limit ulaze nove linije, proširenja i odobreni projekti.
- Slobodan kapacitet se smanjuje najviše 25% kroz četiri poteza, osim kod zatvaranja linije bez obaveza.
- Zatvaranje pa ponovno otvaranje linije ne obnavlja dozvoljeni rast.
- Rezervisani termini ugovora se ne diraju.

### 5.7. Finansije kompanije

**Račun:**

`račun_kraj = račun_početak + oslobođen_escrow + povučen_kredit + prodaja_linije + GM_uplata − proizvodni_odlivi − održavanje − skladište − podrška − razvoj − istraživanje − ulaganja − kamata − otplata_kredita − penali − GM_isplata`

**Slobodan novac.** Rezervacije su oznake nad istim novcem, ne drugi račun:

`slobodno = max(0, račun − dospjeli_dug − rezervisano_za_ugovore − operativna_rezerva − odobrena_neplaćena_ulaganja)`

- `rezervisano_za_ugovore` je trošak rada do sljedeće naplative isporuke svakog ugovora.
- `operativna_rezerva` su fiksni troškovi sljedećeg poteza (održavanje, skladište, podrška, kamata) koje ugovorne rezerve već ne pokrivaju.
- Kupčev escrow **nije** novac kompanije i ne služi za razvoj.

**Kreditna linija** (preporuka iz 1.6, faza 3):

- Limit je 50% neplaćenog dijela aktivnih, nepauziranih ugovora plus 25% proizvodnog troška slobodne zalihe. Kamata je 2% po potezu.
- Kredit služi samo za radni kapital ugovora i proizvodnje. **Ne koristi se za razvoj, istraživanje ni ulaganja.**
- Otplata ima prednost u svakom prilivu čim slobodan novac pređe operativnu rezervu. Ako limit padne ispod povučenog iznosa (npr. zbog otkaza ugovora), višak se vraća po 25% po potezu.
- Novac kredita dolazi od apstraktne banke van sistema, a kamata izlazi iz sistema.

**Reinvestiranje: firma je sama svoj vlasnik.** Novac izlazi iz firme samo kroz troškove, kamate i evidentirane GM intervencije.

- **Ciljna likvidnost** je rezerva za rad i priliku: `rezerva_poteza × prosječni fiksni troškovi poteza + ugovorne rezerve + odobrena ulaganja`. Parametar `rezerva_poteza` je 2–8, a podrazumijevano 4 (9.4).
- Sav novac iznad ciljne likvidnosti je **razvojni fond**. Agent ga raspoređuje na sjednicama uprave i godišnjoj reviziji: na razvojne projekte (6.6), bazno istraživanje (5.4), nove linije i proširenja kada postoji tražnja (6.4) i ulazak u kategorije (6.8).
- Fond se ne troši na silu. Linija bez tražnje gubi novac na održavanju, a istraživanje iznad granice napretka nema efekta. Tada novac ostaje kao rezerva za narednu priliku, npr. za ulazak u novu kategoriju.
- Novac se tako pretvara u tehnologiju i kapacitet: uspješna firma postaje jača, a ne samo bogatija.

**Krizni režim** (postupanje u 6.13):

- Počinje kada je `slobodno = 0`, a račun je manji od operativne rezerve, ili kada postoji dospjeli neplaćeni rashod.
- Završava se nakon dva uzastopna poteza sa slobodnim novcem iznad operativne rezerve.

**GM intervencija** (uplata, isplata, korekcija zalihe) je eksplicitna i evidentirana. Ne računa se kao prihod ni prodaja i isključena je iz učenja. Nema automatskog spašavanja.
---

## 6. Politike ponašanja kompanije

Ovo je skup mehanika koje firmu čine realnom. Svaka politika navodi **kada** se razmatra, **šta** agent mjeri i **koje** odluke smije donijeti. Konkretne pragove određuju parametri iz 9.4, koje agent uči i GM koriguje.

### 6.1. Ritam odlučivanja

| Nivo | Kada | Odluke |
|---|---|---|
| Operativni | Svaki potez | Raspored proizvodnje, dopuna ili pauza zalihe, tržišna korekcija cijene (±2 pp), stanje linija, kredit, krizne mjere |
| Taktički | Svaki potez i odmah po događaju | Ponuda ugovora i odgovor u pregovoru, proaktivne ponude, odgovor konkurenciji |
| Strateški | Godišnja revizija u prvom potezu kalendarske godine, plus vanredno | Godišnji plan po modelu, proširenje ili prodaja kapaciteta, razvoj i nasljednici, portfolio, kategorije, raspodjela razvojnog fonda, eksperiment politike (10.2) |

Operativne odluke pravila izvršavaju automatski, prema parametrima. Taktičke i strateške odluke agent donosi u pregovoru ili na sjednici uprave (8), prema pravilima izbora iz 9.6.

**Vanredna strateška revizija** se pokreće kada je model rasprodat tri poteza zaredom, kada firma uđe u krizni režim, kada konkurent lansira bolji proizvod u kategoriji firme, kada UN mjera zatvori više od 30% dostupnog tržišta firme ili kada se završi razvojni projekat. Vanredna revizija ne pokreće eksperiment politike.

### 6.2. Proizvodni plan i zalihe

Svaki par **kompanija–model** ima godišnji plan u komadima. Plan je prognoza, a ne obaveza proizvodnje. Razlikuju se plan, fizički maksimum linija, stvarno proizvedeno i prodato. Svi modeli dijele stvarni kapacitet firme.

**Mjere po modelu** (posljednja četiri poteza):

- **O:** neto nove narudžbine, odnosno jedinstveni potpisani komadi (i sa stanja) umanjeni za otkazani dio. Isporuka starog ugovora nije nova narudžbina.
- **B:** aktivan red neisporučenih komada. Poslovi u kašnjenju plaćanja nisu dokaz zdrave tražnje.
- **S:** slobodna zaliha. Rezervisano nije višak.
- **Pokrivenost:** `S / (O / 4)` poteza. Kada je O = 0, prikazuje se „nema prodaje“ umjesto dijeljenja nulom.
- Iskorišćenost linija, vrijeme bez zalihe i ograničena dostupnost (za cenzurisanu tražnju, 10.1-A).

**Dopuna zalihe** (svaki potez):

`ciljna_slobodna_zaliha = zaokruži_naviše(prognoza × ciljni_broj_poteza_zalihe)` · `dopuna = max(0, cilj − S − već_planirana_slobodna_proizvodnja)`

Dopuna mora stati u kapacitet koji ugovori ne koriste i u slobodan novac. Signali tržišta (6.10) mogu dodati najviše `špekulativna_zaliha` poteza iznad cilja. Pogrešan signal tako košta skladište, a ne beskonačno gomilanje robe.

**Godišnji plan** (strateška revizija):

| Stanje modela | Odluka |
|---|---|
| O ≥ 110% plana uz malu zalihu ili zdrav red, **ili** se ≥90% raspoložive proizvodnje prodaje u svakom od tri uzastopna poteza uz iskorišćenost ≥85% | Povećanje plana; kapacitet prema 6.4 |
| O je 70–110% plana, a zaliha je u ciljnom rasponu | Plan ostaje isti |
| O < 70% plana, a zaliha pokriva više od dva poteza | Plan −25% |
| O < 30% plana, a zaliha pokriva više od četiri poteza | Plan −50% |
| Zaliha pokriva prognozu i dopuna nije opravdana | Pauza proizvodnje za skladište, bez čekanja revizije; roba ostaje u ponudi |

Procenti se odnose na plan sa početka perioda i ne oduzimaju se ponovo svakog poteza. Jedan period bez prodaje ne dokazuje da proizvod nema tržište. Jedan veliki ugovor ne broji se kao tri nezavisna signala. **Rasprodaja na maksimumu tri poteza zaredom obavezuje na odluku:** preusmjeriti liniju, uložiti ili zapisati zašto to nije moguće. Beskonačno podizanje cijene nije dozvoljen odgovor.

**Primjer:** plan od 120 komada i 138 neto naručenih uz malu zalihu daje naredni plan do 150 ako postoje linije. Plan od 120 uz 60 naručenih i 40 slobodnih komada daje pokrivenost od 2,67 poteza i plan od 90.

**Statusi su odvojeni:**

- **Proizvodnja:** probna, redovna, smanjen obim, pauzirana, samo po narudžbini, trajno obustavljena.
- **Prodaja:** redovna, snižena, rasprodaja, privremeno nedostupna, povučena.

Proizvodnja može biti obustavljena dok se zaliha i dalje prodaje. Arhiva je stanje bez robe, rada u toku i obaveza, a ne način brisanja robe.

### 6.3. Cjenovna politika

`cijena = B × (1 + k)` · `k = ograniči(k_tržište + k_ugovor, donji_limit, gornji_limit)`

| Limit | Podrazumijevano | GM raspon (globalna politika) | Tvrda granica |
|---|---:|---:|---:|
| Tržišna korekcija | ±10% | ±5–15% | — |
| Ugovorni uslovi | ±10% | ±5–10% | — |
| Ukupno, donji limit | −15% | −19% do −5% | **−19%** |
| Ukupno, gornji limit | +15% | +5% do +30% | +30% |
| Pomak tržišne korekcije | 2 pp po potezu | 1–3 pp | — |

**Pod od −19% nije proizvoljan.** Država može prodati opremu trećoj strani po 80% tržišne cijene (REQ-SW-152). Cijena na marketu ispod 80% osnovice omogućila bi zaradu bez rizika: kupi pa odmah prodaj.

**Ciljna tržišna korekcija:**

`k_tržište_cilj = ograniči(P + konkurencija + trošak + zastarjelost + lansiranje + agresivnost, ±10%)`

| Faktor | Raspon | Pravilo |
|---|---:|---|
| P, ponuda i tražnja | −10% do +10% | Višak zalihe od dva poteza daje −3%, od četiri −6%, a rasprodaja −10%, sve samo na slobodne serije. O ≥110% plana uz malu zalihu ili trajna rasprodatost daje +3%, O ≥130% uz red veći od kvartala plana +6%, a četiri obračuna zaredom do +10%. Primjenjuje se jedno pravilo po seriji, bez sabiranja. |
| Konkurencija | −3% do +2% | −3% kada bar dvije uporedive dostupne ponude imaju ≥5% bolji odnos borbene moći i cijene uz ne lošiji rok; +2% kada uporediva alternativa ne postoji |
| Trošak i efikasnost | −2% do +2% | Ako stvarni jedinični trošak odstupa ≥10% od referentnog |
| Komercijalna zastarjelost | −3% do 0% | Postoji dostupan bolji zamjenski proizvod, a interesovanje opada. Iznosi 0 ako je rasprodaja već obuhvatila isti uzrok ili ako je proizvod proglašen ekonomičnom ponudom (6.6). |
| Lansiranje | −3% do +3% | Samo prva četiri poteza novog proizvoda. **Penetracija (−3%)** kada su kupci naučeno osjetljivi na cijenu ili je firma nova u kategoriji. **Skimming (+3%)** kada proizvod ima ≥5% bolji odnos moći i cijene od svih uporedivih. |
| Agresivnost | −2% do +2% | Parametar `cjenovna_agresivnost` × 2 pp; agent ga uči (10.2) |

**Pravila cijene:**

- Cijena se uvijek računa iz osnovice i apsolutne korekcije, a nikad procentualno iz prethodne cijene.
- Novi model počinje od 0%. Doplata traži najmanje dva poteza stvarnih podataka.
- **Minimalna marža nove proizvodnje:** agent ne nudi proizvodnju (ugovor ili dopunu zalihe) po cijeni ispod `varijabilni + priprema + min_marža`. Zaliha se smije prodavati i ispod istorijskog troška, jer je taj novac već potrošen, ali ne ispod tvrdog poda.
- Popust za višak ne poskupljuje neprodatu robu zato što se novija verzija dobro prodaje. Ne smanjuje ni statistike, jer starenje već mijenja osnovicu.
- Neprodaja se računa samo dok je roba stvarno mogla da se kupi. Vrijeme pod UN zabranom ili bez važeće ponude nije dokaz previsoke cijene.
- Firma ne smije sakrivati slobodne komade niti smanjivati proizvodnju da bi vještački podigla cijenu.
- Potpis zaključava tržišnu i ugovornu korekciju svake serije.
- Market prikazuje osnovicu, trenutnu cijenu i razlog, na primjer „−6%: višak zalihe“ ili „+3%: visoka tražnja“.

### 6.4. Kapacitet: širenje, smanjenje, konzervacija, prodaja

**Agent širi kapacitet samo kada su ispunjena svih pet uslova:**

1. **Dokazano usko grlo:** tri poteza rasprodatosti ili plaćen red veći od dva poteza kapaciteta.
2. **Povrat u tri scenarija:** očekivana prodaja, 25% manja i nulta dodatna prodaja. Konzervativni scenario (−25%, pomnožen korekcijom optimizma iz 10.3) mora imati period povrata ≤ `ciljni_period_povrata` (podrazumijevano 10 poteza, tvrdo ≤16).
3. **Finansiranje:** investicija staje u `investicioni_udio × slobodno`, najviše 60%. Kredit se za ulaganja ne koristi.
4. **Limit rasta:** zbirni limit od 25% kroz četiri poteza ima prostora.
5. **Nulti scenario ne dira rezerve** postojećih ugovora.

Parametar `ciljna_iskorišćenost` (70–95%) određuje stil firme. Niža vrijednost znači da gradi unaprijed i rijetko ostaje bez robe; viša znači da gradi tek uz pritisak, jeftinije, ali uz češću nestašicu.

**Smanjenje kapaciteta:**

- Linija bez posla jedan potez prelazi u mirovanje.
- Poslije četiri poteza bez posla, i bez proizvoda u razvoju za tu kategoriju, prelazi u konzervaciju.
- Poslije osam poteza konzervacije, uz žetvu kategorije ili krizni režim, linija se prodaje za 30%.

Linija može preći na drugi proizvod iste kategorije uz trošak pripreme. U drugu kategoriju ne prelazi; za to je potrebna nova linija (6.8).

### 6.5. Životni ciklus proizvoda

| Faza | Ulazak u fazu | Proizvodnja | Cijena | Tipična odluka |
|---|---|---|---|---|
| Razvoj | Pokrenut projekat | — | — | Javna najava (6.9) |
| Probna serija | Projekat završen | Probna serija: 50% kvartalnog kapaciteta jedne linije za taj proizvod, najmanje 2 komada | 0% ili lansirna korekcija | Najmanje četiri poteza prikupljanja podataka |
| Rast | ≥50% probne serije prodato ili potpisan ugovor u roku od četiri poteza | Raste prema tražnji | P, konkurencija | Kapacitet (6.4) |
| Zrelost | Rast prognoze <5% kroz dvije revizije | Stabilna dopuna | Blizu ravnoteže | Proizvod donosi novac za razvoj |
| Opadanje | Prognoza pada tri poteza zaredom uz dostupnost dok tražnja kategorije ne pada (gubi se udio), ili tehnološki jaz ≥0,10 prema najboljem uporedivom proizvodu | Smanjen obim | Zastarjelost, konkurencija | Nasljednik (6.6) ili žetva |
| Rasprodaja | Odluka `STOP_NEW_PRODUCTION` | Samo ugovori | Popust na slobodne serije | Oporavak novca iz zalihe (6.14) |
| Arhiva | Nema zalihe, rada u toku ni obaveza | — | — | — |

Opadanje se vraća u zrelost ako se prognoza oporavi dva poteza. Neuspjelo lansiranje (manje od 50% probne serije prodato za četiri poteza) prelazi direktno u opadanje uz obaveznu procjenu cijene i uslova. **Nijedna faza ne briše robu automatski.** Parametar `tipični_vijek` (12–24 poteza) služi samo za planiranje nasljednika.

### 6.6. Nova generacija i nasljednik

**Kada firma izbacuje noviji model.** Na svakoj reviziji i nakon lansiranja konkurentskog proizvoda agent za svaki proizvod u proizvodnji računa **indeks potrebe za nasljednikom** (SNI, 0–1):

`SNI = 0,35 × tehnološki_jaz + 0,30 × gubitak_udjela + 0,20 × pad_marže + 0,15 × starost`

| Komponenta | Formula |
|---|---|
| tehnološki_jaz | `min(1, max(T_firme − L, L_najboljeg_uporedivog − L) / 0,15)` |
| gubitak_udjela | `min(1, relativni pad udjela u kategoriji kroz 4 poteza / 30%)` |
| pad_marže | `min(1, pad realizovane jedinične marže kroz 4 poteza / 30%)` |
| starost | `min(1, starost u potezima / tipični_vijek)` |

Nasljednik se pokreće kada je SNI ≥ `prag_nasljednika` (podrazumijevano 0,55), postoji slobodan razvojni slot, novac je u budžetu razvoja i projekat prolazi konzervativni povrat.

**Tip projekta** (Q je kvartalni varijabilni trošak standardnog modula kategorije, Dodatak A):

| Tip | Kada ga agent bira | Trajanje | Cijena | Rezultat | Proizvodnja |
|---|---|---:|---:|---|---|
| **Nadogradnja** | Proizvod se još prodaje, jaz je mali ili srednji, kupci isti | 2 poteza | 0,25 Q | Nova verzija iste porodice (T-72A → T-72B); `ΔT = 0,08(1 − T)` | Ista linija, priprema 5%, kriva učenja zadržava 70% |
| **Nova porodica** | Veliki jaz, promjena miksa ili pozicije, ili porodica već ima dvije nadogradnje | 4 poteza | 0,60 Q | `ΔT = 0,15(1 − T)`, nova oznaka porodice (T-72 → T-80) | Priprema 10%, E kreće od 1 |
| **Ekonomična varijanta** | Naučeno je da kupci biraju cijenu (10.1-D), ili je firma gubila poslove zbog cijene | 1 potez | 0,15 Q | L = T − 0,25, niži trošak | Ista linija, priprema 5% |
| **Specijalizovana varijanta** | Kupci traže drugi odnos statistika (npr. više DEF po cijeni) | 1 potez | 0,15 Q | Isti L, drugi miks | Ista linija, priprema 5% |

**Ograničenja razvoja:**

- Najviše dva paralelna projekta po firmi, od kojih je najviše jedan ulazak u kategoriju.
- Najviše +0,12 T po kategoriji kroz četiri poteza.
- Razvoj se finansira iz razvojnog fonda (5.7). Pravila rangiraju kandidate po očekivanoj dodatnoj marži po jedinici cijene, a agent bira opciju sa najvećom korisnošću prema misiji: firma čija je misija tehnološko vođstvo ima veću težinu inovacije i prihvata i duži povrat, u granicama svog parametra.

**Kanibalizacija.** Nasljednik dijelom preuzima prodaju sopstvenog starog modela. Agent zato računa samo **dodatnu** prodaju:

`dodatna_prodaja = prognoza_nasljednika − 0,70 × prognoza_starog_modela`

Udio od 0,70 je početna procjena i kalibriše se iz stvarnih prelazaka (10.3).

**Plan prelaska:**

1. Na polovini projekta agent smanjuje dopunu starog modela tako da mu zaliha pri lansiranju padne na ≈1 potez prodaje. Time se planski troši stara zaliha.
2. Nasljednik izlazi kao probna serija na istoj liniji.
3. Obaveze iz ugovora za stari model se ispunjavaju. Nova proizvodnja starog modela staje kada nasljednik uđe u rast. Stari model može ostati „samo po narudžbini“ dok ima kupce i minimalnu maržu. Slobodna zaliha ide u rasprodaju.
4. Ako kupci naučeno cijene nisku cijenu, stari model može ostati kao **ekonomična ponuda**: faktor zastarjelosti mu je tada 0, jer ga firma svjesno drži kao jeftiniju opciju.
5. Državama koje već imaju taj proizvod (iz isporuka ove firme) agent može poslati proaktivnu ponudu nasljednika (6.12).

**Primjer:** C01 Atlas prodaje tenk T-72A sa L = 0,45 dvanaest poteza. Konkurent C02 Vektor lansira Leopard 2 sa L = 0,53, a udio C01 pada sa 40% na 28%, što je relativni pad od 30%. Marža pada 12%, a tipični vijek je 16 poteza.

`SNI = 0,35 × (0,08 / 0,15) + 0,30 × 1 + 0,20 × 0,4 + 0,15 × (12 / 16) = 0,68 ≥ 0,55` → potreban je nasljednik.

Nadogradnja T-72B daje L = 0,494, što je i dalje ispod konkurenta. Nova porodica T-80 daje 0,5325 i stiže ga, ali košta 108.713 i traje četiri poteza. Pravila nude obje opcije sa brojkama i korisnošću. Agent firme Atlas, čija misija daje veliku težinu rastu udjela u tenkovima, bira novu porodicu ako novac i povrat to dozvoljavaju. Inače bira nadogradnju T-72B uz cjenovnu korekciju, i to se vidi u dnevniku.

### 6.7. Portfolio i pročišćavanje asortimana

Na godišnjoj reviziji svaki proizvod dobija oznaku prema udjelu u kategoriji i rastu tražnje:

| Oznaka | Uslov | Politika |
|---|---|---|
| Zvijezda | Udio ≥25% i tražnja raste | Kapacitet, cijena prema P, nasljednik na vrijeme |
| Stub (donosi novac) | Udio ≥25%, rast nizak, zrelost | Održavanje; nadogradnja tek kada SNI pređe prag; novac finansira druge projekte |
| Upitnik | Tražnja raste, a udio je mali | Ulaganje (varijanta, nasljednik, cijena) ili izlazak, prema očekivanom povratu |
| Slab | Udio i rast mali, marža ispod minimuma | Obustava nove proizvodnje, rasprodaja, bez razvoja |

- **Širina portfolija** (3–8, podrazumijevano 5) ograničava proizvode u proizvodnom portfoliju. Proizvodi koji se samo prodaju sa zalihe ne troše kvotu, pa novi proizvod ne traži brisanje stare robe.
- Trošak podrške (5.5) daje ekonomski razlog za pročišćavanje: slab proizvod koji ne pokriva ni svoju podršku prelazi u rasprodaju.

### 6.8. Kategorije: ulazak, jačanje, izlazak

**Privlačnost kategorije A_c** (0–1, iz javnog presjeka):

`A_c = 0,30 × veličina + 0,20 × rast + 0,20 × nestašica + 0,15 × (1 − HHI) + 0,15 × signali`

- **veličina:** udio kategorije u ukupnoj prodaji posljednjih osam poteza, normalizovan.
- **rast:** posljednja četiri poteza prema prethodna četiri.
- **nestašica:** prosječna pozitivna tržišna korekcija i rokovi.
- **HHI:** koncentracija tržišta. Kategorija u kojoj dominira jedna firma teža je za ulazak.
- **signali:** prema 6.10.

Dio tržišta zatvoren UN mjerama se oduzima.

**Sposobnost firme S_c** (0–1):

`S_c = 0,6 × min(1, max_j(susjednost(j, c) × T_j) / 0,5) + 0,4 × min(1, slobodno / trošak_ulaska)`

**Matrica susjednosti** (simetrična; množilac troška i trajanja / početni T kao udio T izvora):

| Iz \ U | Oklopna | Artiljerija | Tenkovi | PVO | Helikopteri | Avioni |
|---|---|---|---|---|---|---|
| Oklopna | — | 0,7 / 0,6 | 0,5 / 0,8 | 1,0 / — | 1,0 / — | 1,0 / — |
| Artiljerija | 0,7 / 0,6 | — | 0,7 / 0,6 | 0,7 / 0,6 | 1,0 / — | 1,0 / — |
| Tenkovi | 0,5 / 0,8 | 0,7 / 0,6 | — | 1,0 / — | 1,0 / — | 1,0 / — |
| PVO | 1,0 / — | 0,7 / 0,6 | 1,0 / — | — | 0,8 / 0,5 | 0,8 / 0,5 |
| Helikopteri | 1,0 / — | 1,0 / — | 1,0 / — | 0,8 / 0,5 | — | 0,6 / 0,7 |
| Avioni | 1,0 / — | 1,0 / — | 1,0 / — | 0,8 / 0,5 | 0,6 / 0,7 | — |

„—“ znači da kategorije nisu susjedne. Tada je početni T 0,25, a množilac 1,0.

**Ulazak u kategoriju.** Kandidat je kategorija sa najvećim `A_c × S_c`, iznad `prag_ulaska` (podrazumijevano 0,30), sa povratom ≤16 poteza u konzervativnom scenariju. Najviše jedna nova kategorija u osam poteza i najviše `max_kategorija` aktivnih (podrazumijevano 3).

1. **Projekat kompetencije:** 4 poteza × množilac susjednosti (najmanje 3 poteza), cijena 1,0 Q × množilac. Na kraju je `T = max(0,25; faktor × T_izvora)`. Firma javno najavljuje ulazak.
2. **Linija:** prvi modul je 50% standardnog modula (mali probni obim). Gradi se u posljednja dva poteza projekta, a zatim slijedi uhodavanje.
3. **Prvi proizvod:** standardna ili ekonomična pozicija, probna serija, lansirna cijena prema 6.3.

**Jačanje:** novi proizvodi i kapacitet prema istim pravilima kao u postojećim kategorijama.

**Žetva i izlazak.** Okidač je udio <5% osam poteza, svi proizvodi kategorije u opadanju ili slabi i `A_c < 0,20`. Okidač je i negativan doprinos kategorije poslije podrške i održavanja četiri poteza zaredom. Tada firma:

- ne pokreće novi razvoj u kategoriji;
- proizvodi samo za ugovore;
- rasprodaje zalihu;
- linije stavlja u konzervaciju, a zatim ih prodaje;
- arhivira proizvode kada su prazni.

Izlazak je završen kada u kategoriji nema proizvoda, linija ni obaveza. Znanje zatim opada (5.4), a kasniji povratak kreće od opalog T.

### 6.9. Konkurencija i javne najave

Agent čita **javni presjek prethodnog završenog poteza**: ponude, cijene, raspoložive količine i standardne rokove, javni registar isporuka (kupac, dobavljač, kategorija, proizvod, količina), najave programa i pouzdanost firmi. Ne vidi privatne pregovore, ugovorne cijene, finansije ni planove konkurenata.

| Događaj | Reakcija |
|---|---|
| Konkurent spusti cijenu uporedivog proizvoda ≥3 pp, a udio firme pada dva poteza | Ako marža nove proizvodnje ostaje iznad minimuma, prati do polovine razlike, najviše 2 pp po potezu. Inače nudi bolje uslove (avans, raspored) ili ubrzava nasljednika, a cijenu drži. |
| Konkurent lansira proizvod ≥0,05 L bolji | Vanredna revizija SNI; faktor zastarjelosti |
| Konkurent najavi program u kategoriji firme | Najavljena ponuda ulazi u prognozu ukupne ponude od očekivanog poteza. Firma ne širi kapacitet na tražnji koju će morati da dijeli. |
| Konkurent je rasprodat ili ima dug rok | Signal P (doplata) i oprezna dopuna, uz sve limite |
| Konkurent izađe iz kategorije | Ažurira se privlačnost; prilika za rast udjela |

**Zaštita od cjenovnog rata i dogovora:**

- Postoje minimalna marža i pomak od najviše 2 pp po potezu.
- Reakcije čitaju prethodni presjek, pa u istom potezu nema lanca međusobnih reakcija.
- Agent uči koliko često konkurenti prate sniženje (10.1-G). Ako ga redovno prate, sniženje ne donosi udio i agent to prestaje da pokušava.
- Agenti ne komuniciraju i nemaju zajednički cilj, pa dogovor o cijenama ne postoji.

**Javne najave.** Firma javno najavljuje novu porodicu, ulazak u kategoriju i proširenje od najmanje 10%: kategoriju, poziciju (ekonomična / standardna / premium) i očekivani potez ±1, bez statistika. GM ih vidi u „Pregledu tržišta“.

### 6.10. Tržišna inteligencija i prognoza tražnje

**Izvori (samo čitanje, bez uticaja na mehanike rata ili UN-a):**

| Signal | Izvor | Očekivani uticaj koji agent tek treba da potvrdi učenjem |
|---|---|---|
| Registar isporuka i ponude | Tržište | Osnovna tražnja po kategoriji i udio firme |
| Aktivni ratovi i učesnici, bitke u posljednja četiri poteza | Ratovi | Rast tražnje za kopnene kategorije i PVO kod učesnika |
| Budžeti i prihodi država, trend | Statistika | Kupovna moć |
| UN mjere: zabrana marketa, blokirane kategorije, količinski limiti | UN | Dostupno tržište; tvrdo isključenje |
| Sastav i stanje vojski po kategoriji | Statistika | Potreba zamjene stare opreme |
| Najave programa konkurenata | Tržište | Buduća ponuda |

**Prognoza kategorije:**

`D_c(t+1) = EWMA_c × (1 + Σ β_i × x_i)`

- `x_i` su normalizovani signali.
- `β_i` su težine svakog agenta posebno, u logičkim granicama −1 do 2. Početno je β_rat = 0,2, a ostale 0; β_budžet ulazi i u ciljnu zalihu preko signala promjene prihoda država. UN ograničenja nisu težina nego tvrdo umanjenje tržišta.
- Težine se uče na godišnjoj reviziji (10.1-F).

Prognoza proizvoda je `D_c × očekivani udio`, a udio dolazi iz modela preferencija kupaca (10.1-D) i relativne privlačnosti ponude.

**Signal nikad ne stvara prodaju.** Mijenja samo prognozu, a zaliha po signalu je ograničena parametrom `špekulativna_zaliha`. Ako GM ništa ne kupi, prognoza se vraća naniže već sljedećih poteza.

### 6.11. Kupci: rizik, uslovi i odnosi

Svaki agent vodi **privatnu ocjenu svake države** kao kupca:

- **Pouzdanost plaćanja:** `p_plaćanja = a / (a + b)`. Početno je `a = 4`, a `b = 1 + 4 × javni_rizik`. Javni rizik (0–1) kombinuje zaostatke MMF rata i reparacija prema prihodu, budžet manji od jednog poteza prihoda i UN sankcije.
- **Ažuriranje:** rata plaćena na vrijeme daje a + 1, zakašnjela b + 1, a neplaćena poslije tolerancije b + 2. Otkaz od strane kupca daje b + 1; otkaz krivicom firme ne mijenja ocjenu.
- **Pokrivenost:** `buduće_obaveze_posla / (budžet + 2 × prihod_po_potezu)`.

| Klasa | Uslov | Uslovi koje agent nudi |
|---|---|---|
| A | p ≥ 0,90 i pokrivenost ≤ 0,5 | Standardni avans po politici firme |
| B | p ≥ 0,80 i pokrivenost ≤ 0,8 | Avans +10 pp, najviše 3 rate |
| C | p ≥ 0,65 i pokrivenost ≤ 1,0 | Avans +20 pp, najviše 2 rate, rok do četiri poteza |
| D | ostalo | Samo roba sa stanja ili 100% avans |

- Parametar `strogoća_prema_kupcima` (−1…+1) pomjera pragove za ±0,05. Agent ga uči odmjeravanjem gubitaka od neplaćanja prema izgubljenim poslovima.
- **UN zabrana ili blokirana kategorija:** posao se odbija uz razlog „UN ograničenje“. Količinski limit ograničava ponuđenu količinu, uračunavajući potvrđene rezervacije.
- **Postojeći korisnik:** država koja ima porodicu firme iz njenih isporuka dobija prednost za proaktivne ponude i popust za postojeće korisnike (0–2 pp u okviru limita).
- **Javna reputacija firme:** udio isporuka na vrijeme u posljednjih 12 poteza, otkazi krivicom firme i penali. Firma bez istorije ima oznaku „nema dovoljno istorije“, ne izmišljenu ocjenu.

### 6.12. Proaktivna prodaja: firma nudi državi

Agent smije poslati **neobavezujuću ponudu** konkretnoj državi: proizvod, količinu, cijenu, uslove, raspored i rok važenja od jednog poteza.

- **Okidači:** država je postojeći korisnik, a firma ima nasljednika; država je u ratu i ima budžet za relevantnu kategoriju; firma ima višak slobodne zalihe; država je ranije tražila sličnu nabavku.
- **Ograničenja:** jedna ponuda po paru firma–država u četiri poteza i najviše tri otvorene proaktivne ponude po firmi. Ponuda mora biti izvodljiva (kapacitet, UN, klasa kupca). Ništa ne rezerviše.
- **GM** ponude vidi u sandučetu (Market → Pregovori → Ponude kompanija). Može ih prihvatiti (slijedi potpis sa ponovnom provjerom), pregovarati, odbiti uz razlog (cijena / rok / nije potrebno) ili ih ignorisati, pa one istekne.
- **Učenje:** prihvaćena i odbijena ponuda su uzorci. Istekla ponuda se vodi odvojeno i ne računa se kao odbijanje zbog cijene.

### 6.13. Finansijska politika i krizni režim

**Prioritet novca:**

1. obaveze iz ugovora;
2. operativna rezerva;
3. otplata kredita;
4. dopuna zalihe;
5. razvoj i ulaganja;
6. bazno istraživanje i rezerva za priliku.

**Krizni režim.** Koraci se primjenjuju redom dok firma ne izađe iz krize:

1. Stop proizvodnji za skladište; ugovori se nastavljaju.
2. Pauza baznog istraživanja i razvojnih projekata završenih manje od 75%. Napredak ostaje, a nastavak projekta košta 10% njegove cijene.
3. Mirovanje ili konzervacija linija bez posla.
4. Rasprodajne cijene za slobodnu zalihu, do tvrdog poda.
5. Kredit samo za radni kapital ugovora.
6. Prodaja konzervisane linije za 30%.
7. Ako ugovor ne može biti finansiran, predlog aneksa sa novim rokom i penalom. GM ga prihvata ili otkazuje ostatak.
8. Oznaka „firma traži intervenciju“. GM odlučuje; automatskog spašavanja nema.

**Nikad:** brisanje firme, tiha izmjena ugovora, prodaja rezervisane robe ili korišćenje kupčevog escrow-a.

### 6.14. Zaliha koja se ne prodaje: prvo oporavak novca

**Povlačenje nije kazna za slabu prodaju.** Tri pitanja su odvojena:

| Odluka | Ekonomsko pitanje | Postojeća roba |
|---|---|---|
| Proizvesti još? | Pokriva li nova serija materijal, rad, pripremu i vezani kapacitet uz minimalnu maržu? | Ne mijenja se |
| Po kojoj cijeni prodavati? | Koji izvodljivi paket daje najveći očekivani neto priliv? | Ostaje u prodaji, moguće sa popustom |
| Konačno povući? | Postoji li još prodaja čija korist opravdava čekanje, nakon povoljnijih uslova? | Mora biti prodata, ostati evidentirana ili izričito otpisana |

Istorijski trošak služi za ocjenu prošle odluke, **ali nije budući trošak prodaje već izrađenog komada**. Firma zato racionalno prodaje staru robu ispod nekadašnjeg troška, a istovremeno odbija novu proizvodnju po istoj cijeni.

**Redoslijed koraka:**

1. Provjeriti uzrok: dostupnost, tražnju kategorije, konkurenciju, UN mjere.
2. Zaustaviti dopunu.
3. Ponuditi bolji paket: cijenu, manje serije ili podijeljene isporuke.
4. Ocijeniti stvarni priliv.
5. Zadržati ponudu dok postoji pozitivan očekivani neto priliv.
6. Konačno povući tek kada prodaja više nije izvodljiva ili opravdana.

**Poređenje paketa** (horizont od četiri poteza):

`neto_priliv = očekivani_naplaćeni_prihod − budući_troškovi_čuvanja + konzervativna_vrijednost_preostale_robe`

Isti komad se ne računa i kao prodat i kao preostao. Uklanjanje kartice sa marketa ne štedi skladište, jer roba ostaje.

**Primjer:** 40 već plaćenih komada, skladište 35 po komadu.

- **Paket A:** 4 komada po 10.000 donosi 38.740 sada i ostavlja 36 komada.
- **Paket B:** 8 komada po 9.500 donosi 74.880 sada i ostavlja 32 komada.

Ako preostali komad realno vrijedi 8.000, A daje 326.740, a B 330.880, pa je B bolji. Ako vrijedi 9.500, A daje 380.740, a B 378.880, pa je A malo bolji. Firma kojoj hitno treba novac ipak može izabrati B.

**Otpis** je poseban evidentiran postupak samo za slobodne komade: donosi **nula prihoda**, navodi razlog i knjiži gubitak. Agent ga ne koristi da uljepša pokazatelje. Normalan završetak proizvoda je rasprodaja, zatim nulta zaliha i završeni ugovori, pa arhiva.
---

## 7. Ugovori i pregovori: agent odlučuje u ime kompanije

GM odlučuje šta država kupuje i potpisuje u njeno ime. Agent odlučuje da li i pod kojim uslovima **kompanija** prihvata posao. Agent nikad ne potpisuje u ime države.

### 7.1. Tok nabavke i vrste poslova

**Svaka nabavka je ugovor sa jednom kompanijom.** Kupovine mimo ugovora nema, a nema ni tendera.

```mermaid
flowchart LR
  I[GM bira proizvod, količinu i cilj] --> S[Pravila: zaliha, kapacitet, rizik kupca, EV]
  S --> V[Agent bira do 3 varijante ugovora]
  V --> N{Pregovori, do 3 kruga}
  N -- potpis --> U[Ugovor: predaja sa stanja + serije]
  N -- odustajanje ili istek --> X[Bez ugovora]
```

1. **Zahtjev:** GM bira proizvod, količinu, državu i ciljnu vojsku ili jedinicu. Opciono navodi željeni rok, avans i broj rata.
2. **Ponuda ugovora:** pravila sastavljaju izvodljive pakete iz slobodne zalihe i kapaciteta (7.4) i računaju vrijednost svakog paketa (7.2). Agent nudi do tri najbolje rangirane varijante sa obrazloženjem iz brojki.
3. **Pregovori:** GM mijenja uslove, a kompanija odgovara kontraponudom ili konačnom ponudom (7.3).
4. **Potpis:** sve se ponovo provjerava. Dio sa stanja se plaća i predaje pri potpisu, a serije iz proizvodnje po rasporedu.

| Vrsta | Opis | Faza |
|---|---|---|
| Ugovor o nabavci | Jedini način kupovine: isporuka sa stanja pri potpisu i/ili proizvodne serije, uz avans i rate | 1 (pravila), 2 (pregovori) |
| Proaktivna ponuda | Firma sama nudi ugovor državi (6.12); ako je GM prihvati, nastavlja se isti tok | 5 |
| Okvirni sporazum | Cijena zaključana N poteza, a GM poziva količine do maksimuma | kasnije |
| Opcija | Plaćeno pravo na dodatnu količinu po istoj cijeni do određenog roka | kasnije |

### 7.2. Kako agent ocjenjuje zahtjev

```mermaid
flowchart LR
  Z[Zahtjev GM-a] --> T{Tvrde provjere}
  T -- ne --> O[Odbij uz razlog]
  T -- da --> R[Standardni raspored planera]
  R --> E[Vrijednost posla EV]
  E -- EV ≥ minimum i uslovi OK --> P[Prihvati]
  E -- može uz izmjene --> K[Kontraponuda]
  E -- ne može --> O
```

1. **Tvrde provjere:** UN pravila; proizvod je aktivan; kupac nije klase D za odloženo plaćanje; planer ima kapacitet do traženog ili najbližeg izvodljivog roka; firma može finansirati rad do prve naplative isporuke (novac i kredit).
2. **Standardni raspored:** planer ga računa iz istog snimka zaliha, kapaciteta i obaveza i čuva ga uz ponudu. Na njemu se zasnivaju doplate i popusti za rok.
3. **Vrijednost posla:**

`EV = Σ_serije p_s × (cijena_s − varijabilni_s) − priprema − oportunitetni_trošak − očekivani_penali − očekivani_gubitak_rizika + strateška_vrijednost`

| Član | Značenje |
|---|---|
| `p_s` | Vjerovatnoća da će serija biti plaćena, kumulativno iz `p_plaćanja` kupca |
| oportunitetni trošak | Očekivana marža prodaje sa zalihe koju ugovor istiskuje, samo ako bi linija inače radila za prognoziranu tražnju. Za praznu liniju je 0. |
| očekivani gubitak rizika | `(1 − p) × trošak rada koji escrow ne pokriva × (1 − 0,85)`. Nepredata roba se kasnije prodaje sa zalihe po ≈85%. |
| strateška vrijednost | Najviše 3% vrijednosti ugovora: novi kupac, prva prodaja u novoj kategoriji, izbjegnuto mirovanje linije, zadržavanje postojećeg korisnika. Težina je parametar. |

4. **Odluka.** Pravila označavaju paket kao prihvatljiv ako je `EV ≥ min_marža_ugovora × vrijednost` (podrazumijevano 8%) i ako prolaze svi uslovi. Agent nudi samo prihvatljive pakete (7.3); paket ispod minimuma ne može ponuditi. Ako prihvatljivog paketa nema, posao se odbija. Razlog odbijanja je uvijek kodiran: KAPACITET, ROK, AVANS, CIJENA, RIZIK_KUPCA, UN, FINANSIRANJE.

### 7.3. Pregovaračka strategija

- **Rezervaciona vrijednost** je minimalni prihvatljivi EV. Ispod nje agent ne ide ni u posljednjem krugu.
- **Kandidati paketa** čine malu, determinističku mrežu:
  - avans: minimum klase kupca, +10 pp ili 100%;
  - raspored: standardni, podijeljen, kasniji ili sve odjednom;
  - količina: tražena ili izvodljiva do roka;
  - cijena: tržišna korekcija plus ugovorni uslovi.

  U obzir dolaze samo paketi koji prolaze sve tvrde provjere.
- **Izbor paketa:** pravila za svaki paket računaju `P(prihvat) × EV`. P dolazi iz naučenih procjena paketa (10.1-B), a sa manje od četiri uzorka koristi se početna procjena. Nude se najbolje rangirani paketi iznad rezervacione vrijednosti. Razlike među firmama dolaze iz parametara: firma čija je misija „najpouzdaniji partner“ ima veću ciljnu zalihu i popustljivost, pa češće nudi robu sa stanja i blaže uslove.
- **Ustupci:** najviše tri kruga. Pravila za svaki krug određuju dozvoljeni ustupak: najviše `popustljivost × razlika` prema zahtjevu (podrazumijevano 0,3), nikad ispod rezervacione vrijednosti. Ustupak se primjenjuje kao dogovoreni popust na cijenu. Treći krug je „posljednja ponuda“.
- **Istost i istek:** odgovor na istu verziju zahtjeva u istom stanju se vraća ponovo, pa ponavljanje ne donosi povoljniji ishod. Ponuda važi jedan potez i **ne rezerviše robu ni liniju**. Potpis sve ponovo provjerava; ako se stanje promijenilo, GM dobija novu ponudu na potvrdu.
- **Prikaz** stavlja jedno pored drugog traženo, ponuđeno i razlog, na primjer: „Avans 10% ne prihvatamo; minimum za vašu klasu je 30%“ ili „20 komada ne može za jedan potez: 8 odmah, 6 i 6 u naredna dva poteza“. Poruka i brojke su iz pravila.
- **Učenje:** jedan pregovor daje jedan konačan uzorak (10.1-B).

### 7.4. Sastav ponude prema zalihi i kapacitetu

Za svaki zahtjev pravila generišu kandidate paketa iz stvarnog stanja firme:

| Stanje firme | Tipični paketi |
|---|---|
| Slobodna zaliha pokriva cijelu količinu | **Sve odmah:** predaja pri potpisu uz punu uplatu. **Rezervacija sa stanja:** avans od najmanje 30%, a roba čeka uplatu ostatka najviše dva poteza, uz trošak skladišta uračunat u cijenu. |
| Zaliha pokriva dio količine | **Dio odmah + serije:** zaliha pri potpisu, ostatak u serijama po standardnom rasporedu, uz avans i rate. **Sve u serijama kasnije:** jeftinije ako firmi oslobađa raniji kapacitet. |
| Zalihe nema | Serije po rasporedu, fiksna dinamika ili sve odjednom (7.6) |
| Kapacitet ne stiže do traženog roka | Najbliži izvodljivi rok ili manja količina. Ubrzanje postoji samo uz stvarno slobodnu liniju. |

**Pravila ponude:**

- Roba sa stanja nema popust za avans, ali se na nju primjenjuje tržišna korekcija za višak (6.3).
- Rezervisana roba ne može se ponuditi drugom kupcu.
- Firma ne smije sakriti zalihu da bi prodala proizvodnju po višoj cijeni: ako ima robu, bar jedna varijanta mora uključiti predaju sa stanja.
- Agent nudi najviše tri varijante. GM ih vidi jednu pored druge, sa kumulativnim kalendarom isporuka i plaćanja.

### 7.5. Ugovorna cijena

`osnovna vrijednost B = (ATK×120 + DEF×90 + HELTH×45) × KF` (nepromijenjena, privatna backend politika)

`ugovorna cijena serije = B × (1 + ograniči(k_tržište + ograniči(k_rok + k_dinamika + k_plaćanje, ±10%), ukupni limit))`

| Uslov | Uticaj |
|---|---:|
| Standardni izvodljiv raspored | 0% |
| Ubrzanje prema standardnom rasporedu (samo uz stvarno slobodnu kompatibilnu liniju ili preusmjerenu neobećanu proizvodnju za skladište) | +4% po potezu, najviše +8% |
| Kasniji termin koji firmi stvarno oslobađa raniji kapacitet | −3% po potezu, najviše −6% |
| Fiksne količine u fiksnim terminima | +2% za pogođene serije |
| Promjenljiva veličina serije u dogovorenim prozorima | −1% za pogođene serije |
| 100% proizvodnog dijela unaprijed | −4% |
| Avans ≥50%, ostatak prije isporuka | −2% |
| Avans 30–<50% | 0% |
| Avans 20–<30%, ako ga firma i klasa kupca dozvoljavaju | +2% |
| Popust za postojećeg korisnika (6.11) | 0 do −2% |

**Pravila:**

- Po seriji važi jedan raspon plaćanja i jedan režim dinamike. Korekcije se sabiraju, ne množe.
- Popust za avans važi samo za buduću proizvodnju. Roba odmah plaćena sa stanja ga nema.
- Ubrzanje ne pomjera tuđe ugovore i ne stvara kapacitet. Ako je standardni raspored već najbrži, ubrzana ponuda ne postoji.
- Popust za odlaganje postoji samo ako firma stvarno dobija slobodu u rasporedu. Isti ustupak se ne nagrađuje dvaput.
- Potpis čuva osnovicu, sve korekcije, cijene po seriji i verziju politike. Vojni stack i modernizacija koriste osnovicu iz statistika, pa doplata za hitnost ne podiže ATK, DEF, HELTH ni vrijednost modernizacije.

### 7.6. Dinamika isporuke

Svaki paket navodi prvu isporuku, svaku narednu seriju sa količinom ili dozvoljenim rasponom, krajnji rok i pripadajuća plaćanja. GM poredi izvodljive opcije:

- **najranija dostupnost:** roba sa stanja, pa male serije čim su gotove;
- **redovne serije:** standardni raspored i cijena;
- **fiksna dinamika:** npr. tačno šest komada svakog poteza, uz doplatu za ograničenje;
- **fleksibilna isporuka:** obavezujući krajnji rok i najveći razmak između serija;
- **sve odjednom:** predaja kada je cijela količina spremna; nema automatskog popusta.

Dvije ponude sa istim krajnjim rokom nisu jednake ako jedna predaje polovinu ranije. UI zato poredi **kumulativno predato i plaćeno po potezu**, a ne samo ukupnu cijenu i posljednji datum.

### 7.7. Plaćanje i escrow

- Dio koji se predaje odmah plaća se u cjelosti. Za proizvodni dio plaća se avans, a buduće rate su obaveze.
- Uplata stoji kao rezervisan novac ugovora (escrow) dok ne pokrije predatu robu. **Vrijednost predate robe nikad ne prelazi uplaćeno.**
- Pri predaji novac prelazi sa escrow-a na račun kompanije **tačno jednom**.
- Rate se automatski plaćaju na ugovoreni datum, jer ih je GM odobrio potpisom; ranija ručna uplata je moguća. Ako novca nema dovoljno za cijelu ratu, rata ostaje neplaćena. Nema negativnog budžeta niti djelimične naplate.
- Redoslijed više dospjelih rata: datum dospijeća, datum potpisa, ID ugovora.
- **Invarijanta:** `uplaćeno − vraćeno = ugovorena vrijednost predate robe + rezervisan novac ugovora`.
- Naplata, pokriće i refundacija koriste potpisanu cijenu serije, ne današnju tržišnu cijenu.

### 7.8. Kašnjenja, penali, aneksi, otkaz

**Statusi ugovora:** aktivan, pauziran zbog plaćanja, pauziran zbog isporuke, završen, otkazan. Pregovor ima statuse nacrt, ponuda, kontraponuda, prihvaćeno, odbijeno, isteklo.

| Slučaj | Pravilo |
|---|---|
| Kupac ne plati ratu | Ugovor se pauzira i gotova roba ostaje rezervisana jedan potez. Zatim GM prihvata ponuđeni aneks sa novim terminom ili firma otkazuje neisporučeni ostatak. Kupčeva ocjena kod firme pada (6.11). Propušteni termin ne ide ispred kasnije potpisanih garantovanih isporuka. |
| Firma kasni | Uzrok mora biti evidentiran: GM izmjena kapaciteta, krizni režim ili ispravka greške planera. Nasumičnih kvarova nema. **Penal je 1% vrijednosti zakašnjele serije po potezu, najviše 5%**, i prebija se sa narednom ratom ili vraća. Ako firma ne ispuni plaćeno ubrzanje, doplata za ubrzanje se poništava. GM bira novi rok ili otkaz ostatka. Kašnjenje ulazi u javnu pouzdanost. |
| Aneks | Svaka izmjena budućih uslova ide kroz aneks sa ponovnom procjenom i istorijom. Izvršene isporuke se ne mijenjaju. |
| Otkaz od strane GM-a | Vraća se sav rezervisan novac nepredatog dijela, a buduće rate se ukidaju. Predati komadi ostaju kupcu. Gotova nepredata roba postaje slobodna zaliha. Nedovršen rad ostaje na istom modelu. U prvom izdanju kupac ne plaća penal, ali mu pada ocjena kod firme. |

### 7.9. Specifikacija i starenje robe

Ponuda sa stanja navodi trenutne statistike serije. Proizvodni ugovor garantuje statistike pri predaji. Ako čekanje ili starenje onemogući dogovorenu specifikaciju, **tihe zamjene slabijom robom nema**: firma nudi novu seriju ili rok, ili aneks sa stvarnim statistikama, ponovo izračunatom osnovicom i poravnanjem. Starost verzije modela i starost fizičkog komada se razdvajaju, a dvostruka degradacija se sprječava. Isporuka ne resetuje stanje skladišne robe.

### 7.10. Primjeri

**A. Osnovni pregovor.**

- Tenk ATK 95 / DEF 110 / HELTH 120, KF 1: osnovica **26.700**, rad 325, varijabilni trošak 18.365.
- Firma ima 8 komada na stanju i slobodnu liniju od 1.950 bodova, što daje 6 komada po potezu. Minimalni avans firme je 30%.
- Kupac je klase A, a GM traži 20 komada za jedan potez uz avans 10%.
- Agent odbija rok i avans i nudi standardne serije sa neutralnom korekcijom: 8 komada odmah za 213.600, a za 12 komada iz proizvodnje (320.400) avans 30% (96.120) i dvije rate po 112.140.

| Trenutak | Uplata | Isporuka | Escrow poslije isporuke |
|---|---:|---:|---:|
| Potpis | 309.720 | 8 | 96.120 |
| Naredni potez | 112.140 | 6 | 48.060 |
| Drugi naredni potez | 112.140 | 6 | 0 |
| **Ukupno** | **534.000** | **20** | **0** |

Otkaz odmah poslije prve isporuke iz proizvodnje vraća 48.060 i ukida posljednju ratu. Firma zadržava vrijednost 14 predatih komada, 373.800.

**A2. Sve sa stanja.** Ista firma, a GM traži 5 komada. Ugovor ima jednu isporuku pri potpisu: uplata je 133.500 (5 × 26.700) i predaja je odmah. Ako na toj seriji važi korekcija −6% zbog viška, uplata je 125.490.

**B. Vrijednost posla za isti zahtjev.** Marža 12 komada iz proizvodnje je 100.022. Linija bi inače proizvela i prodala dva komada za zalihu, pa je oportunitetni trošak 16.670. Rizik iznosi ≈466 (p = 0,95, izloženost druge serije 62.129, povrat 85%). **EV ≈ 82.900**, a minimum od 8% vrijednosti je 25.632. Posao je poželjan; problem je samo avans, pa agent daje kontraponudu umjesto odbijanja.

**C. Kupac klase B** (ranije je kasnio sa ratom). Isti posao traži avans od 40%: 128.160.

- Potpis: 341.760.
- Dvije rate: po 96.120.
- Escrow poslije prve isporuke iz proizvodnje: 64.080.
- Ukupno i dalje 534.000; mijenja se samo raspored novca i rizik firme.

**D. Poređenje paketa** (proizvodni dio od 12 komada; roba sa stanja ostaje 213.600):

| Paket | Korekcija | Proizvodni dio | Ukupno |
|---|---:|---:|---:|
| Standardne serije, avans 30% | 0% | 320.400 | 534.000 |
| Isti rokovi, 100% unaprijed | −4% | 307.584 | 521.184 |
| Obje serije potez kasnije uz stvarno oslobađanje termina, 100% unaprijed | −7% | 297.972 | 511.572 |

Ako druga slobodna linija omogući ubrzanje prve serije za jedan potez, doplata od +4% važi samo za njenih 160.200, odnosno 6.408. Ukupno je tada 540.408. Uz jednu potpuno zauzetu liniju ubrzanje nije izvodljivo i ne nudi se.

**E. Penal.** Prva serija iz proizvodnje (6 × 26.700 = 160.200) kasni jedan potez zbog evidentirane GM izmjene kapaciteta. Penal od 1.602 umanjuje narednu ratu.

**F. Tržišna korekcija** (osnovica 26.700): −6% daje 25.098, +6% daje 28.302, +6% − 4% daje 27.234, a +10% +8% se ograničava na +15%, odnosno 30.705.

---

## 8. Obračun poteza, sjednica uprave i transakcije

Potez ima dva dijela: **obračun** (jedna DB transakcija) i **sjednicu uprave**, na kojoj agenti sedam firmi donose odluke poslije obračuna.

**A. Obračun poteza** (sve u jednoj transakciji; greška vraća cijeli obračun):

1. Postojeći obračun (bitke, budžeti država) ostaje nepromijenjen i ide prvi.
2. Dospjele rate, stabilnim redoslijedom.
3. Pauze, tolerancije i otkazi zbog neplaćanja.
4. Proizvodnja po linijama (ugovori prvo) i knjiženje troška izvršenog rada.
5. Provjera specifikacije i predaja plaćenih serija, pa prenos sa escrow-a na račun kompanije i penali za kašnjenje.
6. Fiksni troškovi (održavanje, skladište, podrška, kamata), bazno istraživanje, kredit i krizni režim.
7. Završeni projekti i ulaganja: T, novi proizvodi, kapacitet, uhodavanje.
8. Događaji perioda (narudžbine, isporuke, otkazi) i javni registar.
9. Učenje (10): procjene i kalibracija svaki potez, korekcija parametara prema tržištu svaki potez (jedan korak, dva poteza smirivanja po parametru), presude završenih eksperimenata.
10. Operativne politike prema pravilima i parametrima: dopuna i pauza zalihe, stanja linija i pomak cijene prema cilju (najviše 2 pp).
11. Istek ponuda i proaktivnih ponuda.
12. **Jedan nepromjenjiv tržišni presjek** za svih sedam firmi, statistika i commit.

**B. Sjednica uprave** (poslije commit-a, u istom zahtjevu za sljedeći potez):

1. Pravila za svaku firmu slažu snimak: njeno stanje, javni presjek, izračunate opcije sa brojkama i korisnošću, misiju i parametre (9.5).
2. Politika odlučivanja bira akcije prema pravilima izbora (9.6). Kada nijedan eksperiment nije u toku, uz to pokreće novi eksperiment politike (10.2-B).
3. Validator provjerava odluke svake firme prema **trenutnom** stanju. Odobrene akcije se izvršavaju u zasebnoj transakciji za svaku firmu, stabilnim redoslijedom C01…C07, sa tačkom povratka po akciji.
4. Sjednica se održava jednom po potezu i završava sažetkom fokusa firme.

Svi agenti odlučuju iz istog presjeka (A12), pa redoslijed obrade ne daje prednost nijednoj firmi. Oprema predata na kraju poteza nije raspoloživa za bitku već obračunatu u tom potezu. Novi plan ne proizvodi retroaktivno.

**Zahtjev za ponudu i pregovor** (tokom igre, van obračuna):

1. Pravila iz trenutnog stanja računaju pakete (7.4) i njihovu vrijednost (7.2).
2. Agent nudi do tri najbolje rangirane varijante po `P(prihvat) × EV`, sa porukom iz brojki; odgovor je trenutan.
3. Odgovor se zapisuje uz verziju zahtjeva.

**Potpis:**

1. Ponovo provjeriti ponudu (verziju), cilj, UN pravila, budžet, slobodne komade i termine.
2. Provjeriti i rezervisati sredstva kompanije do prve naplative isporuke.
3. Rezervisati robu i kapacitet.
4. Naplatiti dospjeli dio.
5. Upisati ugovor i rasporede.
6. Predati plaćeni dio sa stanja.
7. Commit.

Neuspjeh bilo kojeg koraka vraća sve.

**Otkaz:** izračunati nepredati dio i povrat, ukinuti rate i rezervacije, vratiti slobodnu robu i termine, evidentirati refundaciju, pa commit.

**Predaja:** ako ciljna jedinica nestane, a vojska i kupac ostanu, roba ide u Rezervu uz obavještenje. Ako nestane vojska, GM bira novi cilj. Količinski UN limiti uračunavaju potvrđene rezervacije, da paralelni ugovori ne postanu zaobilaznica.

**Idempotentnost:** potpis, uplata, predaja i odluka agenta imaju ključ, pa ponovljen zahtjev vraća postojeći rezultat. Sjednica uprave se ne ponavlja u istom potezu. Retry zato ne ponavlja učenje ni naplatu.

---

## 9. AI agent: parametrizovana pravila i formule

> **Revizija 4 (odluka GM-a 28.09.2026):** agent je **klasični AI**, skup parametrizovanih pravila i formula. Nema jezičkog modela (LLM) ni neuronske mreže. Jedino učenje je **samostalna korekcija parametara prema ponašanju tržišta** (10).

### 9.1. Arhitektura

Svaku kompaniju vodi **agent od tri dijela**, i sva tri su kod:

- **Pravila** računaju sve brojke: troškove, rokove, kapacitet, cijene, EV, SNI, privlačnost kategorija i korisnost opcija. Ista su za svih sedam firmi.
- **Politika odlučivanja** bira između izvodljivih opcija prema korisnosti, misiji i **parametrima te firme**. Parametri su jedina razlika u „karakteru“ firmi: dvije firme u istoj situaciji odlučuju različito jer imaju različite pragove, raspone i težine.
- **Učenje** posmatra ishode na tržištu i pomjera parametre korak po korak (10). Ne mijenja pravila ni formule.

```mermaid
flowchart LR
  S[Stanje firme + javni presjek] --> P[Pravila: brojke i izvodljive opcije]
  M[Misija, ciljevi, parametri] --> D
  P --> D[Politika odlučivanja: izbor prema korisnosti i parametrima]
  D --> V{Validator}
  V -- odobreno --> X[Izvršenje u transakciji]
  V -- odbijeno --> R[Dnevnik sa razlogom]
  X --> E[Zapis očekivanja i ishoda]
  E -. ponašanje tržišta .-> U[Učenje: korekcija parametara, eksperimenti, kalibracija]
  U --> M
```

| Odluka | Kako se donosi |
|---|---|
| Troškovi, rokovi, kapacitet, cijena, EV, SNI, privlačnost, klase kupaca | Formule |
| Tvrde granice i validacija | Pravila |
| Operativna rutina: dopuna i pauza zalihe, stanja linija, dospjela plaćanja, pomak cijene prema cilju | Pravila, prema parametrima |
| Ciljna tržišna korekcija | Formula signala (ponuda/tražnja, konkurencija, trošak, zastarjelost, lansiranje, cjenovni stav firme) |
| Varijante ugovora, ustupci, kontraponude, poruke GM-u | Rang `P(prihvat) × EV`, popustljivost i rezervaciona vrijednost (7.3) |
| Razvoj, nasljednici, istraživanje, proširenja, ulazak i izlazak iz kategorija | Opcija sa najvećom korisnošću `U(a)` iznad praga, u granicama budžeta (9.6) |
| Proaktivne ponude državama | Najbolje ocijenjena preporučena ponuda, uz limite iz 6.12 |
| Korekcija parametara, eksperiment politike, presuda, kalibracija | Učenje (10) |

### 9.2. Tri sloja podešavanja

| Sloj | Ko postavlja | Ko mijenja tokom igre | Primjeri |
|---|---|---|---|
| **Pravila igre** (globalna politika tržišta, po simulaciji) | GM | Samo GM, nikad agent | Limiti cijene (6.3), rast kapaciteta 25% kroz 4 poteza, najviše 2 projekta, ΔT ≤ 0,12 kroz 4 poteza, stopa penala, veličina industrije (samo pri inicijalizaciji), kredit, prekidač učenja |
| **Misija i ciljevi** (po kompaniji) | Početno 9.3, zatim GM | Težine ciljeva i najviše kategorija mijenja samo GM | Fokus kategorija i pozicije, nagib početnih parametara, težine ciljeva, najviše aktivnih kategorija (misija nema slobodan tekst) |
| **Parametri i procjene** (po kompaniji) | Šablon nagnut prema misiji | Učenje agenta (10); GM koriguje | Ciljna zaliha, cjenovna agresivnost, popustljivost, prag nasljednika, težine signala, prognoze, preferencije kupaca |

Podjela odgovara stvarnoj firmi: GM, kao nadzorni odbor, određuje misiju i težine ciljeva, a agent kao direktor sam podešava kako da ih ostvari, bez vještačkih raspona.

### 9.3. Misije i ciljevi kompanija

Svaka firma ima **sopstvenu misiju**, koja se sastoji od naziva, fokusa kategorija i pozicija proizvoda, težina ciljeva i nagiba početnih parametara. Misija nema slobodan tekst, jer ga pravila ne bi mogla pročitati. Misije su uvijek različite, a GM mijenja težine ciljeva.

`skor = Σ w_k × normalizovan_KPI_k` (Σ w_k = 1, svaki w_k između 0 i 0,6)

| Cilj | KPI (posljednja 4 poteza) |
|---|---|
| Profitabilnost | Operativna marža (realizovana marža − fiksni troškovi) / prihod; povrat završenih ulaganja |
| Rast | Prihod i udio u kategorijama firme |
| Sigurnost | Slobodan novac prema ciljnoj likvidnosti; povučen kredit se računa negativno |
| Pouzdanost | Isporuke na vrijeme, otkazi krivicom firme, penali |
| Inovacija | Udio prodaje proizvoda mlađih od 8 poteza; T prema najboljem u kategoriji |

KPI se normalizuje prema sopstvenoj prethodnoj godini i medijani industrije, pa skor ne zavisi od veličine simulacije.

| Firma | Misija | Profit | Rast | Sigurnost | Pouzdanost | Inovacija | Nagib početnih parametara |
|---|---|---:|---:|---:|---:|---:|---|
| C01 Atlas | Vodeći proizvođač tenkova: najveći udio i serijska proizvodnja | 0,30 | 0,35 | 0,15 | 0,15 | 0,05 | Ciljna iskorišćenost 80% (gradi unaprijed) |
| C02 Vektor | Najpovoljnije naoružanje: najniža cijena uz pozitivnu maržu | 0,35 | 0,30 | 0,20 | 0,10 | 0,05 | Agresivnost −0,5, min marža nove proizvodnje 7%, prednost ekonomičnim varijantama |
| C03 Meridian | Najpouzdaniji partner: rokovi, fleksibilni uslovi, dugoročni kupci | 0,30 | 0,10 | 0,20 | 0,40 | 0,00 | Ciljna zaliha 2 poteza, popustljivost 0,4, strogoća prema kupcima −0,25 |
| C04 Orion | Najbrži rast: nove kategorije i širok asortiman | 0,25 | 0,40 | 0,15 | 0,10 | 0,10 | Prag ulaska 0,25, najviše 4 kategorije, sklonost riziku 0,7 |
| C05 Polaris | Najbolji avioni na tržištu: tehnološko vođstvo | 0,25 | 0,15 | 0,15 | 0,10 | 0,35 | Prag nasljednika 0,45, ciljni povrat 12 poteza, premium pozicija |
| C06 Titan | Najviše borbene moći za novac u vazduhoplovstvu | 0,35 | 0,25 | 0,20 | 0,15 | 0,05 | Miks sa naglašenim DEF, standardna pozicija |
| C07 Zenith | Najjača protivvazdušna odbrana | 0,30 | 0,15 | 0,20 | 0,10 | 0,25 | Prag nasljednika 0,50, specijalizovane varijante |

- UI prikazuje misiju **strukturisano**: fokus kategorija, pozicije, profil novih proizvoda, nagib parametara prema šablonu, težine ciljeva sa KPI i doprinosom skoru, najslabiji cilj i poluge kojima ga eksperiment popravlja. Napredak u fokusu vidi se kroz udio i tehnološki nivo u glavnoj kategoriji.
- **Korisnost opcije:** pravila za svaku opciju računaju `U(a) = E[Δskor | a] − λ × nesigurnost(a)`, gdje je λ parametar `sklonost_riziku`, a `E[Δskor]` se sabira po ciljevima sa težinama misije. Zato ista opcija ima različitu korisnost za različite firme.
- Agent **ne uči težine ciljeva**, jer one definišu šta je za firmu uspjeh. Uči kako da ga postigne, pomjeranjem parametara.

### 9.4. Katalog parametara

Početne vrijednosti su zajednički šablon, nagnut prema misiji (9.3). **Nema uskih raspona ni raspona kompanije:** jedine granice su logičke, tj. vrijednosti koje bi stvaran direktor firme mogao postaviti. Agent svaki parametar mijenja uvijek za jedan korak, gore ili dole, dok tržište i ciljevi to opravdavaju. Svih 26 parametara ima uticaj u pravilima. Kolona „Mijenja“ pokazuje ko pomjera vrijednost tokom igre: **kod** (sjenke prognoze i kalibracija, 10.1 i 10.3), **agent** (korekcija prema tržištu i eksperimenti, 10.2) ili samo GM.

| # | Parametar | Početno | Logičke granice | Utiče na | Ocjenjuje se prema | Korak | Mijenja |
|---:|---|---:|---|---|---|---:|---|
| 1 | Brzina prognoze α | 0,25 | 0,05–0,90 | Prognoza tražnje | Greška prognoze na periodima pune dostupnosti | 0,05 | kod |
| 2 | Ciljna slobodna zaliha | 1,5 poteza | 0–8 | Dopuna zalihe | Trošak držanja prema propuštenoj dostupnosti | 0,25 | agent |
| 3 | Špekulativna zaliha | 0,5 poteza | 0–4 | Dopuna po signalima rata i budžeta | Tačnost signala | 0,25 | agent |
| 4 | Težine signala β | rat 0,2, budžet 0 | −1–2 | Prognoza i ciljna zaliha | Greška prognoze sa i bez signala | 0,05 | kod |
| 5 | Cjenovna agresivnost | 0 | −5…+5 (1 = 2 pp, u limitima 6.3) | Tržišna korekcija | Marža i udio | 0,25 | agent |
| 6 | Min marža nove proizvodnje | 10% | 0–60% | Ponude, dopuna | Izgubljeni poslovi prema gubicima | 1 pp | agent |
| 7 | Min marža ugovora | 8% | 0–60% | Prihvat posla | EV zaključenih poslova | 1 pp | agent |
| 8 | Preferirani avans | 30% | 0–100% (ugovor uzima veći od ovog i minimalnog) | Paketi | Prihvatanje i likvidnost | 5 pp | agent |
| 9 | Popustljivost u pregovorima | 0,3 | 0–1 | Prostor ustupka | EV po pregovoru | 0,05 | agent |
| 10 | Strogoća prema kupcima | 0 | −2…+2 (1 = pragovi ±5 pp) | Klase rizika | Gubici od neplaćanja prema izgubljenim poslovima | 0,25 | agent |
| 11 | Popust za postojeće korisnike | 1 pp | 0–10 pp (u limitu uslova 6.3) | Ponude korisnicima | Prihvatanje | 0,5 pp | agent |
| 12 | Težina strateške vrijednosti | 1 | 0–5 | EV posla | Ishodi strateških poslova | 0,25 | agent |
| 13 | Ciljna iskorišćenost | 85% | 50–100% | Širenje unaprijed kada planirano opterećenje linija pređe cilj uz rast tražnje | Povrat ulaganja prema propuštenoj prodaji | 5 pp | agent |
| 14 | Investicioni udio slobodnog novca | 40% | 0–100% | Ulaganja po potezu | Povrat završenih ulaganja | 5 pp | agent |
| 15 | Ciljni period povrata | 10 poteza | 2–30 | Filter ulaganja | Povrat završenih ulaganja | 1 | agent |
| 16 | Rezerva likvidnosti | 4 poteza fiksnih troškova | 0–16 | Šta ostaje van razvojnog fonda (5.7) | Krizni režimi prema propuštenim prilikama | 1 | agent |
| 17 | Prag nasljednika | 0,55 | 0,10–0,95 | SNI | Ishod nasljednika prema ostanku na starom | 0,05 | agent |
| 18 | Tipični vijek proizvoda | 16 poteza | 4–48 | SNI | Stvarni vijekovi | 2 | kod |
| 19 | Širina portfolija | 5 | 1–16 | Broj proizvoda u proizvodnji; puna kvota blokira nove E/S varijante i ulazak u kategoriju | Podrška prema doprinosu | 1 | agent |
| 20 | Prag ulaska u kategoriju | 0,30 | 0,05–0,95 | Ulazak | Ishod ulazaka | 0,05 | agent |
| 21 | Sklonost riziku λ | 1,0 | 0–5 | Korisnost | Stabilnost rezultata | 0,1 | agent |
| 22 | Korekcija optimizma | 1,0 po tipu odluke | 0,3–1,5 | Prognoze za ulaganja, nasljednike, ulaske | Stvarno prema očekivanom (10.3) | — | kod |
| 23 | Najviše aktivnih kategorija | 3 | 1–6 | Ulazak | — | — | samo GM |
| 24 | Minimalni avans firme | 30% | 20–50% | Tvrdi pod za avans | — | — | samo GM |
| 25 | Udio razvojnog fonda za istraživanje | 25% | 0–60% | Bazno istraživanje (5.4) | T prema najboljem u kategoriji | 5 pp | agent |

### 9.5. Ulazi agenta

Na svakoj sjednici pravila slažu **snimak firme** iz baze. Snimak ne sadrži podatke iz budućnosti ni privatne podatke drugih firmi:

| Grupa | Podaci |
|---|---|
| Novac | Račun, rezervacije, operativna rezerva, kredit (limit i povučeno), slobodan novac, razvojni fond, dospjeli dug |
| Proizvodi | Kategorija, L, statistike, B, trošak, E, faza, statusi, SNI, oznaka portfolija, preporučena korekcija sa razlogom |
| Zaliha | Slobodno, rezervisano, starost, trošak držanja, potezi dostupnosti bez prodaje |
| Linije | Kapacitet, stanje, zauzetost, rezervisani termini, proširenja u toku |
| Tražnja | Prognoze (proizvod, kategorija), cenzurisana dostupnost, udio prije i sada |
| Ugovori i pregovori | Preostale serije, rate, pauze, otvorene proaktivne ponude |
| Kupci | Klasa, `p_plaćanja`, pokrivenost, UN ograničenja, postojeći korisnik, posljednja ponuda |
| Konkurencija | Javne ponude, cijene, rokovi, najave, udjeli, HHI |
| Signali | Ratovi, budžeti, UN zatvorenost kategorija (6.10) |
| Razvoj | T po kategoriji, projekti, slobodni slotovi |
| Učenje | Parametri sa istorijom eksperimenata, eksperiment u toku, naučene preferencije kupaca |

### 9.6. Izlazi agenta: katalog akcija i pravila izbora

Pravila iz snimka prave **listu opcija** (`optionId`, tip, brojke, korisnost `U`, oznaka „preporučeno“). Politika odlučivanja iz te liste bira akcije:

| Akcija | Pravilo izbora |
|---|---|
| `SET_TARGET_ADJUSTMENT` | Za svaki proizvod preporučena ciljna korekcija iz formule signala (6.3) |
| `STOP_NEW_PRODUCTION` | Kada je proizvod u opadanju i nova proizvodnja nije isplativa ili nasljednik preuzima prodaju |
| `SELL_LINE` | Samo konzervisana linija bez posla ≥12 poteza, ako je višak kapaciteta ili je firma u krizi |
| `START_LINE_INVESTMENT`, `START_PRODUCT_DEVELOPMENT`, `ENTER_CATEGORY` | Najviše jedna po potezu: preporučena opcija sa najvećim `U > 0` koju budžet dozvoljava |
| `ALLOCATE_RESEARCH` | Preporučena opcija sa najvećim `U`, u budžetu istraživanja; ne u krizi |
| `SEND_PROACTIVE_OFFER` | Najbolje ocijenjena preporučena ponuda, uz limite iz 6.12 |
| `START_POLICY_EXPERIMENT` | Kada nijedan eksperiment nije u toku i učenje je uključeno: poluga najslabijeg cilja, jedan korak u preporučenom smjeru, a poslije vraćenog koraka u suprotnom (10.2) |

Svaka akcija nosi obrazloženje sastavljeno iz brojki (npr. „40 slobodnih komada, 2 poteza dostupnosti bez prodaje“). Sjednica se završava kratkim sažetkom fokusa firme, koji se vidi u pregledu industrije.

U pregovoru isto važi: pravila sastavljaju pakete, rangiraju ih po `P(prihvat) × EV` (7.3), a agent nudi najviše tri najbolje, uz obavezu da jedna uključuje robu sa stanja ako je firma ima.

### 9.7. Validator i sigurnost

- **Validator provjerava:** novac i rezerve, kapacitet i rezervacije, limite cijene i pomaka, limite rasta i razvoja, kompetencije, UN pravila, GM politike, logičke granice parametara, potpisane obaveze i verziju stanja.
- **Samo ponuđene opcije:** nepoznat `optionId` ili vrijednost van dozvoljenih vrijednosti opcije se odbija i evidentira sa razlogom. Najviše jedan novi kapitalni ili razvojni projekat po firmi u potezu.
- **Svaka akcija u sopstvenoj tački povratka** (SAVEPOINT): neuspjela akcija se vraća, a ostale odluke sjednice ostaju.
- **Izolacija:** snimak jedne firme sadrži samo njene podatke i javni presjek.
- **Ponovljivost:** politika je deterministička. Isti presjek i isti parametri daju iste odluke, pa retry i ponovni obračun ne mijenjaju ishod.
- **Presude daje kod:** eksperiment se zadržava ili vraća samo prema mjerenom rezultatu (10.2).

### 9.8. Zašto bez jezičkog modela i neuronske mreže

- **Objašnjivost:** svaka odluka je formula sa brojkama koje GM vidi u dnevniku.
- **Brzina i trošak:** sjednica svih sedam firmi traje djelić sekunde, bez spoljnog servisa, ključa i troška po potezu.
- **Stabilnost:** nema nepredvidivih odgovora, pa nema ni rezervnog režima.
- **Učenje ostaje:** firma se i dalje prilagođava tržištu, ali kroz parametre koje GM vidi i može direktno postaviti.

---

## 10. Kako agent uči

Učenje ima tri nivoa i sve računa kod: procjene (10.1), korekcija parametara prema tržištu i eksperimenti politike (10.2) i kalibracija očekivanja (10.3). Svi nivoi koriste samo **završene događaje**, pa se ne može dvaput naučiti ista stvar. GM učenje može isključiti u globalnoj politici; tada parametri miruju, a procjene i presude započetih eksperimenata rade dalje.

### 10.1. Nivo 1: procjene (svaki potez)

**A. Tražnja po proizvodu.** Nakon poteza pune dostupnosti:

`prognoza_nova = (1 − α) × prognoza_stara + α × neto_nove_narudžbine`

Primjer: pri α = 0,25 prognoza 8 i nula narudžbina daju 6, a sljedeća nula 4,5.

- Ako je roba bila rasprodata ili firma nije mogla primiti ugovor, posmatrana prodaja je **donja granica tražnje** (cenzurisan podatak): prognoza se ne smanjuje, a potvrđeni red služi kao minimum.
- Period pod UN blokadom se ne koristi kao dokaz slabe tražnje.
- Otkaz koriguje izvorni zapis i ne dodaje negativnog kupca.

**B. Prihvatanje paketa.** Pregovori se grupišu po kategoriji, veličini posla, rasponu cijene, avansu i dinamici. Početna procjena je `a = 2, b = 2`, a `p = a / (a + b)`.

- Konačno prihvaćen pregovor daje a + 1, konačno odbijen b + 1.
- Pending, tehnički neuspjeli i GM ručno prepisani pregovori se ne računaju. Istek bez razloga vodi se odvojeno.
- Koristi se najviše 32 posljednja uzorka po grupi; sa manje od četiri važi početna procjena. Male grupe se spajaju u širu kategorijsku grupu.

**C. Pouzdanost kupca:** Beta procjena iz 6.11.

**D. Preferencije kupaca (šta pobjeđuje na tržištu).** Za svaku javnu kupovinu u kategoriji agent vidi izabranu ponudu i alternative koje su tada bile dostupne. Uči težine atributa, i to posebno po kategoriji:

- borbena moć po cijeni;
- borbena moć po komadu;
- prvi rok isporuke;
- pouzdanost firme.

Uči se jednostavnim logističkim modelom izbora: korak 0,05, ograničene težine, najmanje osam događaja prije upotrebe. Rezultat se vidi u UI-ju, na primjer: „U kategoriji Tenkovi kupci više cijene rok nego cijenu.“ Procjena usmjerava dizajn miksa, poziciju, tip nasljednika (ekonomična varijanta), lansirnu cijenu i pakete.

**E. Cjenovna osjetljivost.** Agent poredi uporedive periode sa sličnom zalihom, dostupnošću i konkurencijom. Novi ugovor, promjena konkurencije i nestanak zalihe označavaju se kao smetnje. Bez šest uporedivih opservacija nema naučenog koeficijenta; važi opšta politika.

**F. Težine signala β.** Agent paralelno vodi prognoze sa β ± 0,05. Na godišnjoj reviziji mijenja β samo ako kandidat ima ≥10% manju prosječnu grešku na najmanje četiri završena perioda. Isti postupak važi za α.

**G. Reakcije konkurenata.** Agent procjenjuje koliko često konkurent prati sniženje u roku od dva poteza. Ako to radi često, sniženje ne donosi udio, pa agent prestaje da ga koristi kao alat.

### 10.2. Nivo 2: korekcija parametara prema tržištu i eksperimenti politike

Ovim nivoom agent mijenja **sopstvene poslovne parametre** (kolona „agent“ u 9.4). Postoje dva mehanizma.

**A. Korekcija prema ponašanju tržišta (svaki potez).** Kod posmatra posljednja četiri poteza firme: koliki dio zatvorenih pregovora je potpisan, maržu zaključenih poslova, udio proizvoda koji su rasprodati ili stoje bez prodaje, udio na tržištu prije i sada, trošak skladišta i ugovore u zastoju plaćanja. Svako pravilo pomjera jedan parametar **za jedan korak** iz 9.4, gore ili dole, samo unutar logičkih granica. Poslije svake promjene parametar miruje dva poteza da se vidi efekat, a zatim ga pravilo može pomjeriti ponovo, dok god posmatranje važi:

| Posmatranje (4 poteza) | Korekcija |
|---|---|
| Potpisano < 35% zatvorenih pregovora (najmanje 3) | Popustljivost +1 korak, min marža ugovora −1 korak (ispod 30%), preferirani avans −1 korak ako kupci plaćaju uredno i avans je iznad minimalnog; ispod 30% uz avans na minimumu i minimalni avans −1 korak |
| Potpisano > 80% | Popustljivost −1 korak |
| Potpisano > 75% i marža ≥ min marže ugovora | Min marža ugovora +1 korak |
| ≥30% proizvoda rasprodato, udio ne pada | Cjenovna agresivnost +1 korak |
| ≥30% proizvoda rasprodato, skladište < 2% prihoda | Ciljna zaliha +1 korak |
| ≥30% proizvoda sa viškom zalihe bez prodaje | Ciljna zaliha −1 korak; uz pad udela i cjenovna agresivnost −1 korak |
| Ugovori u zastoju plaćanja | Preferirani avans +1 korak; dva i više ugovora i minimalni avans +1 korak |

Parametar u eksperimentu, u pauzi za ponovni pokušaj ili u dva poteza smirivanja se ne koriguje. Svaka korekcija ulazi u istoriju parametara i dnevnik odluka sa razlogom (npr. „tražnja veća od ponude, 33% proizvoda rasprodato“).

**B. Eksperiment politike („promijeni, provjeri, zadrži ili vrati“, jedan za drugim):** novi eksperiment počinje na prvoj sjednici poslije presude prethodnog, pa agent stalno ispituje neki parametar.

1. **Izbor:** pravila biraju polugu najslabijeg cilja firme (profitabilnost: cjenovna agresivnost i min marža nove proizvodnje; rast: cjenovna agresivnost i popustljivost; sigurnost: preferirani avans i investicioni udio; pouzdanost: ciljna zaliha i ciljna iskorišćenost; inovacija: udio za istraživanje i prag nasljednika), koja nije u pauzi i nije korigovana prema tržištu u posljednja četiri poteza (da eksperiment ne poništi tu korekciju).
2. **Smjer i korak:** smjer je preporučeni smjer za taj cilj (npr. za profit veća cjenovna agresivnost). Ako je posljednji korak tog parametra u tom smjeru vraćen, sljedeći pokušaj ide u suprotnom smjeru; ako je zadržan, nastavlja se isti smjer. Korak je iz tabele 9.4.
3. **Hipoteza:** uz eksperiment se upisuje očekivani efekat i početna vrijednost pokazatelja.
4. **Trajanje:** četiri poteza. Za to vrijeme se ne eksperimentiše drugim parametrom, a nivo 1 radi normalno.
5. **Ocjena (kod):** primarni pokazatelj parametra, normalizovan po prodaji, poredi se sa početnom vrijednošću. **Promjena se zadržava** ako je poboljšanje ≥5%, ukupni skor ciljeva nije pao više od 3% i isporuke na vrijeme su ≥90%.
6. **Inače** se vraća prethodna vrijednost, parametar pauzira četiri poteza, a sljedeći pokušaj ide u suprotnom smjeru.
7. **Smetnje:** ako u periodu postoji GM intervencija u toj firmi, rezultat je „nepouzdan“. Vrijednost se vraća, a eksperiment se kasnije ponavlja.

**Primjer, promjena vraćena:** C04 prodaje ≈12 komada po potezu, uz maržu od 3.000 po komadu i skladište od 35.

- Probna promjena ciljne zalihe je 1,5 → 1,25 poteza. Prosječna zaliha pada sa 18 na 15 komada, a trošak držanja po prodatom komadu sa 52,5 na 43,75 (−17%).
- Ušteda je samo 420 godišnje. U jednom od četiri poteza zaliha je nestala, a procijenjena propuštena prodaja je 2 komada, odnosno 6.000 marže.
- Skor pada, pa kod vraća 1,5 i uvodi pauzu od četiri poteza; sljedeći pokušaj ciljne zalihe ide naviše (1,5 → 1,75). Dnevnik učenja pokazuje presudu i brojke.

**Primjer, promjena zadržana:** preferirani avans 30% → 35%. Prihvatanje paketa ostaje unutar greške procjene, a slobodan novac raste, pa presuda zadržava 35%.

### 10.3. Nivo 3: kalibracija sopstvenih procjena

Za tipove odluka ulaganje, nasljednik, ulazak u kategoriju, rok ugovora i proaktivna ponuda agent upisuje očekivanje pri odluci. Nakon horizonta upisuje stvarni ishod: prodatu količinu i maržu.

`korekcija_optimizma_tipa = (1 − 0,25) × stara + 0,25 × (stvarno / očekivano)`, u logičkim granicama 0,3–1,5.

Primjer: tri ulaganja ostvarila su 80%, 70% i 75% prognozirane prodaje. Korekcija pada 1,0 → 0,95 → 0,89 → 0,85, pa buduće prognoze za ulaganja množi sa 0,85. Agent koji je bio preoptimističan postaje oprezniji; onaj koji je potcjenjivao tržište postaje hrabriji, najviše do 1,5.

### 10.4. GM korekcija i učenje zajedno

- **„Koriguj vrijednost“:** nova vrijednost odmah postaje polazna tačka tog agenta. Memorija se ne briše, a ostalih šest agenata se ne mijenja. Učenje nastavlja tek sa **novim** završenim ishodima, pa ista stara istorija ne poništava korekciju u istom zahtjevu.
- **Nema raspona za zaključavanje:** GM ne ograničava agenta rasponom; ako želi drugačije ponašanje, postavlja vrijednost ili mijenja težine ciljeva.
- **Težine ciljeva:** mijenja ih samo GM; agent ih poštuje od naredne sjednice, a najslabiji cilj određuje sljedeći eksperiment.
- **Upis izmjene:** `simulationId`, `companyId`, parametar, stara i nova vrijednost, izvor (GM / učenje / eksperiment), razlog, verzija i posljednji obrađeni događaj.
- **Istovremena izmjena:** ako agent i GM istovremeno mijenjaju vrijednost, provjerava se verzija. Zastarjeli prijedlog agenta se ponovo procjenjuje i ne prepisuje GM izmjenu.
- **Bez retroaktivnosti:** nove vrijednosti ne mijenjaju potpisane ugovore, ranije prognoze ni istorijske rezultate.

**Primjer:** GM agentu C03 postavi ciljnu zalihu sa 1,5 na 1. Ako C03 poslije novih prodaja ponovo vidi trajnu nestašicu, korekcija prema tržištu je vraća na 1,25 uz prikazan razlog. To je očekivano ponašanje; GM korekcija nije ignorisana, nego je nova polazna tačka koju tržište dalje koriguje.

### 10.5. Zašto se agenti međusobno razlikuju

- **Različite misije i ciljevi** (9.3) daju svakoj firmi drugačiji polazni smjer.
- **Različiti privatni podaci:** sopstveni pregovori, kupci i ishodi proizvoda.
- **Različite putanje:** portfolio, kategorije i tehnologija.
- **Različite korekcije parametara**, jer svaka firma posmatra sopstvene pregovore, zalihe i kupce, i eksperimenti koji se razvijaju različito jer im je polazno stanje različito.

**Nema usrednjavanja ni dijeljenja naučenih parametara među kompanijama.** Javni podaci su isti za sve, ali svaki agent uči sopstvenim tempom i iz sopstvenih privatnih podataka.

Misija daje smjer, a iskustvo ga oblikuje. Vektor može naučiti da mu se ekonomični tenkovi ne isplate i usmjeriti se na oklopna vozila. Polaris može otkriti da kupci aviona više cijene rok nego vrhunske performanse, pa uz premium model ponuditi i standardni.

### 10.6. Zaštite učenja

- Pregled ekrana ne trenira agenta, a retry poteza ne ponavlja učenje.
- Jedan pregovor daje jedan uzorak; deset klikova nije deset kupaca.
- GM intervencije (novac, zaliha, pravila) su označene i isključene iz ocjene uspjeha.
- Tehnički odbijena odluka nije tržišni neuspjeh.
- Korekcija ide uvijek jednim korakom, uz dva poteza smirivanja i samo dok posmatranje važi, unutar logičkih granica, pa parametri ne skaču i ne odlaze u besmislene vrijednosti.
- Uspjeh se ne proglašava: procjene, korekcije i presude računa kod iz mjerenih ishoda.
- Rasprodatost nije nulta tražnja, a UN blokada nije slaba tražnja.
- Testni kupci postoje samo u testovima; u korisničkoj simulaciji nikad nema skrivene prodaje.
- Učenje se smatra uspješnim samo ako smanjuje grešku ili poboljšava skor bez kršenja obaveza, a ne zato što se parametri mijenjaju.

### 10.7. Primjer: 40 komada stoji i niko ne kupuje

Proizvod ima osnovicu 10.000 i trošak 7.000, a na stanju je 40 slobodnih komada. Planirana dopuna bila je 10 po potezu. Ponuda je dostupna, UN blokade nema, a firma nema drugi proizvod na toj liniji.

| Poteza dostupnosti bez prodaje | Proizvodnja za skladište | Korekcija | Cijena | Linija | Status proizvoda |
|---:|---:|---:|---:|---|---|
| 1 | 0 | −2% | 9.800 | Aktivna (plan već postavljen) | Pauzirana proizvodnja |
| 2 | 0 | −4% | 9.600 | Mirovanje | Pauzirana |
| 3 | 0 | −6% | 9.400 | Mirovanje | Pauzirana |
| 4 | 0 | −8% | 9.200 | Mirovanje | Pauzirana |
| 5–8 | 0 | −10% | 9.000 | Konzervacija | Samo zaliha, rasprodaja |

Troškovi se računaju u Dodatku B (scenarij 1). Firma koja ovako odlučuje troši 26.208 za osam poteza. Pasivna firma, sa aktivnom linijom i proizvodom u portfoliju, troši 56.000.

Ako se na cijeni 9.400 proda 10 komada, ostaje 30. Agent ažurira prognozu, ali proizvodnju ne vraća odmah: prvo provjerava pokriva li 30 komada cilj. Popust se smanjuje postepeno, jer jedna kupovina ne dokazuje trajnu promjenu. **Ni četvrti ni osmi potez ne brišu ponudu.**

### 10.8. Primjer: novac od prodaje finansira proširenje

- **Polazno stanje:** firma ima 300.000, a zaštićeno je 120.000. Proda 10 komada sa zalihe po 9.400, pa račun raste na 394.000. Realizovana marža je 24.000, jer je trošak od 70.000 plaćen ranije i ne oduzima se ponovo.
- **Kandidat:** drugi proizvod se rasprodaje sa 16 komada po potezu. Agent predlaže modul od +4 komada po potezu za `2 × 4 × 7.000 = 56.000`.
- **Zaštita:** zaštićena sredstva rastu na 149.120 (+28.000 varijabilni trošak, +1.120 održavanje), pa je slobodno 244.880.
- **Limiti:** tvrdi limit od 60% iznosi 146.928, a parametar agenta od 40% iznosi 97.952. Oba pokrivaju 56.000.
- **Poslije plaćanja:** račun je 338.000, a slobodno 188.880.
- **Povrat:** potezi 1–2 su priprema. Potez 3 je uhodavanje: 2 komada, odnosno 6.000 − 1.120 = 4.880. Od poteza 4 dobit je 12.000 − 1.120 = 10.880 po potezu. Kumulativno 59.280 pokriva investiciju u **potezu 8**, što je ≤10 i prolazi. Konzervativni scenario (3 dodatna komada) vraća investiciju u potezu 10 i takođe prolazi, a nulti scenario ne dira zaštićena sredstva.
- **Limit rasta:** povećanje 16 → 20 je 25%, pa validator provjerava zbirni limit firme za četiri poteza. Ako limit nije slobodan, ulaganje se odlaže uprkos novcu.

### 10.9. Memorija agenta i dnevnik učenja

- **Pamćenje je u bazi:** parametri, procjene (prognoze, prihvatanje, preferencije, ocjene kupaca), eksperimenti sa presudama, istorija promjena parametara i dnevnik odluka.
- **Dnevnik učenja** u kartici Agent prikazuje svaku korekciju prema tržištu, eksperiment i presudu sa brojkama i razlogom, pa GM vidi zašto se parametar pomjerio.
- **GM i memorija:** GM ne briše memoriju; postavlja vrijednost parametra ili težine ciljeva (10.4), i to ulazi u istoriju kao GM intervencija.

---

## 11. UI/UX

### 11.1. Navigacija i rute

Meni simulacije ([SimulationSidebar.jsx](../../frontend/src/components/SimulationSidebar.jsx)) dobija novu stavku **„Kompanije“** odmah poslije „Vojni market“. Obje stavke prikazuju brojač stvari koje čekaju GM-a: odgovore na pregovore, proaktivne ponude, rate bez pokrića i firme u kriznom režimu.

| Ruta | Sadržaj |
|---|---|
| `/simulations/:id/market?tab=offers\|deals\|contracts\|overview\|archive` | Vojni market sa karticama |
| `/simulations/:id/companies` | Kompanije, kartica „Industrija“ |
| `/simulations/:id/companies/:companyId/:section?` | Kartica jedne kompanije; `section` je `overview\|products\|production\|contracts\|finance\|development\|agent\|edit` |

Kartice su u URL-u, pa se na svaku kompaniju i njen dio može direktno linkovati: iz ponude na marketu, iz ugovora ili iz obavještenja. Za trake kartica koristi se postojeći obrazac [EconomyTabs.jsx](../../frontend/src/components/EconomyTabs.jsx), koji podržava brojač i upozorenje.

### 11.2. Vojni market: refaktor

```
┌ Vojni market ────────────────────────────────────────────────────────────────┐
│ Kupuješ za: [Država A ▼]  Budžet 1,21 mil · Obaveze narednih 4 poteza 310 hilj.│
│ UN: Tenkovi blokirani · PVO limit 12 (preostalo 4)                            │
├──────────────────────────────────────────────────────────────────────────────┤
│ [Ponude 24] [Pregovori 3 !] [Ugovori i obaveze 5] [Pregled tržišta] [Arhiva]  │
├──────────────────────────────────────────────────────────────────────────────┤
│ Pretraga [__________] Kategorija [Sve ▼] Kompanija [Sve ▼]                    │
│ Dostupnost (•Sve ○Na stanju ○Po narudžbini)   Sortiraj [Moć/cijena ▼]         │
│                                                                              │
│ Proizvod                 Firma      ATK/DEF/HELTH  Moć   Cijena          Stanje│
│ T-72B NOVO               Atlas ●    95/110/120     73,0  26.700          8 kom │
│                                                          → 25.098 −6% višak    │
│                                     Prvi rok proizvodnje: 2 poteza · Pouzdanost 96%│
│                                     [Zatraži ponudu] [☐ Uporedi]               │
│ Pandur II                Vektor ●   30/38/40       24,1  8.820 (0%)      0 kom │
│                                     Samo po narudžbini · prvi rok 1 potez      │
│                                     [Zatraži ponudu] [☐ Uporedi]               │
└──────────────────────────────────────────────────────────────────────────────┘
```

**Traka „Kupuješ za“ (kontekst kupca):**

- Izbor države je obavezan za zahtjev za ponudu, a opcionalan za pregledanje.
- Prikazuje budžet, obaveze po potezima i UN ograničenja.
- Ponude koje država ne smije kupiti su posivljene, uz razlog.
- Izbor se pamti u URL-u i, kao pogodnost, lokalno.

**Kartice:**

| Kartica | Sadržaj |
|---|---|
| **Ponude** | Tabela ili kartice po kategoriji. Za svaku ponudu: faza (NOVO / RASPRODAJA), firma sa linkom na njenu karticu, statistike, borbena moć, osnovica, trenutna cijena i razlog korekcije, moć po cijeni, slobodno na stanju, prvi rok proizvodnje, pouzdanost firme. Akcije: *Zatraži ponudu* (zahtjev za ugovor: količina, vojska ili jedinica, opcione želje za rok i plaćanje) i *Uporedi* (do tri ponude u bočnom panelu, sa kumulativnim kalendarom isporuka). |
| **Pregovori** | Dvije sekcije. *Moji pregovori*: država, firma, proizvod, krug, status, istek. *Ponude kompanija*: sanduče proaktivnih ponuda. Detalj pregovora prikazuje do tri varijante ugovora jednu pored druge, kolone **Traženo / Ponuđeno / Zašto**, poruku kompanije, kalendar isporuka i plaćanja po potezu i akcije Potpiši · Izmijeni i pošalji · Odustani. |
| **Ugovori i obaveze** | Filter po državi. Lista ugovora sa napretkom (predato / plaćeno) i statusom pauze. **Kalendar obaveza**: rate i isporuke za narednih 8 poteza po državi, sa upozorenjem kada budžet ne pokriva dospijeća. Detalj ugovora ima vremensku liniju i akcije Uplati ranije · Zatraži aneks · Otkaži ostatak, uz prikaz tačnog povrata prije potvrde. |
| **Pregled tržišta** | Udjeli firmi po kategoriji, kretanje prosječne korekcije cijene, registar isporuka, najave programa, pouzdanost firmi, nestašice (kategorije bez zalihe i sa dugim rokom). |
| **Arhiva** | Arhivirani proizvodi; zamjenjuje današnju istoriju povučenog naoružanja. |

**Uklanja se sa marketa:**

- panel bota i prekidač (`SimulationMarketBotPanel`, `useSimulationMarketBot`);
- dugme „Kreiraj naoružanje“, koje prelazi u Kompanije → Uredi → „Dodaj proizvod“;
- „Povuci iz prodaje“: o tome odlučuje agent, a GM to može kroz uređivanje kompanije;
- kolona „Prodati primerci“, koju zamjenjuju prodaja i udio u Pregledu tržišta.

### 11.3. Novi meni „Kompanije“: kartica za svaku kompaniju

```
┌ Kompanije ───────────────────────────────────────────────────────────────────┐
│ [Industrija] [C01 Atlas ●] [C02 Vektor ●] [C03 Meridian ▲] [C04 Orion ●]      │
│ [C05 Polaris ●] [C06 Titan ■] [C07 Zenith ●]         ● zdrava ▲ oprez ■ kriza │
├──────────────────────────────────────────────────────────────────────────────┤
│ Atlas (C01) · Kopneni · Zdrava                              [Uredi kompaniju] │
│ Misija: vodeći proizvođač tenkova · udio u tenkovima 34% (cilj 40%)          │
│ [Pregled][Proizvodi][Proizvodnja][Ugovori][Finansije][Razvoj][Agent]          │
├──────────────────────────────────────────────────────────────────────────────┤
│ Slobodno 188 hilj. │ Prihod 4p 1,10 mil │ Op. marža 21% │ Red 3,2 poteza      │
│ Iskorišćenost 88%  │ Na vrijeme 100%    │ Udio: tenkovi 34%, oklopna 18%      │
│                                                                              │
│ Posljednje odluke                                                            │
│  P14 ▲ Proširenje tenkova +4/potez (56.000, spremno P17) — 3 poteza rasprodato│
│  P14 ▼ T-72A: −2 → −4% — 2 poteza bez prodaje, 40 kom                        │
│  P13 ✎ Eksperiment: preferirani avans 30 → 35% (ocjena P17)                   │
│ Upozorenja                                                                   │
│  Država B kasni sa ratom — ugovor #12 pauziran                               │
│ Uskoro                                                                       │
│  P15 isporuka 6 kom (ugovor #9) · P16 završetak razvoja T-80                  │
└──────────────────────────────────────────────────────────────────────────────┘
```

**Kartica „Industrija“:**

- Tabela sa sedam redova: status, prihod, operativna marža, slobodan novac, kredit, udio po kategoriji, T po kategoriji (toplotna mapa), pouzdanost i fokus.
- Grafikoni udjela i prihoda kroz vrijeme.
- Klik na red otvara karticu te kompanije.

**Dijelovi kartice kompanije:**

| Dio | Sadržaj |
|---|---|
| **Pregled** | KPI pločice, misija i napredak prema njoj, posljednjih 10 odluka, upozorenja i predstojeći događaji |
| **Proizvodi** | Portfolio: faza, oznaka (zvijezda / stub / upitnik / slab), L i pozicija, cijena sa razlogom, slobodno i rezervisano, godišnji plan, prodaja za 4 poteza, marža, SNI, statusi proizvodnje i prodaje. Bočni panel proizvoda: istorija cijene i prodaje, vremenska linija životnog ciklusa, nasljednik. |
| **Proizvodnja** | Linije (kategorija, kapacitet, stanje, zauzetost), **raspored za 8 poteza** (mreža po liniji i potezu: ugovori, zaliha, priprema, slobodno), nalozi, investicije sa uhodavanjem |
| **Ugovori** | Pregovori, proaktivne ponude i ugovori ove firme. **Kupci:** klasa, `p_plaćanja`, pokrivenost, istorija i postojeći korisnik. Taj pogled vidi samo GM, kao privatne podatke firme. |
| **Finansije** | Račun, slobodan novac, rezervacije, kredit (limit i povučeno), tok novca po potezu (prilivi i odlivi po vrsti), ledger sa filterom, razvojni fond i njegova raspodjela |
| **Razvoj** | T po kategoriji sa trendom, projekti (napredak, rok), bazno istraživanje, najave, matrica kategorija (privlačnost × sposobnost), SNI po proizvodu |
| **Agent** | **Misija u pravilima** (fokus, pozicije, profil proizvoda, nagib parametara prema šablonu), **Stanje učenja** (uključeno/isključeno, eksperiment u toku, posljednji koraci), **Ciljevi** (težine klizačem, KPI, poluge, normalizacija i najslabiji cilj prije čuvanja), **Parametri** po oblastima (objašnjenje, trenutna i početna vrijednost, korak, logičke granice, ko je mijenjao, posljednja promjena i razlog; GM postavlja vrijednost), **Učenje** (eksperimenti sa presudom, istorija parametara), **Dnevnik odluka** (naziv akcije, izvor, status, obrazloženje iz brojki, filter sjednica/učenje/GM) |
| **Uredi** (GM) | Identitet (naziv); stanje (novac ±, korekcija zalihe, kapacitet linije); proizvodi („Dodaj proizvod“ po REQ-016, uz obaveznu dodjelu liniji i početno stanje; arhiviranje); istorija intervencija |

**Pravila uređivanja:**

- Svaka forma jasno kaže mijenja li **trenutno stanje** (važi odmah) ili **trajno pravilo** (važi od narednog odlučivanja).
- Prije čuvanja forma prikazuje **uticaj** na ponude, kapacitet i otvorene ugovore. Izmjena koja ruši garantovani rok traži eksplicitno razrješenje aneksom.
- Konflikt verzija daje poruku „Agent je u međuvremenu promijenio vrijednost“ i novu vrijednost, bez tihog prepisivanja.
- Interni koeficijenti formule cijene (120/90/45) se ne prikazuju.

### 11.4. Nabavka sa stranice vojske

Modal na stranici vojske ([ArmyWeaponMarketPicker.jsx](../../frontend/src/components/ArmyWeaponMarketPicker.jsx)) ostaje brz ulaz u nabavku, ali prikazuje **ponude**: firmu, cijenu sa korekcijom, slobodno stanje i prvi rok proizvodnje.

- Dugme *Zatraži ponudu* otvara isti zahtjev za ugovor kao na marketu, sa već popunjenom državom, vojskom i jedinicom.
- Ponuda firme i pregovori prikazuju se u istom panelu kao na marketu, a potpisan ugovor je vidljiv u kartici Ugovori i obaveze.
- Kupovine mimo ugovora nema. Stari endpoint direktne kupovine se uklanja i ne ostaje kao prečica za beskonačnu kupovinu.

U pregledu vojske naručena oprema se prikazuje odvojeno od predate („Naručeno: 12, sljedeća isporuka P15“) i ne ulazi u borbene poene.

### 11.5. Frontend fajlovi

Svaki fajl ima manje od 200 linija. Postojeći obrasci (tabele, modali, `EconomyTabs`, `PageHero`, CSS varijable) se ponovo koriste.

| Grupa | Fajlovi |
|---|---|
| Stranice | `SimulationMarketPage.jsx` (refaktor: samo kartice i kontekst), `SimulationCompaniesPage.jsx` |
| Market | `MarketBuyerContextBar`, `MarketOffersTab`, `MarketOfferRow`, `MarketOfferCompareDrawer`, `ContractRequestModal`, `MarketDealsTab`, `ContractOfferVariants`, `NegotiationDetailPanel`, `NegotiationTermsComparison`, `DeliveryPaymentCalendar`, `CompanyProposalInbox`, `MarketContractsTab`, `ContractTimeline`, `ObligationsCalendar`, `MarketOverviewTab`, `DeliveryRegisterTable`, `MarketArchiveTab` |
| Kompanije | `CompanyTabsBar`, `IndustryOverviewTab`, `CompanyHeader`, `CompanyOverviewTab`, `CompanyKpiTiles`, `CompanyDecisionFeed`, `CompanyProductsTab`, `CompanyProductDrawer`, `CompanyProductionTab`, `ProductionScheduleGrid`, `CompanyContractsTab`, `CompanyBuyersTable`, `CompanyFinanceTab`, `CompanyCashFlowChart`, `CompanyDevelopmentTab`, `CategoryStrategyMatrix` |
| Agent | `CompanyAgentTab`, `AgentGoalsEditor`, `AgentPolicyRangesEditor`, `AgentParametersTable`, `AgentParameterEditModal`, `AgentMissionEditor`, `AgentLearningPanel`, `AgentDecisionLog` |
| Uređivanje | `CompanyEditTab`, `CompanyStateEditForm`, `CompanyProductCreateModal` (nasljednik današnjeg `MarketWeaponModal`), `CompanyImpactPreview` |
| Hookovi | `useMarketOffers`, `useBuyerContext`, `useContractRequest`, `useNegotiation`, `useContracts`, `useCompanies`, `useCompanyDetail`, `useCompanyAgent` |
| API i utils | `simulationProcurementApi.js`, `simulationCompaniesApi.js`, `procurementUi*.js`, `companyUi*.js`, `agentParameterUi.js` |
| Stilovi | `simulation-market-*.css`, `simulation-companies-*.css` |
| Uklanja se | `SimulationMarketBotPanel.jsx`, `useSimulationMarketBot`, `SimulationMarketTable.jsx` i `SimulationMarketWithdrawnTable.jsx` (zamjenjuju ih nove tabele), `MarketWeaponModal.jsx` (prelazi u `CompanyProductCreateModal`) |
---

## 12. Arhitektura i podaci

### 12.1. Backend moduli

Čiste politike (bez SQL-a i HTTP-a) idu u novi domenski folder `backend/src/companies/`, po uzoru na postojeći `backend/src/combat/`. Repozitorijumi, servisi i kontroleri prate postojeće imenovanje `simulation*`. Transakciju otvara samo vršni servis; podservisi ne otvaraju ugniježđeni `BEGIN`. Svaki fajl ima manje od 200 linija.

| Sloj | Moduli | Odgovornost |
|---|---|---|
| Politike: proizvod | `technologyPolicy`, `productDesignPolicy`, `productCostPolicy`, `productNameRegistry` | T, L, miks, B i W, troškovi i kriva učenja, bazno istraživanje, nazivi |
| Politike: proizvodnja | `productionPlanPolicy`, `productionSchedulePolicy`, `capacityPolicy`, `lineStatePolicy` | Godišnji plan, dopuna, raspored linija, širenje i smanjenje, stanja linija |
| Politike: tržište | `marketPricePolicy`, `contractPricingPolicy`, `demandForecastPolicy`, `marketSignalsPolicy`, `competitorResponsePolicy` | Korekcije cijene, prognoze, signali, reakcije |
| Politike: strategija | `lifecyclePolicy`, `successorPolicy`, `portfolioPolicy`, `categoryStrategyPolicy`, `inventoryRecoveryPolicy` | Faze, SNI i tip nasljednika, portfolio, ulazak i izlazak, oporavak novca iz zalihe |
| Politike: poslovi | `buyerRiskPolicy`, `contractOfferComposer`, `dealEvaluationPolicy`, `negotiationStrategyPolicy`, `proactiveOfferPolicy` | Klase kupaca, sastav paketa iz zalihe i kapaciteta, EV, ustupci, proaktivne ponude |
| Politike: finansije | `companyFinancePolicy`, `creditLinePolicy`, `developmentFundPolicy`, `distressPolicy` | Slobodan novac, kredit, razvojni fond i istraživanje, krizni režim |
| Politike: agent | `agentGoals`, `agentActionCatalog`, `agentCandidateGenerator`, `agentActionValidator`, `agentFallbackPolicy` | Skor ciljeva, akcije, opcije sa brojkama, provjera, rezervna politika |
| Politike: učenje | `estimateLearning`, `preferenceLearning`, `policyExperimentPolicy`, `calibrationPolicy` | Nivoi učenja koje računa kod (10) |
| Agent | `companies/agent/`: `agentOptionBuilder`, `agentStrategicOptions`, `agentDecisionPolicy`, `agentActionValidator`, `parameterAdaptationPolicy`, `policyExperimentPolicy`, `estimateLearning` | Opcije i korisnost, pravila izbora, validacija, korekcija parametara, eksperimenti, procjene |
| Servisi | `simulationCompanySeedService`, `simulationCompanyAgentService` (orkestrator), `simulationProcurementService` (zahtjev za ponudu, pregovori, potpis), `simulationCompanyBoardService` (sjednica uprave), `simulationNegotiationAgentService`, `simulationContractService`, `simulationProcurementTurnService`, `simulationCompanyEditService`, `simulationMarketPolicyService` | Tokovi i transakcije |
| Repozitorijumi | `simulationCompanyRepository`, `…ProductRepository`, `…LineRepository`, `…InventoryRepository`, `…LedgerRepository`, `…AgentStateRepository`, `…AgentMemoryRepository`, `simulationProcurementNegotiationRepository`, `…ContractRepository`, `simulationMarketSnapshotRepository`, `simulationMarketRegisterRepository` | SQL po odgovornosti |
| HTTP | `simulationCompanyController`, `simulationProcurementController`, rute u novom `companyRoutes.js` i `procurementRoutes.js` | Tanki kontroleri |

**Integracija sa postojećim kodom:**

- `simulationTurnRepository`: dodaje se jedan poziv `simulationProcurementTurnService` u postojeću transakciju poteza (8).
- `simulationNextTurnService`: poslije commit-a obračuna pokreće sjednicu uprave (8, dio B).
- `simulationArmyStructureWeaponPurchaseRepository`: provjere budžeta, UN pravila i raspodjele prelaze u zajednički servis predaje iz ugovora (sa stanja i iz proizvodnje). Direktna kupovina se uklanja.
- `weaponPricingPolicy`: ostaje izvor osnovice B. Ugovorna cijena je zaseban iznos i SQL trigeri je ne prepisuju.
- `unPurchasePolicyModel`: koristi se na potpisu i predaji, a u procjeni tržišta samo se čita.
- Moduli `simulationMarketBot*`: uklanjaju se nakon migracije (12.4).

### 12.2. Entiteti

Svaki zapis pripada jednoj simulaciji. Politike i GM izmjene su verzionisane.

| Grupa | Tabele (prijedlog) |
|---|---|
| Globalno | `simulation_market_policy` (limiti, veličina industrije, penali, kredit, prekidač učenja agenata; verzija) |
| Kompanija i agent | `simulation_companies` (jedinstven par `simulation_id` + `profile_id`), `…_company_missions` (težine ciljeva; misija nema tekst), `…_company_agent_parameters`, `…_company_agent_parameter_changes`, `…_company_agent_state`, `…_company_agent_decisions`, `…_company_agent_experiments`, `…_company_agent_calibration`, `…_company_estimates`, `…_company_experiences` (jedinstven izvorni događaj) |
| Tehnologija i proizvodi | `…_company_competencies`, `…_company_products`, `…_company_rnd_projects`, `product_name_catalog`, `product_name_assignments` |
| Proizvodnja | `…_company_lines`, `…_company_line_investments`, `…_company_production_orders`, `…_company_annual_plans` |
| Zalihe | `…_company_inventory_batches`, `…_company_inventory_writeoffs` |
| Tržište | `…_market_offers`, `…_market_price_history`, `…_market_snapshots`, `…_market_delivery_register`, `…_market_announcements` |
| Nabavka | `…_procurement_negotiations` i `…_negotiation_rounds`, `…_negotiation_variants`, `…_procurement_proposals`, `…_procurement_contracts`, `…_contract_batches`, `…_installments`, `…_payments` (uplate i refundacije), `…_deliveries` (veza sa vojnim stackom), `…_reservations`, `…_contract_annexes` |
| Finansije | `…_company_ledger`, `…_company_cash_reservations`, `…_company_credit` |
| Kupci | `…_company_buyer_ratings` |

AI upravljanje nema polje `is_enabled`. Ponovljena inicijalizacija ne pravi osmu kompaniju.

### 12.3. API

| Metod i putanja | Svrha |
|---|---|
| `GET /simulations/:id/companies` | Industrija: sedam kompanija sa KPI |
| `GET /simulations/:id/companies/:companyId?section=` | Dio kartice kompanije |
| `PATCH /simulations/:id/companies/:companyId` | GM uređivanje stanja i identiteta (verzija, pregled uticaja) |
| `PUT /simulations/:id/companies/:companyId/goals` · `/parameters/:key` | Težine ciljeva; vrijednost parametra u logičkim granicama |
| `GET /simulations/:id/companies/:companyId/decisions` | Dnevnik odluka, stranično |
| `POST /simulations/:id/companies/:companyId/products` | Ručno dodavanje proizvoda (REQ-016) |
| `GET /simulations/:id/market/offers?stateId=` | Ponude u kontekstu kupca |
| `POST /simulations/:id/negotiations` · `/:nid/counter` · `/:nid/sign` | Zahtjev za ponudu ugovora, kontraponuda i potpis izabrane varijante (ključ idempotentnosti) |
| `GET /simulations/:id/proposals` · `POST /:pid/accept` · `/:pid/reject` | Proaktivne ponude |
| `GET /simulations/:id/contracts` · `POST /:cid/prepay` · `/:cid/annex` · `/:cid/cancel` | Ugovori |
| `GET /simulations/:id/market/overview` | Udjeli, registar, najave |
| `GET/PUT /simulations/:id/market/policy` | Globalna politika tržišta (GM) |

**Uklanja se:** toggle i refresh bota, kreiranje generičke market stavke, direktno povlačenje stavke i direktna kupovina sa marketa i iz vojske.

### 12.4. Migracija

1. Prvo se prikazuje pregled mapiranja, bez upisa.
2. U novoj i postojećoj simulaciji kreira se tačno sedam kompanija. Veličina industrije se računa iz posljednjeg obračunatog prihoda država.
3. Stari `is_enabled` ostaje samo u arhivi migracije i nema efekat. Uklanjaju se toggle endpoint, scheduler i generator kataloga. Zastarjeli zahtjev za uključivanje ne mijenja novi sistem.
4. Postojeće market stavke se mapiraju na proizvode kompanija (po kategoriji i nivou) ili arhiviraju. Nijedna ne ostaje paralelni izvor beskonačne robe. Ručne stavke bez jasnog mapiranja idu na GM listu za dodjelu, bez izmišljenog porijekla.
5. Kupljeno naoružanje, budžeti i istorijske transakcije ostaju nepromijenjeni. Nema retroaktivnih ugovora.
6. Početna zaliha je ograničen seed koji se upisuje jednom; `sold_copies` nije izvor zalihe. Ponovljena migracija ne dopunjava zalihu.

---

## 13. Faze implementacije

| Faza | Obim | Kriterijum završetka |
|---|---|---|
| **0. Odluke** | Potvrđene 28.09.2026. (1.6). Na početku implementacije čovjek koriguje HLR (15) i zaključava se početna balansna politika. | HLR usklađen, verzija politike zaključana |
| **1. Temelj** | Globalna politika; sedam kompanija sa misijama i veličinom industrije; linije, proizvodi (T, dizajn, troškovi), serije i ledger; ugovor sa isporukom sa stanja (po pravilima), sa marketa i iz vojske; uklanjanje direktne kupovine; registar naziva | Dva kupca ne mogu dobiti istu zalihu; kupovine mimo ugovora nema; jednačine robe i novca važe |
| **2. Ugovori** | Sastav paketa iz zalihe i kapaciteta, EV, kontraponude po pravilima, potpis, escrow, rate, proizvodni nalozi, isporuke, kašnjenja i penali, aneksi, otkaz | Primjeri iz 7.10 prolaze; svaki komad i iznos ima izvor |
| **3. Operativna ekonomija** | Godišnji plan, dopuna i pauza, cjenovna politika, kapacitet, kredit, krizni režim, razvojni fond, obračun poteza, rezervna politika agenta | Scenariji iz Dodatka B daju propisane rezultate |
| **4. Agent po pravilima** | Opcije i korisnost, pravila izbora, sjednica uprave, pregovori, misije, validator, dnevnik | Samo ponuđene opcije; SAVEPOINT po akciji; iste odluke za isti presjek |
| **5. Strategija** | Tehnologija, razvoj i istraživanje, životni ciklus, nasljednici, portfolio, kategorije, konkurencija i najave, tržišna inteligencija, kupci, proaktivne ponude | Primjer SNI iz 6.6 daje očekivan izbor; ulazak i izlazak iz kategorije rade u dugom scenariju |
| **6. Učenje** | Nivoi 1–3, korekcija parametara prema tržištu svaki potez, eksperimenti jedan za drugim; GM editor težina ciljeva i vrijednosti parametara; prekidač učenja | Korekcija ide jednim korakom u logičkim granicama; eksperiment se zadrži ili vrati prema presudi koda, a vraćen korak se proba u suprotnom smjeru |
| **7. UI i završetak** | Kompletan refaktor marketa, meni Kompanije, modal vojske, uklanjanje bota, migracija, kalibracija | Cijeli GM tok radi bez starog bota; postojeće vojske i budžeti su očuvani |
| **8. Kasnije** | Okvirni sporazumi, opcije, servis i modernizacija sopstvenih proizvoda | — |

UI se razvija uz svaku fazu: faza 1 donosi karticu Ponude sa zahtjevom za ugovor i karticu Industrija, faza 2 Pregovore i Ugovore, i tako redom.

Faze 1–3 daju upotrebljiv prototip u kome agent radi po pravilima; faze 4 i 6 dodaju pravila izbora i učenje parametara. „Realno tržište“ iz ovog plana čine faze 1–7.

AI ne pokreće build, aplikaciju ni migraciju; testove i kalibraciju pokreće čovjek.

---

## 14. Provjere i kalibracija

### 14.1. Obavezni testovi

**Roba i novac:**

- Dva istovremena potpisa za posljednje komade sa stanja i za posljednji termin.
- Dupli potpis, uplata, predaja, migracija i obračun istog poteza.
- Invarijanta escrow-a i jednačina računa u svakom koraku.
- Otkaz prije proizvodnje, tokom rada i nakon djelimične predaje.
- Rollback poteza bez djelimično naplaćenih rata ili predate opreme.

**Rokovi:**

- Mala i velika narudžbina; avion koji traži više poteza rada.
- Više ugovora sa ratama istog datuma i nedovoljnim budžetom.
- Isti krajnji rok uz različitu prvu isporuku; fiksne i fleksibilne serije; neizvodljiv raspored se odbija.
- Ubrzanje bez stvarnog kapaciteta se ne nudi.

**Cijena:**

- Granice (tržište, uslovi, ukupno); tvrdi pod −19% ne može se probiti ni GM podešavanjem.
- Pomak od najviše 2 pp; nema dvostrukog brojanja nestašice i zastarjelosti.
- Rasprodajni popust važi samo za slobodne serije.
- Minimalna marža nove proizvodnje se poštuje.

**Ugovori:**

- EV prihvata, daje kontraponudu i odbija u pravim slučajevima.
- Klase kupaca mijenjaju avans.
- UN zabrana odbija posao; količinski limit uračunava rezervacije.
- Penal iznosi najviše 5% i prebija se sa ratom; neispunjeno ubrzanje poništava doplatu.
- Ponuda uključuje predaju sa stanja kada firma ima robu; rezervisana roba ne može se dati drugom kupcu; kupovine mimo ugovora nema.

**Kapacitet i finansije:**

- Rast najviše 25% kroz četiri poteza i kada je zbir više malih odluka.
- Mirovanje, konzervacija i prodaja linije imaju tačne troškove i prihod.
- Kredit se ne koristi za razvoj, istraživanje ni ulaganja.
- Krizni režim ne dira escrow ni rezervisanu robu.
- Novac iznad rezerve ide samo u namjene razvojnog fonda; istraživanje iznad granice napretka nema efekta; novac izlazi iz firme samo kroz troškove, kamate i GM intervencije.

**Strategija:**

- T se ponaša kao S-kriva prema plafonu; statistike su uvijek unutar limita kategorije.
- Razvoj je predvidiv: planirani napredak, trajanje i cijena ostvaruju se tačno.
- SNI i izbor tipa nasljednika; plansko trošenje stare zalihe; kanibalizacija.
- Ulazak u susjednu i nesusjednu kategoriju, žetva, izlazak, gubitak znanja.
- Širina portfolija i trošak podrške.

**Agent i učenje:**

- Sedam zasebnih stanja i identičan javni presjek; agent nema uvid u privatne ugovore konkurenata.
- Redoslijed izvršenja ne mijenja ishod; neispravan prijedlog se odbija.
- Cenzurisana tražnja; jedan pregovor daje jedan uzorak.
- Eksperiment se zadrži ili vrati po pravilu, a nepouzdan rezultat se ponavlja.
- Kalibracija ostaje ograničena na 0,6–1,1.
- GM korekcija mijenja samo jednog agenta; vrijednost van logičkih granica se odbija; konflikt verzija ne prepisuje GM izmjenu.

**Agent i učenje:**

- Nepoznat ID opcije i vrijednost van dozvoljenih vrijednosti opcije se odbijaju; neuspjela akcija se vraća bez uticaja na ostale.
- Isti presjek i isti parametri daju iste odluke; sjednica se ne ponavlja u istom potezu.
- Korekcija parametara ide jednim korakom u logičkim granicama i ne dira parametar u eksperimentu, pauzi ili dva poteza smirivanja.
- Eksperiment ne cilja parametar koji je tržište upravo korigovalo; presuda zadržava ili vraća vrijednost.
- Kada je učenje isključeno, parametri miruju.

**Oporavak novca iz zalihe:**

- Osam i dvanaest poteza slabe prodaje bez automatskog povlačenja.
- Nasljednik ne skriva preostale komade.
- Otpis ne donosi prihod.

**Migracija:**

- Tačno sedam kompanija poslije kreiranja, migracije i ponovljenog seed-a.
- Stari OFF ne zaustavlja upravljanje.
- Nema drugog izvora beskonačne robe.

### 14.2. Scenariji kalibracije

Politike se kalibrišu na unaprijed zadatim scenarijima tražnje u testovima (nikad u korisničkoj simulaciji):

- stalna prodaja;
- potpuna neprodaja;
- povremene velike kupovine;
- nagli pad;
- povratak tražnje;
- rat koji traje osam poteza;
- konkurentsko sniženje;
- ulazak novog konkurenta u kategoriju;
- kupac koji kasni sa ratama.

**Mjere:**

- **Firme:** operativna marža, povrat ulaganja, pokrivenost i starost zaliha, broj ugašenih i obnovljenih modela, udio isporuka na vrijeme, iskorišćenost linija, koncentracija (HHI) i broj firmi po kategoriji.
- **Tržište:** kretanje korekcija cijene, medijana i najduži rok, udio nabavki sa stanja, trajanje nestašica.
- **Učenje:** greška prognoze sa učenjem i bez njega, broj korekcija parametara po pravilu, broj zadržanih i vraćenih eksperimenata, da li korekcije konvergiraju.

**Ciljevi kalibracije:**

- standardna narudžbina bez reda isporučuje se za 1–3 poteza;
- operativna marža zdrave firme je 15–25%;
- nijedna kategorija ne ostaje trajno bez ijedne firme;
- nijedna firma nema trajni monopol bez tehnološke ili cjenovne prednosti;
- firme se vidljivo razlikuju u skladu sa misijom;
- **učenje daje bolji skor od iste politike bez učenja**, bez kršenja obaveza.

---

## 15. Requirements i dijagrami prema AGENTS.md

**Relevantni HLR:** REQ-009 (cijena i starenje), REQ-013 (nabavka za vojsku), REQ-015 (Vojni market), REQ-016 (ručno kreiranje naoružanja), REQ-022 (AI bot marketa).

**Konflikti HLR-a.** Čovjek ih koriguje na početku implementacije (odluka 9 iz 1.6); AI ne mijenja sadržaj HLR:

| HLR | Konflikt | Predlog |
|---|---|---|
| REQ-022 | Traži uključivanje i isključivanje bota i urezanu bazu imena i verzija za katalog | Preformulisati u „sedam stalnih AI kompanija čiji agent je skup parametrizovanih pravila sa sopstvenom misijom i učenjem parametara“, bez prekidača; baza naziva ostaje, ali za proizvode kompanija. Moguće i kao novi HLR, npr. REQ-033 „AI kompanije za naoružanje“. |
| REQ-015 (Finished) | „Kreiranje novog naoružanja na stranici marketa“; nema pregovora ni ugovora | Dodati kartice marketa, nabavku isključivo ugovorom sa jednom firmom i pregovore; kreiranje premjestiti u kompanije |
| REQ-016 | Unos „CENA“ | Cijena je izvedena iz statistika; proizvod se dodjeljuje kompaniji i liniji |

**Softverski zahtjevi koje treba uskladiti:**

- SW-017 i SW-018 (kupovina i raspodjela): direktna kupovina se ukida, a raspodjela ide kroz predaju iz ugovora.
- SW-032 i SW-033 (kontrola i stabilizacija bota) se ukidaju ili zamjenjuju.
- SW-034, SW-035, SW-094, SW-095 i SW-096 (istorijski katalog, epohe, rebalans) zamjenjuju tehnologija i razvoj kompanija.
- SW-092 zadržava osnovicu i modernizaciju iz statistika, ali ugovorna cijena postaje izričit izuzetak, a SQL trigeri ne smiju prepisivati ugovorne iznose.
- SW-152 (80%) određuje tvrdi pod cijene.
- Relevantni zahtjevi za starenje razdvajaju starost skladišne i vojne robe.

**Nacrt novih softverskih zahtjeva** (status Draft; konačni ID-evi se dodjeljuju pri implementaciji, nakon REQ-SW-155):

| Nacrt | `refines` | Sadržaj |
|---|---|---|
| Samostalne kompanije i veličina industrije | REQ-022 | Sedam kompanija, misije, skaliranje prema prihodu država, početno stanje |
| Tehnologija i dizajn proizvoda | REQ-022 | T, L, pozicija, miks, bazno istraživanje, gubitak znanja |
| Troškovi, linije i kapacitet | REQ-022 | Varijabilni trošak, kriva učenja, podrška, stanja linija, limiti rasta |
| Finansije kompanije | REQ-022 | Slobodan novac, kredit, razvojni fond, krizni režim, GM intervencije |
| Fizičke zalihe i ponude | REQ-015 | Serije, rezervacije, starenje, razdvajanje proizvoda i robe |
| Nabavka isključivo ugovorom | REQ-013 | Zahtjev za ponudu sa marketa i iz vojske, isporuka sa stanja pri potpisu, UN i budžet na granici |
| Pregovori i procjena posla | REQ-015 | EV, klase kupaca, paketi, ustupci, istek |
| Sastav ponude ugovora | REQ-015 | Paketi iz zalihe i kapaciteta, do tri varijante, obavezna varijanta sa stanja |
| Ugovorna cijena i dinamika | REQ-015 | Korekcije i limiti, raspored serija |
| Ugovor, rate i isporuke | REQ-013 | Escrow, dospijeća, predaja tačno jednom |
| Kašnjenja, penali, aneksi, otkaz | REQ-013 | Statusi, penali, refundacije |
| Proizvodni plan i zalihe | REQ-022 | Godišnji plan, dopuna, pauza, statusi |
| Cjenovna politika | REQ-015 | Faktori, lansiranje, agresivnost, tvrdi pod |
| Životni ciklus i nasljednici | REQ-022 | Faze, SNI, tipovi projekta, prelazak |
| Portfolio i kategorije | REQ-022 | Oznake, širina, ulazak, žetva, izlazak |
| Konkurencija i tržišna inteligencija | REQ-022 | Javni presjek, reakcije, najave, signali |
| Kupci i proaktivne ponude | REQ-022 | Ocjena kupaca, uslovi, sanduče ponuda |
| Stalno AI upravljanje i sjednica uprave | REQ-022 | Obračun i sjednica, presjek, validator, rezervna politika, zamjena bota |
| Agent kompanije po pravilima | REQ-022 | Opcije i korisnost, pravila izbora, validator, determinizam, dnevnik |
| Misije kompanija | REQ-022 | Različita misija, težine ciljeva i nagib parametara po firmi |
| Ciljevi, politike i parametri agenta | REQ-022 | Tri sloja, katalog parametara, GM izmjene |
| Učenje agenta | REQ-022 | Procjene, korekcija parametara prema tržištu, eksperimenti, kalibracija, zaštite |
| Fiksna baza naziva | REQ-022 | Registar i jedinstvena dodjela |
| Ručno dodavanje proizvoda | REQ-016 | Dodjela kompaniji i liniji, eksplicitno stanje |
| UI Vojni market | REQ-015 | Kartice, kontekst kupca, pregovori, ugovori, pregled |
| UI Kompanije | REQ-022 | Industrija, kartica po kompaniji, agent, uređivanje |
| Migracija i uklanjanje bota | REQ-022 | Sedam kompanija, mapiranje, bez paralelnog izvora |

**Dijagrami koje implementacija ažurira:**

- **Block:** domen `companies`, sjednica uprave, agent po pravilima, validator, finansije, razvoj, učenje i memorija, nabavka (zahtjev, pregovori, ugovori), uske granice prema budžetu, vojsci, UN-u i potezu; uklonjen stari bot.
- **Class:** kompanija, misija, agent (politike, parametri, eksperiment, kalibracija, korekcija parametra), kompetencija, proizvod, projekat, linija, serija, nalog, ponuda, pregovor, varijanta ugovora, ugovor, serija ugovora, rata, uplata, isporuka, ledger, kredit, ocjena kupca, sa kardinalnostima.
- **Runtime:** obračun poteza i sjednica uprave; zahtjev za ponudu, pregovor i potpis; korekcija parametara prema tržištu; djelimična isporuka i neplaćena rata; penal i aneks; lansiranje nasljednika; ulazak u kategoriju; krizni režim; eksperiment politike i presuda; GM korekcija parametra; rollback.

**Ovaj zadatak** je revizija plana. YAML zahtjevi i PUML dijagrami nisu mijenjani, a aplikacija, build i migracija nisu pokretani. Po implementaciji relevantni SW i povezani HLR prelaze u **In Review**, README dobija uputstvo za novi market i kompanije, a provjerava se i potreba za izmjenom skripti u root folderu.

---

## Dodatak A. Balansne konstante

**Referentni proizvod kategorije** je sredina limita (L = 0,5). Trošak je 70% B_ref. Q je kvartalni varijabilni trošak standardnog modula, a investicija modula je 2Q.

| Kategorija | KF | B min | B_ref | B max | W_ref | Trošak ref. | Modul (kom/potez) | Q | Investicija modula | Nadogradnja 0,25Q | Varijanta 0,15Q | Porodica 0,60Q | Ulazak 1,0Q |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Oklopna vozila | 1,0 | 3.000 | 7.545 | 12.090 | 95,0 | 5.282 | 24 | 126.756 | 253.512 | 31.689 | 19.013 | 76.054 | 126.756 |
| Artiljerija | 1,0 | 4.755 | 11.228 | 17.700 | 131,0 | 7.859 | 16 | 125.748 | 251.496 | 31.437 | 18.862 | 75.449 | 125.748 |
| Tenkovi | 1,0 | 11.040 | 21.570 | 32.100 | 276,0 | 15.099 | 12 | 181.188 | 362.376 | 45.297 | 27.178 | 108.713 | 181.188 |
| PVO | 1,5 | 10.620 | 23.558 | 36.495 | 279,8 | 16.490 | 8 | 131.922 | 263.844 | 32.980 | 19.788 | 79.153 | 131.922 |
| Helikopteri | 1,5 | 13.275 | 27.810 | 42.345 | 342,8 | 19.467 | 6 | 116.802 | 233.604 | 29.200 | 17.520 | 70.081 | 116.802 |
| Avioni | 1,5 | 24.255 | 46.451 | 68.648 | 592,5 | 32.516 | 4 | 130.063 | 260.127 | 32.516 | 19.510 | 78.038 | 130.063 |

Za ulazak u kategoriju Q se množi sa množiocem susjednosti (6.8), a prvi modul linije je 50% standardnog. Prosječne cijene u lokalnoj bazi (oklopna ≈8.000, artiljerija ≈11.200, tenkovi ≈23.500, PVO ≈24.600, helikopteri ≈32.000, avioni ≈53.700) su u istom redu veličine kao B_ref.

**Globalne konstante (početna politika):**

| Oblast | Vrijednost |
|---|---|
| Potez / godina | 3 mjeseca / 4 poteza; godišnja revizija u prvom potezu godine |
| Veličina industrije `k_ind` | 0,20 / 0,30 / 0,45 |
| Početni T | primarna 0,45, sekundarna 0,35, ulazak ≥0,25 |
| Cijena | tržište ±10%, uslovi ±10%, ukupno ±15%, tvrdi pod −19%, pomak 2 pp / potez |
| Trošak | materijal 0,45 B, rad 0,25 B_ref·W/W_ref/E, E ≤ 1,10 |
| Održavanje / skladište / podrška | 2% / 0,5% / 0,2% linije; 0,5% troška komada; 0,5% / 0,1% investicije modula |
| Kapacitet | +25% / −25% kroz 4 poteza; priprema ≥2 poteza; uhodavanje 50% → 100%; prodaja linije 30% |
| Razvoj | ≤2 projekta; ≤1 ulazak u kategoriju u 8 poteza; ΔT ≤ 0,12 / 4 poteza za projekte i istraživanje zajedno; istraživanje najviše 0,03(1 − T) po potezu pri 0,25 Q; bez neizvjesnosti |
| Finansije | ulaganje ≤60% slobodnog; kredit 50% neplaćenih ugovora + 25% zalihe, kamata 2%; nema isplate: novac iznad rezerve (4 poteza fiksnih troškova) je razvojni fond |
| Ugovori | svaka nabavka je ugovor sa jednom firmom; do 3 varijante; ponuda važi 1 potez; najviše 3 kruga; rezervacija sa stanja najviše 2 poteza; tolerancija neplaćanja 1 potez; penal 1% / potez, najviše 5% |
| Proaktivne ponude | 1 po paru firma–država u 4 poteza; najviše 3 otvorene po firmi |
| Učenje agenta | Korekcija svaki potez, jedan korak parametra, dva poteza smirivanja; prag prihvatanja 30% / 35% / 75% / 80% uz najmanje 3 zatvorena pregovora; rasprodato ili višak ≥30% proizvoda; eksperiment 4 poteza, jedan za drugim, zadržava se uz ≥5% poboljšanja, inače pauza 4 poteza i suprotan smjer |

## Dodatak B. Provjereni primjeri

Zajedničke pretpostavke:

- osnovica i neutralna cijena 10.000, varijabilni trošak 7.000;
- početni novac 300.000;
- linija od 16 komada po potezu sa investicijom 224.000, održavanjem 4.480 u radu, 1.120 u mirovanju i 448 u konzervaciji;
- skladište 35 po komadu;
- podrška proizvoda 1.120 u portfoliju, 224 samo za zalihu;
- starenje i bazno istraživanje su isključeni da bi se izolovao proizvodno-finansijski tok.

| # | Scenario | Ponašanje | Rezultat |
|---:|---|---|---|
| 1 | Osam poteza bez prodaje, 40 komada na stanju | Potez 1: linija aktivna, nema nove proizvodnje. Potezi 2–4: mirovanje. Potezi 5–8: konzervacija, proizvod samo za zalihu. | Troškovi 26.208, novac **273.792**, zaliha 40. Pasivna firma (aktivna linija, proizvod u portfoliju) troši 56.000 i ostaje na 244.000. |
| 2 | Deset poteza trajne rasprodatosti | Prodato 16×5, 18, 20×4 = 178 komada. Modul od +4 komada za 56.000 poslije trećeg poteza; potezi 4–5 priprema, potez 6 uhodavanje. | Novac **716.400**. GM je morao stvarno potrošiti 1.780.000. |
| 3 | Tražnja 16 tri poteza, zatim nula | Po starom planu proizvedeno još 16 u četvrtom potezu, zatim mirovanje linije; bez proširenja. | Novac **292.240**, zaliha 16. Firma je zbog jedne pogrešne serije završila ispod početnog novca, a agent nije nastavio gomilanje. |
| 4 | Reinvestiranje (10.8) | Prodaja 10 × 9.400; modul od 56.000 | Slobodno 244.880 → 188.880; povrat u potezu 8 (očekivano) ili 10 (konzervativno) |
| 5 | Oporavak novca iz zalihe (6.14) | Paketi A i B | Zavisi od realne preostale vrijednosti: pri 8.000 bolji je B, pri 9.500 A |
| 6 | Pregovor (7.10) | Osnovni, klasa B, penal | 534.000 ukupno u svim varijantama; escrow 48.060 ili 64.080; penal 1.602 |

**Tumačenje:**

- **Scenariji 1 i 3:** firma gubi novac na održavanje, skladište i podršku čak i kada ništa ne proizvodi. Zato mirovanje, konzervacija, popust i prelazak na „samo zaliha“ imaju ekonomski smisao.
- **Scenario 2:** rast je finansiran stvarnim kupovinama i ograničen vremenom. Revizija 1 je uz trošak od 60% ovdje davala 920.800. Novi rezultat je realniji; u igri bi agent dio tog novca uložio u istraživanje i nove proizvode.
- **Scenario 3:** pokazuje da agent ne zna budućnost. Cilj učenja je skratiti i pojeftiniti takvu grešku, ne garantovati savršenu prognozu.

## Dodatak C. Baza naziva naoružanja

**Proizvodi nose stvarne oznake naoružanja iz svijeta**, sa verzijama po istim pravilima po kojima ih označavaju stvarni proizvođači. Naziv je samo ime: statistike proizvoda određuje razvoj u igri, a ne stvarni sistem. Ime firme se ne dodaje u naziv, nego se prikazuje u posebnoj koloni (npr. „T-72B“, firma Atlas).

### C.1. Stil oznaka po firmi

Svaka firma ima **stil oznaka**, kao što stvarne zemlje i konstruktorski biroi imaju svoj način označavanja:

| Firma | Stil | Primjeri |
|---|---|---|
| C01 Atlas | Istočni | T-72, BMP-2 |
| C02 Vektor | Evropski | Leopard 2, Pandur |
| C03 Meridian | Zapadni | M109, MIM-23 Hawk |
| C04 Orion | Istočni | 2S19 Msta, BTR-80 |
| C05 Polaris | Zapadni | F-16, AH-64 |
| C06 Titan | Evropski | Tiger, Gripen |
| C07 Zenith | Istočni | S-300, 9K37 Buk |

GM stil može promijeniti; to utiče samo na buduće nazive.

### C.2. Kako nastaje naziv

| Događaj | Pravilo | Primjer |
|---|---|---|
| Nova porodica | Firma dobija **sljedeću slobodnu porodicu** sa liste svog stila i kategorije. Liste su poređane od starijih ka novijim sistemima, pa bolja tehnologija nosi i noviju oznaku. | T-72 → T-80 → T-90 |
| Nadogradnja (nova verzija) | Sljedeća **stvarna verzija** te porodice. Kada se stvarne verzije potroše, verzija se generiše po pravilu stila (ispod). | T-72 → T-72A → T-72B · M109 → M109A1 → M109A2 · Leopard 2 → 2A4 → 2A5 · F-16A → F-16C |
| Ekonomična varijanta | Izvozna oznaka: sufiks **E** | T-72BE, M109A2E |
| Specijalizovana varijanta | Sufiks **S** | 2S19S |
| Lista stila je potrošena | Nova oznaka po obrascu stila, sa sljedećim slobodnim brojem | T-94, BMP-5, 2S41, Su-59 · M130, F-38, MIM-130 · Leopard 3, Leclerc NG |

**Verzije kada se potroše stvarne:**

| Stil | Kopnene kategorije i PVO | Avioni i helikopteri |
|---|---|---|
| Istočni | Slova i brojevi: A, B, M, M1, M2, M3 … (T-72M1) | M, SM, M2, M3 … (MiG-29SM, Su-27SM) |
| Zapadni | A1, A2, A3 … (M109A7, M1A2) | Slova A, C, D, E, F … (F-16D, AH-64E) |
| Evropski | A1, A2 … uz broj porodice (Leopard 2A8), a bez broja rimski broj ili A1 (Pandur II, Boxer A1) | Slova A, B, C … (Gripen C, Rafale B) |

**Obrasci novih oznaka:**

| Stil | Obrasci |
|---|---|
| Istočni | tenkovi `T-{NN}`; oklopna vozila `BMP-{N}` i `BTR-{NN}`; artiljerija `2S{NN}` i `BM-{NN}`; PVO `S-{NNN}` i `9K{NNN}`; avioni `Su-{NN}` i `MiG-{NN}`; helikopteri `Mi-{NN}` i `Ka-{NN}` |
| Zapadni | kopneno i artiljerija `M{NNN}`; PVO `MIM-{NNN}`; avioni `F-{NN}` i `A-{NN}`; helikopteri `AH-{NN}` i `UH-{NN}` |
| Evropski | postojeći korijen sa sljedećim brojem ili oznakom **NG** (Leopard 3, CAESAR NG) |

Broj se bira kao najmanji slobodan broj veći od najvećeg već korišćenog u tom obrascu, pa oznake rastu kao u stvarnosti.

### C.3. Spisak porodica

Liste su poređane od starijih ka novijim sistemima. Porodice iz postojećeg kataloga starog bota ([marketBotCatalog](../../backend/src/models/marketBotCatalog/), 112 porodica i 282 stvarne verzije) preuzimaju se sa svojim verzijama. Godine uvođenja i korisnici iz tog kataloga se ne koriste.

**Tenkovi**

| Istočni | Zapadni | Evropski |
|---|---|---|
| T-34, T-54, T-55, PT-76, T-62, Type 59, M-84, T-64, T-72, TR-85, T-80, PT-91, T-84, T-90, T-14 Armata | M4 Sherman, M47 Patton, M48 Patton, M60, M551 Sheridan, M1 Abrams, M8 AGS, K1, M10 Booker, K2 Black Panther | AMX-13, AMX-30, Centurion, Chieftain, Leopard 1, M-55S, Strv 103, Challenger 1, Leopard 2, Ariete, Leclerc, Challenger 2, Strv 122 |

**Oklopna vozila**

| Istočni | Zapadni | Evropski |
|---|---|---|
| BTR-40, BTR-152, BTR-50, BRDM-2, BTR-60, TAB-71, OT M-60, BMP-1, BTR-70, BMD-1, BMP-2, BVP M-80, MT-LB, BTR-80, BOV, BMP-3, BTR-82, Lazar, BMD-4 | M113, LAV-25, M2 Bradley, AAV-7, HMMWV, M1117, M1126 Stryker, MaxxPro, M-ATV, JLTV, AMPV | VAB, Fuchs, Marder, Warrior, Piranha, Pandur, Dardo, CV90, Leonidas, Patria AMV, VBCI, Boxer, Puma |

**Artiljerija**

| Istočni | Zapadni | Evropski |
|---|---|---|
| M-56, D-20, D-30, M-46, M-63 Plamen, 2S1 Gvozdika, 2S3 Akacija, BM-21 Grad, M-77 Oganj, 2S5 Giacint, 2S7 Pion, 2S19 Msta, BM-27 Uragan, M-87 Orkan, BM-30 Smerč, Nora B-52, 2S35 Koalicija | M101, M114, M102, M109, M110, M107, M198, M119, M270 MLRS, M777, M142 HIMARS | FH70, AMX AuF1, LARS, RM-70, Dana, AS90, Zuzana, PzH 2000, CAESAR, Archer, ATMOS |

**PVO**

| Istočni | Zapadni | Evropski |
|---|---|---|
| S-75 Dvina, S-125 Neva, 9K31 Strela-1, 9K32 Strela-2, 2K12 Kub, 9K33 Osa, ZSU-23-4 Šilka, 9K35 Strela-10, S-200 Vega, S-300, 9K37 Buk, 9K330 Tor, 2K22 Tunguska, 9K38 Igla, FK-3, Pantsir-S1, S-400 | M42 Duster, MIM-23 Hawk, MIM-72 Chaparral, M163 VADS, MIM-104 Patriot, M1097 Avenger, NASAMS, THAAD | Bofors L/70, Rapier, Roland, Crotale, Gepard, Skyguard, RBS 70, Mistral, PASARS, Hisar, SAMP/T, IRIS-T SLM, VL MICA |

**Avioni**

| Istočni | Zapadni | Evropski |
|---|---|---|
| MiG-15, MiG-17, J-21 Jastreb, MiG-21, Su-7, MiG-23, Su-22, J-22 Orao, MiG-27, Su-24, Su-25, G-4 Super Galeb, MiG-29, Su-27, MiG-31, Su-30, Su-34, Su-35, Su-57 | F-84, F-86, F-104, F-5, F-4, A-4, A-7, F-14, F-15, F-16, F/A-18, A-10, F-22, F-35 | Mirage III, Draken, Jaguar, Harrier, Mirage F1, Viggen, Alpha Jet, IAR-99, Tornado, Mirage 2000, Gripen, Rafale, Typhoon |

**Helikopteri**

| Istočni | Zapadni | Evropski |
|---|---|---|
| Mi-4, Mi-2, Mi-8, Mi-24, Mi-17, Ka-29, Mi-28, Ka-50, Ka-52, Mi-35 | UH-1 Iroquois, AH-1 Cobra, OH-58 Kiowa, CH-47 Chinook, UH-60 Black Hawk, AH-64 Apache, MH-6, Bell 412 | Alouette III, Gazelle, Puma, Lynx, Bo 105, Super Puma, Cougar, A129 Mangusta, Tiger, NH90, H145M, AW149, T129 |

Ukupno je ≈235 porodica. Uz verzije (2–6 po porodici) to je više od hiljadu mogućih naziva prije nego što se pređe na obrasce.

### C.4. Jedinstvenost i početni izbor

- **Jedna porodica, jedna firma:** porodica pripada samo jednoj firmi u simulaciji, pa dvije firme nikad ne prodaju isti „T-72“. Ključ je `(simulation_id, oznaka_porodice)`, a verzija je jedinstvena unutar porodice.
- **Rezervacija:** naziv se rezerviše kada se projekat prihvati. Otkazan projekat ostaje u istoriji, a oznaka se ne reciklira. Dva istovremena zahtjeva ne mogu dobiti istu oznaku.
- **Početni proizvodi** dobijaju porodice iz sredine liste, koja odgovara početnom T ≈ 0,45: npr. Atlas T-72A, Vektor Marder 1A3, Meridian M109A2. Ekonomični proizvod uzima stariju porodicu (T-55), a premium noviju (T-80).
- **Bez preimenovanja:** izmjena registra utiče samo na buduće izbore. Već prodato naoružanje i potpisani ugovori zadržavaju naziv, a naoružanje koje već postoji u vojskama nije vezano za ovaj registar.
