# Analiza UI/UX: gdje izgled zaostaje i šta vrijedi refaktorisati

Datum: 2026-11-21. Izvor: pregled koda `frontend/src` (komponente, stilovi, stranice); aplikacija nije pokretana.
Igra je samo za PC (provjere uskog ekrana otpadaju).

## 1. Stanje ukratko

Nova ljuska igre (glavni meni, HUD, Središte, mapa, nova igra, ratni hub, UI kit `components/ui`) je urađena.
Ispod nje je ostalo mnogo ekrana iz starog izgleda. Ti ekrani rade, ali izgledaju kao druga aplikacija.

| Mjera | Vrijednost |
|---|---|
| JSX fajlova ukupno | 547 |
| Fajlovi koji koriste UI kit (`GamePanel`, `GameButton`, …) | 215 |
| Fajlovi sa starim klasama (`panel-card`, `panel-grid`, `muted-text`, `button ghost`) | 77 |
| Upotreba **starih** CSS tokena (`--text-*`, `--bg-*`, `--border`, …) | **1095** |
| Upotreba **novih** tokena (`--ui-*`) | 1638 |
| Ručno pisane `<table>` / `DataTable` iz kita | **44** / 7 |
| `style={{…}}` u JSX-u | 118 (najviše: state 20, education 17, bitke 12) |
| Različitih tekstova „Učitavanje…“ bez zajedničke komponente | 57 |

Najveći problem nisu pojedinačna dugmad, nego **dva vizuelna jezika** koja se smjenjuju između ekrana. Stari ekrani
koriste stare tokene, pa ih tema (npr. roze) i tamni ton nove ljuske ne prate potpuno. Tabele, učitavanje i prazna
stanja izgledaju različito od ekrana do ekrana.

## 2. Gdje je zaostatak najveći

Stari / kit = broj starih klasa naspram komponenti kita u JSX-u; tokeni = stari / novi u CSS-u te oblasti.

| Oblast | Stari / kit (JSX) | Najgori CSS (stari / novi tokeni) | Koliko je igrač vidi |
|---|---|---|---|
| **Moja država: ekonomija, budžet, vlada** | `state/` 43/49, `State*` 37/10, `government/` 14/19 | `government-directive` 89/14, `state-economy-tab` 75/0, `state-budget-pots` 61/2, `state-command` 35/2 | **svaki potez** (glavni ekran igrača) |
| **Vojska: stranica armije** | `Army*` 38/45, `army/` 28/29 | `simulation-army-purchase` 55/4, `army-page-node` 53/9, `army-page-weapons` 42/16 | često |
| **Bitka (detalj)** | `Battle*` 19/19, 4 ručne tabele, 12 inline stilova | (dijeli stare stilove bitke) | u ratu, svaki potez |
| UN radni prostor | `Un*` 51/23 u 49 fajlova | `simulation-un-*` mješovito | povremeno |
| Statistika | `statistics/` + `Statistics*` 26/3 | `simulation-state-stats` 18/4 | povremeno |
| Kompanije | `companies/` 116/19, 9 ručnih tabela | `simulation-companies` 32/3 | **samo GM** (u SP/MP skriveno) |
| Nabavka / market | `procurement/` 77/15, 9 ručnih tabela | `market-offer-cards` 27/28 | task 22 odbijen |

## 3. Šta vrijedi raditi, a šta ne

**Vrijedi (velika korist):**
1. **Zajednički temelj**: tokeni, tabele, učitavanje i prazna stanja. Mehanički posao koji odjednom ujednačava sve
   ekrane i otvara teme. Bez toga svaki kasniji refaktor ponovo vuče stare tokene.
2. **Moja država kao cjelina** (okvir, Pregled, Ekonomija, Vlada, ostale sekcije). Igrač je tu svaki potez, a to je
   najstariji dio izgleda (`state-economy-tab` nema nijedan novi token); ciljni dizajn je u poglavlju 4.
3. **Stranica armije.** Druga najčešća igračka stranica; organizaciona šema i oružje su u starom stilu i puni
   inline stilova i modala različitog izgleda.
4. **Detalj bitke kao „ratna soba“.** Ratni hub (task 15) je nov, ali klik na bitku vodi na stari ekran sa ručnim
   tabelama; to je jezgro igre u ratu.

**Ne sada:**
- **Kompanije**: najveći dug (116 starih klasa), ali ih vidi samo GM; korist za igrača je mala.
- **Nabavka / vojni market**: task 22 je odbijen; dira se samo kroz zajednički temelj (tokeni, tabele).
- **UN i statistika**: sljedeći kandidati poslije taskova 31–38; UN je velik (49 fajlova), a koristi se povremeno.

**Otvorena odluka (nije priča):** cijeli tekst igre je bez dijakritika („Drzava“, „Ucitavanje“), dok su dokumenti
sa dijakriticima. Prelazak na „Država“, „Učitavanje“ bi bio vidljiv dobitak u kvalitetu, ali dira stotine tekstova i
testova. Radi se samo ako odlučiš da je to cilj.

## 4. Moja država — ciljni dizajn

„Moja država“ je ekran na kojem igrač provodi najviše vremena, pa je on težište ovog kruga. Ovaj dio je opis
cilja; taskovi 32–36 ga grade korak po korak.

### 4.1 Šta danas ne valja

| Problem | Gdje | Posljedica za igrača |
|---|---|---|
| 10–11 horizontalnih tabova istog značaja (Pregled, Gradovi, Stanovništvo, Fabrike, Vojska, Ekonomija, Vlada, Odnosi, Obrazovanje, Upravljanje, Ustanak) | `SimulationStatePage.buildTabs` | ne zna se šta je važno; igrač kliče redom |
| „Čeka me“ (traka iznad tabova) i „Šta traži pažnju“ (na Pregledu) su dvije odvojene liste | `PlayerStateBar`, `StateAlertsPanel` | iste vrste posla na dva mjesta |
| Najvažnija ekonomska informacija — **budžet poslije obračuna** — vidi se tek u tabu Ekonomija | `StateBudgetStrip` | igrač ne zna da ide u minus dok ne otvori tab |
| Ekonomija ima još 7–8 pod-pogleda (Pregled, Budžeti, Prihodi, Rashodi, Krediti, Održavanje, UN, Doprinosi) kao drugi red dugmadi | `stateEconomyViewUi` | dvostruka navigacija, mnogo tabela |
| Brojke bez trenda: nema „▲/▼ u odnosu na prošli potez“ osim za stanovništvo | `StateVitals`, zaglavlje | ne vidi se da li odluke djeluju |
| Zaglavlje nosi linkove Države/Mapa/Statistika (duplikat HUD menija) i ikonice Uredi | `StateBanner` | šum |
| „Brze akcije“ vode van države (market, ratovi, UN) | `StateQuickActions` | duplikat menija |
| Stari stilovi: `state-economy-tab.css` 75 starih / 0 novih tokena, `state-budget-pots` 61/2, `state-command` 35/2, `government-directive` 89/14; 20 inline stilova | `styles/`, `components/state` | izgled druge aplikacije, tema ne radi |
| Učitavanje kao goli tekst u `panel-card` po tabu | Ekonomija, Vlada | ekran „skače“ |

### 4.2 Principi

1. **Prvo potez, pa izvještaj.** Vrh ekrana odgovara na „šta moram uraditi ovaj potez i hoću li imati para“.
   Izvještaji (knjige, tabele po godinama) su ispod ili jedan klik dublje.
2. **Svaka brojka ima trend.** Pokazatelj nosi razliku prema prošlom potezu (▲ zeleno / ▼ crveno) i malu liniju
   posljednjih ~12 poteza. Podaci već postoje: `GET /simulations/:id/statistics` vraća seriju po državi i potezu
   (budžet, prihod, rashod, stanovništvo, nezaposlenost, teritorija, vojnici, fabrike).
3. **Odluka stoji pored brojke koja je pokreće.** Nema „idi u drugi tab da uradiš“: lonac budžeta ima klizač
   tu gdje je prikazan, upozorenje ima dugme akcije, ministar ima „Zamijeni“ na svojoj kartici.
4. **Jedna gramatika svake sekcije:** `SectionHeader` → red pokazatelja (`StatTile`) → panel „Odluke“ →
   panel(i) „Izvještaj“. Isti razmak, iste kartice, iste tabele (`DataTable`).
5. **Manje sekcija, grupisano.** Sekcije su lijeva vertikalna navigacija u 4 grupe umjesto 11 tabova u redu.
6. **GM vidi sve, igrač vidi svoje.** GM alati (Uredi, grupno ulaganje bez ograničenja) ostaju samo uz
   `canUseGmTools`; igrački ekran nema nijedan GM element.

### 4.3 Raspored ekrana (PC, ≥1280 px)

```
┌──────────────────────────────────────────────────────────────────────────────────────────────┐
│ [amblem] NR SRBIJA            ★ Beograd · članica FNR Jugoslavija   [FNRJ | NR Srbija ▸]      │  zaglavlje
│ Riznica 12,4 M€ ▲0,8   Poslije obračuna 11,9 M€ ▼   Teritorija 88 361 km²   Gradovi 14 (1 ok.)│  (traka u boji)
├────────────────┬─────────────────────────────────────────────────────────────────────────────┤
│ KOMANDA        │  POTEZ 37 · mart 1963                                                       │
│ ● Pregled   3  │  ┌ Odluke i upozorenja (3) ─────────────────┐ ┌ Novac ovog obračuna ───────┐ │
│ DRŽAVA         │  │ ! Ponuda mira — Bugarska      [Otvori]    │ │ 12,4  + 2,1  − 2,6 = 11,9  │ │
│   Ekonomija  ! │  │ ! Budžet ne pokriva rate      [Budžeti]   │ │ ████████████░░ rashodi    │ │
│   Vlada      1 │  │ · Ministar finansija predlaže [Odluči]    │ │ [Raspodjela budžeta ▸]     │ │
│   Narod        │  └───────────────────────────────────────────┘ └────────────────────────────┘ │
│ TERITORIJA     │  ┌ Stanovnici ┐┌ Zaposlenost ┐┌ Indeks znanja ┐┌ Vojna moć ┐┌ BDP/st. ┐       │
│   Gradovi   14 │  │ 7,1 M ▲0,4%││ 81 % ▼1     ││ 612  #4/11    ││ 3 410 BP  ││ 4 120 € │       │
│   Fabrike   22 │  │ ╱╲╱──╱     ││ ──╲_╱──     ││ _╱──╱         ││ ──╱╱      ││ ╱──╱    │       │
│ SILA           │  └────────────┘└─────────────┘└───────────────┘└───────────┘└─────────┘       │
│   Vojska     2 │  ┌ Moja teritorija (mini mapa) ──────┐ ┌ Ratovi i odnosi ────────────────────┐ │
│   Odnosi       │  │  [read-only mapa države, gradovi, │ │ ⚔ Rat sa Bugarskom · runda 4 · front │ │
│                │  │   okupirano šrafirano]  [Mapa ▸]  │ │   ▲ 120 km² · pregovor u toku        │ │
│ (GM: Upravlj., │  └───────────────────────────────────┘ │ Saveznici: — · Najgori odnos: Grčka  │ │
│  Ustanak)      │                                         └──────────────────────────────────────┘ │
└────────────────┴─────────────────────────────────────────────────────────────────────────────┘
```

Sekcije (ključevi ostaju u `?tab=` zbog postojećih linkova):

| Grupa | Sekcija | Šta spaja | Bedž |
|---|---|---|---|
| Komanda | **Pregled** | stari Pregled + „Čeka me“ + „Šta traži pažnju“ | broj otvorenih odluka |
| Država | **Ekonomija** | stari tab Ekonomija (svih 8 pogleda svedeno na 4) | `!` kada budžet poslije obračuna < 0 |
| Država | **Vlada** | Vlada + odluke koje čekaju premijera | broj odluka |
| Država | **Narod** | Stanovništvo + Obrazovanje | `!` rizik odliva mozgova |
| Teritorija | **Gradovi** | Gradovi + (za igrača) promjena glavnog grada iz Upravljanja | broj, `!` okupirani |
| Teritorija | **Fabrike** | Fabrike + grupno ulaganje iz Upravljanja | broj, `!` fabrike u padu |
| Sila | **Vojska** | vojske države + budžeti vojski | broj vojski |
| Sila | **Odnosi** | odnosi i sporazumi | broj aktivnih sporazuma |
| (posebno) | **Ustanak** | samo kada je država u egzilu, istaknuto crveno na vrhu navigacije | `!` |
| GM | **Upravljanje** | Uredi, osvježi, grupne radnje bez ograničenja | — |

## 5. Taskovi (redom kojim se rade)

### 31. UX-1 Jedan vizuelni jezik: tokeni, tabele, učitavanje [B] — **GOTOVO** (REQ-SW-620 In Review)
**Kao** igrač **želim** da svaki ekran igre ima isti izgled tabela, poruka, učitavanja i boja,
**da** igra djeluje kao jedna cjelina, a izabrana tema važi svuda.
- **Tokeni:** mapa u `Docs/analysis/ui_token_replacement_map.md` (prema starim aliasima iz `base.css`:
  npr. `--text-primary` → `--ui-ink`, `--accent` → `--ui-green-deep`, `--border` → `--ui-forest`); primijenjena
  mehanički na CSS/JSX; aliasi uklonjeni.
- **Test:** `stylesConsolidation.test.js` zabranjuje stare tokene van `ui-tokens.css` / `ui-theme-pink.css`.
- **Kit:** `LoadingState` i `ErrorState`; stranice i paneli koriste `LoadingState` umjesto rasutih
  „Ucitavanje…“; `EmptyState` na praznim tabelama.
- **Tabele:** igrački ekrani (država, vojska, bitka, rat, mir, statistika) na `DataTable`; kompanije i nabavka
  zadržavaju tabele uz `--ui-*` tokene.
- **Gotovo kada:** 0 starih tokena van fajlova tokena; roze tema mijenja i stare ekrane; nijedna mehanika se
  ne mijenja. (Ispunjeno.)

### 32. Moja država: okvir ekrana — zaglavlje i navigacija sekcija [A] — **GOTOVO** (REQ-SW-621 In Review)
**Kao** igrač **želim** da na vrhu svoje države uvijek vidim riznicu, budžet poslije obračuna i sa kojom
državom radim, a sekcije pregledno grupisane sa strane, **da** se nikad ne izgubim i ne moram tražiti tab.
- **Zaglavlje** (`StateBanner` → nova `StateCommandHeader`): traka u boji države, amblem, ime, oznake
  (Konfederacija / članica X / U egzilu / vlasnik), glavni grad. Četiri pločice: **Riznica** (sa ▲▼ prema
  prošlom potezu), **Poslije obračuna** (iz `resolveSettlement`; crveno kada < 0), **Teritorija**, **Gradovi**
  (broj okupiranih). Linkovi Države/Mapa/Statistika se uklanjaju (ima ih HUD meni).
- **Prekidač mojih država** (danas u `PlayerStateBar`) prelazi u zaglavlje kao segmentirani izbor
  „FNRJ | NR Srbija“; panel preuzimanja republike ostaje u sekciji Pregled.
- **Lijeva navigacija sekcija** (nova `StateSectionRail`): grupe Komanda / Država / Teritorija / Sila, svaka
  stavka sa ikonom, bedžom broja i `!` upozorenja; aktivna stavka u boji države; tastatura: strelice gore/dolje,
  Enter, brojevi 1–8 kao prečice. `?tab=` ključevi ostaju; stari ključevi (`people`, `education`, `manage`) se
  preusmjeravaju na nove sekcije.
- **Zaglavlje i navigacija se ne pomjeraju** pri skrolu sadržaja (sticky), sadržaj sekcije skroluje.
- **Učitavanje sekcije:** `LoadingState` u obliku rasporeda sekcije (bez skakanja visine).
- **GM:** ista ljuska, plus sekcija Upravljanje i dugme Uredi u zaglavlju.
- **Gotovo kada:** sve sekcije dostupne iz navigacije; stari linkovi `?tab=` rade; zaglavlje pokazuje budžet
  poslije obračuna na svakoj sekciji; `state-command.css` i `simulation-state-page.css` samo sa `--ui-*`;
  test logike sekcija (grupe, bedževi, preusmjerenja) u `stateSectionsUi.test.js`.

### 33. Moja država: Pregled kao komandni pult poteza [A] — **GOTOVO** (REQ-SW-622 In Review)
**Kao** igrač **želim** da Pregled moje države bude spisak onoga što moram uraditi ovaj potez i stanje države u
trendu, **da** za pola minute znam gdje da reagujem.
- **Odluke i upozorenja** (jedna lista umjesto „Čeka me“ + „Šta traži pažnju“): spaja `OpenItemsList`
  (odluke, predlozi, ponude, ponude mira, ratovi) i `buildStateAlerts` (fabrike u padu, okupacija,
  nezaposlenost, odliv mozgova, budžet ne pokriva obaveze). Sortirano: hitno → pažnja → predlog; svaka
  stavka ima jednu akciju (otvara modal ili sekciju). Prazno: „Država je stabilna — nema otvorenih odluka.“
- **Novac ovog obračuna:** jednačina „Budžet + stiže − plaća = poslije“ kao traka sa vizuelnim odnosom
  prihod/rashod i dugmetom „Raspodjela budžeta“ (vodi na Ekonomija → Budžeti).
- **Pokazatelji sa trendom (5):** stanovnici, zaposlenost, indeks znanja (rang), vojna moć (BP), BDP po
  stanovniku; svaki sa ▲▼ prema prošlom potezu i malom linijom posljednjih 12 poteza iz
  `/statistics` (nova util funkcija `buildStateTrends(statistics, stateId)`). Klik otvara njegovu sekciju.
- **Moja teritorija:** mala mapa samo moje države (`MapReadOnlyPreview` uz isticanje), gradovi, okupirano
  šrafirano, dugme „Mapa ▸“ otvara glavnu mapu centriranu na državu (REQ-SW-616 „Moja država“).
- **Ratovi i odnosi:** aktivni ratovi moje države (runda, pomak fronta, pregovor u toku) iz ratnog huba,
  najbolji i najgori odnos, broj saveza.
- **Uklanja se:** „Brze akcije“ (duplikat menija), stari `StateEconomyPanel`, `StateCitiesSnapshot`,
  `StateEducationSummary` kao zasebne kartice (njihove brojke su u pokazateljima).
- **Preuzimanje republike** (REQ-SW-612) ostaje kao stavka u listi odluka kada je dostupno.
- **Gotovo kada:** Pregled staje na jedan ekran 1920×1080 bez skrola; nijedna stavka „Čeka me“ se ne gubi
  (test spajanja i redoslijeda u `stateCommandUi.test.js`); trendovi rade i za konfederaciju (zbir članica).

### 34. Moja država: Ekonomija — tok novca, budžeti, dugovi, obaveze [A] — **GOTOVO** (REQ-SW-623 In Review)
**Kao** igrač **želim** da u Ekonomiji odmah vidim odakle novac dolazi, gdje odlazi i kako ga raspoređujem,
**da** budžet vodim odlukama, a ne čitanjem tabela.
- **4 pogleda umjesto 8:**
  1. **Tok novca** (zamjenjuje Pregled + Prihodi + Rashodi): dvije horizontalne složene trake „Stiže“ i
     „Plaća se“ po kategoriji (boje iz `resolveIncomeColor` / `resolveExpenseColor`), ispod stubičasti grafik
     prihodi/rashodi po godinama (tekuća godina označena kao procjena), a knjiga prihoda/rashoda kao `DataTable`
     koja se otvara klikom na kategoriju ili godinu.
  2. **Budžeti:** lonci kao jedna traka raspodjele (100 %) sa klizačem po loncu, pokrivenost i minimum na svakom
     loncu, pregled „šta se mijenja“ prije čuvanja; lonac Vojska vodi na Vojska → budžeti vojski.
  3. **Dugovi i krediti:** naš dug i dugovanja drugih kao dvije kartice sa ratama i rokovima, `DataTable` rata,
     akcije (vrati ranije, zatraži kredit) pored kredita.
  4. **Obaveze:** održavanje vojske po kategoriji, UN taksa i uplate, (konfederacija) doprinosi i pravila
     republika (REQ-SW-611) — sve što se plaća automatski.
- **Upozorenje** „Budžet ne pokriva obaveze sljedećeg obračuna“ postaje banner sa iznosom manjka i dvije akcije
  („Raspodjela budžeta“, „Dugovi“).
- **Prenos budžeta** (konfederacija ↔ članice) i forma kredita na `GameModal`.
- **Grafici** prate pravila vizualizacije (jedna os, boje po kategoriji, tooltip na prelaz mišem, tabela kao
  alternativa).
- **Gotovo kada:** `state-economy-tab.css`, `state-budget-pots.css`, `state-econ*` samo `--ui-*`; nijedna
  ručna `<table>` u `components/state`; isti podaci kao danas (`/finances` se ne mijenja); stari `?view=`
  ključevi se preusmjeravaju na nova 4 pogleda.

### 35. Moja država: Vlada — premijer, ministri i odluke [B] — **GOTOVO** (REQ-SW-624 In Review)
**Kao** premijer **želim** da u Vladi vidim odluke koje čekaju mene, svoje ministre i njihove smjernice kao
pregledan kabinet, **da** brzo odlučim i znam ko mi vodi koji resor.
- **Odluke koje čekaju premijera** na vrhu kao kartice (ko predlaže, šta, posljedica, rok) sa „Prihvati /
  Odbij / Kontra“ na kartici (`PendingDecisionActions` u novom izgledu).
- **Kabinet:** premijer i ministri kao kartice istog stila kao sjedišta (portret/inicijali u boji resora,
  ime, stil, kompetencija kao traka, AI/igrač oznaka samo u GM), prazno mjesto isprekidano sa „Imenuj“.
- **Resor** (`MinistryDrawer`) kao bočni panel kita: trenutne smjernice (`government-directive`) kao lista
  „smjernica → stanje → izmijeni“, istorija odluka resora kao vremenska linija, izbor kandidata kao lista
  sa poređenjem.
- **Gotovo kada:** `government.css` i `government-directive.css` samo `--ui-*`; svi modali/paneli Vlade na kitu;
  odluke se mogu riješiti bez otvaranja drugog ekrana.

### 36. Moja država: Narod, Gradovi, Fabrike, Vojska i Odnosi u novom izgledu [B] — **GOTOVO** (REQ-SW-625 In Review)

- [x] Implementacija taska 36 završena; čeka ljudski pregled requirements.

**Kao** igrač **želim** da i ostale sekcije moje države imaju isti raspored (pokazatelji → odluke → izvještaj),
**da** cijela država izgleda i radi kao jedan ekran.
- **Narod** (Stanovništvo + Obrazovanje): pokazatelji (stanovnici, zaposlenost, BDP/st., indeks znanja),
  nacionalnosti kao prstenasti grafik sa legendom, univerziteti i rizik odliva mozgova sa akcijom „Otvori
  univerzitet“.
- **Gradovi:** pločice gradova (stanovnici, infrastruktura, fabrike, okupiran) sa sortiranjem i filterom;
  promjena glavnog grada kao akcija na pločici (danas u Upravljanju).
- **Fabrike:** `DataTable` sa nivoom, XP trakom i padom; grupno ulaganje (danas u Upravljanju) kao panel
  „Odluke“ iznad tabele sa cijenom unaprijed.
- **Vojska:** kartice vojski države (BP, vojnici, popuna, u bitci) sa linkom na stranicu armije; budžeti vojski
  kao traka raspodjele kao u Ekonomiji.
- **Odnosi:** `StateRelationsTab` na kitu: lista država sa odnosom kao trakom (−100…100), sporazumi kao
  oznake, akcije diplomatije pored države.
- **Gotovo kada:** `components/state` i `components/diplomacy` bez starih klasa; `state-city-tiles.css`,
  `simulation-state-stats.css`, `simulation-education-directory.css` samo `--ui-*`; sekcija Upravljanje
  postoji samo za GM.

Implementirano: zajednički pokazatelji, odluke i izvještaji; pločice gradova su podrazumijevane,
`?view=table` zadržava tabelu. Grupna ulaganja koriste isti obračun i namjenske kase kao GM alati.
Igračke teritorijalne akcije ostaju u Gradovima, slanje UN kontingenta u Vojsci, Upravljanje samo GM.
Popuna i bitke dolaze iz postojećeg detalja vojske, bez promjene API-ja. Provjereni su logika,
renderovanje komponenti, URL povratak i CSS tokeni; build i aplikacija nisu pokretani.

### 37. Stranica armije: šema, jedinice i oružje [B] — **GOTOVO** (REQ-SW-626 In Review)

- [x] Implementacija taska 37 završena; čeka ljudski pregled requirements.

**Kao** igrač **želim** da stranica moje armije pokaže organizaciju, popunu i oružje kao vojni pregled,
**da** brzo vidim gdje mi fali ljudi ili opreme.
- **Zaglavlje armije** (`ArmyBanner`): država u boji, BP, vojnici, popuna kao traka, novac vojske, u bitci da/ne.
- **Pregled:** pokazatelji (BP, popuna, oprema po kategoriji, održavanje), „Šta fali“ lista (jedinice ispod
  70 % popune, oružje bez municije/zastarjelo) sa akcijom.
- **Struktura:** organizaciona šema (`ArmyOrgChart*`, `army-page-node`) sa NATO simbolom jedinice, trakom popune,
  oznakom „u bitci“ i „na mapi“; detalj čvora kao bočni panel kita.
- **Oružje:** `DataTable` po kategoriji (naziv, kom., stanje, modernost), akcije (premjesti, moderniziraj,
  penzioniši, proda) u jednom meniju reda umjesto niza dugmadi.
- **Modali** (premještaj, modernizacija, penzionisanje, konverzija, transfer) na `GameModal` sa istim zaglavljem,
  pregledom posljedice i podnožjem.
- **Ne dira se:** kupovina, tender i nabavka (task 22 odbijen) osim tokena iz taska 31.
- **Gotovo kada:** `Army*` i `army/` bez starih klasa; `army-page-*` samo `--ui-*`; svi modali armije su
  `GameModal`; nema inline stilova osim boje države. (Ispunjeno; nabavka/tender zadržava postojeći izgled.)

Implementirano: ArmyBanner, Pregled + „Sta fali“, šema sa popunom/bitkom/mapom, DataTable oružja sa
menijem Akcije, GameModal akcije sa pregledom posljedice. Testovi: `armyReviewUi.test.js`,
`armyDossierUi.test.js`. Build i aplikacija nisu pokretani.

### 38. Detalj bitke kao ratna soba [B] — **GOTOVO** (REQ-SW-627 In Review)
**Kao** igrač u ratu **želim** da ekran bitke na prvi pogled pokaže front, odnos snaga, posljednju rundu i šta mogu
uraditi, **da** odluku (pojačanje, povlačenje, mir) donesem bez čitanja tabela.
- **Zaglavlje:** napadač i branilac u bojama država jedan naspram drugog, status bitke i runde (isti opis kao
  `describeLastRound` u ratnom hubu), teritorija u igri.
- **Front:** `BattleFrontLine` + `BattleStrengthComparison` spojeni u jednu traku: položaj fronta (km²) i odnos
  snaga po kategoriji kao suprotstavljeni stubići.
- **Odluke** (jedan panel): pojačaj (pridruži jedinicu), povuci se (`BattleWithdrawalModal`), završi, ponudi mir —
  sa posljedicom ispod dugmeta.
- **Runde:** vremenska linija (runda → pomak fronta → gubici) umjesto tabele; **Gubici:** `DataTable` po
  kategoriji umjesto 4 ručne tabele.
- **Mala mapa okoline bitke** (`BattleSurroundingsMap`) u istom stilu kao glavna mapa (ikonica bitke u bojama
  strana, REQ-SW-616).
- **Gotovo kada:** `Battle*` bez starih klasa i ručnih tabela; 12 inline stilova uklonjeno; ekran bitke
  vizuelno odgovara ratnom hubu.

## 6. Redoslijed i zavisnosti

31 (temelj) → 32 (okvir Moje države) → 33 (Pregled) → 34 (Ekonomija) → 35 (Vlada) → 36 (ostale sekcije)
→ 37 (armija) → 38 (bitka). 37 i 38 zavise samo od 31 i mogu ići paralelno sa 33–36.
Svaki task dobija svoj REQ-SW (refines REQ za UI), PUML, README i status „In Review“ po AGENTS.md; mehanike igre
i API se ne mijenjaju (izuzetak: nijedan — trendovi koriste postojeći `/statistics`).
