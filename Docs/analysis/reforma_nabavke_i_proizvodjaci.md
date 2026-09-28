# AI kompanije za naoružanje: realno tržište, ugovori i agenti koji uče

Datum: 28.09.2026. · Status: **predlog za implementaciju, revizija 2 — ništa od opisanog još nije implementirano.** · Revizija 2 zamjenjuje reviziju 1 istog fajla. Važeće odluke revizije 1 su zadržane, a promjene su pobrojane u odjeljku 2.

> **Cilj:** sedam kompanija za naoružanje, svaka vođena sopstvenim AI agentom, ponaša se kao stvarna firma. Firma proizvodi, razvija nove generacije, ulazi u kategorije i izlazi iz njih, pregovara i odlučuje o ugovorima, upravlja novcem i uči iz rezultata. Tržište koje te firme oblikuju zato postaje realno: nestašice, viškovi, cjenovna konkurencija, čekanje isporuke i tehnološka utrka nastaju iz njihovih odluka, a ne iz scenarija.

**Kako čitati:**

| Dio | Odjeljci | Sadržaj |
|---|---|---|
| A. Koncept | 1–4 | Pregled, otvorene odluke, korekcije revizije 1, polazno stanje, principi (≈10 min) |
| B. Mehanike kompanije | 5–8 | Šta firma posjeduje, politike ponašanja, ugovori, obračun poteza |
| C. AI agent | 9–10 | Ciljevi, politike, parametri, ulazi i izlazi, učenje |
| D. UI/UX | 11 | Refaktor Vojnog marketa i novi meni „Kompanije“ sa karticom po kompaniji |
| E. Implementacija | 12–15 | Arhitektura, faze, provjere, requirements i dijagrami |
| Dodaci | A–C | Balansne konstante, provjereni primjeri, fiksna baza naziva |

Svi procenti i iznosi su **početni balans**: jedna verzionisana politika koja se kalibriše scenarijima iz odjeljka 14. Ne predstavljaju tvrdnju o stvarnoj vojnoj industriji. Brojke u primjerima provjerene su izolovanim proračunom, bez pokretanja aplikacije.

---

## 1. Brzi pregled

### 1.1. Ko vodi tržište

- Postoji **sedam stalnih kompanija (C01–C07), svaka sa svojim AI agentom.** Samostalne su: nisu državne kompanije ni gradske fabrike. AI upravljanje se ne isključuje, a stari market bot se ukida.
- **GM upravlja državama i odlučuje šta one kupuju. Agent vodi firmu:** proizvodnju, cijene, razvoj, kategorije, ugovore i novac.
- Svaki agent ima **tri sloja podešavanja**:
  - **ciljeve**, odnosno šta je za tu firmu uspjeh (postavlja GM);
  - **politike**, odnosno dozvoljene raspone (postavlja GM);
  - **parametre**, odnosno konkretne vrijednosti unutar raspona. Njih agent uči i mijenja, a GM ih može korigovati.
- Svih sedam agenata počinje sa istim pravilima. Razlikuju se zato što uče iz različitog iskustva, a opciono i zato što im GM zada različite ciljeve.

### 1.2. Kako kupuješ

1. Na marketu biraš državu za koju kupuješ. Za svaku ponudu vidiš cijenu, zalihu, prvi rok proizvodnje i pouzdanost kompanije, zajedno sa budžetom i UN ograničenjima te države.
2. Robu sa stanja plaćaš i ona se odmah predaje vojsci. To možeš uraditi sa marketa ili, kao danas, sa stranice vojske.
3. Veću ili buduću količinu nabavljaš na dva načina: **pregovorima sa jednom kompanijom** ili **javnim tenderom** za sve kompanije koje mogu dati ponudu.
4. Agent ocjenjuje posao prema kapacitetu, marži, riziku kupca i zauzetosti linija. Zatim ga prihvata, daje kontraponudu ili ga odbija uz razlog.
5. Potpisan ugovor se plaća avansom i ratama prije svake isporuke. Roba ulazi u vojsku tek kada se preda. Ako kompanija kasni, plaća penal. Ako kasni kupac, ugovor se pauzira i njegova kreditna ocjena kod te kompanije pada.
6. Kompanije mogu i same poslati **ponudu državi**, na primjer državi u ratu ili korisniku starije generacije svog proizvoda. Ponuda te ni na šta ne obavezuje dok je ne potpišeš.

### 1.3. Šta kompanije rade same

| Situacija | Ponašanje kompanije |
|---|---|
| Zaliha se ne prodaje | Traži uzrok i pauzira proizvodnju za skladište. Postepeno spušta cijenu ili nudi povoljnije uslove, a praznu liniju stavlja u mirovanje ili konzervaciju. Robu ne briše, nego je prodaje dok god se to isplati. |
| Sve se rasprodaje | Podiže cijenu u granicama i preusmjerava linije. Finansira proširenje, koje košta, traje i postepeno se uhodava. |
| Proizvod zastarijeva ili konkurent ima bolji | Pokreće nasljednika: jeftiniju Mk nadogradnju ili novu porodicu. Zalihu starog modela planski troši, a stari model zadržava kao jeftiniju opciju dok se prodaje. |
| Kupci biraju cijenu umjesto performansi | Razvija ekonomičnu varijantu nižeg troška. |
| Kategorija je privlačna, a firma joj je tehnološki blizu | Ulazi u susjednu kategoriju (npr. tenkovi → oklopna vozila) razvojem kompetencije i nove linije. |
| Kategorija dugo ne donosi novac | Prelazi u „žetvu“: ne pokreće novi razvoj, rasprodaje zalihu, konzerviše ili prodaje linije i izlazi iz kategorije. |
| Konkurent spusti cijenu | Prati ga samo dok nova proizvodnja ostaje profitabilna. Inače nudi bolje uslove ili bolji proizvod, bez cjenovnog rata ispod minimalne marže. |
| Kupac kasni s ratama | Od tog kupca traži veći avans, manje rata ili plaćanje unaprijed. |
| Počne rat ili raste budžet države | Povećava procjenu tražnje za relevantne kategorije i oprezno puni zalihu. Kupce ne izmišlja. |
| Firma ostaje bez novca | Ulazi u krizni režim: reže troškove, rasprodaje zalihu, konzerviše linije, koristi kreditnu liniju i po potrebi prodaje liniju. Firma i dalje ostaje jedna od sedam. |
| Firma ima višak novca | Ulaže samo u projekte sa dokazanim povratom. Novac iznad ciljne likvidnosti djelimično isplaćuje vlasnicima. |

### 1.4. Kako agent uči

1. **Procjene (svaki potez):** tražnja po proizvodu i kategoriji, vjerovatnoća prihvatanja paketa, pouzdanost svakog kupca, šta kupci najviše cijene (cijena, borbena moć, rok) i koliko javni signali (rat, budžet) zaista najavljuju kupovine.
2. **Politike (godišnja revizija, svaka 4 poteza):** agent probno pomjeri jedan svoj parametar, na primjer ciljnu zalihu sa 1,5 na 1,25 poteza. Rezultat prati četiri poteza, pa promjenu zadrži ako je bolja ili je vrati. Pravilo je „promijeni, provjeri, zadrži ili vrati“.
3. **Kalibracija:** agent poredi šta je očekivao i šta se dogodilo. Ako su, na primjer, njegova ulaganja ostvarila 70% prognozirane prodaje, ubuduće umanjuje sopstveni optimizam.

Sve odluke su determinističke i objašnjive: isti podaci daju istu odluku, a dnevnik pokazuje koji je podatak promijenio odluku.

### 1.5. Šta vidiš i kontrolišeš

- **Vojni market** (refaktor) ima kartice Ponude · Pregovori i tenderi · Ugovori i obaveze · Pregled tržišta · Arhiva. Panel starog bota i generički katalog se uklanjaju.
- **Novi meni „Kompanije“** ima karticu „Industrija“ za poređenje i **po jednu karticu za svaku kompaniju**. Unutar kompanije su Pregled · Proizvodi · Proizvodnja · Ugovori · Finansije · Razvoj · Agent · Uredi.
- U kartici „Agent“ vidiš ciljeve, politike, parametre, tekuće eksperimente učenja i dnevnik odluka, i sve to možeš uređivati.

### 1.6. Odluke koje treba da potvrdiš

Plan je napisan sa preporučenim izborom. Svaki izbor je zasebna politika i može se promijeniti bez rušenja ostatka modela.

| # | Pitanje | Preporuka u ovom planu | Alternativa |
|---:|---|---|---|
| 1 | Smiju li agenti čitati javne signale (ratove, budžete, UN mjere, sastav vojski)? | **Da, samo za prognozu**; mehanike rata se ne mijenjaju | Agent vidi samo prodaju (revizija 1) |
| 2 | Kreditna linija kompanija | **Da, konzervativna**, vezana za potpisane ugovore (faza 3) | Bez duga (revizija 1) |
| 3 | Penali za kašnjenje kompanije | **1% vrijednosti serije po potezu, najviše 5%** | Bez penala (revizija 1) |
| 4 | Neizvjesnost razvoja | **Umjerena, ponovljiva preko seed-a** | Nula, potpuno predvidiv razvoj |
| 5 | Višak novca | **50% viška iznad ciljne likvidnosti godišnje se isplaćuje vlasnicima** | Novac ostaje u firmi |
| 6 | Javni tender i proaktivne ponude kompanija | **Da** (tender u fazi 2, ponude u fazi 4) | Samo pregovori sa jednom firmom |
| 7 | Početni ciljevi agenata | **Jednaki za sve**; pri kreiranju simulacije postoji opcija „raznoliki profili“ | Uvijek raznoliki profili |
| 8 | LLM sloj | **Nije dio prvog izdanja**; kasnije kao opcioni savjetnik | LLM odmah |
| 9 | HLR REQ-015/016/022 | **Tvoja izmjena teksta** (AI ne mijenja sadržaj HLR), odjeljak 15 | — |

---

## 2. Šta revizija 2 koriguje

| # | Problem u reviziji 1 | Korekcija | Gdje |
|---:|---|---|---|
| 1 | Nije postojala politika nove generacije: kada firma izbacuje noviji model i šta radi sa starim | Životni ciklus proizvoda i pravila nasljednika (Mk nadogradnja, nova porodica, ekonomična i specijalizovana varijanta, kanibalizacija, plansko trošenje zalihe) | 6.5, 6.6 |
| 2 | Ulazak u kategoriju bio je samo ograničenje (4 poteza, jedan u 8), bez razloga i trenutka; izlazak nije postojao | Privlačnost × sposobnost, matrica susjednih kategorija, žetva i izlazak, gubitak znanja | 6.8 |
| 3 | Napredak od +5–10% po verziji nije vezan za tvrde limite statistika kategorije ([marketWeaponModel.js](../../backend/src/models/marketWeaponModel.js)), pa bi proizvodi brzo udarili u plafon | Tehnološki nivo T ∈ [0,1] po kategoriji, opadajući prinos (1 − T), dizajn proizvoda unutar limita | 5.4 |
| 4 | Trošak od 60% osnovne vrijednosti daje ≈40% bruto marže; firme nagomilavaju novac, a širok portfolio ništa ne košta | Trošak 70% (materijal 45% + rad 25%), trošak podrške proizvoda, kriva učenja proizvodnje, isplata viška | 5.5, 5.7 |
| 5 | Agent je samo odgovarao na GM zahtjev, bez vrijednosti posla, rizika kupca i oportunitetnog troška kapaciteta | Procjena vrijednosti posla, klase rizika kupca, pregovaračka strategija sa rezervacionom cijenom | 6.11, 7.2, 7.3 |
| 6 | Nije postojala konkurentska nabavka | Javni tender sa zatvorenim ponudama | 7.4 |
| 7 | Kompanija je obećavala rokove bez posljedice ako ih prekrši | Ograničeni penali i javna pouzdanost isporuka | 7.8 |
| 8 | Učenje je obuhvatalo samo procjene; agent nije „probao pa shvatio“ da li je politika dobra | Tri nivoa učenja: procjene, eksperimenti politike, kalibracija | 10 |
| 9 | Nije bilo definisano šta je za firmu „dobro“ | Ciljevi kompanije (težine pokazatelja) koje postavlja GM | 9.3 |
| 10 | Zabrana svake veze sa ratom i diplomatijom činila je agente slijepim za očigledne signale | Tržišna inteligencija samo za čitanje: ratovi, budžeti, UN ograničenja, sastav vojski | 6.10 |
| 11 | Firma bez novca je samo stajala | Kreditna linija, krizni režim, prodaja linije | 5.7, 6.13 |
| 12 | Kapacitet profila nije bio vezan za veličinu simulacije (u lokalnoj bazi države imaju ≈0,7–0,8 mil. prihoda po potezu, a vojske 100–200 komada) | Početni kapacitet industrije kao udio ukupnog prihoda država | 5.1 |
| 13 | Donja granica cijene nije bila usklađena sa prodajom trećoj strani po 80% (REQ-SW-152); cijena ispod 80% osnovice omogućava arbitražu | Tvrdi pod od −19% koji GM ne može spustiti | 6.3 |
| 14 | Primjer pregovora (ATK 80 / DEF 70 / HELTH 240, KF 1) krši limite svih KF1 kategorija (HELTH najviše 180) | Tenk ATK 95 / DEF 110 / HELTH 120: ista vrijednost 26.700, rad 325 | 7.10 |
| 15 | Plan je pretpostavljao kupovinu na marketu, a danas se kupuje iz modala na stranici vojske | Dva ulaza, jedan servis nabavke | 11.4 |
| 16 | Samo jedan razvojni projekat po firmi | Do dva paralelna projekta, od kojih najviše jedan ulazak u kategoriju | 6.6 |
| 17 | Ista pravila bila su ponovljena na više mjesta | Jedno pravilo na jednom mjestu; primjeri u Dodatku B; brojke ponovo provjerene | cijeli dokument |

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
5. **Neizvjesnost bez nasumične drame.** Prognoze griješe, a razvoj ima kontrolisan rizik sa ponovljivim seed-om. Proizvodnja, plaćanja i isporuke su deterministički.
6. **Posljedice.** Loša odluka ostavlja zalihu, gubitak, penal ili lošiju reputaciju; dobra donosi novac za rast.
7. **Učenje iz ishoda, ne iz klikova.** Procjene mijenjaju samo završeni događaji: prodaja, isporuka, konačan ishod pregovora, završen projekat.
8. **Objašnjivost.** Svaka odluka ima brojke i razlog koji GM može pročitati.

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

Novac koji kompanije troše na proizvodnju ide apstraktnim dobavljačima van sistema. Isplate vlasnicima i kamate takođe izlaze iz sistema. Državni prihod se i dalje obračunava po postojećim pravilima.

---

## 5. Model kompanije

### 5.1. Sedam kompanija i veličina industrije

| ID | Radni naziv | Profil | Primarna kategorija (T = 0,45, 70% kapaciteta) | Sekundarna kategorija (T = 0,35, 30% kapaciteta) |
|---|---|---|---|---|
| C01 | Atlas | Kopneni | Tenkovi | Oklopna vozila |
| C02 | Vektor | Kopneni | Oklopna vozila | Tenkovi |
| C03 | Meridian | Artiljerijski | Artiljerija | PVO |
| C04 | Orion | Artiljerijski | Artiljerija | Oklopna vozila |
| C05 | Polaris | Vazduhoplovni | Avioni | Helikopteri |
| C06 | Titan | Vazduhoplovni | Helikopteri | Avioni |
| C07 | Zenith | PVO | PVO | Artiljerija |

Nazivi su fikcionalni i ne predstavljaju stvarne proizvođače. GM može preimenovati kompaniju, a njen ID i istorija ostaju isti. Početni profil znači samo polazne kompetencije, ne doživotnu zabranu. Kompanija nema T u ostalim kategorijama dok ga ne razvije (6.8).

**Veličina industrije prati veličinu simulacije.** Fiksan kapacitet bi u maloj simulaciji preplavio tržište, a u velikoj stvorio trajnu nestašicu. Zato se kapacitet računa iz prihoda država:

`početni_kapacitet_industrije (vrijednost po potezu) = k_ind × Σ prihod država po potezu pri inicijalizaciji`

- `k_ind` bira GM pri kreiranju simulacije: mala industrija 0,20 · srednja 0,30 (podrazumijevano) · velika 0,45. Kasnije se ne mijenja automatski; industrija dalje raste ili se smanjuje odlukama agenata.
- Svaka kompanija dobija 1/7 kapaciteta. On se dijeli 70/30 između primarne i sekundarne kategorije i pretvara u bodove rada preko referentnog proizvoda kategorije (Dodatak A). Najmanja linija je 25% standardnog modula.
- Postojeća simulacija koristi prihod iz posljednjeg obračunatog poteza.

**Primjer:** pet država sa po 0,8 mil. prihoda po potezu daju 4 mil. Industrija tada ima 1,2 mil. kapaciteta po potezu, a jedna kompanija ≈171.400. Kod C01 to je ≈5,6 referentnih tenkova (120.000 / 21.570) i ≈6,8 oklopnih vozila (51.400 / 7.545) po potezu.

**Početno stanje kompanije:**

- **Novac:** varijabilni trošak dva poteza početnog kapaciteta plus jedna Mk nadogradnja primarne kategorije. Za C01 to je 2 × 120.000 + 45.297 ≈ 285.300. Novac se daje jednom i ne dopunjava se kada firma posluje loše.
- **Proizvodi:** tri do četiri. U primarnoj kategoriji su standardni proizvod i jedan premium ili ekonomični (izbor po seed-u kompanije), a u sekundarnoj jedan do dva.
- **Zaliha:** jedan potez proizvodnje po proizvodu. Evidentira se kao početna imovina sa proizvodnim troškom, ne kao prodaja.
- **Ciljevi i parametri:** zajednički početni šablon (9.3, 9.4), koji svaki agent dobija kao sopstvenu kopiju.

### 5.2. Šta kompanija posjeduje

| Grupa | Sadržaj |
|---|---|
| Identitet | ID, naziv, profil, agent (verzija politike, seed), status (zdrava / oprez / krizni režim) |
| Kompetencije | Tehnološki nivo T po kategoriji, vrhunac T, poslednja aktivnost u kategoriji, kriva učenja po porodici proizvoda |
| Linije | Kategorija, nominalni bodovi rada po potezu, stanje, investiciona vrijednost, raspored rezervacija |
| Proizvodi | Porodica i generacija, statistike, nivo L i pozicija, faza životnog ciklusa, statusi proizvodnje i prodaje |
| Zalihe | Fizičke serije: slobodno i rezervisano, datum proizvodnje, proizvodni trošak, stanje |
| Rad | Proizvodni nalozi, razvojni projekti, investicije u toku |
| Tržište | Ponude, pregovori, tenderske ponude, proaktivne ponude, ugovori |
| Finansije | Račun, rezervacije, kreditna linija, dospjele obaveze, ledger |
| Kupci | Privatna ocjena svakog kupca: vjerovatnoća urednog plaćanja, istorija, postojeći korisnik |
| Reputacija (javna) | Isporuke na vrijeme, otkazi krivicom firme, plaćeni penali |
| Agent | Ciljevi, politike, parametri, procjene, eksperimenti, kalibracija, dnevnik odluka |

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
| Mk nadogradnja | `ΔT = 0,08 × (1 − T)` | T 0,494 → B 21.444 (+4,5%) |
| Nova porodica | `ΔT = 0,15 × (1 − T)` | T 0,5325 → B 22.254 (+8,5%) |
| Ekonomična / specijalizovana varijanta | bez promjene T | ekonomični L 0,20 → B 15.252 |
| Ulazak u kategoriju | `T = max(0,25; susjednost × T_izvora)` (6.8) | — |

Tvrda granica je +0,12 T u jednoj kategoriji kroz bilo koja četiri poteza. Što je T bliže 1, napredak je sporiji: konkurenti se vremenom približavaju, a razlika se sve više pravi troškom, cijenom, rokom i pouzdanošću.

**Neizvjesnost razvoja** (politika GM-a: nula / umjerena / visoka, faktor ×0 / ×1 / ×1,5):

- Ostvareni `ΔT = planirani ΔT × f`, gdje je f ∈ [0,8; 1,1].
- Rizik kašnjenja od jednog poteza i prekoračenja troška do +20% ima vjerovatnoću `0,15 × ambicija × faktor`, gdje ambicija iznosi 1 za Mk nadogradnju, 2 za novu porodicu i 3 za ulazak u kategoriju.
- Ishod određuje seed `(simulationId, companyId, projectId)`, pa je ponovljiv. Retry poteza daje isti ishod.

**Gubitak znanja:** ako firma u kategoriji osam poteza nema ni proizvodnju ni razvoj, T pada 0,01 po potezu, najniže do 0,25. Ponovni ulazak kreće od tog nivoa.

### 5.5. Troškovi

| Trošak | Formula (početni balans) | Napomena |
|---|---|---|
| Materijal | `0,45 × B` | Po komadu |
| Rad | `0,25 × B_ref × (W / W_ref) / E` | Po komadu; B_ref i W_ref su referentni proizvod kategorije (Dodatak A) |
| **Varijabilni trošak** | materijal + rad | Za referentni proizvod iznosi 70% B; tenk 26.700 / W 325 košta 18.365 (68,8%) |
| Kriva učenja E | `E = min(1,10; 1 + 0,03 × log2(kumulativno / probna serija))` | Svako udvostručenje proizvodnje porodice daje +3%. Mk generacija zadržava 70% prirasta, nova porodica kreće od 1. Pri 8 × probna serija trošak pada sa 7.000 na 6.794. |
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

`račun_kraj = račun_početak + oslobođen_escrow + povučen_kredit + prodaja_linije + GM_uplata − proizvodni_odlivi − održavanje − skladište − podrška − razvoj − ulaganja − kamata − otplata_kredita − penali − isplata_vlasnicima − GM_isplata`

**Slobodan novac.** Rezervacije su oznake nad istim novcem, ne drugi račun:

`slobodno = max(0, račun − dospjeli_dug − rezervisano_za_ugovore − operativna_rezerva − odobrena_neplaćena_ulaganja)`

- `rezervisano_za_ugovore` je trošak rada do sljedeće naplative isporuke svakog ugovora.
- `operativna_rezerva` su fiksni troškovi sljedećeg poteza (održavanje, skladište, podrška, kamata) koje ugovorne rezerve već ne pokrivaju.
- Kupčev escrow **nije** novac kompanije i ne služi za razvoj.

**Kreditna linija** (preporuka iz 1.6, faza 3):

- Limit je 50% neplaćenog dijela aktivnih, nepauziranih ugovora plus 25% proizvodnog troška slobodne zalihe. Kamata je 2% po potezu.
- Kredit služi samo za radni kapital ugovora i proizvodnje. **Ne koristi se za razvoj, ulaganja ni isplate vlasnicima.**
- Otplata ima prednost u svakom prilivu čim slobodan novac pređe operativnu rezervu. Ako limit padne ispod povučenog iznosa (npr. zbog otkaza ugovora), višak se vraća po 25% po potezu.
- Novac kredita dolazi od apstraktne banke van sistema, a kamata izlazi iz sistema.

**Isplata vlasnicima** (godišnja revizija):

- Ciljna likvidnost je 4 × prosječni fiksni troškovi poteza + planirana ulaganja za naredna četiri poteza + ugovorne rezerve.
- Ako je `račun > 1,5 × ciljna_likvidnost`, isplaćuje se `stopa_isplate × (račun − 1,5 × ciljna_likvidnost)`. Stopa je podrazumijevano 50%, a GM je bira u rasponu 0–80%.
- Nema isplate dok postoji povučen kredit ili krizni režim.
- Isplata sprječava nerealno gomilanje novca i pritom ne blokira rast, jer se isplaćuje samo višak iznad planiranog.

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
| Taktički | Svaki potez i odmah po događaju | Odgovor na pregovor, ponuda na tender, proaktivne ponude, odgovor konkurenciji |
| Strateški | Godišnja revizija u prvom potezu kalendarske godine, plus vanredno | Godišnji plan po modelu, proširenje ili prodaja kapaciteta, razvoj i nasljednici, portfolio, kategorije, isplata vlasnicima, eksperiment politike (10.2) |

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
| **Mk nadogradnja** | Proizvod se još prodaje, jaz je mali ili srednji, kupci isti | 2 poteza | 0,25 Q | Nova generacija iste porodice; `ΔT = 0,08(1 − T)` | Ista linija, priprema 5%, kriva učenja zadržava 70% |
| **Nova porodica** | Veliki jaz, promjena miksa ili pozicije, ili porodica već ima dvije Mk generacije | 4 poteza | 0,60 Q | `ΔT = 0,15(1 − T)`, novi naziv porodice | Priprema 10%, E kreće od 1 |
| **Ekonomična varijanta** | Naučeno je da kupci biraju cijenu (10.1-D), ili je firma gubila poslove zbog cijene | 1 potez | 0,15 Q | L = T − 0,25, niži trošak | Ista linija, priprema 5% |
| **Specijalizovana varijanta** | Kupci traže drugi odnos statistika (npr. više DEF po cijeni) | 1 potez | 0,15 Q | Isti L, drugi miks | Ista linija, priprema 5% |

**Ograničenja razvoja:**

- Najviše dva paralelna projekta po firmi, od kojih je najviše jedan ulazak u kategoriju.
- Najviše +0,12 T po kategoriji kroz četiri poteza.
- Razvoj se finansira iz godišnjeg razvojnog budžeta: `intenzitet_razvoja × prihod prethodna četiri poteza`, uz slobodan novac. Kandidati se rangiraju po očekivanoj dodatnoj marži po jedinici cijene.

**Kanibalizacija.** Nasljednik dijelom preuzima prodaju sopstvenog starog modela. Agent zato računa samo **dodatnu** prodaju:

`dodatna_prodaja = prognoza_nasljednika − 0,70 × prognoza_starog_modela`

Udio od 0,70 je početna procjena i kalibriše se iz stvarnih prelazaka (10.3).

**Plan prelaska:**

1. Na polovini projekta agent smanjuje dopunu starog modela tako da mu zaliha pri lansiranju padne na ≈1 potez prodaje. Time se planski troši stara zaliha.
2. Nasljednik izlazi kao probna serija na istoj liniji.
3. Obaveze iz ugovora za stari model se ispunjavaju. Nova proizvodnja starog modela staje kada nasljednik uđe u rast. Stari model može ostati „samo po narudžbini“ dok ima kupce i minimalnu maržu. Slobodna zaliha ide u rasprodaju.
4. Ako kupci naučeno cijene nisku cijenu, stari model može ostati kao **ekonomična ponuda**: faktor zastarjelosti mu je tada 0, jer ga firma svjesno drži kao jeftiniju opciju.
5. Državama koje već imaju taj proizvod (iz isporuka ove firme) agent može poslati proaktivnu ponudu nasljednika (6.12).

**Primjer:** C01 prodaje tenk Bastion-01 Mk1 sa L = 0,45 dvanaest poteza. Konkurent C02 lansira tenk sa L = 0,53, a udio C01 pada sa 40% na 28%, što je relativni pad od 30%. Marža pada 12%, a tipični vijek je 16 poteza.

`SNI = 0,35 × (0,08 / 0,15) + 0,30 × 1 + 0,20 × 0,4 + 0,15 × (12 / 16) = 0,68 ≥ 0,55` → potreban je nasljednik.

Mk nadogradnja daje L = 0,494, što je i dalje ispod konkurenta. Nova porodica daje 0,5325 i stiže ga, ali košta 108.713 i traje četiri poteza. Ako novac i povrat to dozvoljavaju, agent bira novu porodicu. Inače bira Mk nadogradnju uz cjenovnu korekciju i to obrazlaže u dnevniku.

### 6.7. Portfolio i pročišćavanje asortimana

Na godišnjoj reviziji svaki proizvod dobija oznaku prema udjelu u kategoriji i rastu tražnje:

| Oznaka | Uslov | Politika |
|---|---|---|
| Zvijezda | Udio ≥25% i tražnja raste | Kapacitet, cijena prema P, nasljednik na vrijeme |
| Stub (donosi novac) | Udio ≥25%, rast nizak, zrelost | Održavanje; Mk tek kada SNI pređe prag; novac finansira druge projekte |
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
- Agent uči koliko često konkurenti prate sniženje (10.1-H). Ako ga redovno prate, sniženje ne donosi udio i agent to prestaje da pokušava.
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
- `β_i` su težine svakog agenta posebno, u rasponu −0,5 do 1,0. Početno je β_rat = 0,2, a ostale 0. UN ograničenja nisu težina nego tvrdo umanjenje tržišta.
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
- **GM** ponude vidi u sandučetu (Market → Pregovori i tenderi → Ponude kompanija). Može ih prihvatiti (slijedi potpis sa ponovnom provjerom), pregovarati, odbiti uz razlog (cijena / rok / nije potrebno) ili ih ignorisati, pa one istekne.
- **Učenje:** prihvaćena i odbijena ponuda su uzorci. Istekla ponuda se vodi odvojeno i ne računa se kao odbijanje zbog cijene.

### 6.13. Finansijska politika i krizni režim

**Prioritet novca:**

1. obaveze iz ugovora;
2. operativna rezerva;
3. otplata kredita;
4. dopuna zalihe;
5. razvoj i ulaganja;
6. isplata vlasnicima.

**Krizni režim.** Koraci se primjenjuju redom dok firma ne izađe iz krize:

1. Stop proizvodnji za skladište; ugovori se nastavljaju.
2. Pauza razvojnih projekata koji su završeni manje od 75%. Napredak ostaje, a nastavak košta 10% cijene projekta.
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

### 7.1. Vrste poslova

| Vrsta | Opis | Faza |
|---|---|---|
| Kupovina sa stanja | Slobodna zaliha, puna naplata i predaja odmah, sa marketa ili stranice vojske | 1 |
| Proizvodni ugovor | Pregovori sa jednom firmom; avans, rate i serije | 2 |
| Javni tender | Poziv svim firmama koje mogu ponuditi; zatvorene ponude; GM bira pobjednika | 2 |
| Proaktivna ponuda | Firma nudi državi (6.12) | 4 |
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

4. **Odluka.** Agent prihvata ako je `EV ≥ min_marža_ugovora × vrijednost` (podrazumijevano 8%) i svi uslovi prolaze. Inače traži kontraponudu (7.3), a ako ni ona nije moguća, odbija. Razlog odbijanja je uvijek kodiran: KAPACITET, ROK, AVANS, CIJENA, RIZIK_KUPCA, UN, FINANSIRANJE.

### 7.3. Pregovaračka strategija

- **Rezervaciona vrijednost** je minimalni prihvatljivi EV. Ispod nje agent ne ide ni u posljednjem krugu.
- **Kandidati paketa** čine malu, determinističku mrežu:
  - avans: minimum klase kupca, +10 pp ili 100%;
  - raspored: standardni, podijeljen, kasniji ili sve odjednom;
  - količina: tražena ili izvodljiva do roka;
  - cijena: tržišna korekcija plus ugovorni uslovi.

  U obzir dolaze samo paketi koji prolaze sve tvrde provjere.
- **Izbor paketa:** agent maksimizuje `P(prihvat) × EV`. P dolazi iz naučenih procjena paketa (10.1-B); sa manje od četiri uzorka koristi početnu procjenu. Kod jednakog rezultata bira paket najbliži zahtjevu.
- **Ustupci:** najviše tri kruga. U svakom krugu agent pomjera svoju ponudu prema zahtjevu za `popustljivost × razlika` (podrazumijevano 0,3) u dozvoljenim dimenzijama. Treći krug je „posljednja ponuda“.
- **Istost i istek:** isti zahtjev u istom stanju daje isti odgovor, pa deset klikova ne donosi povoljniji ishod. Ponuda važi jedan potez i **ne rezerviše robu ni liniju**. Potpis sve ponovo provjerava; ako se stanje promijenilo, GM dobija novu ponudu na potvrdu.
- **Prikaz** stavlja jedno pored drugog traženo, ponuđeno i razlog, na primjer: „Avans 10% ne prihvatamo; minimum za vašu klasu je 30%“ ili „20 komada ne može za jedan potez: 8 odmah, 6 i 6 u naredna dva poteza“.
- **Učenje:** jedan pregovor daje jedan konačan uzorak (10.1-B).

### 7.4. Javni tender

1. GM objavljuje tender: državu, kategoriju, količinu, željeni rok, uslove plaćanja i, opciono, minimalnu borbenu moć po komadu. Može pozvati sve firme ili izabrane.
2. Svaki pozvani agent iz istog snimka odlučuje da li učestvuje (EV kao u 7.2) i daje ponudu. Cijenu bira tako da maksimizuje `P(pobjeda | relativna ponuda) × EV`, gdje je P naučena procjena (10.1-G), a početno neutralna. **Ponude su zatvorene**: agent ne vidi tuđe.
3. GM dobija uporednu tabelu: cijenu, borbenu moć po cijeni, prvu i posljednju isporuku, avans, pouzdanost firme. Bira pobjednika, čime prelazi na potpis sa ponovnom provjerom, ili poništava tender. U prvom izdanju postoji jedan pobjednik.
4. Dodjela se javno objavljuje: pobjednik i nivo cijene. Svi učesnici tako uče (pobjeda / poraz / relativna cijena).
5. Ponude važe jedan potez i ne rezervišu kapacitet.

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

## 8. Obračun poteza i transakcije

**Redoslijed u potezu** (sve u jednoj transakciji; greška vraća cijeli potez):

1. Postojeći obračun (bitke, budžeti država) ostaje nepromijenjen i ide prvi.
2. Dospjele rate, stabilnim redoslijedom.
3. Pauze, tolerancije i otkazi zbog neplaćanja.
4. Proizvodnja po linijama (ugovori prvo) i knjiženje troška izvršenog rada.
5. Provjera specifikacije i predaja plaćenih serija, pa escrow na račun kompanije i penali za kašnjenje.
6. Fiksni troškovi (održavanje, skladište, podrška, kamata), kredit i krizni režim.
7. Završeni projekti i ulaganja: T, novi proizvodi, kapacitet, uhodavanje, ishod neizvjesnosti.
8. Događaji perioda (narudžbine, isporuke, otkazi) i javni registar.
9. **Jedan nepromjenjiv tržišni presjek za svih sedam agenata.**
10. Učenje nivoa 1 iz novih završenih događaja (10.1).
11. Na godišnjoj reviziji: ocjena eksperimenata (10.2), kalibracija (10.3), strateške odluke i isplata vlasnicima.
12. Agenti predlažu akcije stabilnim redoslijedom C01…C07.
13. Validator provjerava prijedloge i izvršava dozvoljene akcije za naredni period.
14. Istek ponuda, tendera i proaktivnih ponuda.
15. Statistika i commit.

Oprema predata na kraju poteza nije raspoloživa za bitku već obračunatu u tom potezu. Novi plan ne proizvodi retroaktivno.

**Potpis:**

1. Ponovo provjeriti ponudu (verziju), cilj, UN pravila, budžet, slobodne komade i termine.
2. Provjeriti i rezervisati sredstva kompanije do prve naplative isporuke.
3. Rezervisati robu i kapacitet.
4. Naplatiti dospjeli dio.
5. Upisati ugovor i rasporede.
6. Predati odmah plaćenu robu.
7. Commit.

Neuspjeh bilo kojeg koraka vraća sve.

**Otkaz:** izračunati nepredati dio i povrat, ukinuti rate i rezervacije, vratiti slobodnu robu i termine, evidentirati refundaciju, pa commit.

**Predaja:** ako ciljna jedinica nestane, a vojska i kupac ostanu, roba ide u Rezervu uz obavještenje. Ako nestane vojska, GM bira novi cilj. Količinski UN limiti uračunavaju potvrđene rezervacije, da paralelni ugovori ne postanu zaobilaznica.

**Idempotentnost:** potpis, uplata, predaja, tender i odluka agenta imaju ključ. Ponovljen zahtjev vraća postojeći rezultat, a retry poteza ne ponavlja učenje ni naplatu.
---

## 9. AI agent: arhitektura, ciljevi i parametri

### 9.1. Šta je agent

Agent je **trajni modul odlučivanja jedne kompanije**. Ima sopstveno stanje, procjene, parametre, ciljeve i memoriju, i bira između provjerenih akcija ocjenjujući njihovu korisnost. Svih sedam agenata koristi isti programski kod, ali ne dijeli stanje, procjene ni poslovni plan. Oznaka „AI agent“ opisuje autonomnu ulogu u simulaciji; prvo izdanje ne zahtijeva LLM ni neuronsku mrežu (9.8).

```mermaid
flowchart LR
  S[Javni presjek + sopstveno stanje] --> U[Ažuriraj procjene]
  U --> K[Generiši kandidate akcija]
  K --> V[Ocijeni korisnost prema ciljevima]
  V --> P[Prijedlog]
  P --> VAL{Validator}
  VAL -- odobreno --> X[Izvrši u transakciji]
  VAL -- odbijeno --> D[Dnevnik: razlog]
  X --> M[Zapiši očekivanje]
  M -. kasnije .-> O[Stvarni ishod → učenje]
```

### 9.2. Tri sloja podešavanja

| Sloj | Ko postavlja | Ko mijenja tokom igre | Primjeri |
|---|---|---|---|
| **Pravila igre** (globalna politika tržišta, po simulaciji) | GM | Samo GM, nikad agent | Limiti cijene (6.3), rast kapaciteta 25% / 4 poteza, najviše 60% slobodnog novca za ulaganje, najviše 2 projekta, ΔT ≤ 0,12 / 4 poteza, stopa penala, veličina industrije, neizvjesnost razvoja, uključenost kredita |
| **Ciljevi i politike kompanije** (po kompaniji) | GM; početno zajednički šablon | Samo GM | Težine ciljeva (9.3); dozvoljeni raspon svakog parametra; minimalni avans firme; stopa isplate; najviše kategorija |
| **Parametri i procjene** (po kompaniji) | Početni šablon | **Agent uči** unutar raspona; GM koriguje | Ciljna zaliha, cjenovna agresivnost, popustljivost, prag nasljednika, težine signala, prognoze, preferencije kupaca |

Ovo razdvajanje odgovara stvarnoj firmi: vlasnik (GM) određuje šta je uspjeh i koliki je dozvoljeni rizik, a uprava (agent) sama nalazi kako da to postigne.

### 9.3. Ciljevi kompanije

Svaki agent maksimizuje **skor ciljeva**:

`skor = Σ w_k × normalizovan_KPI_k` (Σ w_k = 1, svaki w_k između 0 i 0,6)

| Cilj | KPI (posljednja 4 poteza) | Početna težina |
|---|---|---:|
| Profitabilnost | Operativna marža (realizovana marža − fiksni troškovi) / prihod; povrat završenih ulaganja | 0,40 |
| Rast | Prihod i udio u kategorijama firme | 0,20 |
| Sigurnost | Slobodan novac prema ciljnoj likvidnosti; povučen kredit (negativno) | 0,20 |
| Pouzdanost | Isporuke na vrijeme, otkazi krivicom firme, penali | 0,15 |
| Inovacija | Udio prodaje proizvoda mlađih od 8 poteza; T prema najboljem u kategoriji | 0,05 |

KPI se normalizuje prema sopstvenoj prethodnoj godini i prema medijani industrije, pa skor ne zavisi od veličine simulacije.

**Korisnost akcije:** `U(a) = E[Δskor | a] − λ × nesigurnost(a)`. λ je parametar `sklonost_riziku`, podrazumijevano 1. Agent bira `HOLD` kada nijedna akcija nema pozitivnu korisnost iznad praga šuma od 0,5% skora.

**Opcija „raznoliki profili“** pri kreiranju simulacije (preporuka je da bude isključena, 1.6):

| Profil | Profit | Rast | Sigurnost | Pouzdanost | Inovacija |
|---|---:|---:|---:|---:|---:|
| Volumen i cijena | 0,30 | 0,35 | 0,15 | 0,15 | 0,05 |
| Tehnološki lider | 0,30 | 0,15 | 0,15 | 0,15 | 0,25 |
| Konzervativni | 0,40 | 0,10 | 0,35 | 0,15 | 0,00 |
| Pouzdan partner | 0,35 | 0,15 | 0,15 | 0,35 | 0,00 |

GM težine može mijenjati i kasnije, u kartici Agent. Agent **ne uči težine ciljeva**, jer one definišu šta je dobro. Uči kako da ih ostvari.

### 9.4. Katalog parametara

Kolona „Uči“ pokazuje da li agent sam mijenja vrijednost. Globalni raspon je tvrda granica; GM može suziti raspon kompanije, a širina 0 znači zaključanu vrijednost.

| # | Parametar | Početno | Globalni raspon | Utiče na | Uči se iz | Korak | Uči |
|---:|---|---:|---|---|---|---:|:-:|
| 1 | Brzina prognoze α | 0,25 | 0,10–0,50 | Prognoza tražnje | Greška prognoze na periodima pune dostupnosti | 0,05 | da |
| 2 | Ciljna slobodna zaliha | 1,5 poteza | 0,5–3 | Dopuna zalihe | Trošak držanja prema propuštenoj dostupnosti | 0,25 | da |
| 3 | Špekulativna zaliha | 0,5 poteza | 0–1 | Dopuna po signalima | Tačnost signala | 0,25 | da |
| 4 | Težine signala β | rat 0,2, ostali 0 | −0,5–1,0 | Prognoza kategorije | Greška prognoze sa i bez signala | 0,05 | da |
| 5 | Cjenovna agresivnost | 0 | −1…+1 (±2 pp) | Tržišna korekcija | Marža i udio | 0,25 | da |
| 6 | Min marža nove proizvodnje | 10% | 5–20% | Ponude, dopuna | Izgubljeni poslovi prema gubicima | 1 pp | da |
| 7 | Min marža ugovora | 8% | 5–20% | Prihvat posla | EV zaključenih poslova | 1 pp | da |
| 8 | Preferirani avans | 30% | 20–50%, ≥ minimum firme | Paketi | Prihvatanje i likvidnost | 5 pp | da |
| 9 | Popustljivost u pregovorima | 0,3 | 0,1–0,6 | Ustupci | EV po pregovoru | 0,05 | da |
| 10 | Strogoća prema kupcima | 0 | −1…+1 | Klase rizika | Gubici od neplaćanja prema izgubljenim poslovima | 0,25 | da |
| 11 | Popust za postojeće korisnike | 1 pp | 0–2 pp | Ponude korisnicima | Prihvatanje | 0,5 pp | da |
| 12 | Težina strateške vrijednosti | 1 | 0–2 | EV posla | Ishodi strateških poslova | 0,25 | da |
| 13 | Ciljna iskorišćenost | 85% | 70–95% | Širenje, mirovanje | Povrat ulaganja prema propuštenoj prodaji | 5 pp | da |
| 14 | Investicioni udio slobodnog novca | 40% | 20–60% | Ulaganja | Povrat završenih ulaganja | 5 pp | da |
| 15 | Ciljni period povrata | 10 poteza | 6–14 (tvrdo ≤16) | Filter ulaganja | Povrat završenih ulaganja | 1 | da |
| 16 | Intenzitet razvoja | 6% prihoda | 3–12% | Razvojni budžet | Marža i udio novih proizvoda | 1 pp | da |
| 17 | Prag nasljednika | 0,55 | 0,40–0,70 | SNI | Ishod nasljednika prema ostanku na starom | 0,05 | da |
| 18 | Tipični vijek proizvoda | 16 poteza | 12–24 | SNI | Stvarni vijekovi | 2 | da |
| 19 | Širina portfolija | 5 | 3–8 | Broj proizvoda u proizvodnji | Podrška prema doprinosu | 1 | da |
| 20 | Prag ulaska u kategoriju | 0,30 | 0,20–0,45 | Ulazak | Ishod ulazaka | 0,05 | da |
| 21 | Sklonost riziku λ | 1,0 | 0,5–2,0 | Korisnost | Stabilnost rezultata | 0,1 | da |
| 22 | Korekcija optimizma | 1,0 po tipu odluke | 0,6–1,1 | Prognoze za ulaganja, nasljednike, ulaske | Stvarno prema očekivanom (10.3) | — | da |
| 23 | Najviše aktivnih kategorija | 3 | 2–4 | Ulazak | — | — | ne |
| 24 | Stopa isplate vlasnicima | 50% | 0–80% | Isplata | — | — | ne |
| 25 | Minimalni avans firme | 30% | 20–50% | Tvrdi pod za avans | — | — | ne |

### 9.5. Ulazi agenta

Snimak se identifikuje sa `simulationId`, `companyId`, `turnId`, `snapshotVersion` i `policyVersion`. Ne sadrži podatke iz budućnosti ni izmjene drugih agenata u istom potezu.

| Grupa | Podaci |
|---|---|
| Novac | Račun, rezervacije, operativna rezerva, kredit (limit, povučeno), slobodan novac, dospjeli dug |
| Proizvodi | Kategorija, L, statistike, B, trošak, E, faza, statusi, SNI, oznaka portfolija |
| Zaliha | Slobodno, rezervisano, starost, trošak držanja, potezi dostupnosti bez prodaje |
| Linije | Kapacitet, stanje, zauzetost, rezervisani termini, proširenja u toku |
| Tražnja | O, B, S, pokrivenost, cenzurisana dostupnost, prognoze (proizvod, kategorija) |
| Ugovori i pregovori | Preostale serije, rate, pauze, trošak do sljedeće predaje, otvoreni pregovori i tenderi |
| Kupci | Klasa, `p_plaćanja`, pokrivenost, UN ograničenja, postojeći korisnik |
| Konkurencija | Javne ponude, cijene, rokovi, najave, registar isporuka, udjeli, HHI |
| Signali | Ratovi, budžeti, sastav vojski (6.10) |
| Razvoj | T po kategoriji, projekti, slotovi, budžet |
| Memorija | Parametri, procjene i broj uzoraka, eksperimenti, kalibracija, ranije odluke i ishodi |

Ilustrativni isječak:

```json
{
  "companyId": "C01", "turnId": 14, "snapshotVersion": 3,
  "cash": {"balance": 394000, "protected": 149120, "free": 244880, "creditDrawn": 0},
  "product": {"id": "p17", "phase": "decline", "freeStock": 40, "turnsAvailableNoSale": 2,
              "baseValue": 10000, "marketAdjustment": -0.02, "forecast": 4, "sni": 0.41},
  "buyers": [{"stateId": 102, "class": "B", "pPay": 0.83, "existingCustomer": true}],
  "signals": {"warParticipants": [102, 104], "budgetTrend": 0.06}
}
```

### 9.6. Izlazi agenta: katalog akcija

Agent proizvodi **prijedlog**, a ne direktne upise. Svaka akcija sadrži `decisionId`, očekivanu verziju stanja, pokazatelje, razmotrene alternative, očekivani rezultat, rok važenja i razlog.

| Grupa | Akcije |
|---|---|
| Operativne | `PLAN_PRODUCTION`, `PAUSE_STOCK_PRODUCTION`, `SET_MARKET_ADJUSTMENT`, `SET_STOCK_CLEARANCE`, `SET_LINE_STATE` (aktivna / mirovanje / konzervacija), `DRAW_CREDIT`, `REPAY_CREDIT`, `HOLD` |
| Ugovorne | `RESPOND_NEGOTIATION` (ACCEPT / COUNTER / REJECT), `SUBMIT_TENDER_BID`, `DECLINE_TENDER`, `SEND_PROACTIVE_OFFER`, `PROPOSE_ANNEX`, `SET_BUYER_TERMS` |
| Strateške | `START_LINE_INVESTMENT`, `SELL_LINE`, `START_PRODUCT_DEVELOPMENT` (MK / FAMILY / ECONOMY / SPECIALIZED), `LAUNCH_PRODUCT`, `STOP_NEW_PRODUCTION`, `WITHDRAW_OFFER`, `ARCHIVE_PRODUCT`, `ENTER_CATEGORY`, `HARVEST_CATEGORY`, `EXIT_CATEGORY`, `ANNOUNCE_PROGRAM`, `PAY_OWNERS` |
| Učenje | `START_POLICY_EXPERIMENT`, `END_POLICY_EXPERIMENT`, `UPDATE_PARAMETER`, `UPDATE_CALIBRATION` |

Primjer izlaza:

```json
{
  "companyId": "C01", "turnId": 14,
  "actions": [
    {"type": "PAUSE_STOCK_PRODUCTION", "productId": "p17",
     "reason": "40 slobodnih komada, 2 poteza dostupnosti bez prodaje"},
    {"type": "SET_MARKET_ADJUSTMENT", "productId": "p17", "from": -0.02, "to": -0.04,
     "reason": "Višak zalihe; konkurencija neutralna"},
    {"type": "START_LINE_INVESTMENT", "category": "tanks", "addUnitsPerTurn": 4, "cost": 56000,
     "readyTurn": 17, "reason": "p09 rasprodat 3 poteza; povrat 8 poteza (cilj 10)"}
  ]
}
```

### 9.7. Validator i sigurnost

- **Validator provjerava** novac i rezerve, kapacitet i rezervacije, limite cijene i pomaka, limite rasta i razvoja, kompetencije, UN pravila, GM politike i raspone, potpisane obaveze i verziju stanja.
- **Odbijen prijedlog** se evidentira sa razlogom. Za učenje nije tržišni neuspjeh, a zastarjeli prijedlog se ponovo procjenjuje.
- **Ograničenja moći agenta:** agent ne izvršava SQL, ne mijenja tuđu kompaniju, ne potpisuje u ime države i ne mijenja potpisani ugovor bez aneksa. Najviše jedan novi kapitalni ili razvojni projekat po firmi u potezu.
- **Isti ulaz daje isti rezultat:** svih sedam agenata dobija isti presjek i izvršava se stabilnim redoslijedom, pa redoslijed ne daje prednost. Isti snimak, politika i seed daju iste odluke.
- **Idempotentnost:** isti `decisionId` se nikad ne izvršava dvaput.

### 9.8. Opcioni LLM savjetnik (kasnija faza)

LLM nije potreban da bi mehanika bila realna, a donosi trošak i nepredvidivost. Ako se kasnije doda, radi po sljedećim pravilima:

- Na godišnjoj reviziji predlaže **stratešku ideju i tekstualno obrazloženje** u strukturisanom JSON formatu, na primjer „razmotri ulazak u PVO“.
- Poziva se prije DB transakcije, sa vremenskim limitom. Isti validator i determinističko pravilo odlučuju da li je prijedlog dozvoljen i koristan.
- Nedostupnost LLM-a ne zaustavlja kompaniju; primjenjuje se deterministička politika.
- Prijedlog se čuva kao „savjet“ uz odluku, radi ponovljivosti.
- Nikad ne vrši finansijske upise.

---

## 10. Kako agent uči

Učenje ima tri nivoa. Svaki nivo koristi samo **završene događaje**, čuva se po agentu i verziji politike i pamti posljednji obrađeni događaj, pa se ne može dvaput naučiti ista stvar.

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

**G. Tenderi.** Procjena vjerovatnoće pobjede čuva se u pet grupa relativne cijene. Koristi pobjede, poraze i javno objavljen nivo pobjedničke cijene.

**H. Reakcije konkurenata.** Agent procjenjuje koliko često konkurent prati sniženje u roku od dva poteza. Ako to radi često, sniženje ne donosi udio, pa agent prestaje da ga koristi kao alat.

### 10.2. Nivo 2: eksperimenti politike („promijeni, provjeri, zadrži ili vrati“)

Ovim nivoom agent mijenja **sopstvene poslovne parametre** i provjerava da li je promjena bila dobra.

1. **Izbor:** na godišnjoj reviziji bira se najviše jedan parametar koji se uči, nije u pauzi za ponovni pokušaj (cooldown) i nije zaključan. Prednost ima parametar čiji je vezani KPI najslabiji prema cilju, a kod jednakosti odlučuje fiksni redoslijed.
2. **Smjer i korak:** smjer se određuje iz procjena (npr. visok trošak držanja upućuje na manju zalihu), a korak je iz tabele 9.4.
3. **Hipoteza:** agent unaprijed zapiše šta očekuje, na primjer „trošak držanja po prodatom komadu −15%, najviše jedan potez bez zalihe“.
4. **Trajanje:** četiri poteza. Za to vrijeme se ne eksperimentiše drugim parametrom, a nivo 1 radi normalno.
5. **Ocjena:** primarni pokazatelj parametra, normalizovan po prodaji, poredi se sa (a) prethodna četiri poteza i (b) prognozom bez promjene. **Promjena se zadržava** ako je poboljšanje ≥5% u oba poređenja, ukupni skor ciljeva nije pao više od 3% i isporuke na vrijeme su ≥90%.
6. **Inače** se vraća prethodna vrijednost, a za taj smjer važi pauza od osam poteza.
7. **Smetnje:** ako u periodu postoji GM intervencija u toj firmi, početak ili kraj rata učesnika sa ≥30% prodaje firme ili novi konkurentski proizvod u istoj kategoriji, rezultat je „nepouzdan“. Vrijednost se vraća, a eksperiment se kasnije ponavlja.

**Primjer, promjena vraćena:** C04 prodaje ≈12 komada po potezu, uz maržu od 3.000 po komadu i skladište od 35.

- Probna promjena ciljne zalihe je 1,5 → 1,25 poteza. Prosječna zaliha pada sa 18 na 15 komada, a trošak držanja po prodatom komadu sa 52,5 na 43,75 (−17%).
- Ušteda je samo 420 godišnje. U jednom od četiri poteza zaliha je nestala, a procijenjena propuštena prodaja je 2 komada, odnosno 6.000 marže.
- Skor pada, pa agent vraća 1,5 i zapisuje: „Za ovu tražnju zaliha je jeftinija od propuštene prodaje.“

**Primjer, promjena zadržana:** preferirani avans 30% → 35%. Prihvatanje paketa ostaje unutar greške procjene, a slobodan novac raste, pa agent zadržava 35%.

### 10.3. Nivo 3: kalibracija sopstvenih procjena

Za tipove odluka ulaganje, nasljednik, ulazak u kategoriju, rok ugovora i proaktivna ponuda agent upisuje očekivanje pri odluci. Nakon horizonta upisuje stvarni ishod: prodatu količinu i maržu.

`korekcija_optimizma_tipa = (1 − 0,25) × stara + 0,25 × (stvarno / očekivano)`, ograničeno na 0,6–1,1.

Primjer: tri ulaganja ostvarila su 80%, 70% i 75% prognozirane prodaje. Korekcija pada 1,0 → 0,95 → 0,89 → 0,85, pa buduće prognoze za ulaganja množi sa 0,85. Agent koji je bio preoptimističan postaje oprezniji; onaj koji je potcjenjivao tržište postaje hrabriji, najviše do 1,1.

### 10.4. GM korekcija i učenje zajedno

- **„Koriguj vrijednost“:** nova vrijednost odmah postaje polazna tačka tog agenta. Memorija se ne briše, a ostalih šest agenata se ne mijenja. Učenje nastavlja tek sa **novim** završenim ishodima, pa ista stara istorija ne poništava korekciju u istom zahtjevu.
- **„Postavi raspon“:** trajno ograničenje unutar globalnog raspona. Raspon širine 0 zaključava parametar i isključuje ga iz eksperimenata.
- **Ciljevi i politike:** mijenja ih samo GM; agent ih poštuje od narednog odlučivanja.
- **Upis izmjene:** `simulationId`, `companyId`, parametar i opseg, stara i nova vrijednost, izvor (GM / učenje / eksperiment), razlog, verzija i posljednji obrađeni događaj.
- **Istovremena izmjena:** ako agent i GM istovremeno mijenjaju vrijednost, provjerava se verzija. Zastarjeli prijedlog agenta se ponovo procjenjuje i ne prepisuje GM izmjenu.
- **Bez retroaktivnosti:** nove vrijednosti ne mijenjaju potpisane ugovore, ranije prognoze ni istorijske rezultate.

**Primjer:** GM agentu C03 postavi ciljnu zalihu sa 1,5 na 1. Ako C03 poslije novih prodaja ponovo vidi trajnu nestašicu, na reviziji može predložiti eksperiment 1 → 1,25 uz prikazan razlog. To je očekivano ponašanje; GM korekcija nije ignorisana. Ako GM želi trajno ograničenje, postavlja raspon, npr. 0,5–1,0.

### 10.5. Zašto se agenti međusobno razlikuju

- Različiti privatni podaci: sopstveni pregovori, kupci, tenderi i ishodi proizvoda.
- Različite putanje: portfolio, kategorije i tehnologija, uz ishode neizvjesnosti razvoja po seed-u firme.
- Eksperimenti se razvijaju različito jer im je polazno stanje različito.
- Opciono različiti ciljevi.

**Nema usrednjavanja ni dijeljenja naučenih parametara među kompanijama.** Javni podaci su isti za sve, ali svaki agent uči sopstvenom brzinom i sa sopstvenim privatnim podacima.

Očekivani, neizmišljeni rezultat poslije nekoliko godina igre: jedna firma postaje jeftin serijski dobavljač, druga skup tehnološki lider, a treća pouzdan partner za ugovore sa malim avansom. To su razlike koje GM na početku nije morao zadati.

### 10.6. Zaštite učenja

- Pregled ekrana ne trenira agenta, a retry poteza ne ponavlja učenje.
- Jedan pregovor daje jedan uzorak; deset klikova nije deset kupaca.
- GM intervencije (novac, zaliha, pravila) su označene i isključene iz ocjene uspjeha.
- Tehnički odbijena odluka nije tržišni neuspjeh.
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
│ [Ponude 24] [Pregovori i tenderi 3 !] [Ugovori i obaveze 5] [Pregled tržišta] │
│ [Arhiva]                                                                      │
├──────────────────────────────────────────────────────────────────────────────┤
│ Pretraga [__________] Kategorija [Sve ▼] Kompanija [Sve ▼]                    │
│ Dostupnost (•Sve ○Na stanju ○Po narudžbini)   Sortiraj [Moć/cijena ▼]         │
│                                                                              │
│ Proizvod                 Firma      ATK/DEF/HELTH  Moć   Cijena          Stanje│
│ Atlas Bastion-01 Mk2 NOVO Atlas ●   95/110/120     73,0  26.700          8 kom │
│                                                          → 25.098 −6% višak    │
│                                     Prvi rok proizvodnje: 2 poteza · Pouzdanost 96%│
│                                     [Kupi sa stanja] [Pregovaraj] [☐ Uporedi]  │
│ Vektor Ris-02 Mk1        Vektor ●   30/38/40       24,1  8.820 (0%)      0 kom │
│                                     Samo po narudžbini · prvi rok 1 potez      │
│                                     [Pregovaraj] [☐ Uporedi]                   │
└──────────────────────────────────────────────────────────────────────────────┘
```

**Traka „Kupuješ za“ (kontekst kupca):**

- Izbor države je obavezan za kupovinu, a opcionalan za pregledanje.
- Prikazuje budžet, obaveze po potezima i UN ograničenja.
- Ponude koje država ne smije kupiti su posivljene, uz razlog.
- Izbor se pamti u URL-u i, kao pogodnost, lokalno.

**Kartice:**

| Kartica | Sadržaj |
|---|---|
| **Ponude** | Tabela ili kartice po kategoriji. Za svaku ponudu: faza (NOVO / RASPRODAJA), firma sa linkom na njenu karticu, statistike, borbena moć, osnovica, trenutna cijena i razlog korekcije, moć po cijeni, slobodno na stanju, prvi rok proizvodnje, pouzdanost firme. Akcije: *Kupi sa stanja*, *Pregovaraj*, *Uporedi* (do tri ponude u bočnom panelu, sa kumulativnim kalendarom isporuka). |
| **Pregovori i tenderi** | Tri sekcije. *Moji pregovori*: država, firma, krug, status, istek. *Tenderi*: otvoreni i zatvoreni, sa dugmetom „Novi tender“. *Ponude kompanija*: sanduče proaktivnih ponuda. Detalj pregovora ima kolone **Traženo / Ponuđeno / Zašto**, kalendar isporuka i plaćanja po potezu i akcije Prihvati · Izmijeni i pošalji · Odustani. Tender ima uporednu tabelu ponuda i akciju „Dodijeli“. |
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
│ Fokus: širi kapacitet tenkova; oklopna vozila drži kao izvor novca            │
│ [Pregled][Proizvodi][Proizvodnja][Ugovori][Finansije][Razvoj][Agent]          │
├──────────────────────────────────────────────────────────────────────────────┤
│ Slobodno 188 hilj. │ Prihod 4p 1,10 mil │ Op. marža 21% │ Red 3,2 poteza      │
│ Iskorišćenost 88%  │ Na vrijeme 100%    │ Udio: tenkovi 34%, oklopna 18%      │
│                                                                              │
│ Posljednje odluke                                                            │
│  P14 ▲ Proširenje tenkova +4/potez (56.000, spremno P17) — 3 poteza rasprodato│
│  P14 ▼ Bastion-01 Mk1: −2 → −4% — 2 poteza bez prodaje, 40 kom               │
│  P13 ✎ Eksperiment: preferirani avans 30 → 35% (ocjena P17)                   │
│ Upozorenja                                                                   │
│  Država B kasni sa ratom — ugovor #12 pauziran                               │
│ Uskoro                                                                       │
│  P15 isporuka 6 kom (ugovor #9) · P16 završetak razvoja Bastion-02 Mk1        │
└──────────────────────────────────────────────────────────────────────────────┘
```

**Kartica „Industrija“:**

- Tabela sa sedam redova: status, prihod, operativna marža, slobodan novac, kredit, udio po kategoriji, T po kategoriji (toplotna mapa), pouzdanost i fokus.
- Grafikoni udjela i prihoda kroz vrijeme.
- Klik na red otvara karticu te kompanije.

**Dijelovi kartice kompanije:**

| Dio | Sadržaj |
|---|---|
| **Pregled** | KPI pločice, fokus firme u jednoj rečenici (izveden iz ciljeva i posljednjih strateških odluka), posljednjih 10 odluka, upozorenja i predstojeći događaji |
| **Proizvodi** | Portfolio: faza, oznaka (zvijezda / stub / upitnik / slab), L i pozicija, cijena sa razlogom, slobodno i rezervisano, godišnji plan, prodaja za 4 poteza, marža, SNI, statusi proizvodnje i prodaje. Bočni panel proizvoda: istorija cijene i prodaje, vremenska linija životnog ciklusa, nasljednik. |
| **Proizvodnja** | Linije (kategorija, kapacitet, stanje, zauzetost), **raspored za 8 poteza** (mreža po liniji i potezu: ugovori, zaliha, priprema, slobodno), nalozi, investicije sa uhodavanjem |
| **Ugovori** | Pregovori, tenderske ponude, proaktivne ponude i ugovori ove firme. **Kupci:** klasa, `p_plaćanja`, pokrivenost, istorija i postojeći korisnik. Taj pogled vidi samo GM, kao privatne podatke firme. |
| **Finansije** | Račun, slobodan novac, rezervacije, kredit (limit i povučeno), tok novca po potezu (prilivi i odlivi po vrsti), ledger sa filterom, isplate vlasnicima |
| **Razvoj** | T po kategoriji sa trendom, projekti (napredak, ishod neizvjesnosti), najave, matrica kategorija (privlačnost × sposobnost), SNI po proizvodu |
| **Agent** | Pet sekcija: **Ciljevi** (težine sa zbirom 100%), **Politike** (rasponi), **Parametri** (trenutna i početna vrijednost, raspon, izvor, posljednja promjena, razlog), **Učenje** (tekući i završeni eksperimenti sa presudom, kalibracija, prognoza prema stvarnom, naučene preferencije kupaca), **Dnevnik odluka** (filter po tipu, proizvodu i ishodu validacije; red se širi i pokazuje pokazatelje, alternative i razlog) |
| **Uredi** (GM) | Identitet (naziv); stanje (novac ±, korekcija zalihe, kapacitet linije); proizvodi („Dodaj proizvod“ po REQ-016, uz obaveznu dodjelu liniji i početno stanje; arhiviranje); istorija intervencija |

**Pravila uređivanja:**

- Svaka forma jasno kaže mijenja li **trenutno stanje** (važi odmah) ili **trajno pravilo** (važi od narednog odlučivanja).
- Prije čuvanja forma prikazuje **uticaj** na ponude, kapacitet i otvorene ugovore. Izmjena koja ruši garantovani rok traži eksplicitno razrješenje aneksom.
- Konflikt verzija daje poruku „Agent je u međuvremenu promijenio vrijednost“ i novu vrijednost, bez tihog prepisivanja.
- Interni koeficijenti formule cijene (120/90/45) se ne prikazuju.

### 11.4. Kupovina sa stranice vojske

Modal na stranici vojske ([ArmyWeaponMarketPicker.jsx](../../frontend/src/components/ArmyWeaponMarketPicker.jsx)) ostaje brz put do kupovine, ali prikazuje **ponude**: firmu, cijenu sa korekcijom, slobodno stanje i prvi rok proizvodnje.

- Količina do slobodnog stanja: *Kupi sa stanja*.
- Veća količina: poruka „Na stanju 8. Za preostalih 12 pokreni pregovore“ i dugme koje otvara Market → Pregovori sa popunjenim podacima (država, vojska, grupa, proizvod, količina).
- Oba ulaza koriste **isti backend servis** nabavke. Stari endpoint ne ostaje kao prečica za beskonačnu kupovinu.

U pregledu vojske naručena oprema se prikazuje odvojeno od predate („Naručeno: 12, sljedeća isporuka P15“) i ne ulazi u borbene poene.

### 11.5. Frontend fajlovi

Svaki fajl ima manje od 200 linija. Postojeći obrasci (tabele, modali, `EconomyTabs`, `PageHero`, CSS varijable) se ponovo koriste.

| Grupa | Fajlovi |
|---|---|
| Stranice | `SimulationMarketPage.jsx` (refaktor: samo kartice i kontekst), `SimulationCompaniesPage.jsx` |
| Market | `MarketBuyerContextBar`, `MarketOffersTab`, `MarketOfferRow`, `MarketOfferCompareDrawer`, `MarketStockPurchaseModal`, `MarketDealsTab`, `NegotiationDetailPanel`, `NegotiationTermsComparison`, `DeliveryPaymentCalendar`, `TenderCreateModal`, `TenderBidsTable`, `CompanyProposalInbox`, `MarketContractsTab`, `ContractTimeline`, `ObligationsCalendar`, `MarketOverviewTab`, `DeliveryRegisterTable`, `MarketArchiveTab` |
| Kompanije | `CompanyTabsBar`, `IndustryOverviewTab`, `CompanyHeader`, `CompanyOverviewTab`, `CompanyKpiTiles`, `CompanyDecisionFeed`, `CompanyProductsTab`, `CompanyProductDrawer`, `CompanyProductionTab`, `ProductionScheduleGrid`, `CompanyContractsTab`, `CompanyBuyersTable`, `CompanyFinanceTab`, `CompanyCashFlowChart`, `CompanyDevelopmentTab`, `CategoryStrategyMatrix` |
| Agent | `CompanyAgentTab`, `AgentGoalsEditor`, `AgentPolicyRangesEditor`, `AgentParametersTable`, `AgentParameterEditModal`, `AgentLearningPanel`, `AgentDecisionLog` |
| Uređivanje | `CompanyEditTab`, `CompanyStateEditForm`, `CompanyProductCreateModal` (nasljednik današnjeg `MarketWeaponModal`), `CompanyImpactPreview` |
| Hookovi | `useMarketOffers`, `useBuyerContext`, `useNegotiation`, `useTender`, `useContracts`, `useCompanies`, `useCompanyDetail`, `useCompanyAgent` |
| API i utils | `simulationProcurementApi.js`, `simulationCompaniesApi.js`, `procurementUi*.js`, `companyUi*.js`, `agentParameterUi.js` |
| Stilovi | `simulation-market-*.css`, `simulation-companies-*.css` |
| Uklanja se | `SimulationMarketBotPanel.jsx`, `useSimulationMarketBot`, `SimulationMarketTable.jsx` i `SimulationMarketWithdrawnTable.jsx` (zamjenjuju ih nove tabele), `MarketWeaponModal.jsx` (prelazi u `CompanyProductCreateModal`) |
---

## 12. Arhitektura i podaci

### 12.1. Backend moduli

Čiste politike (bez SQL-a i HTTP-a) idu u novi domenski folder `backend/src/companies/`, po uzoru na postojeći `backend/src/combat/`. Repozitorijumi, servisi i kontroleri prate postojeće imenovanje `simulation*`. Transakciju otvara samo vršni servis; podservisi ne otvaraju ugniježđeni `BEGIN`. Svaki fajl ima manje od 200 linija.

| Sloj | Moduli | Odgovornost |
|---|---|---|
| Politike: proizvod | `technologyPolicy`, `productDesignPolicy`, `productCostPolicy`, `productNameRegistry` | T, L, miks, B i W, troškovi i kriva učenja, neizvjesnost razvoja, nazivi |
| Politike: proizvodnja | `productionPlanPolicy`, `productionSchedulePolicy`, `capacityPolicy`, `lineStatePolicy` | Godišnji plan, dopuna, raspored linija, širenje i smanjenje, stanja linija |
| Politike: tržište | `marketPricePolicy`, `contractPricingPolicy`, `demandForecastPolicy`, `marketSignalsPolicy`, `competitorResponsePolicy` | Korekcije cijene, prognoze, signali, reakcije |
| Politike: strategija | `lifecyclePolicy`, `successorPolicy`, `portfolioPolicy`, `categoryStrategyPolicy`, `inventoryRecoveryPolicy` | Faze, SNI i tip nasljednika, portfolio, ulazak i izlazak, oporavak novca iz zalihe |
| Politike: poslovi | `buyerRiskPolicy`, `dealEvaluationPolicy`, `negotiationStrategyPolicy`, `tenderBidPolicy`, `proactiveOfferPolicy` | Klase kupaca, EV, paketi i ustupci, tenderi, ponude |
| Politike: finansije | `companyFinancePolicy`, `creditLinePolicy`, `payoutPolicy`, `distressPolicy` | Slobodan novac, kredit, isplata, krizni režim |
| Politike: agent | `agentGoals`, `agentActionCatalog`, `agentCandidateGenerator`, `agentActionValidator` | Skor ciljeva, akcije, kandidati, provjera |
| Politike: učenje | `estimateLearning`, `preferenceLearning`, `policyExperimentPolicy`, `calibrationPolicy` | Tri nivoa učenja (10) |
| Servisi | `simulationCompanySeedService`, `simulationCompanyAgentService` (orkestrator), `simulationProcurementService` (kupovina sa stanja, pregovori, potpis), `simulationTenderService`, `simulationContractService`, `simulationProcurementTurnService`, `simulationCompanyEditService`, `simulationMarketPolicyService` | Tokovi i transakcije |
| Repozitorijumi | `simulationCompanyRepository`, `…ProductRepository`, `…LineRepository`, `…InventoryRepository`, `…LedgerRepository`, `…AgentStateRepository`, `…AgentMemoryRepository`, `simulationProcurementNegotiationRepository`, `…ContractRepository`, `…TenderRepository`, `simulationMarketSnapshotRepository`, `simulationMarketRegisterRepository` | SQL po odgovornosti |
| HTTP | `simulationCompanyController`, `simulationProcurementController`, rute u novom `companyRoutes.js` i `procurementRoutes.js` | Tanki kontroleri |

**Integracija sa postojećim kodom:**

- `simulationTurnRepository`: dodaje se jedan poziv `simulationProcurementTurnService` u postojeću transakciju poteza (8).
- `simulationArmyStructureWeaponPurchaseRepository`: provjere budžeta, UN pravila i raspodjele prelaze u zajednički servis predaje, koji koriste i kupovina sa stanja i ugovorne isporuke.
- `weaponPricingPolicy`: ostaje izvor osnovice B. Ugovorna cijena je zaseban iznos i SQL trigeri je ne prepisuju.
- `unPurchasePolicyModel`: koristi se na potpisu i predaji, a u procjeni tržišta samo se čita.
- Moduli `simulationMarketBot*`: uklanjaju se nakon migracije (12.4).

### 12.2. Entiteti

Svaki zapis pripada jednoj simulaciji. Politike i GM izmjene su verzionisane.

| Grupa | Tabele (prijedlog) |
|---|---|
| Globalno | `simulation_market_policy` (limiti, veličina industrije, neizvjesnost, penali, kredit; verzija) |
| Kompanija i agent | `simulation_companies` (jedinstven par `simulation_id` + `profile_id`), `…_company_goals`, `…_company_policies` (rasponi), `…_company_agent_parameters`, `…_company_agent_parameter_changes`, `…_company_agent_state`, `…_company_agent_decisions`, `…_company_agent_experiments`, `…_company_agent_calibration`, `…_company_estimates`, `…_company_experiences` (jedinstven izvorni događaj) |
| Tehnologija i proizvodi | `…_company_competencies`, `…_company_products`, `…_company_rnd_projects`, `product_name_catalog`, `product_name_assignments` |
| Proizvodnja | `…_company_lines`, `…_company_line_investments`, `…_company_production_orders`, `…_company_annual_plans` |
| Zalihe | `…_company_inventory_batches`, `…_company_inventory_writeoffs` |
| Tržište | `…_market_offers`, `…_market_price_history`, `…_market_snapshots`, `…_market_delivery_register`, `…_market_announcements` |
| Nabavka | `…_procurement_negotiations` i `…_negotiation_rounds`, `…_procurement_tenders` i `…_tender_bids`, `…_procurement_proposals`, `…_procurement_contracts`, `…_contract_batches`, `…_installments`, `…_payments` (uplate i refundacije), `…_deliveries` (veza sa vojnim stackom), `…_reservations`, `…_contract_annexes` |
| Finansije | `…_company_ledger`, `…_company_cash_reservations`, `…_company_credit` |
| Kupci | `…_company_buyer_ratings` |

AI upravljanje nema polje `is_enabled`. Ponovljena inicijalizacija ne pravi osmu kompaniju.

### 12.3. API

| Metod i putanja | Svrha |
|---|---|
| `GET /simulations/:id/companies` | Industrija: sedam kompanija sa KPI |
| `GET /simulations/:id/companies/:companyId?section=` | Dio kartice kompanije |
| `PATCH /simulations/:id/companies/:companyId` | GM uređivanje stanja i identiteta (verzija, pregled uticaja) |
| `PUT /simulations/:id/companies/:companyId/agent/goals` · `/policies` · `/parameters/:key` | Ciljevi, rasponi, korekcija parametra |
| `GET /simulations/:id/companies/:companyId/decisions` | Dnevnik odluka, stranično |
| `POST /simulations/:id/companies/:companyId/products` | Ručno dodavanje proizvoda (REQ-016) |
| `GET /simulations/:id/market/offers?stateId=` | Ponude u kontekstu kupca |
| `POST /simulations/:id/market/offers/:offerId/purchase` | Kupovina sa stanja (ključ idempotentnosti) |
| `POST /simulations/:id/negotiations` · `/:nid/counter` · `/:nid/sign` | Pregovori i potpis tačne verzije ponude |
| `POST /simulations/:id/tenders` · `/:tid/award` · `/:tid/cancel` | Tender |
| `GET /simulations/:id/proposals` · `POST /:pid/accept` · `/:pid/reject` | Proaktivne ponude |
| `GET /simulations/:id/contracts` · `POST /:cid/prepay` · `/:cid/annex` · `/:cid/cancel` | Ugovori |
| `GET /simulations/:id/market/overview` | Udjeli, registar, najave |
| `GET/PUT /simulations/:id/market/policy` | Globalna politika tržišta (GM) |

**Uklanja se:** toggle i refresh bota, kreiranje generičke market stavke i direktno povlačenje stavke.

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
| **0. Odluke** | Odgovori na 1.6; čovjek usklađuje HLR (15); zaključava se početna balansna politika | Postoji potvrđen HLR i verzija politike |
| **1. Temelj** | Globalna politika; sedam kompanija sa seed-om i veličinom industrije; linije, proizvodi (T, dizajn, troškovi), serije, ledger; kupovina sa stanja sa marketa i iz vojske kroz jedan servis; registar naziva; agent sa fiksnim početnim pravilima, bez učenja | Dva kupca ne mogu dobiti istu zalihu; osvježavanje ne stvara robu; jednačine robe i novca važe |
| **2. Ugovori** | Pregovori sa procjenom posla i kontraponudama, tender, potpis, escrow, rate, proizvodni nalozi, isporuke, kašnjenja i penali, aneksi, otkaz | Primjeri 7.10 prolaze u cjelosti; svaki komad i iznos ima izvor |
| **3. Operativni agent** | Godišnji plan, dopuna i pauza, cjenovna politika, kapacitet (širenje, mirovanje, konzervacija, prodaja), kredit, krizni režim, isplata, obračun poteza sa sedam agenata | Scenariji iz Dodatka B daju propisane rezultate; nema prekoračenja limita |
| **4. Strateški agent** | Tehnologija i razvoj sa neizvjesnošću, životni ciklus, nasljednici, portfolio, kategorije, konkurencija i najave, tržišna inteligencija, kupci, proaktivne ponude | Primjer SNI iz 6.6 daje očekivan izbor; ulazak i izlazak iz kategorije rade u dugom scenariju |
| **5. Učenje** | Nivoi 1–3, GM editor ciljeva, politika i parametara, eksperimenti, kalibracija | Isti agent nakon ishoda ima drugačije procjene; isti ulaz daje isti izlaz; eksperiment se zadrži ili vrati po pravilu |
| **6. UI i završetak** | Kompletan refaktor marketa, meni Kompanije, modal vojske, uklanjanje bota, migracija, kalibracija | Cijeli GM tok radi bez starog bota; postojeće vojske i budžeti su očuvani |
| **7. Kasnije** | Okvirni sporazumi, opcije, tender sa više pobjednika, servis i modernizacija sopstvenih proizvoda, LLM savjetnik | — |

UI se razvija uz svaku fazu: faza 1 donosi osnovnu karticu Ponude i Industriju, faza 2 Pregovore i Ugovore, i tako redom. Faze 1–3 su upotrebljiv interni prototip, a „realno tržište“ iz ovog plana čine faze 1–6. AI ne pokreće build, aplikaciju ni migraciju; testove i kalibraciju pokreće čovjek.

---

## 14. Provjere i kalibracija

### 14.1. Obavezni testovi

**Roba i novac:**

- Dvije istovremene kupovine posljednjih komada i dva potpisa za posljednji termin.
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
- Tender: zatvorene ponude, jedan pobjednik, učenje iz dodjele.

**Kapacitet i finansije:**

- Rast najviše 25% kroz četiri poteza i kada je zbir više malih odluka.
- Mirovanje, konzervacija i prodaja linije imaju tačne troškove i prihod.
- Kredit se ne koristi za ulaganja ni isplate.
- Krizni režim ne dira escrow ni rezervisanu robu.
- Isplata vlasnicima samo iznad 1,5 × ciljne likvidnosti.

**Strategija:**

- T se ponaša kao S-kriva prema plafonu; statistike su uvijek unutar limita kategorije.
- Neizvjesnost razvoja je ponovljiva po seed-u.
- SNI i izbor tipa nasljednika; plansko trošenje stare zalihe; kanibalizacija.
- Ulazak u susjednu i nesusjednu kategoriju, žetva, izlazak, gubitak znanja.
- Širina portfolija i trošak podrške.

**Agent i učenje:**

- Sedam zasebnih stanja i identičan javni presjek; agent nema uvid u privatne ugovore konkurenata.
- Redoslijed izvršenja ne mijenja ishod; neispravan prijedlog se odbija.
- Cenzurisana tražnja; jedan pregovor daje jedan uzorak.
- Eksperiment se zadrži ili vrati po pravilu, a nepouzdan rezultat se ponavlja.
- Kalibracija ostaje ograničena na 0,6–1,1.
- GM korekcija mijenja samo jednog agenta; zaključan raspon isključuje eksperiment; konflikt verzija ne prepisuje GM izmjenu.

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
- **Učenje:** greška prognoze sa učenjem i bez njega, broj zadržanih i vraćenih eksperimenata.

**Ciljevi kalibracije:**

- standardna narudžbina bez reda isporučuje se za 1–3 poteza;
- operativna marža zdrave firme je 15–25%;
- nijedna kategorija ne ostaje trajno bez ijedne firme;
- nijedna firma nema trajni monopol bez tehnološke ili cjenovne prednosti;
- **učenje daje bolji skor od iste politike bez učenja**, bez kršenja obaveza.

---

## 15. Requirements i dijagrami prema AGENTS.md

**Relevantni HLR:** REQ-009 (cijena i starenje), REQ-013 (nabavka za vojsku), REQ-015 (Vojni market), REQ-016 (ručno kreiranje naoružanja), REQ-022 (AI bot marketa).

**Konflikti koje mora riješiti čovjek.** AI ne smije mijenjati sadržaj HLR; ovdje su samo dokumentovani:

| HLR | Konflikt | Predlog |
|---|---|---|
| REQ-022 | Traži uključivanje i isključivanje bota i urezanu bazu imena i verzija za katalog | Preformulisati u „sedam stalnih AI kompanija“, bez prekidača; baza naziva ostaje, ali za proizvode kompanija. Moguće i kao novi HLR, npr. REQ-033 „AI kompanije za naoružanje“. |
| REQ-015 (Finished) | „Kreiranje novog naoružanja na stranici marketa“; nema pregovora ni ugovora | Dodati kartice marketa, pregovore, tender i ugovore; kreiranje premjestiti u kompanije |
| REQ-016 | Unos „CENA“ | Cijena je izvedena iz statistika; proizvod se dodjeljuje kompaniji i liniji |

**Softverski zahtjevi koje treba uskladiti:**

- SW-017 i SW-018 (kupovina i raspodjela) postaju zajednički servis predaje.
- SW-032 i SW-033 (kontrola i stabilizacija bota) se ukidaju ili zamjenjuju.
- SW-034, SW-035, SW-094, SW-095 i SW-096 (istorijski katalog, epohe, rebalans) zamjenjuju tehnologija i razvoj kompanija.
- SW-092 zadržava osnovicu i modernizaciju iz statistika, ali ugovorna cijena postaje izričit izuzetak, a SQL trigeri ne smiju prepisivati ugovorne iznose.
- SW-152 (80%) određuje tvrdi pod cijene.
- Relevantni zahtjevi za starenje razdvajaju starost skladišne i vojne robe.

**Nacrt novih softverskih zahtjeva** (status Draft; konačni ID-evi se dodjeljuju pri implementaciji, nakon REQ-SW-155):

| Nacrt | `refines` | Sadržaj |
|---|---|---|
| Samostalne kompanije i veličina industrije | REQ-022 | Sedam kompanija, profili, skaliranje prema prihodu država, seed |
| Tehnologija i dizajn proizvoda | REQ-022 | T, L, pozicija, miks, neizvjesnost razvoja, gubitak znanja |
| Troškovi, linije i kapacitet | REQ-022 | Varijabilni trošak, kriva učenja, podrška, stanja linija, limiti rasta |
| Finansije kompanije | REQ-022 | Slobodan novac, kredit, isplata, krizni režim, GM intervencije |
| Fizičke zalihe i ponude | REQ-015 | Serije, rezervacije, starenje, razdvajanje proizvoda i robe |
| Kupovina sa stanja | REQ-013 | Jedan servis za market i vojsku, UN i budžet na granici |
| Pregovori i procjena posla | REQ-015 | EV, klase kupaca, paketi, ustupci, istek |
| Javni tender | REQ-015 | Zatvorene ponude, dodjela, javna objava |
| Ugovorna cijena i dinamika | REQ-015 | Korekcije i limiti, raspored serija |
| Ugovor, rate i isporuke | REQ-013 | Escrow, dospijeća, predaja tačno jednom |
| Kašnjenja, penali, aneksi, otkaz | REQ-013 | Statusi, penali, refundacije |
| Proizvodni plan i zalihe | REQ-022 | Godišnji plan, dopuna, pauza, statusi |
| Cjenovna politika | REQ-015 | Faktori, lansiranje, agresivnost, tvrdi pod |
| Životni ciklus i nasljednici | REQ-022 | Faze, SNI, tipovi projekta, prelazak |
| Portfolio i kategorije | REQ-022 | Oznake, širina, ulazak, žetva, izlazak |
| Konkurencija i tržišna inteligencija | REQ-022 | Javni presjek, reakcije, najave, signali |
| Kupci i proaktivne ponude | REQ-022 | Ocjena kupaca, uslovi, sanduče ponuda |
| Stalno AI upravljanje i orkestracija | REQ-022 | Ciklus, presjek, validator, determinizam, zamjena bota |
| Ciljevi, politike i parametri agenta | REQ-022 | Tri sloja, katalog parametara, GM izmjene |
| Učenje agenta | REQ-022 | Procjene, eksperimenti, kalibracija, zaštite |
| Fiksna baza naziva | REQ-022 | Registar i jedinstvena dodjela |
| Ručno dodavanje proizvoda | REQ-016 | Dodjela kompaniji i liniji, eksplicitno stanje |
| UI Vojni market | REQ-015 | Kartice, kontekst kupca, pregovori, ugovori, pregled |
| UI Kompanije | REQ-022 | Industrija, kartica po kompaniji, agent, uređivanje |
| Migracija i uklanjanje bota | REQ-022 | Sedam kompanija, mapiranje, bez paralelnog izvora |

**Dijagrami koje implementacija ažurira:**

- **Block:** domen `companies`, orkestrator, sedam agenata, validator, finansije, razvoj, učenje, nabavka (pregovori, tender, ugovori), uske granice prema budžetu, vojsci, UN-u i potezu; uklonjen stari bot.
- **Class:** kompanija, agent (ciljevi, politike, parametri, eksperiment, kalibracija), kompetencija, proizvod, projekat, linija, serija, nalog, ponuda, pregovor, tender, ugovor, serija ugovora, rata, uplata, isporuka, ledger, kredit, ocjena kupca, sa kardinalnostima.
- **Runtime:** potez sa sedam agenata; pregovor i potpis; tender; djelimična isporuka i neplaćena rata; penal i aneks; lansiranje nasljednika; ulazak u kategoriju; krizni režim; eksperiment politike; GM korekcija parametra; rollback.

**Ovaj zadatak** je revizija plana. YAML zahtjevi i PUML dijagrami nisu mijenjani, a aplikacija, build i migracija nisu pokretani. Po implementaciji relevantni SW i povezani HLR prelaze u **In Review**, README dobija uputstvo za novi market i kompanije, a provjerava se i potreba za izmjenom skripti u root folderu.

---

## Dodatak A. Balansne konstante

**Referentni proizvod kategorije** je sredina limita (L = 0,5). Trošak je 70% B_ref. Q je kvartalni varijabilni trošak standardnog modula, a investicija modula je 2Q.

| Kategorija | KF | B min | B_ref | B max | W_ref | Trošak ref. | Modul (kom/potez) | Q | Investicija modula | Mk 0,25Q | Varijanta 0,15Q | Porodica 0,60Q | Ulazak 1,0Q |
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
| Razvoj | ≤2 projekta; ≤1 ulazak u kategoriju u 8 poteza; ΔT ≤ 0,12 / 4 poteza |
| Finansije | ulaganje ≤60% slobodnog; kredit 50% neplaćenih ugovora + 25% zalihe, kamata 2%; isplata iznad 1,5 × ciljne likvidnosti |
| Ugovori | ponuda važi 1 potez; najviše 3 kruga; tolerancija neplaćanja 1 potez; penal 1% / potez, najviše 5% |
| Proaktivne ponude | 1 po paru firma–država u 4 poteza; najviše 3 otvorene po firmi |

## Dodatak B. Provjereni primjeri

Zajedničke pretpostavke:

- osnovica i neutralna cijena 10.000, varijabilni trošak 7.000;
- početni novac 300.000;
- linija od 16 komada po potezu sa investicijom 224.000, održavanjem 4.480 u radu, 1.120 u mirovanju i 448 u konzervaciji;
- skladište 35 po komadu;
- podrška proizvoda 1.120 u portfoliju, 224 samo za zalihu;
- starenje i isplata vlasnicima su isključeni da bi se izolovao proizvodno-finansijski tok.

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
- **Scenario 2:** rast je finansiran stvarnim kupovinama i ograničen vremenom. Revizija 1 je uz trošak od 60% ovdje davala 920.800. Novi rezultat je realniji, a isplata vlasnicima bi ga dodatno umanjila.
- **Scenario 3:** pokazuje da agent ne zna budućnost. Cilj učenja je skratiti i pojeftiniti takvu grešku, ne garantovati savršenu prognozu.

## Dodatak C. Fiksna baza naziva

- Registar je verzionisan i nalazi se u repozitorijumu. Agent bira slobodnu porodicu iz liste za kategoriju, a registar dodjeljuje broj porodice i generaciju. Naziv ne utiče na statistike, cijenu ni tražnju.
- Oznake kompanija su C01–C07. Radni nazivi: Atlas, Vektor, Meridian, Orion, Polaris, Titan, Zenith.

| Kategorija | Porodice |
|---|---|
| Tenkovi | Bastion, Bedem, Granit, Obzor, Bor |
| Oklopna vozila | Ris, Vidra, Jelen, Vuk, Soko |
| Artiljerija | Grom, Odjek, Plamen, Oluja, Vihor |
| Avioni | Orao, Jastreb, Kondor, Feniks, Meteor |
| Helikopteri | Zmaj, Stršljen, Osa, Vilin, Roj |
| PVO | Štit, Stražar, Kupola, Prsten, Horizont |

**Format naziva:**

- Mk generacija: **Atlas Bastion-01 Mk1 → Mk2**.
- Nova porodica: novi korijen, ili isti korijen sa sljedećim brojem kada su korijeni iscrpljeni (Bastion-02).
- Ekonomična varijanta: sufiks **E** (Bastion-01 Mk2E).
- Specijalizovana varijanta: sufiks **S**.

**Jedinstvenost:** ključ je `(simulation_id, company_id, category, family_number, generation, variant)`. Naziv se rezerviše pri prihvaćenom projektu. Otkazan projekat ostaje u istoriji i broj se ne reciklira. Dva istovremena zahtjeva ne mogu dobiti isti identitet. Izmjena registra utiče samo na buduće izbore.
