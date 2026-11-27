# Susedi: istorijski ciljevi NR Bugarske, Kraljevine Grcke, NR Albanije, NR Rumunije (1960–1995)

Implementacijski kontekst: scenarij `startYear: 1960`; imena drzava iz snapshota (`NR Bugarska`, `Kraljevina Grcka`, `NR Albanija`, `NR Rumunija`, `FNR Jugoslavija` + republike). Trenutni `stateGoals` za sve susjede su samo `status_quo` + `economic_power`. Max 4 cilja po drzavi; `protect_kin`/`status_quo`/`economic_power` normalizuju se na `{}`; `alliance_with`/`unify_with` traze postojece `stateName`. **Nema `goalSchedule`** — vremenske faze ispod su preporuke za buduci mehanizam ili GM/scenario note, ne runtime seed.

## Bulgaria: Macedonia question, relations with Yugoslavia/Greece/Turkey; goals over decades?

### Takeaway
Od ~1963 Zivkovova linija priznaje SR Makedoniju kao jugoslovensku republiku i „formiranje makedonske svesti“ unutar Jugoslavije, ali odbija istorijsku makedonsku naciju, manjinu u Pirinu i anti-bugarsku konstrukciju; spor ostaje diplomatsko-ideoloski, ne otvoreni teritorijalni rat. Odnosi s Beogradom osciliraju sa sovjetsko-jugoslovenskim tenzijama (pogotovo posle 1968), uz paralelnu saradnju s Grckom protiv „makedonske manjine“ narativa.

### Cited Findings
- Martovski plenum BKP 1963: nema istorijske makedonske nacije; odbijaju se „falsifikati“ iz Skoplja i makedonska manjina u Bugarskoj; priznaje se objektivno postojanje NR Makedonije u FNRJ i formiranje makedonske svesti zbog politickih uslova, ali ne na anti-bugarskoj osnovi; Pirin je bugarski. — [Stamova, Bulgarian–Yugoslav Relations and the Macedonian Question 1948–1963 (PDF)](https://zdjp.si/wp-content/uploads/2015/06/stamova.pdf)
- Zivkov je 1963 dao teze nezavisno od trenutnog stanja sovjetsko-jugoslovenskih odnosa; kasnije je nagovestavao i „bugarsku manjinu“ u jugoslovenskoj Makedoniji kao kontratezu jugoslovenskom zahtevu za makedonsku manjinu u Bugarskoj. — [Sfetas, Balcanica 2012 DOI](https://doi.org/10.2298/balc1243241s)
- Posle Cehoslovacke 1968 odnosi se zaostravaju; Bugarska 1969–70 nudi da se makedonsko pitanje gura u drugi plan i da se potpise dokument o odsustvu teritorijalnih pretenzija, ali Beograd uslovljava priznanjem makedonske manjine — pregovori propadaju. — [CEEOL article summary 1969–1975](https://www.ceeol.com/search/article-detail?id=1041688)
- Sovjetski Savez instrumentalizuje makedonsko pitanje preko Bugarske kad su odnosi sa Jugoslavijom losi; Grcka je cesto na istoj liniji sa Sofijom po pitanju „makedonske nacije/manjine“, bez potpunog rusenja grcko-jugoslovenskih odnosa. — [Springer’s Macedonian Triangle chapter abstract](https://link.springer.com/chapter/10.1057/978-1-137-43903-1_14)
- Ustav SFRJ 1974 siri ovlascenja SR Makedonije da samostalnije digne makedonsko pitanje; Zivkov–Tito/Kardelj razgovor u Helsinkiju 1975: Beograd trazi priznanje istorijskih korena makedonskog identiteta, Sofija insistira na priznanju samo unutar Jugoslavije. — [Sfetas, Balcanica 2012](https://doi.org/10.2298/balc1243241s)
- Balkan 1997 preset za `Bugarska`: samo `economic_power` (p1) + `status_quo` (p2) — bez `control_cities`/`unify_with` ka Makedoniji. — [balkan-1997.json stateGoals](file:///home/bagi/Desktop/ARMISKOP/backend/src/presets/maps/balkan-1997.json)

### Inferences
- Za 1960 start: **ne** stavljati `control_cities` na Skoplje/Bitolj ni `unify_with` ka `NR Makedonija` — to bi AI guralo ka osvajanju, sto nije hladnoratovska stvarnost posle 1948/1963.
- Primarni flavor: `status_quo` (granice / odsustvo otvorenih pretenzija) + `economic_power` (socijalisticka industrializacija, CMEA). Soft „makedonski“ konflikt se bolje modeluje odnosima/propagandom nego capture-city biasom.
- Opciono (ako se zeli blagi diplomatski lean ka Atini protiv Skoplja): **ne** postoji goal kind „deny recognition“; najblize je zadrzati `status_quo` i **ne** davati `alliance_with` ka `NR Makedonija` ako postane nezavisna.
- Turska nije na Balkan 1960 mapi (snapshot nema Tursku) — bugarsko-turski odnosi (manjina Turaka ~8,6% 1956) ostaju van scenario goal-ova dok se Turska ne doda.

### Gaps
- Nema pouzdanog, kvantifikovanog izvora u ovom prolazu o bugarskim **teritorijalnim** zahtevima prema Grckoj/Turskoj 1960–89 (za razliku od istorijskog spora o makedonskom identitetu).
- Detalji bugarsko-turskih kriza (npr. asimilaciona kampanja 1980-ih) nisu kompletno pokriveni jer Turska nije u scenariju.

## Greece: Cyprus, Northern Epirus/Albania, Macedonia naming/claims, civil-war aftermath, junta 1967–74, NATO/West orientation?

### Takeaway
Grcka je od 1952 cvrsto zapadno orijentisana (NATO), sa Kiprom kao dominantnim bezbednosnim fokusom 1960–74; Severni Epir je manjinsko-diplomatski pritisak na Albaniju, a „makedonsko“ pitanje sa Jugoslavijom se drzi pod kontrolom gentlemen’s agreements do kraja Hladnog rata, pa eksplodira tek 1990–95 oko imena nezavisne Makedonije.

### Cited Findings
- Grcka i Turska ulaze u NATO februar 1952; clanstvo je glavni stub zapadne orijentacije do EEZ 1981. — [Arvanitopoulos & Chalkos PDF](https://arvanitopoulos.eu/wp-content/uploads/2025/10/Arvanitopoulos-Chalkos-Greek-foreign-Policy-in-the-Cold-War.pdf); [NATO History: Greece and NATO](https://www.nato.int/en/about-us/nato-history/history-by-theme/my-country-and-nato/greece-and-nato)
- Kipar: Zurich–London 1959/60 stvara nezavisnu Republiku Kipar; Makarios 1963 pokrece ustavne izmene → medjuetnicki sukobi; Papandreou salje kontingent 1964; junat 1967 mora da povuce trupe pod americkim pritiskom — udarac enosis cilju; Makarios 1968 javno bira ocuvanje nezavisnosti. — [Arvanitopoulos & Chalkos](https://arvanitopoulos.eu/wp-content/uploads/2025/10/Arvanitopoulos-Chalkos-Greek-foreign-Policy-in-the-Cold-War.pdf)
- 15.7.1974 joanidisovski udar na Makariosa → turska invazija; kolaps hunte; Karamanlis povlaci Grcku iz NATO integrisane vojne strukture (ostaje clan saveza), vraca se 1980; EEZ pristup 1.1.1981. — [NATO History Greece](https://www.nato.int/en/about-us/nato-history/history-by-theme/my-country-and-nato/greece-and-nato); [Greek MFA EU accession](https://www.mfa.gr/en/foreign-policy/greece-in-the-eu/greeces-course-in-the-eu/)
- Severni Epir / grcka manjina u Albaniji: Atina koristi manjinsko pitanje za pritisak; stanje rata / nepoverenje traje decenijama (1945–91 literatura). — [Ntagios intro PDF (GR–AL 1945–91)](https://publications.literatus.gr/wp-content/uploads/2015/12/%CE%95%CE%BB%CE%BB%CE%AC%CE%B4%CE%B1-%CE%BA%CE%B1%CE%B9-%CE%91%CE%BB%CE%B2%CE%B1%CE%BD%CE%AF%CE%B1-50-%CF%87%CF%81%CF%8C%CE%BD%CE%B9%CE%B1-%CE%B1%CE%BC%CE%BF%CE%B9%CE%B2%CE%B1%CE%AF%CE%B1%CF%82-%CE%B4%CF%85%CF%83%CF%80%CE%B9%CF%83%CF%84%CE%AF%CE%B1%CF%82-eisagwgi.pdf); [Balcanica „In the Shadow of the Macedonian Issue“](https://balcanica.rs/index.php/journal/article/download/364/350)
- Grcko-jugoslovenski odnosi 1960–62: kriza zbog „makedonske manjine“ u Grckoj i severnoeepirskog kontranarativa; Averoff–Popovic gentlemen’s agreement 12/1962 — svaka strana zadrzava pozicije ali izbegava provociranje; hunta 1967 ukida border agreement. — [Balcanica PDF](https://balcanica.rs/index.php/journal/article/download/364/350)
- 1990–93: posle raspada SFRJ Atina blokira priznanje Makedonije pod tim imenom; Interim Accord 1995 privremeno smiruje spor. — [Edinburgh thesis abstract 1990–93](https://era.ed.ac.uk/items/f2c3276e-94b7-4db2-8c6f-c7c00da3088f); [LSE discussion paper on Macedonian issue pressure](https://www.lse.ac.uk/asset-library/hellenic-observatory/past-discussion-papers/discussionpaper6.pdf)
- Etnički: Grci u Albaniji ~2,3–2,5% (1960), koncentrisani na jugu — relevantno za `protect_kin`. — [etnicki-sastav-1960.md](file:///home/bagi/Desktop/ARMISKOP/research_notes/Balkan%201960%20istorijski%20ciljevi/etnicki-sastav-1960.md)
- Balkan 1997 `Grcka`: samo `status_quo` + `economic_power` (bez protect_kin). — [balkan-1997.json](file:///home/bagi/Desktop/ARMISKOP/backend/src/presets/maps/balkan-1997.json)

### Inferences
- Kipar **nije na mapi** → ne moze `control_cities`/`unify_with` za enosis; flavor Kipra ostaje van `stateGoals` (ili buduci off-map event).
- `alliance_with` ka nekoj mapskoj drzavi ne moze dobro modelovati NATO (nema NATO entiteta). Zapadna orijentacija = `status_quo` + `economic_power` (EEZ/rast) i **ne** `alliance_with` Varšavskom/bliskim socijalistickim susedima.
- Preporuka 1960: `status_quo` (p1), `economic_power` (p2), `protect_kin` (p3) za Severni Epir / grcku manjinu u `NR Albanija`. Ne stavljati `control_cities` na Gjirokaster itd. — istorijski nije agresija 1960-ih.
- Posle ~1991 (ako `NR Makedonija` izadje): opciono pojacati `status_quo` / izbegavati `alliance_with` ka Makedoniji; nema kind-a za embago imena.

### Gaps
- Nema mapskog NATO/EEZ saveznika za `alliance_with` — zapadna orijentacija ostaje indirektna.
- Gradovi Severnog Epira na Balkan 1960 mapi nisu potvrdjeni u ovom prolazu kao validni `cityNames` za `control_cities` (i svakako se ne preporucuju za 1960).

## Albania: break with USSR/China, isolation, Kosovo Albanians kin interest vs Yugoslavia, army/economy?

### Takeaway
Albanija 1960–61 kidа sa SSSR-om, oslanja se na Kinu do ~1978, zatim ulazi u ekstremnu samoizolaciju/autarkiju; Kosovo je propagandno-ideoloski kin interes bez otvorenog poziva na vojnu aneksiju, uz povremeno ublažavanje anti-jugoslovenske linije (npr. 1968) i jace pozicioniranje posle 1981.

### Cited Findings
- Hoxha 1960–61 raskida sa Hruscovom (antirevizionizam, strah od jugoslovenskog/sovjetskog pritiska); SSSR kida kredite i diplomatske odnose 1961; Albanija zamrzava/napusta Varsavski pakt (formalno 1968) i CMEA. — [Eurasiatique: Albanian FP under Hoxha](https://eurasiatique.ca/between-ideology-and-survival-albanian-foreign-policy-under-hoxha/); [UNITE eprints Yugoslav–Albanian relations PDF](https://eprints.unite.edu.mk/883/1/28-35.pdf)
- Kineski savez 1961–78: pomoci, fabrike, „kineski glas u Evropi“; posle Maoove smrti i kineskog otvaranja ka SAD, Peking 1978 prekida pomoc. — [Country Studies: Break with China](https://countrystudies.us/albania/41.htm); [reAlbania Bunker Years](https://realbania.net/history/the-bunker-years)
- Posle Kine: „self-reliance“, ustav 1976 zabranjuje kredite/joint ventures sa kapitalistickim ili „revizionistickim“ zemljama; jedina evropska zemlja koja odbija Helsinki 1975; normalizacija sa Jugoslavijom i Grckom ~1971 uz i dalje neprijateljski diskurs. — [Country Studies Albania](https://countrystudies.us/albania/41.htm)
- Kosovo: Hoxha 1960-ih vodi propagandnu izlozbu jugoslovenske diskriminacije; 1968 nije dosledno za republiku Kosova u Jugoslaviji („nije za uspostavljanje republike jer to ne bi resilo pitanje“) dok podrzava „nacionalna prava“; privremeno utisava anti-jugoslovenske napade da ne ometa kosovske autonomne reforme. — [De Gruyter 1981 Hoxhaism article](https://doi.org/10.1515/soeu-2021-0026); [Academia shift 1966–69 excerpt](https://www.academia.edu/44790132/The_Shift_in_Yugoslav_Albanian_Relations_The_Establishment_of_Ties_between_Albania_and_the_Autonomous_Province_of_Kosovo_and_Metohija_1966_1969_)
- Posle „Kosovo Spring“ 1981 Albanija zauzima cvršcu liniju; Hoxha nije javno pozivao na oruzani ustanak, ali jugoslovenske vlasti optuzuju Tiru za inspiraciju. — [De Gruyter](https://doi.org/10.1515/soeu-2021-0026); [Taylor & Francis abstract 1981](https://www.tandfonline.com/doi/full/10.1080/09592296.2017.1309888)
- Etnički: Kosovo 1961 Albanci ~67%; Priština opština ~54% albanska — pogodno za kin gameplay unutar `NR Srbija`/`FNR Jugoslavija`. — [etnicki-sastav-1960.md](file:///home/bagi/Desktop/ARMISKOP/research_notes/Balkan%201960%20istorijski%20ciljevi/etnicki-sastav-1960.md)
- Balkan 1997 `Albanija`: `protect_kin` (p1) + `economic_power` + `status_quo` — dobar kontinuitet za kasni period. — [balkan-1997.json](file:///home/bagi/Desktop/ARMISKOP/backend/src/presets/maps/balkan-1997.json)

### Inferences
- 1960 paket: `status_quo` (p1, rezim/suverenitet/izolacija), `protect_kin` (p2, Kosovo Albanci), `economic_power` (p3, ali nizak — autarkija, ne otvorena trgovina). **Ne** `alliance_with` FNRJ; **ne** `unify_with` ka Jugoslaviji.
- `form_state` „Kosovo“ host `NR Srbija` ili `FNR Jugoslavija` istorijski je **previse maksimalisticki za 1960** (Hoxha nije konzistentno trazio republiku). Bolje kao **zakljucani** cilj od ~1981 ako se uvede schedule; inace `protect_kin` dovoljno daje soft kin lean.
- Vojska/bunkeri = flavor status_quo + smanjen economic lean, ne poseban kind.

### Gaps
- Nema mapskog entiteta „Kina“/„SSSR“ za `alliance_with` 1961–78 — spoljni saveznici van balkanske mape.
- `protect_kin` u normalizaciji gubi `focusStateId` (params `{}`) — kin lean ka Srbiji/Jugoslaviji je globalan, ne ciljan (vidi mehanike-praznine).

## Romania: Ceausescu autonomy within Warsaw Pact, Transylvania Hungarians, Banat, relations with Yugoslavia?

### Takeaway
Rumunija od ranih 1960-ih gradi nacional-komunisticku autonomiju u WP/CMEA (deklaracija 1964, osuda Praga 1968), drzi teritorijalni status quo u Transilvaniji/Banatu uz asimilaciju madjarske manjine, i razvija **prijateljske** odnose sa Jugoslavijom (Djerdap 1963–71, cesti Tito–Ceausescu kontakti) — ne neprijateljstvo.

### Cited Findings
- Wilson Center: do ranih 1960-ih rumunska servilnost nestaje; april 1964 RWP deklaracija o ravnopravnosti partija/sopstvenom putu; Ceausescu nastavlja liniju; avgust 1968 javno osudjuje WP invaziju CSSR. — [Wilson Center: Romania and the Warsaw Pact 1955–1989](https://www.wilsoncenter.org/publication/new-evidence-romania-and-the-warsaw-pact-1955-1989)
- Madjarska autonomna oblast ukinuta 1968; unitarna drzava 1965; politika homogenizacije Transilvanije (migracije, jezik, toponimi); manjine tretirane kao potencijalni „instrument“ Budimpeste. — [Country Studies Romania minorities](https://countrystudies.us/romania/41.htm)
- Madjarska pod Kadarom dugo tretira manjinu kao unutrasnju stvar; eskalacija 1980-ih (izbeglice, protesti, zatvaranje konzularnih kancelarija) — relevantno tek kasno. — [Country Studies Romania–Hungary](https://countrystudies.us/romania/76.htm); [UJ thesis abstract 1965–89](https://ruj.uj.edu.pl/entities/publication/5f81d082-c5db-4380-b340-5281c0cc3b0c)
- Djerdap: sporazum SFRJ–NR Rumunija 30.11.1963 o hidroenergetskom i plovidbenom sistemu; radovi od 1964/65, prve jedinice ~1970, pun rad 1971; politicki signal udaljavanja od SSSR i bliskosti sa Titom. — [TFDD treaty text](https://gis.nacse.org/tfdd/tfdddocs/archiveApril2010/123ENG.htm); [RRI Iron Gates](https://www.rri.ro/en/features-and-reports/rri-encyclopaedia/portile-de-fier-hydro-power-plant-id168000.html)
- Faze odnosa 1948–70: neprijateljstvo → normalizacija → intenziviranje → zblizavanje; Ceausescu–Tito vise susreta 1966–69, uklj. konsultacije oko 1968. — [INIS zbornik PDF](https://inis.bg.ac.rs/lat/uploaded/tematski%20zbornici/2025/SerYugRom/11ABC25.pdf)
- Etnički: Rumunija 1956 Madjari 9,1% (~1,59M) — Transilvanija/Banat. Snapshot **nema** Madjarsku kao igrivu drzavu. — [etnicki-sastav-1960.md](file:///home/bagi/Desktop/ARMISKOP/research_notes/Balkan%201960%20istorijski%20ciljevi/etnicki-sastav-1960.md)
- Balkan 1997 `Rumunija`: `economic_power` + `status_quo`; `Madjarska`: `protect_kin` (p1). — [balkan-1997.json](file:///home/bagi/Desktop/ARMISKOP/backend/src/presets/maps/balkan-1997.json)

### Inferences
- 1960 paket: `economic_power` (p1, industrializacija + Djerdap), `status_quo` (p2, teritorijalni integritet vs madjarski irredentizam), `alliance_with` `{ stateName: "FNR Jugoslavija" }` (p3) — historical flavor autonomije i bilateralnog prijateljstva.
- **Ne** davati Rumuniji `protect_kin` za Madjare — to je madjarski, ne rumunski cilj.
- Ako se Madjarska ikad doda na mapu: njen `protect_kin` (kao 1997) + eventualno kasni 1980-ih prioritet; Rumunija ostaje `status_quo` kao kontrateza.

### Gaps
- Varsavski pakt/SSSR nisu na mapi — „autonomija u WP“ se ne moze direktno kodirati kao `independence` od saveza; samo indirektno preko odnosa sa Jugoslavijom i economic/status_quo.
- Banat kao poseban teritorijalni claim nije nadjen kao aktivna rumunska spoljnopoliticka agenda 1960–89 (Banat je unutar Rumunije; manjine lokalne).

## Which game goal kinds fit, with which params/priorities?

### Takeaway
Za 1960 start, svi cetiri susjeda treba da zadrze `status_quo`/`economic_power` kao jezgro; razlikovanje dolazi od `protect_kin` (Grcka, Albanija), `alliance_with` FNRJ (Rumunija), i **izbegavanja** `control_cities`/`unify_with`/`independence` koji bi AI gurali u ahistoricni rat ili secesiju. Max 4; prioritet 1 = najjaci weight.

### Cited Findings
- Kindovi: `independence`, `unify_with`, `control_cities`, `form_state`, `protect_kin`, `status_quo`, `economic_power`, `alliance_with`; max 4; soft lean ~0.2. — [nationalGoalPolicy.js](file:///home/bagi/Desktop/ARMISKOP/shared/government/nationalGoalPolicy.js)
- Params: `alliance_with`/`unify_with` → `stateName`; `control_cities` → `cityNames`; `form_state` → `formedStateName` + `hostStateName` (+ optional cities); `protect_kin`/`status_quo`/`economic_power` → `{}`. — [mapScenarioStateGoals.js](file:///home/bagi/Desktop/ARMISKOP/shared/game/mapScenarioStateGoals.js)
- Snapshot 1960: svi susjedi trenutno samo SQ + EP. — [current-scenario-snapshot.json](file:///home/bagi/Desktop/ARMISKOP/research_notes/Balkan%201960%20istorijski%20ciljevi/current-scenario-snapshot.json)
- 1997 kontinuitet: Bugarska/Grcka/Rumunija = SQ/EP; Albanija = protect_kin first; Madjarska = protect_kin. — [balkan-1997.json](file:///home/bagi/Desktop/ARMISKOP/backend/src/presets/maps/balkan-1997.json)

### Inferences — predlog `stateGoals` (implementabilno odmah)

**NR Bugarska** (kao 1997, sa SQ prvim jer je makedonski spor o granicama/manjinama a ne o rastu):
```json
[
  { "kind": "status_quo", "priority": 1, "params": {} },
  { "kind": "economic_power", "priority": 2, "params": {} }
]
```
- Ne: `control_cities` (Skoplje…), `unify_with` NR Makedonija, `protect_kin` (pogresan smer — Sofija porice makedonsku manjinu kod kuce).

**Kraljevina Grcka**:
```json
[
  { "kind": "status_quo", "priority": 1, "params": {} },
  { "kind": "economic_power", "priority": 2, "params": {} },
  { "kind": "protect_kin", "priority": 3, "params": {} }
]
```
- `protect_kin` = Severni Epir / grcka manjina u Albaniji (soft).
- Ne: `control_cities` albanski jug; nema Kipar na mapi za enosis.

**NR Albanija**:
```json
[
  { "kind": "status_quo", "priority": 1, "params": {} },
  { "kind": "protect_kin", "priority": 2, "params": {} },
  { "kind": "economic_power", "priority": 3, "params": {} }
]
```
- Kin = Kosovo Albanci; SQ = izolacija/suverenitet.
- Ne: `alliance_with` FNRJ; `unify_with`; `form_state` Kosovo od 1960 (previse agresivno bez schedule).

**NR Rumunija**:
```json
[
  { "kind": "economic_power", "priority": 1, "params": {} },
  { "kind": "status_quo", "priority": 2, "params": {} },
  { "kind": "alliance_with", "priority": 3, "params": { "stateName": "FNR Jugoslavija" } }
]
```
- Alliance = Tito–Ceausescu / Djerdap flavor; SQ = Transilvanija.
- Ne: `protect_kin` (to bi bila Madjarska).

**Madjarska** (samo ako se doda na mapu):
```json
[
  { "kind": "protect_kin", "priority": 1, "params": {} },
  { "kind": "economic_power", "priority": 2, "params": {} },
  { "kind": "status_quo", "priority": 3, "params": {} }
]
```
- Kao 1997; za 1960–75 Kadar je bio oprezan — SQ treci prioritet sprečava AI rat lean.

### Gaps
- Nema kind-a za „negirati manjinu / ime / priznanje“ (Bug–Mak, Gr–Mak) ni za „izolaciju od svih saveza“.
- `protect_kin` ne prima `focusStateName` u scenario normalizaciji — Albanija/Grcka ne mogu eksplicitno fokusirati Kosovo vs Albaniju.

## Any goals that should activate only after certain years?

### Takeaway
Da — vise istorijskih zaokreta (Kipar 1963–74, albanski kin posle 1981, grcki makedonski spor 1991–95, madjarsko-rumunska kriza 1980-ih) zasluzuje zakljucane ciljeve, ali **runtime danas nema `goalSchedule`**; do patcha drzati konzervativne 1960 pakete i vremenske faze samo kao dizajn note.

### Cited Findings
- Goals se seeduju jednom pri startu; nema `fromYear` unlocka (za razliku od `stanceSchedule`). — [mehanike-praznine.md](file:///home/bagi/Desktop/ARMISKOP/research_notes/Balkan%201960%20istorijski%20ciljevi/mehanike-praznine.md); [mapScenarioStateGoals.js](file:///home/bagi/Desktop/ARMISKOP/shared/game/mapScenarioStateGoals.js)
- Istorijski okviri iznad: Bugarska teze 1963; Grcka Kipar 1963–74 / EEZ 1981 / Makedonija 1991–95; Albanija raskid SSSR 1961, Kina do 1978, Kosovo 1981; Rumunija autonomija 1964/68, Djerdap 1963–71; Madjarska–Rumunija eskalacija 1980-ih.

### Inferences — predlozeni schedule (ako se uvede P0 `stateGoalSchedule`)

| Drzava | fromYear | Predlog promene | Istorijski razlog |
|--------|----------|-----------------|-------------------|
| NR Bugarska | 1963 | zadrzati SQ+EP; opciono note „makedonske teze“ | Plenum 1963 |
| Kraljevina Grcka | 1967–74 | privremeno jaci SQ / nizi EP (hunta, Kipar) | Hunty + Kipar krize |
| Kraljevina Grcka | 1981 | EP prioritet ↑ (EEZ) | Pristup EEZ |
| Kraljevina Grcka | 1991 | ako postoji nezavisna Makedonija: SQ p1, **bez** alliance_with | Spor o imenu |
| NR Albanija | 1961 | SQ dominantan (raskid SSSR) | Izolacija |
| NR Albanija | 1978 | EP jos nizi / SQ jaci | Raskid Kina, autarkija |
| NR Albanija | 1981 | `protect_kin` → p1; opciono unlock `form_state` Kosovo host NR Srbija | Kosovo Spring |
| NR Rumunija | 1964–68 | unlock/potvrdi `alliance_with` FNRJ + EP | Autonomija + Tito |
| Madjarska (ako postoji) | 1985+ | `protect_kin` p1 tvrdo | Transilvanijska kriza |

**Bez schedule mehanike:** ne seedovati `form_state` Kosovo ni grcke `control_cities` od 1960 — bolje praznina nego ahistoricni AI rat. Continuity sa 1997: Albanija vec ima `protect_kin` first (odgovara post-Hoxha/1990s); Bugarska/Rumunija/Grcka ostaju SQ/EP.

### Gaps
- Tacan API za goal schedule jos nije implementiran (samo predlozen u mehanike-praznine kao P0).
- Off-map ciljevi (Kipar, NATO, Kina) ne mogu biti year-gated unutar postojećih kind-ova.
