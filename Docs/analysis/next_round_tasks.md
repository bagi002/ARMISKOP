# Taskovi za sljedeći krug

Izvor: [post_modes_ui_mechanics_gap_analysis.md](post_modes_ui_mechanics_gap_analysis.md) i provjera koda (2026-11-21).
Taskovi su poredani redom kojim se rade. Svaki task nosi svoj REQ-SW (refines ka high-level REQ), PUML, README i status „In Review“ (AGENTS.md).

Model: **[A]** napredni (Opus), **[B]** srednji (Sonnet), **[C]** mali (Haiku).

| # | Task | Status | Model | Zavisi od |
|---|------|--------|-------|-----------|
| 1 | Popraviti 17 testova koji padaju | ✅ Gotovo (REQ-SW-596) | A | — |
| 2 | Podijeliti fajlove >200 linija | ✅ Gotovo (REQ-SW-597) | C | — |
| 3 | Meni po modu igre | ✅ Gotovo (REQ-SW-598) | B | — |
| 4 | Linkovi „Moja država“ / „Moje vojske“ | ✅ Gotovo (REQ-SW-599) | C | 3 |
| 5 | Novo ime za „Stab“ → Središte | ✅ Gotovo (REQ-SW-600) | C | 3 |
| 6 | Ekran „Moja država“ | ✅ Gotovo (REQ-SW-601) | B | 4 |
| 7 | Štab fokusiran na moju državu | ✅ Gotovo (REQ-SW-602) | B | 5, 6 |
| 8 | Kompanije samo za pregled u SP/MP | ✅ Gotovo (REQ-SW-603) | C | — |
| 9 | Bez AI oznaka u SP/MP | ✅ Gotovo (REQ-SW-604) | C | — |
| 10 | „Nova igra s ovom mapom“ | ✅ Gotovo (REQ-SW-605) | B | — |
| 11 | Mapa nosi početne uslove (scenario) | ✅ Gotovo (REQ-SW-606) | A | 10 |
| 12 | Editor: korak Scenario | ✅ Gotovo (REQ-SW-607) | B | 11 |
| 13 | Scenariji ugrađenih mapa | ✅ Gotovo (REQ-SW-608) | C | 11 |
| 14 | Mir sa kontra-predlogom | ✅ Gotovo (REQ-SW-609) | A | 1 |
| 15 | Ratni hub | ✅ Gotovo (REQ-SW-610) | B | 14 |
| 16 | Pravila konfederacije po republici | ✅ Gotovo (REQ-SW-611) | A | 11 |
| 17 | Igram konfederaciju ili jednu republiku | ✅ Gotovo (REQ-SW-612) | B | 16 |
| 18 | Moja država = postojeća stranica države | ✅ Gotovo (REQ-SW-613) | B | 6, 17 |
| 19 | AI republika traži budžet/prava svake 2 godine | ✅ Gotovo (REQ-SW-614) | A | 14, 16 |
| 20 | Tuđe države za igrača (diplomatski pregled) | ✅ Gotovo (REQ-SW-615) | B | 18 |
| 21 | Mapa: izgled i magla rata (SP/MP) | ✅ Gotovo (REQ-SW-616) | B | 9 |
| 22 | Vojni market za igrača | ❌ Odbijeno | B | 3 |
| 23 | Stara dugmad na novi UI kit | ✅ Gotovo (REQ-SW-618) | C | 20–22 |
| 24 | Objašnjenja po modu (Ready, bitke) | ❌ Odbijeno | C | — |
| 25 | Hronika i statistika suženo za SP | ❌ Odbijeno | C | 3 |
| 26 | Provjera da MP nema pun reload | ✅ Gotovo (REQ-SW-619) | C | — |
| 27 | Originalna fantasy mapa | ✅ Gotovo (REQ-SW-628) | A | 11 |
| 28 | Savezi u ratu (REQ-SW-073) | ⬜ Otvoreno | A | 14 |
| 29 | Spectator / lobby | ✅ Gotovo (REQ-SW-617) — samo čekaonica | A | — |
| 30 | Host-GM alati u gm_multiplayer | ❌ Odbijeno (pokriveno čekaonicom iz 29) | A | odluka |
| 31 | UX-1 Jedan vizuelni jezik: tokeni, tabele, učitavanje | ✅ Gotovo (REQ-SW-620) | B | — |
| 32 | Moja država: okvir — zaglavlje i navigacija sekcija | ✅ Gotovo (REQ-SW-621) | A | 31 |
| 33 | Moja država: Pregled kao komandni pult poteza | ✅ Gotovo (REQ-SW-622) | A | 32 |
| 34 | Moja država: Ekonomija — tok novca, budžeti, dugovi, obaveze | ✅ Gotovo (REQ-SW-623) | A | 32 |
| 35 | Moja država: Vlada — premijer, ministri i odluke | ✅ Gotovo (REQ-SW-624) | B | 32 |
| 36 | Moja država: Narod, Gradovi, Fabrike, Vojska, Odnosi | ✅ Gotovo (REQ-SW-625) | B | 32 |
| 37 | Stranica armije: šema, jedinice i oružje | ✅ Gotovo (REQ-SW-626) | B | 31 |
| 38 | Detalj bitke kao ratna soba | ✅ Gotovo (REQ-SW-627) | B | 31 |
| 39 | UX-5 Kompanije u novom izgledu | ✅ Gotovo (REQ-SW-633) | A | 31 |
| 40 | UX-5 Tržište oružja, tenderi i ugovori | ✅ Gotovo (REQ-SW-634) | A | 31 |
| 41 | UX-5 Ujedinjene nacije kao dosije | ⬜ Otvoreno | B | 31 |
| 42 | UX-5 Mir, pregovori i ratni modali | ✅ Gotovo (REQ-SW-629) | A | 38 |
| 43 | UX-5 Obrazovanje, inženjeri i nacionalnosti | ✅ Gotovo (REQ-SW-630) | B | 31 |
| 44 | UX-5 Stranica grada | ✅ Gotovo (REQ-SW-635) | B | 31 |
| 45 | UX-5 Statistika i hronika | ✅ Gotovo (REQ-SW-631) | C | 31 |
| 46 | UX-5 Mapa, editor mape i nova igra | ⬜ Otvoreno | B | 31 |
| 47 | UX-5 Država: GM uređivač, konfederacija, ustanak, diplomatija | ⬜ Otvoreno | B | 36 |
| 48 | UX-5 Multiplayer, početni ekrani i shell | ✅ Već urađeno (glavni meni UI-01…12, REQ-SW-617); ostaci u 50 | C | 31 |
| 49 | UX-5 Armija: modali, oružje i nabavka | ⬜ Otvoreno | B | 37 |
| 50 | UX-5 Temelj: uklanjanje starih stilova i zaštita | ⬜ Otvoreno | A | 39–49 |

---

### 1. Popraviti 17 testova koji padaju [A] — **GOTOVO** (REQ-SW-596 In Review)
**Kao** developer **želim** da `node --test backend/test` prolazi bez grešaka, **da bih** pouzdano znao da nova izmjena nije pokvarila igru.
- Uzrok 1: `createArmyWithUnit` nije punio `army_budget_pots` → nabavka/modernizacija/prodaja padale na 0 EUR.
- Uzrok 2: obrisani frontend moduli `battleForceSelectionUi` / `battleWizardUi` / `battleMapPlacementUi` (vraceni).
- Uzrok 3: `battleWorkspaceUi` ocekivao „Pošalji pojačanje“ → usklađeno sa „Povuci jedinice“.
- Suite: 877 pass / 0 fail.

### 2. Podijeliti fajlove >200 linija [C] — **GOTOVO** (REQ-SW-597 In Review)
**Kao** developer **želim** male module, **da bi** se kod lakše održavao.
- Fajlovi:
  - `foreignUnProposalPolicy.js` → Helpers + Plans;
  - `independenceService.js` → Declare + Respond + Shared;
  - `simulationRoutes.js` → ArmyRoutes + WarUnRoutes;
  - `educationMinisterPlanner.js` → Goals + Surplus;
  - `simulationBattleRepository.js` → CreateRepository;
  - `database.js` → Connection + CoreSchema.
- Javni API isti; `modularityLimits.test.js` drži limitu 200 linija.

### 3. Meni po modu igre [B] — **GOTOVO** (REQ-SW-598 In Review)
**Kao** igrač u SP/MP **želim** meni sa onim što moja država zaista radi, **da** ne lutam kroz GM administraciju svijeta.
- GM i GM-MP zadržavaju današnji meni.
- SP i MP dobijaju sužen meni: Središte, Mapa, Moja država, Moji gradovi, Gradovi, Univerziteti, Inženjeri,
  Moje vojske, Ratovi, Diplomatija/UN, Hronika, Market i Statistika (bez Fabrika/Kompanija).
- Fajlovi: `simulationNavigation.js` i `CommandRail` (bira meni preko `resolveModeCapabilities`).
- Skrivene rute i dalje rade preko direktnog linka.

- Urađeno:
  - sposobnost `navProfile` u `gameModes.js` (`full` za GM i GM-MP, `play` za SP i MP);
  - `resolveNavProfile` i `buildNavGroups` u `simulationNavigation.js`;
  - `CommandRail` dobija profil od `GameShell`;
  - u suženom meniju nema Fabrika ni Kompanija (direktni link i dalje radi); Gradovi (Svi + Moji),
    Univerziteti i Inženjeri su vraćeni (REQ-SW-632);
  - testovi u `gameShellUi.test.js` i `gameModes.test.js`.

### 4. Linkovi „Moja država“ / „Moje vojske“ [C] — **GOTOVO** (REQ-SW-599 In Review)
**Kao** igrač **želim** jednim klikom u meniju da odem na svoju državu i svoje vojske.
- „Moja država“ vodi na prvu državu koju igrač posjeduje.
- „Moje vojske“ vodi na `/armies?mine=1`, a lista vojski poštuje filter `mine`.

### 5. Novo ime za „Stab“ [C] — **GOTOVO** (REQ-SW-600 In Review)
**Kao** igrač **želim** jasan, neutralan naziv središnjeg ekrana (država + vojska).
- **Odluka:** „Središte“ (u UI bez dijakritika: Srediste), ne vojni „Štab“.
- Zamijenjeno u meniju, hero eyebrow-u, `SimulationHomePage` i copy tekstovima.

### 6. Ekran „Moja država“ [B] — **GOTOVO** (REQ-SW-601 In Review) — *privremeni hub, ispravka u tasku 18*
**Kao** igrač **želim** na jednom mjestu da vidim budžet, vladu, vojske, gradove, odnose i otvorene odluke svoje države, bez traženja po listi svih država.
- Urađeno (privremeno): nova ruta `/my-state` kao hub + dugme „Dossier drzave“ ka staroj stranici države.
- **Namjera proizvoda (korekcija):** „Moja država“ treba biti **postojeća stranica države** (`/states/:id`) malo prerađena
  za igrača — ne drugi ekran. Ispravka je task **18**.

### 7. Štab fokusiran na moju državu [B] — **GOTOVO** (REQ-SW-602 In Review)
**Kao** igrač **želim** da štab prvo pokaže moju državu, moje otvorene odluke, moje ratove i Ready.
- „Globalni top-3 država“ ostaje samo u GM-u.

- Urađeno: Središte za igrača ima širi panel mojih država (vodi na „Moja država“), otvorene odluke i ratove
  (`OpenItemsList`), a objašnjenje moda je ispod; top-3 liste samo u GM-u.

### 8. Kompanije samo za pregled u SP/MP [C] — **GOTOVO** (REQ-SW-603 In Review)
**Kao** igrač **želim** da kompanije samo vidim (status, cijene, kapacitet), jer ih ja ne vodim.
- Bez `canUseGmTools`: lista i read-only kartica, bez workspace-a i agent editora.
- Fajlovi: `CompaniesView.jsx` i `CompanyDetailView.jsx` (+ `companyAccessUi.js`).
- GM zadržava sve alate.

### 9. Bez AI oznaka u SP/MP [C] — **GOTOVO** (REQ-SW-604 In Review)
**Kao** igrač **želim** da svijet izgleda živo, a ne kao da su druge države „samo AI“.
- **Odluka:** AI oznake potpuno nestaju u SP/MP; ostaju samo u GM-u.
- Izmjene:
  - `StateOwnerChip`: bez AI chipa;
  - `buildOwnerLegend` i `MapLegend`: bez stavke „AI države“;
  - copy u `modeGuideUi` i `gameModeUi`;
  - test legende u `multiplayerAiStates.test.js`.
- Chip „Ti“ ostaje.

### 10. „Nova igra s ovom mapom“ [B] — **GOTOVO** (REQ-SW-605 In Review)
**Kao** igrač **želim** da iz kataloga mapa odmah pokrenem igru na izabranoj mapi.
- U `MapTileActions` primarni CTA postaje „Nova igra“, a „Uredi“ je sekundarno dugme.
- Wizard čita `?map=<id>` i preskače korak izbora mape.

### 11. Mapa nosi početne uslove (scenario) [A] — **GOTOVO** (REQ-SW-606 In Review)
**Kao** autor mape **želim** da uz mapu zadam početne vojske, njihova imena, pravila konfederacije i početne odnose, **da** igra počne tačno kako je zamišljeno. Primjer: republike SFRJ bez vojski.
- **Odluka prije rada:** da li su imena vojski samo lista stringova ili pun seed vojske? Predlog: pun seed.
- Opciono polje `scenario` validira se u `mapSchema.js` i `mapTemplateFormat.js`.
- Create koristi scenario, a `defenseAiBootstrapService` ne dogeneriše vojske koje se s njim kose.

- Urađeno (odluka: pun seed vojske = ime + udio budžeta): `scenario.armies` / `relations` / `treaties` u mapi,
  pravilo u `shared/game/mapScenario.js`, primjena u `scenarioApplyService.js`; AI država sa `[]` ostaje bez vojske.
  Pravila KF dolaze s taskom 16 (proširuju scenario); početni ratovi nisu u ovom tasku.

### 12. Editor: korak Scenario [B] — **GOTOVO** (REQ-SW-607 In Review)
**Kao** autor mape **želim** u editoru da unesem vojske, imena i KF pravila po državi.
- Urađeno: korak Scenario (vojske default/none/custom + imena/udio; udio budžeta članica KF). Detaljna KF
  pravila (UN, limit vojske) ostaju za task 16.

### 13. Scenariji ugrađenih mapa [C] — **GOTOVO** (REQ-SW-608 In Review)
**Kao** igrač **želim** da ugrađene mape imaju istorijski smislene početne uslove.
- Popuniti Balkan 1960, Srednju i Zapadnu Evropu i Skandinaviju: sve države `armies: []`,
  `armyNames` (samo imena za kasnije), `startingInfrastructure: 50`, bez fabrika/univerziteta.
- Testovi: `builtinMapScenarios.test.js`.

### 14. Mir sa kontra-predlogom [A] — **GOTOVO** (REQ-SW-609 In Review)
**Kao** igrač u ratu **želim** da na ponudu mira odgovorim kontra-ponudom sa izmijenjenim uslovima, **da bismo** pregovarali dok se ne dogovorimo ili ne odustanemo.
- Tok: predlog → prihvati / odbij / kontra → … → zatvaranje.
- Isti protokol koriste igrač, MP predlozi (`multiplayerProposalService`) i AI (`premierPeaceAnswerService`, koji šalje i kontra-predloge).
- UI vodi korak po korak, umjesto `PeaceAgreementModal`.

- Urađeno: pregovor (runde, max 6) u `shared/peace/negotiationPolicy.js` + `services/peace/*`; igrač, AI premijer (ponuda
  igraču) i AI odgovor u obračunu koriste isti protokol; tab „Pregovori“ + čarobnjak za kontra-ponudu. AI↔AI ostaje peace_offer.

### 15. Ratni hub [B] — **GOTOVO** (REQ-SW-610 In Review)
**Kao** igrač **želim** jasan pregled svojih ratova (aktivni, mir u toku, istorija) i bitaka kao kartica sa statusom runde.
- UI za mir koristi tok iz taska 14.

- Urađeno: tabovi Aktivni / Mir u toku / Istorija (`?tab=`), „Moji ratovi“ u SP/MP, oznake pregovora na kartici,
  tab „Bitke“ (aktivne prve, moje na vrhu) sa statusom posljednje runde; `warHubUi.js` + `warHubService.js`.

### 16. Pravila konfederacije po republici [A] — **GOTOVO** (REQ-SW-611 In Review)
**Kao** premijer konfederacije **želim** da za svaku republiku odredim da li smije u UN, koliki joj je udio budžeta i da li smije imati vojsku (i do kog limita).
- Pravila se čuvaju u bazi i u scenariju mape.
- Provjere važe u UN-u (`foreignUnHandler`), kod vojske i kod budžeta.

- Urađeno: pravila UN / vojska / limit po republici (kolone u `simulation_confederation_members`), kartica „Pravila republika“
  na Ekonomiji → „Doprinosi i pravila“ (udio budžeta = postojeći doprinos), provjere pri novoj vojsci i zahtjevu za UN
  (igrač, GM, AI ministri), `confederationRules` u scenariju mape.

### 17. Igram konfederaciju ili jednu republiku [B] — **GOTOVO** (REQ-SW-612 In Review)
**Kao** igrač **želim** pri kreiranju igre da izaberem da vodim cijelu konfederaciju ili samo jednu članicu; ostale članice vodi AI.
- Default u SP: konfederacija. Wizard prikazuje KF i republike kao odvojene slotove.
- Jednom u SP/MP: igrač sa KF može preuzeti AI republiku; KF prelazi na AI.

### 18. Moja država = postojeća stranica države [B] — **GOTOVO** (REQ-SW-613 In Review)
**Kao** igrač **želim** da meni „Moja država“ otvara **istu stranicu države koju igram** (malo prilagođenu meni), **ne** poseban hub i ne dugme „Dossier“.
- **Odluka:** „Dossier“ je bio samo UI naziv za stari detalj države; u igračkom UI se ne koristi.
- Meni / linkovi „Moja država“ vode na `/states/:stateId` (moja država), ne na `/my-state`.
- Postojeću `SimulationStatePage` (i tabove) **malo preradi** za igrača: jasniji fokus na moju državu, „čeka me“, prekidač ako vodim više država / KF vs republika; bez GM šuma.
- Ukloniti (ili svesti na redirect) privremeni hub `SimulationMyStatePage` / `/my-state` iz taska 6.
- U GM-u `/states/:id` ostaje pun alat (stari „dossier“ sadržaj, bez te riječi u igračkom copy-ju ako smeta).
- Zavisi od taska 6 (šta ukloniti) i 17 (vlasništvo KF/republika).

- Urađeno: meni/Središte → `/states/:id` (prva moja država); na svojoj državi traka „Moja država“ (prekidač mojih država,
  „Čeka me“, preuzimanje republike), „Uredi“ samo GM; hub `/my-state` uklonjen (preusmjerenje); „Dosije“ izbačen iz igračkog teksta.

### 19. AI republika traži budžet/prava svake 2 godine [A] — **GOTOVO** (REQ-SW-614 In Review)
**Kao** premijer konfederacije **želim** da AI republike povremeno traže veći budžet ili više prava, a ja da odlučim, **da** konfederacija bude živa politika.
- Puls: januar svake 2. godine; pending `confederation_rights_demand` na KF (prihvati / odbij / kontra-doprinos).
- AI KF odgovara preko `foreign.consent`; igrač vidi odluku u „Čeka me“.
- Testovi: `confederationRightsDemand.test.js`.

### 20. Tuđe države za igrača (diplomatski pregled) [B] — **GOTOVO** (REQ-SW-615 In Review)
**Kao** igrač **želim** da **tuđu** državu vidim kao diplomatski pregled (odnosi, ugovori, snaga), a ne kao GM dossier za edit.
- Moja država je već riješena taskom **18** (ista stranica države).
- Lista „Države“ / mapa / ministarstvo: tuđa → `DiplomaticStateView` na `/states/:id`; svoja → Moja država.
- U GM-u lista i stranica ostaju admin alat.
- Novi UI kit (`SectionHeader` / `GamePanel` / `StatTile`), bez starog panel-grida.
- REQ-SW-615; testovi: `diplomaticStateUi.test.js`, ažuriran `mapScreenUi.test.js`.

### 21. Mapa: izgled i magla rata (SP/MP) [B] — **GOTOVO** (REQ-SW-616 In Review)
**Kao** igrač **želim** čitljiviju mapu (teren, jedinice, front, okupacija) i maglu rata u SP/MP, **da** ne vidim tuđe snage van svog vidokruga.
- Filter „samo moje“ se ne radi (odluka korisnika); umjesto njega magla rata kada nije GM.

- Urađeno: magla rata u SP/MP na backendu (`shared/map/fogOfWar.js`, `/map`, naredbe, baze) i na mapi (zatamnjenje,
  oznaka „vidiš N% kopna“, legenda); „Moja država“ (centriranje), crvena isprekidana ivica okupacije, prsten bitke
  u bojama strana, sjenka jedinica, moje države prve u legendi.

### 22. Vojni market za igrača [B] — **ODBIJENO** (neće se raditi)
**Kao** igrač **želim** jednostavan tok kupovine: katalog → ponuda → status, bez GM šuma.

### 23. Stara dugmad na novi UI kit [C] — **GOTOVO** (REQ-SW-618 In Review)
**Kao** igrač **želim** ujednačen izgled svih ekrana.
- Stara `className="button …"` zamijenjena sa `GameButton` (~200 fajlova); CSS `.button` → `.ui-button`; `.panel-grid` uklonjen.
- Test: `uiKitButtons.test.js`.

### 24. Objašnjenja po modu (Ready, bitke) [C] — **ODBIJENO** (neće se raditi)
**Kao** novi igrač **želim** kratka objašnjenja prilagođena modu u kojem igram.

### 25. Hronika i statistika suženo za SP [C] — **ODBIJENO** (neće se raditi)
**Kao** igrač u SP **želim** da hronika i statistika po defaultu prikazuju ono što se tiče mene.

### 26. Provjera da MP nema pun reload [C] — **GOTOVO** (REQ-SW-619 In Review)
**Kao** igrač u MP **želim** osvježavanje bez reload-a cijele stranice.
- Nema `location.reload` / assign / `navigate(0)`; meki tok (status → useSeatTurnRefresh → contentKey) ostaje.
- Ugovor u `softRefreshUi.js`; testovi: `softRefreshUi.test.js` (+ postojeći turnTransitionUi).

### 27. Originalna fantasy mapa [A] — **GOTOVO** (REQ-SW-628 In Review)
**Kao** igrač **želim** fantasy kontinent sa ručno nacrtanom geografijom i 5–7 izbalansiranih država.
- Westeros nema fiksnu geografiju i rekreacija je tuđeg djela; nova mapa je originalna, kao zamjena za Westeros ili uz njega.
- Urađeno: „Srebrno more: Carstvo i kraljevine“ — ručno nacrtan kontinent, Zlatno Carstvo kao konfederacija četiri
  kraljevine + šest nezavisnih država (10 teritorija), rijeke, jezera i scenario sa vojskama i diplomatijom.

### 28. Savezi u ratu (REQ-SW-073) [A] — **OTVORENO**
**Kao** igrač **želim** da saveznici i njihove vojske učestvuju u mom ratu.
- **Odluka prije rada:** implementirati ili otkazati REQ-SW-073, koji je jedini ostao u statusu Draft.

### 29. Spectator / lobby [A] — **GOTOVO** (REQ-SW-617 In Review) — samo čekaonica
**Kao** igrač **želim** lobby prije MP partije i mogućnost gledanja igre.
- Uključuje rješavanje LAN soft-claim seata.

- Odluka: bez klasičnog host/join i bez spectatora. Svaki igrač učita istu partiju (nova ili „Nastavi“) i izabere svoje
  sjedište; partija kreće za sve tek kada su sva sjedišta zauzeta sa različitih računara (jedan računar = jedno sjedište).
- Urađeno: `GET /multiplayer/lobby`, `shared/game/lobbyStatus.js`, ekran čekaonice `MultiplayerLobby` u `SimulationMultiplayerGate`.

### 30. Host-GM alati u gm_multiplayer [A] — **ODBIJENO** (od 29/30 korisnik želi samo čekaonicu, REQ-SW-617)
**Kao** host **želim** GM alate u partiji u kojoj sve države imaju igrača.
- Radi se samo ako se odluči da `gm_multiplayer` dobija host-GM alate.

---

Van taskova (za čovjeka): pregled REQ-SW u statusu „In Review“, među njima REQ-SW-578, 594 i 595.

### 31–38. UI/UX refaktor (Moja država je težište) — **GOTOVO 31–38**
Svaki task ima user story, sadržaj, izvore podataka i „gotovo kada“ u
[ui_ux_refactor_analysis.md](ui_ux_refactor_analysis.md) (poglavlje 5); ciljni raspored Moje države sa skicom je
u poglavlju 4. Redoslijed: 31 → 32 → 33 → 34 → 35 → 36; 37 i 38 poslije 31.

- 31 urađen (REQ-SW-620 In Review); 32 urađen (REQ-SW-621 In Review): zaglavlje sa novcem i trendom, lijeva navigacija
  sekcija u grupama, prečice, zajednički okvir sekcije.
- 33 urađen (REQ-SW-622 In Review): Pregled kao komandni pult — odluke i upozorenja, novac obračuna, trendovi,
  mini mapa, ratovi i odnosi.
- 34 urađen (REQ-SW-623 In Review): Ekonomija — pokazatelji, banner manjka, Tok novca, Budžeti sa pregledom izmjena,
  Dugovi i krediti, Obaveze.
- 35 urađen (REQ-SW-624 In Review): Vlada — pokazatelji kabineta, odluke premijera kao kartice sa akcijama
  (Prihvati / Odbij / Kontra), stara šema kabineta u stilu kita, resor u bočnom panelu (smjernice, vremenska linija, kandidati).
- 36 urađen (REQ-SW-625 In Review, druga sesija): Narod, Gradovi, Fabrike, Vojska i Odnosi u novom izgledu.
- 38 urađen (REQ-SW-627 In Review): bitka kao ratna soba — strane u bojama jedna naspram druge, front i odnos snaga u
  jednoj traci, panel odluka sa posljedicama (pojačaj, povuci se, završi, ponudi mir), runde kao vremenska linija sa
  gubicima, gubici u jednoj tabeli, mapa okoline; tab Jedinice.

---

### 39–50. UX-5 Prelazak preostalih ekrana na novi dizajn — **DIOM URAĐENO** (39, 40, 42, 43, 44, 45 gotovi)
Inventar svega što još ima stari dizajn (stare klase, ručne tabele, inline stilovi, stari CSS), grupisan u
12 cjelina, sa user story-jem, sadržajem i „gotovo kada“ za svaki task je u
[ui_legacy_design_inventory.md](ui_legacy_design_inventory.md). Redoslijed: 39 → 40 → 42 → 41 → 47 → 43 → 44 →
46 → 45 → 49 (poslije 37) → 50 (na kraju).

- 39 urađen (REQ-SW-633 In Review): kompanije na UI kit — GameTabs traka, DossierHeader + GameTabs detalj, kartice firmi + rang lista
  DataTable, tabele sekcija DataTable, FillBar trake, GM forme kao GamePanel forme; CSS kompanija ravan.
- 40 urađen (REQ-SW-634 In Review): tržište/tenderi/ugovori na UI kit — GameTabs, GamePanel kartice, ugovori vojske DataTable + detalj GamePanel,
  ObligationsCalendar GamePanel vremenska linija, co-fields/co-actions forme; CSS tržišta ravan.
- 42 urađen (REQ-SW-629 In Review): mir/pregovori/ratni modali na UI kit; mrtva CSS pravila bitke uklonjena.
- 43 urađen (REQ-SW-630 In Review): obrazovanje/inženjeri/nacionalnosti na UI kit; SVG trake; NationalityCard GamePanel.
- 44 urađen (REQ-SW-635 In Review): stranica grada na UI kit — 4 GameTabs (Pregled, Fabrike, Univerziteti, Infrastruktura), liste DataTable
  (SelectableTable obrisan), GamePanel + panel „Odluke“ sa cijenom, FillBar/SegmentFillBar trake; CSS grada ravan.
- 45 urađen (REQ-SW-631 In Review): statistika GamePanel+StatTile; hronika arhiva kao vremenska linija.
