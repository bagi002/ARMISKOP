# Inventar starog dizajna i taskovi prelaska na novi izgled (UX-5)

Stanje: poslije taskova 31–36 i 38 (task 37, stranica armije, je u toku). Cilj je da cijela igra izgleda kao glavni
meni i novi ekrani (Moja država, Ratna soba bitke): UI kit (`components/ui`), tokeni `--ui-*`, mono oznake,
ravne ivice, `DataTable` umjesto ručnih tabela, `GameModal`/`GamePanel` umjesto starih kartica i formi.

## 1. Kako je mjereno

Skeniran je ceo `frontend/src` (JSX i CSS). Kao „stari dizajn“ računaju se:

| Oznaka | Šta znači |
|---|---|
| **Stare klase** | `panel-card`, `muted-text`, `form-message`, `simulation-form`, `form-actions`, `form-grid`, `inline-form`, `empty-state`, `war-modal-note`, `modal-card`, `dash-card`, `icon-button` — izgled iz prve verzije aplikacije |
| **Ručne tabele** | `<table>` napisan ručno umjesto `DataTable` (nema zaglavlja kita, praznog stanja, sortiranja ni podnožja) |
| **Inline stilovi** | `style={{…}}`; boje i širine iz podataka su dozvoljene, ali trake/procenti treba da budu SVG ili `<progress>` (kao u Ratnoj sobi) |
| **Stari CSS** | velika zaobljenja (≥ 8 px), stari tonski tokeni (`--ui-forest`, `--ui-moss`, `--ui-copper`, `--ui-defender`, `--ui-blush`, `--ui-steel`…), gradijenti „druge aplikacije“ i mrtva pravila (klase koje više niko ne koristi) |

Stranice (`pages/`) su već na kitu (zaglavlja i učitavanje). Stari dizajn je **unutar** sekcija, kartica, modala
i formi.

**Važno (ispravka poslije provjere):** globalne klase `panel-card`, `muted-text` i `form-message` su već
presvučene u novi izgled (tokeni `--ui-*`, poruka kao depeša), pa same po sebi **ne izgledaju staro**. Njihov broj
u tabeli je dug u kodu (treba ih zamijeniti komponentama kita u tasku 50), a ono što igrač zaista vidi kao stari
izgled su ručne tabele, stari CSS cjeline (stari tonski tokeni, zaobljenja, gradijenti) i stari raspored kartica i
formi.

## 2. Spisak po cjelinama

| # | Cjelina | JSX fajlova | Stare klase | Ručne tabele | Inline | Glavni CSS fajlovi | Gdje igrač to vidi |
|---|---|---|---|---|---|---|---|
| A | **Kompanije** | 28 | 121 | 14 | 3 | `simulation-companies.css` | Kompanije (pregled, detalj kompanije, GM forme) |
| B | **Tržište oružja i nabavka** | 37 | 94 | 11 | 2 | `simulation-procurement.css`, `simulation-tenders.css`, `market-offer-cards.css`, `simulation-army-purchase.css` | Tržište, tenderi, pregovori, ugovori, kalendar obaveza |
| C | **Ujedinjene nacije** | 49 | 70 | 0 | 6 | `simulation-un-*.css` (theme, lists, timeline, archive, finance, composer, overview) | UN: pregled, rezolucije, glasanje, MMF, mirovne misije |
| D | **Mir i ratni modali** | 47 | 71 | 0 | 4 | `simulation-peace-modal.css`, `simulation-war-modal*.css`, `simulation-war-peace-timeline.css`, `simulation-battle-round-*.css`, `simulation-battle-wizard.css` (11/17 mrtvih klasa), `simulation-battle-review.css` | Čarobnjak mira, pregovori, uredi rat/učesnike, odobravanje kruga bitke, povlačenje |
| E | **Obrazovanje, inženjeri, nacionalnosti** | 22 | 37 | 0 | 18 | `simulation-education*.css`, `simulation-knowledge.css`, `simulation-engineer-detail.css`, `simulation-engineers.css` | Univerziteti, inženjeri, indeks znanja, kartica nacionalnosti |
| F | **Grad** | 13 | 17 | 1 | 5 | `simulation-city*.css`, `simulation-selectable-table.css` | Stranica grada (pregled, fabrike, univerziteti, infrastruktura) |
| G | **Statistika i hronika** | 13 | 24 | 0 | 5 | `statistics-*.css`, `simulation-state-stats.css` | Statistika (države, armije, nacionalnosti), grafici, hronika |
| H | **Mapa, editor mape i nova igra** | 45 | 41 | 0 | 14 | `simulation-map-widgets.css`, `simulation-map-editor*.css`, `simulation-map.css` | Paneli na mapi (jedinica, vazduhoplovna baza, legenda), editor mape, koraci nove igre |
| I | **Država: preostali dijelovi** | 40 | 76 | 1 | 9 | `state-budget-pots.css`, `state-command.css` (27/46 mrtvih), `state-economy-tab.css`, `simulation-states.css`, `simulation-state-transfers.css`, `simulation-diplomacy.css` (13/56 mrtvih), `simulation-uprising.css` | GM uređivač države, prenos budžeta (stari modal), ustanak, konfederacija (republike, nezavisnost), lista država, diplomatija (matrica, ultimatum, ugovor) |
| J | ~~Multiplayer, početni ekrani i shell~~ — **već urađeno** (glavni meni US-01 / UI-01…12, čekaonica REQ-SW-617) | — | — | — | — | — | Ostaci (omotač `panel-card` u traci igrača i kapiji partije, `muted-text` u prijedlozima) idu u task 50 |
| K | **Armija: modali i nabavka** (poslije taska 37) | ~23 | ~68 | 1 | 0 | `army-page-*.css`, `simulation-army-*.css` | Uredi armiju/grupu, prenos/modernizacija/povlačenje oružja, nabavka i tenderi armije |
| L | **Temelj: stari stilovi i zaštita** | — | — | — | — | `forms.css`, `layout.css`, `simulations.css`, `ui-tokens.css` (stari tonski tokeni), ~200 mrtvih klasa u ~40 CSS fajlova | Sve (posljedica A–K) |

Napomene:
- Inline stilovi u Mojoj državi, Vladi i zaglavlju dosijea su boje i širine iz podataka (boja države, traka
  budžeta). Nisu prioritet, ali se u tasku L prebacuju na SVG/`<progress>` gdje je to traka.
- Cjelina K se namjerno ne radi dok se ne završi task 37, da se dvije sesije ne preklapaju.

## 3. Taskovi (user story + sadržaj + „gotovo kada“)

Zajedničko „gotovo kada“ za svaki task: u obuhvaćenim JSX fajlovima nema starih klasa iz tabele u poglavlju 1,
ručne tabele su `DataTable`, modali su `GameModal`, potvrde `useConfirm`, poruke `so-note`/toast, prazna i
učitavanja `EmptyState`/`LoadingState`; obuhvaćeni CSS koristi samo `--ui-*` (bez starih tonskih tokena),
ravne ivice i nema mrtvih pravila; fajlovi < 200 linija; render test sa stvarnim podacima API-ja; REQ-SW +
PUML + README; mehanike i API se ne mijenjaju.

### 39. Kompanije u novom izgledu [A] — **GOTOVO** (REQ-SW-633 In Review)
**Kao** igrač (i GM) **želim** da kompanije izgledaju kao ostatak igre, **da** brzo vidim ko proizvodi šta,
po kojoj cijeni i kako posluje.
- Pregled industrije: kartice kompanija kao kartice kita (logo/inicijali u boji, specijalnost, kapacitet, cijene)
  i rang lista kao `DataTable`.
- Detalj kompanije: zaglavlje dosijea (`DossierHeader`) + tabovi kita (Pregled, Proizvodi, Proizvodnja,
  Finansije, Razvoj, Ugovori, Agent/učenje); 14 ručnih tabela → `DataTable`.
- GM forme (`CompanyGmForms`, `MarketPolicyEditor`, `CompanyGoalsEditor`) u `GameModal` sa poljima kita i
  pregledom izmjene prije čuvanja.

### 40. Tržište oružja, tenderi i ugovori [A] — **GOTOVO** (REQ-SW-634 In Review)
**Kao** kupac oružja **želim** da ponude, tendere, pregovore i ugovore vidim u jednom stilu, **da** uporedim
ponude i odlučim bez čitanja sirovih tabela.
- Tabovi tržišta (Pregled, Ponude, Tenderi, Pregovori, Arhiva, Statistika) na `GameTabs`; 11 ručnih tabela
  (ponude, kategorije, ponude na tenderu, rokovi ugovora, povučeni proizvodi) → `DataTable`.
- Kartica ponude i varijante ugovora kao kartice kita sa jasnom cijenom, rokom i dugmetom; kontra-ponuda i
  zahtjev za ugovor u `GameModal` sa „šta se mijenja“.
- Kalendar obaveza kao vremenska linija (kao runde bitke), bez inline stilova.

### 41. Ujedinjene nacije kao dosije organizacije [B]
**Kao** članica UN **želim** da rezolucije, glasanje, MMF i misije budu pregledni, **da** znam šta se glasa,
šta me košta i šta mi prijeti.
- Pregled UN: `DossierHeader` + StatTile (članice, budžet, aktivne misije, kazne), lista „zahtijeva pažnju“.
- Sastavljač rezolucije kao koraci (osnova → odredbe → pregled) u kitu; glasanje sa trakom napretka u SVG.
- Arhiva i vremenska linija rezolucija na zajedničkom stilu vremenske linije; MMF krediti i blagajna kao
  StatTile + `DataTable`; 7 `simulation-un-*.css` fajlova svedeno i očišćeno.

### 42. Mir, pregovori i ratni modali [A] — **GOTOVO** (REQ-SW-629 In Review)
**Kao** igrač u ratu **želim** da čarobnjak mira, pregovori i ratni modali izgledaju kao Ratna soba, **da** mir i
odluke o ratu donosim u istom vizuelnom jeziku.
- Čarobnjak mira (`PeaceAgreementModal`, koraci, klauzule, mapa teritorije) na kitu: koraci kao trake kita,
  posljedice kao kartice, `war-modal-note` → `so-note`.
- Pregovori (`PeaceNegotiationPanel`) kao kartice sa Prihvati / Odbij / Kontra (kao odluke Vlade).
- Uredi rat, učesnike, preimenuj bitku, odobravanje kruga bitke (`BattleRoundApprovalModal`,
  `BattleRoundProposalCard`), povlačenje (`BattleWithdrawalModal`) i pravila bitaka na kitu; mrtva pravila u
  `simulation-battle-wizard.css` i `simulation-battle-review.css` uklonjena.

### 43. Obrazovanje, inženjeri i nacionalnosti [B] — **GOTOVO** (REQ-SW-630 In Review)
**Kao** igrač **želim** da univerziteti i inženjeri budu pregledni kao Moja država, **da** znam koga imam i
gdje mi treba znanje.
- Univerziteti kao kartice kita (fokus, izlaz, cijena gradnje) i svjetska tabela na `DataTable`.
- Inženjer: dosije (`DossierHeader`, perk sa nivoom, efekat u fabrici/vladi), lista na `DataTable`.
- Indeks znanja i trake (18 inline stilova) → StatTile + SVG trake; kartica nacionalnosti u kitu.

### 44. Stranica grada [B] — **GOTOVO** (REQ-SW-635 In Review)
**Kao** igrač **želim** da grad izgleda kao mali dosije, **da** odmah vidim stanovnike, infrastrukturu,
fabrike i univerzitete.
- Zaglavlje grada na `DossierHeader` (boja države, okupiran, glavni grad), pokazatelji kao StatTile.
- Tabovi (Pregled, Fabrike, Univerziteti, Infrastruktura) na `GameTabs`; `SelectableTable` → `DataTable` sa
  izborom; gradnja fabrike/ulaganje sa cijenom unaprijed u panelu „Odluke“.

### 45. Statistika i hronika [C] — **GOTOVO** (REQ-SW-631 In Review)
**Kao** igrač **želim** da statistika i hronika izgledaju kao izvještaj, **da** pratim trend bez čitanja tabela.
- Paneli statistike (države, armije, nacionalnosti, pregled) na `GamePanel` + `DataTable`; vodeći kao StatTile.
- Linijski grafik i izbor serija po pravilima grafika (jedna osa, legenda, boje entiteta), bez inline stilova.
- Hronika na zajedničkoj vremenskoj liniji.

### 46. Mapa, editor mape i nova igra [B]
**Kao** igrač **želim** da paneli na mapi i editor mape budu u stilu igre, **da** mapa ne izgleda kao
drugi program.
- Paneli mape (`MapUnitPanel`, `MapAirBasePanel`, `MapSelectionPanel`, legenda, kontekst meni jedinice) kao
  paneli kita sa mono oznakama.
- Editor mape (svojstva, koraci država i scenarija, slikanje geografije) i stari `LegacyMapCreator` na kitu.
- Koraci nove igre (`CreateSimulation*`, `newgame/*`) bez starih klasa i inline stilova.

### 47. Država: GM uređivač, konfederacija, ustanak i diplomatija [B]
**Kao** igrač i GM **želim** da i rjeđi ekrani države izgledaju kao nova Moja država, **da** ne „ispadnem“ iz
stila kad otvorim uređivač ili konfederaciju.
- GM uređivač države (`StateEditorModal`, polja), stari prenos budžeta (`StateBudgetTransferModal`), ustanak,
  lista država (`SimulationStatesView`) na kitu.
- Konfederacija (republike, prijem, dodjela teritorije, nezavisnost) kao kartice kita sa akcijama.
- Diplomatija: matrica odnosa na `DataTable`, ultimatum i ugovor u `GameModal`.
- `DashCard` uklonjen (zamijenjen `GamePanel`); mrtva pravila u `state-command.css`,
  `state-economy-tab.css`, `state-budget-pots.css`, `simulation-diplomacy.css` uklonjena.

### 48. ~~Multiplayer, početni ekrani i shell~~ — **ne radi se: već urađeno**
Učitaj igru, Mape, izbor sjedišta, čekaonica i depeše su već u stilu glavnog menija (US-01, UI-01…12,
REQ-SW-617). Sitni ostaci (omotač `panel-card` u `MultiplayerBar` i `SimulationMultiplayerGate`, `muted-text` u
`MultiplayerProposalsPanel`) prelaze u task 50.

### 49. Armija: modali, oružje i nabavka [B] (poslije 37)
**Kao** komandant **želim** da modali armije (uredi, prenos, modernizacija, povlačenje, nabavka, tenderi)
izgledaju kao nova stranica armije, **da** cijela vojska bude jedan stil.
- Samo ono što task 37 ne pokrije: `Army*Modal`, `ArmyProcurement*`, `ArmyTender*`, `ArmyPurchase*` na
  `GameModal` i kitu; ručna tabela nabavke → `DataTable`.

### 50. Temelj: uklanjanje starih stilova i zaštita od povratka [A] (na kraju)
**Kao** razvojni tim **želimo** da stari stilovi nestanu iz koda i da se ne vrate, **da** svaki novi ekran
automatski bude u novom izgledu.
- Ukloniti definicije starih klasa (`forms.css`, `layout.css`, `simulations.css` i dr.) kada ih više niko ne
  koristi; mrtva pravila (~200 klasa u ~40 CSS fajlova) obrisana.
- Stari tonski tokeni (`--ui-forest`, `--ui-moss`, `--ui-copper`, `--ui-defender`, `--ui-blush`, `--ui-steel`,
  …) zamijenjeni semantičkim (`--ui-line`, `--ui-red`, `--ui-blue`…), pa obrisani iz `ui-tokens.css`.
- Trake iz podataka (budžeti, Moja država, Vlada) na SVG/`<progress>`; inline ostaju samo boje entiteta.
- Test-čuvar: u JSX-u nema starih klasa ni ručnih `<table>`, u CSS-u nema starih tokena ni zaobljenja ≥ 8 px.

## 4. Redoslijed

39 → 40 (najviše starog, svaki potez u ekonomiji) → 42 (rat) → 41 → 47 → 43 → 44 → 46 → 45 → 49 (poslije 37)
→ 50 (zatvara sve). Taskovi 39–47 su međusobno nezavisni i mogu ići paralelno; 50 ide posljednji.
