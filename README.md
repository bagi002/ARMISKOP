# ARMISKOP

ARMISKOP je web aplikacija za simulaciju virtuelnog vojno-politickog sveta.
Korisnik je game master ("bog simulacije") koji vodi ceo svet i odluke svih drzava.
Glasanja u UN, sankcije i mirovni sporazumi prikazuju stavove aktera i posledice
njihovih odluka, kako bi simulirani svet bio uverljiv i pregledan.

**Tiketi = GitHub Issues** (ne MD). Grane: `main` + `dev`; rad sa `dev`, PR u `dev`.
Vidi [`CONTRIBUTING.md`](./CONTRIBUTING.md) i [`AGENTS.md`](./AGENTS.md).

U ovoj fazi implementiran je osnovni kostur sistema sa:
- React frontend aplikacijom
- Node.js + Express backend API-jem
- SQLite skladistenjem podataka za simulacije

## Trenutno implementirano
- **Mirno raspuštanje konfederacije** (REQ-SW-945..947): članica na kartici **Odnosi** otvara pregovore,
  navodi pravnog nasljednika i raspodjelu trezora, vojski, jedinica, naoružanja i obaveza. Članice mogu poslati
  kontra-ponudu ili glasati o prikazanoj verziji. Usvojeni sporazum primjenjuje strukturisanu raspodjelu, a
  tekst dodatnih odredbi čuva se u istoriji pregovora.
- Pocetna stranica je **glavni meni igre** (REQ-SW-569, REQ-SW-959) preko cijelog ekrana, sa mirnom kartom u pozadini:
  **Nastavi** nudi posljednju otvorenu SP ili običnu MP partiju, odnosno najnoviju dostupnu partiju tih modova.
  **Nova igra** nudi Samostalnu i Mrežnu igru (Beta). GM i GM multiplayer prikazani su kao „Uskoro“
  i privremeno nedostupni pri kreiranju. Prethodno sačuvane GM partije otvaraju se kroz **Učitaj partiju**
  i ne mijenjaju izbor za **Nastavi**. Ispod glavnih radnji je mirniji red **Scenariji**, **Editor mapa** i
  **Podešavanja** (paleta boja Standardne/Roza, prečice i jačina zvuka, pamti se i važi u cijeloj igri).
  Zvuk (REQ-SW-1413) ima pet kratkih zvukova; 0 ga isključuje. Datoteke su u `frontend/public/sounds/`, a ponovo ih pravi
  `node frontend/scripts/generateSounds.mjs` (traži `ffmpeg`). Muzika u pozadini (REQ-SW-1429) ima svoj klizač i „Sljedeća numera“.
  Četiri mirne i tri ratne numere su iz igre 0 A.D. (Wildfire Games, [CC BY-SA 3.0](http://creativecommons.org/licenses/by-sa/3.0/)).
  Nova numera traži datoteku u `frontend/public/music/`, red u `frontend/src/utils/musicTracks.js` i red u `frontend/public/music/LICENSE.md`.
  Desno je pregled posljednje partije (ime, mod, potez, datum; u MP-u kao koji igrač nastavljaš), a bez nje
  „Prva partija“, broj pauziranih GM partija ili greška sa „Pokušaj ponovo“ i putem do „Učitaj partiju“.
  Strelice ili W/S preskaču neaktivne stavke, Enter potvrđuje, Esc vraća nazad.
- **Učitaj partiju** i **Scenariji** (REQ-SW-960): spisak lijevo, izabrana stavka desno. U biblioteci su SP, MP i
  sačuvane GM partije sa oznakom moda; pregled pokazuje kartu scenarija (ili neutralan pregled), naziv, mod, datum i
  ulogu, a „Nastavi“ / „Uđi u partiju“ otvara partiju. U katalogu „Pokreni“ otvara čarobnjak sa tom mapom, nedostupan
  scenarij kaže zašto, a „Nova mapa“ i „Uredi“ vode u editor. Strelice biraju, Enter otvara, Del briše uz potvrdu,
  Esc vraća u meni.
- **Čarobnjak nove igre** (REQ-SW-961): Način igre → Scenarij → Države → Pregled. „Samostalna igra“ bira jednu
  državu, „Mrežna igra“ uređuje igrače i dodjeljuje im države; GM modovi su „Uskoro“, a pauziran ili nepoznat
  `?mode=` ostaje na izboru uz poruku. Povratak kroz korake čuva unos; promjena scenarija prenosi državu po imenu
  ili kaže zašto raniji izbor više ne važi. Pregled prikazuje naziv, početnu godinu i dodjelu kao u zahtjevu, a
  greška fokusira prvo neispravno polje.
- **Jedan stil igre** (REQ-SW-1471, REQ-SW-1472): svaki ekran, prozor i poruka su na Komandnom stolu, u svim modovima. Izbora
  prikaza nema; igrač bira samo paletu Standardna ili Roza. Fontovi Source Serif 4 i Source Sans 3 su
  u `frontend/src/assets/fonts` (OFL licence uz njih), pa igra ispravno prikazuje slova i bez interneta.
- Dizajn sistem igre (REQ-SW-571, REQ-SW-618, REQ-SW-620): tokeni samo `--ui-*` u `frontend/src/styles/ui-tokens.css`
  (stari aliasi `--text-*` / `--bg-*` / `--accent` uklonjeni; mapa u `Docs/analysis/ui_token_replacement_map.md`).
  Bazne komponente u `frontend/src/components/ui` (GamePanel, SectionHeader, GameButton, Chip, StatTile, GameTabs,
  DataTable, GameModal, ConfirmDialog, Tooltip, EmptyState, LoadingState, ErrorState, `useToast`). Igraciki
  ekrani (drzava, vojska, bitke, rat, mir, statistika) koriste DataTable; ucitavanje ide preko LoadingState.
  Kartice grada, UN-a i odnosa povezuju tastaturni izbor s pripadajućim sadržajem. Filteri ratova označavaju izabranu opciju.
  U dev rezimu (`npm run dev`) stranica **http://localhost:5173/dev/ui** prikazuje sve komponente.
- **Zajedničke kontrole i stanja** (REQ-SW-952): `GameButton busy`, `DataTable` (`numeric`, `longText`, `stickyHeader`,
  `emptyAction`), `FormField` (labela, pomoć, greška) i `ViewState` (učitavanje, greška sa „Pokušaj ponovo“, prazno,
  sadržaj). `GamePanel main` je jedan glavni panel ekrana.
  Sva stanja u obje palete vide se na `/dev/ui`.
- Cetiri moda igre (REQ-SW-570): `gm` (GM sandbox), `gm_multiplayer` (igraci dijele sve drzave),
  `single_player` i `multiplayer` (igraci + AI drzave). Pravila modova su u `shared/game/gameModes.js`.
  Pri prvom pokretanju backend jednom prepisuje stare partije: `single` -> `gm`, `multiplayer` -> `gm_multiplayer`
  (marker `game-modes-v1` u tabeli `armiskop_data_migrations`). Lista partija prikazuje oznaku moda u boji.
  Pauza kreiranja GM režima primjenjuje se na sve ulaze u čarobnjak, dok postojeće GM partije ostaju dostupne.
- Aktivno dugme za pregled postojecih simulacija
- Stranica za kreiranje simulacije
  - naziv simulacije
  - pocetna godina
  - automatsko dodavanje narednog polja za drzavu cim je prethodna drzava popunjena
  - unos obicne drzave sa budzetom u EUR i teritorijom u km^2 (1 km^2 = 1 jedinica)
  - unos konfederacije vec pri kreiranju simulacije, sa novokreiranim clanicama, njihovim budzetima, teritorijama i procentom budzeta ka konfederaciji
- Automatsko preusmeravanje posle kreiranja na pocetnu stranicu nove simulacije
- Stranica pregleda sacuvanih simulacija sa otvaranjem i brisanjem konkretne simulacije uz potvrdu
- Nova igra (REQ-SW-579, REQ-SW-612): glavni meni -> "Nova igra" vodi kroz ekrane Mod -> Mapa -> Drzave -> Brifing
  (Esc nazad, Enter dalje). Na koraku Drzave biras **konfederaciju** (republike vodi AI), **jednu republiku**
  (KF i ostale AI) ili obicnu drzavu; default u SP je konfederacija. U SP/MP igrac koji vodi KF moze **jednom**
  u partiji (panel na "Moja drzava") preuzeti AI republiku — KF tada preuzima AI. Kada se KF raspadne na
  posljednju clanicu, igrac automatski vodi tu clanicu; poslije mirnog raspustanja vodi pravnog nasljednika i
  4 poteza moze **jednom** preci na drugu bivsu republiku bez igraca ili izabrati „Ostajem“ (REQ-SW-1319,
  `POST /api/simulations/:id/multiplayer/dissolution-choice`). Partija se pravi samo iz mape
  kataloga. SP/MP dodjeljuju slotove igračima. Nedostupan ili nepoznat `?mode=` vraća na izbor moda uz očuvanje dostupne unaprijed izabrane mape. API: `POST /api/simulations` sa
  `{ name, startYear, mode, mapTemplateId, players, stateControl }` (kljucevi `s0`, `s0m2`, …)
- GM multiplayer (REQ-SW-581): igraci dijele sve drzave mape; uz ime drzave (tabela, legenda mape, diplomatija) stoji
  cip vlasnika u boji igraca ("Ti" za tvoje drzave); u SP/MP nema cipa "AI" (REQ-SW-604), a u GM-u AI drzave i dalje nose cip "AI"
- Ratovi i bitke (REQ-SW-1303) odvajaju aktivne predmete, pregovore i arhivu, s povratkom na mapu ili vojsku.
  Kartica „Prijetnje“ (REQ-SW-1441) reda susjede po opasnosti sa razlogom i predlaže korak; u miru se ekran otvara na njoj.
- Statistika (REQ-SW-1307) povezuje pokazatelj, period, izabrane države i iste podatke u grafikonu i tabeli.
- UN (REQ-SW-1412) se otvara na Pregledu: glasanja sa posljedicom za tvoju državu, pravila koja važe za nju i eventualni
  prekršaji. Glasa se na kartici. Kad se ništa ne glasa, tu su novi predlog i posljednje odluke; nečlanica podnosi zahtjev za prijem.
  Dosije, važeće i završene rezolucije ostaju na kartici Rezolucije (REQ-SW-1306).
- Registri Svijeta (REQ-SW-1305) čuvaju izbor, filtre i povratak iz detalja države, grada, univerziteta ili inženjera.
  Registar država (REQ-SW-1442) ima šest kolona i republike pod svojom konfederacijom; „Prikaži budžet i vojsku“ dodaje ostalo.
- Nabavka (REQ-SW-1304) povezuje kasu kupca, dostupnost, cijenu i rok ponude. Povratak iz ugovora vodi na prethodni filter.
- Ratna soba (REQ-SW-590, REQ-SW-629): kartice ratova sa stranama u bojama drzava, dosije rata i takticki pregled
  bitke; carobnjak mira, uredi rat/ucesnike, odobravanje kruga i povlacenje su GameModal (UI kit, so-note,
  ui-modal-actions); pregovori su GamePanel kartice sa Prihvati / Odbij / Kontra; Esc u carobnjaku mira vraca korak
  nazad (zatvara tek na prvom koraku)
- Detalj bitke kao ratna soba (REQ-SW-627): strane jedna naspram druge u bojama drzava, front i odnos snaga u jednoj
  traci, panel odluka (Pojacaj, Povuci se, Zavrsi bitku, Ponudi mir) sa posljedicom ispod dugmeta, runde kao
  vremenska linija sa gubicima, gubici u jednoj tabeli i mapa okoline; tab Jedinice nosi naoruzanje i jedinice.
- Ministarstvo spoljnih poslova (REQ-SW-591): kartice drzava sa odnosom prema mojoj drzavi u bojama, plocice i tabovi
  diplomatije; UN u tokenima igre, hronika u ljusci (izdanja i strelicama), statistika sa provjerenom paletom grafikona
- Modali, potvrde i obavjestenja (REQ-SW-592): svi modali su GameModal, potvrde su dijalog igre (bez potvrde pregledaca),
  ishod akcija stize kao Toast; polja formi, stara dugmad i tabele imaju zajednicki izgled na tokenima
- **Vidljiva promjena (REQ-SW-1414):** poslije radnje ili poteza kasa se odbroji do novog iznosa, promijenjeni red tabele kratko zasvijetli, a
  trake klize. Sistemsko smanjeno kretanje to gasi.
- **Prelazi (REQ-SW-1415):** linija klizi do izabrane kartice, sadržaj ulazi iz njenog smjera, a prozori, ladica depeša i meni pauze izblijede pri zatvaranju.
- **Komandni sto (REQ-SW-1283, REQ-SW-1284, REQ-SW-1285):** jedini stil igre, pravila su u `Docs/stil/komandni-sto.md`.
  **Odnosi** na kartici države imaju stalnu traku kartica, registar lijevo i dosije ponude desno.
  Kartice su Države, Pregovori i Arhiva, a dosije države ima odjeljke Odnos, Sporazumi, Ambasada, Sunarodnici i Istorija.
  Registar ima filtere „Ima sporazum“, „Ima ambasadu“ i „Naši sunarodnici“, a članice konfederacije otvara dugme u traci
  Odnosa (REQ-SW-1288, REQ-SW-1364). U Samostalnoj i običnoj
  Mrežnoj igri je glavni meni na svakoj stranici u gornjoj traci: Središte, Mapa, Država, Vojska i Svijet, a druga
  traka nosi odredišta izabranog ulaza (REQ-SW-1292), a desno ime države i povratak. Ispod je najviše jedna traka modula sa karticama i
  sažetkom, pa radni sadržaj počinje oko 150 px od vrha ekrana 1920 × 1080 (REQ-SW-1348). „U kasama“ u gornjoj traci prati svaku izmjenu tokom poteza
  (gradnja, ulaganja), a iznos i promjena do kraja poteza dolaze iz istog zapisa finansija (REQ-SW-1323). Posmatrač bez države dobija objašnjenje pod Državom i puni registar pod Vojskom. GM ima istu
  gornju traku sa svim odredištima. Središte u SP-u i običnom MP-u prikazuje kadar izabrane države i vidljivo susjedstvo,
  red odluka po roku i novinski pregled posljednjeg izdanja Hronike.
  Iz pregovora se vraća na izabranu odluku, a pri prekidu veze označava posljednje dostupne podatke (REQ-SW-1293). Stil stoji na
  `<body data-ui-style="komanda">` (`ks-*.css`, `components/komanda/`). Na `/dev/ui` (samo razvojni režim) su sva stanja komponenti. U Odnosima su glasovi, raspodjela i odredbe raspuštanja u izvještaju.
  Zatvaranje izvještaja čuva izbor u registru (REQ-SW-1287). **Svijet → Odnosi i sporazumi** prikazuje javne odnose svih država na karti, uz zasebnu karticu važećih sporazuma.
  Klik na teritoriju bira državu, a jačina crvene ili zelene nijanse prati vrijednost odnosa. Ponude i odgovori su u Odnosima države (REQ-SW-1289).
  Pošta i registar otvaraju isti dosije ponude u Pregovorima. Povratak čuva izabranu poruku, registar ili matricu.
  U pošti su strane i rok u redu ponude, a sažetak izabranog predmeta je uz listu kad postoji.
  Poslije prihvaćenog ujedinjenja dosije ostaje dostupan kod države nasljednice (REQ-SW-1291).
  Za zajedničke testove prije parcijalnog izdanja pokreni
  `npm --prefix backend run test:ui-release` iz root foldera. Prati [postupak provjere i povratka](Docs/stil/provjere-izdanja.md) (REQ-SW-1286).
- **Država → Pregled i Teritorija (REQ-SW-1295):** Pregled otvara gradove, a kartica Narod prikazuje stanovništvo i obrazovanje izabrane države.
  U Teritoriji se biraju Gradovi ili Fabrike. Povratak iz dosijea zadržava državu, stavku i opseg registra.
- **Narod → Gdje su inženjeri (REQ-SW-1448):** traka dijeli inženjere na vladu, fabrike, diplomate i slobodne. Klik otvara taj spisak, a „Prikaži slobodne“ spisak slobodnih.
- **Ekonomija → Novac (REQ-SW-1449):** grafikon pokazuje kasu kroz 12 poteza i procjenu sljedećeg. Ispod su do tri poteza koje možeš odmah platiti, sa dobitkom.
- **Država → Odnosi (REQ-SW-1450):** dosije ima skalu od −100 do +100 sa nivoima i vrijednošću sljedećeg poteza. Republike su u registru jedan red koji se otvara.
- **Vojska → Ratovi i bitke → rat (REQ-SW-1451):** pregled počinje tokom rata po bitkama i zemljom koju strane drže, a gubici obje strane su u jednoj tabeli.
- **Ratna soba bitke (REQ-SW-1452):** karta se otvara na radijusu bitke, a jedinice van nje su prigušene. „Ko je bliži porazu“ kaže na kojoj snazi koja strana gubi.
- **Grad → Fabrike, Univerziteti i Infrastruktura (REQ-SW-1453):** ulaže se jednim klizačem koji ide do onoga što kasa plaća. Odmah se vide cijena, novi nivo i učinak, a kad novca nema, i put do prenosa u kasu.
- **Obrada poteza (REQ-SW-1454):** dok traju odluke, ekran piše koja se grupa obrađuje, a poslije 10 sekundi i da veliki svijet traje duže.
- **Hronika (REQ-SW-1455):** na naslovnoj se izdvaja najvažnija priča o igraču, sa najviše jednom radnjom dok predmet traje („Otvori pregovor“, „Pogledaj rat“, „Otvori odnose“). Zapis izdanja je isti za sve.
- **Podešavanja (REQ-SW-1456):** „Veličina teksta“ (normalna ili veća) i „Hronika poslije poteza“ (otvori sama ili samo obavijesti). Važe odmah i pamte se na računaru.
- **Narod (REQ-SW-1457):** red u tabeli gradova bira grad, a panel na ploči Obrazovanje pokazuje njegove podatke i radnju „Izgradi univerzitet“ sa cijenom. Okupiran grad pokazuje razlog.
- **Nabavka (REQ-SW-1458):** kartica „U toku“ spaja pregovore i tendere po roku, a izabrani red desno otvara detalj sa svim radnjama. Broj na kartici je ono što čeka odgovor. Adrese `?tab=negotiations` i `?tab=tenders` otvaraju isti spisak sa filterom.
- **Statistika (REQ-SW-1459):** početni izbor su moja država i pet najjačih suparnika po pokazatelju; sačuvan izbor ima prednost. Oznake na grafikonu pokazuju početak i kraj rata i nezavisnost iz objavljene Hronike i mogu se isključiti.
- **Statistika (REQ-SW-1780):** uz ekonomiju i drustvo prikazuje i broj razvojnih kompanija, naucnih centara i inzenjera po potezima; potezi prije uvodjenja nemaju vrijednost.
- **Biblioteka partija (REQ-SW-1460):** uz svaku partiju stoje moja država, kasa, potez, datum i vrijeme igranja, a izabrana pokazuje sadašnju kartu. Nova Samostalna igra predlaže ime po državi i godini, npr. „Jugoslavija 1945“.
- **Editor mapa (REQ-SW-1461):** lijevo su koraci i svojstva mape, u sredini karta, desno alati ili izabrani predmet. U koracima Države, Nacionalnosti i Scenario uređuje se samo izabrana država, a izbor ostaje isti kroz korake. Popis alata i prečica je u [16-editor-mapa.md](Docs/analysis/ui-ux-2.18/16-editor-mapa.md).
- Stilovi (REQ-SW-593, REQ-SW-620): sve boje su tokeni u `frontend/src/styles/ui-tokens.css`, tema "Roza" je
  `ui-theme-pink.css` (mijenja i nekadasnje stare ekrane); nijedan CSS fajl nema vise od 200 linija; stari
  tokeni nisu dozvoljeni van fajlova tokena (`stylesConsolidation.test.js`). Igra je namijenjena iskljucivo za PC.
- Stvarna geografija (REQ-SW-594): "Balkanika" i "Balkan 1997" imaju stvarne granice, gradove i rijeke (Natural Earth);
  u editoru mapa korak Raspored ima cetku (dodijeli drzavi, dodaj kopno, napravi more), a svaka generisana mapa se moze zamrznuti
- **Tekst sa kvačicama** (REQ-SW-1437, Issue #873): poruke, obračun, Hronika i nazivi na ugrađenim mapama pišu se sa č, ć, š, ž, đ i
  ijekavicom. Započete partije zadržavaju ranije nazive i zapise. Pretraga ne razlikuje kvačice („nis“ nalazi „Niš“).
  Novi tekst provjerava `backend/test/qa/playerTextKvacice873.test.js`.
- Ugradjene mape (REQ-SW-595, REQ-SW-640): Balkanika (start 1945; ranije Balkan 1960 / Balkan 1950), Balkan 1997 (bez Jugoslavije; BiH = RS+FBiH; +Mađarska),
  Srednja Evropa 2000, Zapadna Evropa 2000 i Skandinavija 2000 sa stvarnom geografijom, plus Westeros i Srebrno more.
  U Balkanici AI Srbija, Hrvatska i Albanija vlade u egzilu (RSK, RS, Herceg-Bosna, Kosovo) finansiraju i odobravaju im
  jedinice i ustanak tek po scenarijskim uslovima (izlazak iz KF, nezavisnost domacina, odlazak JNA, godine od SRJ;
  REQ-SW-1279). Za igraca to nisu ogranicenja.
  Nova stvarna mapa se pravi iz Natural Earth GeoJSON-a (github.com/nvkelso/natural-earth-vector, folder geojson):
  `node backend/scripts/maps/buildRealMapPreset.js backend/scripts/maps/configs/<mapa>.json <folder-sa-geojson>`
  (konfederacije i lokalni geojson za clanice su podrzani). Pocetna godina partije je od 1 do 2500.
- Trziste, kompanije i obrazovanje (REQ-SW-589, REQ-SW-630, REQ-SW-633, REQ-SW-634): market sa GameTabs (Ponude, Pregovori, Tenderi, Pregled, Statistika, Arhiva), karticama oruzja/tendera/ugovora kao GamePanel, ugovorima vojske kao DataTable i kalendarom rata kao vremenskom linijom, kompanije
  na UI kitu (GameTabs traka, DossierHeader + GameTabs detalj, kartice firmi i rang lista DataTable, GM forme kao GamePanel); univerziteti i inzenjeri na UI kitu (DataTable, GamePanel kartice,
  EmptyState, FillBar/SegmentFillBar SVG trake, dosije inzenjera DossierHeader, indeks znanja StatTile+SVG, NationalityCard GamePanel)
- Imenici univerziteta i inženjera (REQ-SW-1070..1074): pretraga, filteri i sortiranje su u adresi, red stanja pokazuje
  broj i aktivne filtere uz „Poništi filtere“, a tabela i kartice dijele isto sortiranje. Univerzitet otvoren iz imenika
  ima „Nazad na univerzitete“ u zaglavlju dosijea grada. Tuđi univerziteti su red bez linka (REQ-SW-1194), bez oznake pored
  imena; pristup kaže panel detalja (REQ-SW-1315, Issue #751).
- Tabela država (REQ-SW-1317, Issue #749): pored imena države nema oznaka; prigušen red ispod imena kaže
  „Konfederacija · N članica“ ili „Članica: ime KF“ i „Tvoja država“ / „Igrač X“ (GM: „Vodi AI“). Pristup tuđoj
  državi pokazuje panel detalja.
- Tabela gradova (REQ-SW-1316, Issue #750): pored imena grada je samo zlatni znak ★ glavnog grada; okupacija je u koloni
  prihoda, a fabrike koje padaju nivo u koloni fabrika. Tuđi grad je red bez linka.
- **Statistika i hronika** (REQ-SW-1080, REQ-SW-1081): kartica, period, država i pokazatelj statistike su u
  adresi (`?tab=`, `?period=`, `?state=`, `?metric=`). Svaki grafikon ima jedinicu, stalnu legendu sa vrijednostima, izbor
  poteza strelicama (Home/End, Esc briše izbor) i prekidač „Tabela po potezima“ za preciznu usporedbu. Hronika čuva
  izabrano izdanje (`?turn=`) i filtere u adresi; traka čitača nudi „Novije / Starije izdanje“, a „Otvori hroniku“ u
  Središtu i „Arhiva hronike“ poslije poteza otvaraju baš to izdanje. Samo izdanje je novinski list koji se lista (REQ-SW-1379).
- **Izdvajanja za vojsku** (REQ-SW-1294): u Statistici su to dva pokazatelja grupe **Vojska**, kao i ostali:
  „Izdvajanja za vojsku (% BDP-a)“ i „Izdvajanja za vojsku (12 mjeseci)“ (mil./mlrd. EUR). Svaki zatvoreni potez nosi
  zbir posljednjih 12 mjeseci (rashodi grupe „Vojska“ i bruto prihod istih poteza), pa je najnovija vrijednost uvijek
  posljednja godina, a grafikon i tabela kartice Države daju istoriju. Stara adresa `?tab=military` otvara taj
  pokazatelj na kartici Države.
- **Vlada u egzilu skrivena** (REQ-SW-1140..1142): u Samostalnoj i Mrežnoj igri tuđa vlada u egzilu (država bez
  teritorije) ne pojavljuje se u tabeli Države ni u Statistici (Države, Vojske). Svoju
  državu u egzilu igrač i dalje vidi; GM i GM multiplayer vide sve države. Mehanike egzila se ne mijenjaju.
- **Neutralne vijesti o naoružavanju u egzilu** (REQ-SW-1160, REQ-SW-1161): hronika ne pominje vladu u egzilu (ni
  ustaničku) kad jača njena vojska. Umjesto toga objavljuje „Primijećene naoružane grupe“ ili „Zabilježen šverc
  naoružanja“ na području država koje drže njene okupirane gradove (uz do tri grada). Ostale vojne vijesti o njoj
  (gubici, rasformiranje, rangiranje vojske) se ne objavljuju; vijest o ustanku ostaje javna.
- **Magla rata za gerilu** (REQ-SW-1150..1152): u Samostalnoj i Mrežnoj igri tuđa gerilska jedinica se na mapi i u
  odgovorima API-ja vidi samo kada je na istom ili susjednom polju kao tvoja jedinica ili kada se bori u tvojoj bitki.
  Matična država (vlasnik, osnivač ili sponzor vlade u egzilu) svoju gerilu vidi uvijek; GM i GM multiplayer vide sve.
  Pravilo je u `shared/map/guerrillaFog.js`, a legenda mape ga objašnjava uz maglu rata.
- **Napad na uočenu gerilu** (REQ-SW-1170..1173): desni klik na uočenu tuđu gerilsku jedinicu nudi „Napadni gerilu“.
  Napada država u ratu sa vladom u egzilu (ishod je obična bitka) ili država na čijoj teritoriji gerila djeluje, i bez
  rata (ishod je okršaj sa postojećim gubicima i povlačenjem). Skrivena gerila se u Samostalnoj i Mrežnoj igri ne može
  napasti; jedinice prate gerilu dok je vide, a kada izmakne, staju na zadnjem poznatom polju. Pravila su u
  `shared/movement/guerrillaAttackPolicy.js`.
- Stranica grada (REQ-SW-635, REQ-SW-1580): kartice Pregled, Privreda, Nauka i Stanovništvo, fabrike i univerziteti sa uskim
  spiskom i detaljem istog oblika, odluke sa cijenom i ishodom ulaganja
- Vojska u stilu igre (REQ-SW-588, REQ-SW-626): lista vojski kao sortabilna tabela sa sazetkom; dosije vojske
  (ArmyBanner) u boji drzave sa popunom, bitkom i GameTabs. Pregled ima pokazatelje i listu "Sta fali" (jedinice
  ispod 70% popune, istroseno/zastarjelo oruzje). Sema cuva NATO oznake uz traku popune i oznake U bitci / Na mapi;
  detalj oruzja je bocni GameModal. Tabela oruzja ima jedan meni Akcije po redu; modali transfera, MOD,
  povlacenja i konverzije imaju pregled posljedice. Kupovina/tenderi nisu dirani. Potvrde idu kroz ConfirmDialog.
- **Pregled vojske** (REQ-SW-1431): tri ploče odgovaraju na tri pitanja. „Koga imam“ broji jedinice po vrsti i ljude u aktivnom
  i rezervnom sastavu. „Šta mi fali“ za svaku kategoriju kaže ima, treba i stvarno fali, sa jednim dugmetom: „Popuni iz Rezerve“
  ili „Naruči“. Na traci je crta ono što jedinice traže: lijevo od nje crveno je manjak, a desno je višak sa brojem komada
  (REQ-SW-1509). U dnu te ploče je tabela stanja naoružanja: po kategoriji procenat i broj komada koji su u redu, pohabani, zastarjeli, za modernizaciju i samo za
  zamjenu (REQ-SW-1502, REQ-SW-1506). Broji se samo oprema u jedinicama; Rezerva ne ulazi (REQ-SW-1514).
  „Koliko vrijedi i košta“ daje poene, odnos KoV prema RV i PVO, poene i udio svake vrste naoružanja
  (REQ-SW-1462) i trošak; klik na trošak otvara razradu i spremnost. Sve jedinice su u Raspored → Spisak, gdje ih klik na zaglavlje kolone reda.
- **Zastarjelo i pohabano naoružanje** (REQ-SW-1500, REQ-SW-1503): tabela kategorija u Naoružanju ima kolonu „Za obnovu“ sa procentom i
  brojem komada, a crveno je ono što se više ne može modernizovati. Pohabano je stanje ispod 70%, a zastarjelo komad koji vrijedi
  manje od 60% prosjeka ponude iste kategorije na tržištu (REQ-SW-1511). Klik na polje pokazuje samo tu opremu, a u spisku takav tip nosi
  oznaku „za zamjenu“. Dok je „Za obnovu“ uključeno, „Za modernizaciju“ i „Za zamjenu“ ostavljaju samo taj dio (REQ-SW-1518). Za cijelu vojsku se Rezerva ne broji, a svoje stanje pokazuje kad izabereš baš nju (REQ-SW-1514). Kolona „Poeni“ daje zbir poena i udio svake kategorije u izabranom čvoru (REQ-SW-1507).
- **Dosije vojske na Komandnom stolu** (REQ-SW-1302): Pregled vodi od manjka do registra kategorija.
  Sažeta tabela naoružanja već pokazuje poene po komadu (REQ-SW-1329).
  „Tehnički podaci“ širi tabelu napadom, odbranom i zdravljem, klik na red otvara dosije tipa,
  a popuna piše ispod naziva. Broj ljudi, elitnost i automatska popuna mijenjaju se u Rasporedu (REQ-SW-1503). Poeni pušaka (ispod 1 po komadu) i male
  karakteristike ostaju sa decimalama, pa puška ne izgleda kao da vrijedi nula poena (REQ-SW-1328).
- **Stablo vojske** (REQ-SW-1370): Vojska → Raspored otvara organizaciju cijele vojske, ili samo Kopnene vojske odnosno
  RV i PVO. Karticu prevuci na drugu formaciju da je premjestiš, na karticu vojske za vrh, ili na „+“ za novu formaciju.
  Klik bira, Ctrl dodaje, Shift bira niz, dvoklik otvara naoružanje, a svi brojevi se vide kada pokazivač zastane na
  kartici. Riječi u nazivu se ne lome ni u najužoj kartici. „Cijeli ekran“ otvara stablo preko cijele igre, sa radnjama za izbor na dnu; Esc ga vraća.
- **Ploča rasporeda** (REQ-SW-1417): Stablo, Karta i Spisak imaju isti izbor, pretragu i vid vojske. Desno je uvijek jedna
  ploča: bez izbora kaže šta se može, a uz izbor nudi brze radnje. Uz Stablo i Spisak (REQ-SW-1469) to su
  Premjesti, Nova formacija, U rezervni sastav ili Aktiviraj, Popuni, Modernizuj i Izmijeni. Na Karti (REQ-SW-1470) prvo stoje
  naređenja: izaberi Kreni, Napadni ili Garnizon, pa klikni cilj (grad možeš izabrati i u spisku), a ispod su Zadaj prostor i
  rezervni sastav. Ostalo je pod „Još“. Povratak je na vrhu ploče, a isto radi i Esc.
- **Formacije vojske** (REQ-SW-1360 do REQ-SW-1363): Raspored → Spisak daje iste jedinice u tabeli, uz kartu i radnje.
  Izabrane jedinice jednim klikom prelaze u drugu ili novu formaciju, popunjavaju se iz Rezerve, dobijaju elitnost,
  automatsku popunu i naređenja, ili se okupljaju u gradovima oko sredine izbora. Na glavnoj
  mapi isto radi „Promijeni sastav“.
- **Karta i reorganizacija vojske** (REQ-SW-1375, REQ-SW-1376, REQ-SW-1432): Raspored → Karta je preko cijele površine i
  pokazuje teritoriju koju svaka formacija stvarno drži, istu kao na glavnoj mapi. Uz kartu biraš Brigade, Divizije ili
  Armije. Klik na teritoriju bira formaciju i tada se vide njene jedinice; „Jedinice“ prikazuje sve. „Reorganizacija“ u spisku formacija nudi „Male izmjene“, „Novi
  sastav“ i „Premještanje“ dalekih jedinica u bliži grad; „Sada / Poslije“ pokazuje ishod prije potvrde. Izabrana jedinica
  prelazi u drugu formaciju sa „Premjesti“ ili „Prebaci ovdje“ u spisku formacija.
- **Prostor u RV i PVO** (REQ-SW-1497): na Karti, uz „RV i PVO“, biraš Avijaciju ili PVO. Svoj prostor ima i eskadrila ili PVO
  bataljon koji nije ni u jednoj formaciji. Izbor jedinice sam prebacuje kartu na njen rod i ističe prostor koji pokriva.
- **Prostor formacije** (REQ-SW-1377): na Karti izaberi brigadu ili diviziju, pa „Zadaj prostor“ i zaokruži ga mišem. Svaka
  brigada dobija svoj povezan dio, a jedinice gradove u njemu; potvrda šalje sve odjednom. Zadati
  prostor je isprekidana linija, a obojeno ostaje ono što formacija drži dok jedinice ne stignu. „Rasporedi ponovo“ vraća jedinice
  koje su napustile prostor.
  Dok crtaš, isprekidano se vide već zadati prostori svih formacija istog ranga, i u RV i PVO (REQ-SW-1515).
- **Mir i gradovi** (REQ-SW-1433): dok država nije u ratu, prijedlog rasporeda svakom bataljonu daje grad, a kada ih u prostoru
  nema dovoljno, više bataljona dijeli isti. Bataljon možeš i dalje ručno poslati na teren; Raspored to samo napomene i nudi
  „Pošalji u gradove“.
- **Pomjeranje granice** (REQ-SW-1434): na Karti mišem uhvati granicu između dvije brigade, divizije ili armije i pomjeri je.
  Susjed gubi koliko druga dobije, a karta i ploča odmah pokazuju koji bi bataljoni krenuli i kuda. „Potvrdi granice“ šalje sva
  naređenja odjednom, a „Poništi“ ili Esc vraća granicu. Boja se mijenja kako bataljoni stižu; dotle je cilj isprekidan.
- **Naoružanje vojske** (REQ-SW-1435): iznad izabrane jedinice piše šta fali i jedno dugme za to: „Popuni iz Rezerve“,
  „Zamijeni jačim“ ili „Naruči“. Tabela po kategoriji pokazuje ima / treba, najslabije i najjače naoružanje i šta ima u
  Rezervi. Zamjena prvo pokaže koliko poena donosi, pa traži potvrdu. „Najslabije prve“ lijevo reda jedinice po popuni.
- **Kartice vojske** (REQ-SW-1371 do REQ-SW-1374): Naoružanje cijele vojske ima izbor „Za obnovu“. Nabavke
  pokazuju ugovore i šta stiže i dospijeva u narednim potezima. General se uključuje jednim od tri stila (Štedljivo,
  Uravnoteženo, Borbeno), uz pregled izmjena prije primjene; svaka opcija se i dalje podešava zasebno.
- **Vojske** (REQ-SW-957): spisak „Moje vojske“ / „Sve vojske“ sa filterom Moje/Sve i brojem,
  tabelom kao glavnim panelom i stanjima učitavanja, greške (Pokušaj ponovo) i praznog spiska. Detalj ima putanju
  „Moje vojske › ime“, „Nazad na mapu“ kada se došlo sa mape i „Naruči naoružanje“. Na kartici Raspored je desno
  stalni panel „Izabrana jedinica“ (desni klik ili „Detalji“ ga fokusira); „Otvori u rasporedu vojske“ sa mape
  otvara baš tu jedinicu. Nabavke imaju filter Aktivne / Završene i otkazane i ponovni pokušaj.
- **Ratovi, bitke i mir** (REQ-SW-958): spisak „Ratovi i bitke“ sa filterom Aktivni / Mir u toku /
  Istorija (i Svi / Moji) u glavnom panelu; kartica čija ponuda čeka tebe vodi pravo na „Odgovori na ponudu“. Rat i
  bitka imaju sažeto zaglavlje sa putanjom „Ratovi i bitke › rat › bitka“, statusom kao tekstom i „Nazad na mapu“
  kada se došlo sa mape. Pregovori pokazuju „Runda N od 6“; učitavanje i greška imaju „Pokušaj ponovo“.
- **Nabavka na Komandnom stolu** (REQ-SW-1304): u Vojska → Nabavka izaberi državu i vojsku, pa filtriraj ponude
  po kategoriji ili kompaniji. Iz dosijea modela zatraži ponudu ili raspiši tender za njegovu kategoriju.
  „Naruči naoružanje“ iz dosijea državne vojske otvara isti ekran sa tom vojskom već izabranom.
  „Zatraži ponudu“ prvo pita za količinu (prečice „Sve sa stanja“ i „Najviše“) i vojsku, a dodatni uslovi su sklopljeni.
  Pregovor (REQ-SW-1386, REQ-SW-1463) lijevo ima varijante kompanije kao kartice sa cijenom, količinom i rokom, a desno
  kontraponudu: izaberi uslov, upiši vrijednost i odmah ispod vidi šta se mijenja. „Serije i plaćanja“ i „Svi uslovi“
  otvaraju detalje. Rok važenja i krug su na vrhu; potpis i slanje su uvijek vidljivi.
  Poslije izbora artikla dosije pokazuje koliko se najviše može naručiti. Forma narudžbe prima svaki cijeli broj od 1 naviše; kapacitet ponude je upozorenje, ne fiksni limit 5000 (REQ-SW-1331).
  Kategorije su prekidači sa brojem ponuda koji se prelamaju u novi red (bez vodoravnog skrola). Registar u svakom
  redu pokazuje napad, odbranu i zdravlje po jedinici (sa trakom prema najjačem u kategoriji) i borbene poene; klik
  na zaglavlje kolone sortira, drugi klik okreće smjer, a izbor „Sortiraj“ prati istu vrijednost (REQ-SW-1326).
  Silueta artikla ima tri varijante po kategoriji, pa npr. dvije artiljerije ne izgledaju isto (REQ-SW-1332). Siluete su
  crtane u zagasitim bojama kategorije, a u registru i detalju su veće nego ranije (REQ-SW-1464).
- **Vojni market** (REQ-SW-1050..1052): zaglavlje „Vojni market“ sa izborom „Kupuješ za“ i
  činjenicama kupca, tabovi iznad jednog glavnog panela. Tenderi i pregovori su lista sa filterom (U toku / Završeni,
  Otvoreni / Zatvoreni) i detaljem; ponuda, tender i pregovor dijele isto zaglavlje detalja. Forme provjeravaju iste
  pragove kao server (količina cijeli broj od 1, avans 0–100 %, popust 0–20 %), greška stoji uz polje i fokus ide na nju; otkaz
  tendera i odustajanje od pregovora traže potvrdu. Pravila kupovine i API se ne mijenjaju.
- Dosije drzave i grada (REQ-SW-587): zaglavlje sa trakom u boji drzave i StatTile plocicama, GameTabs; tabele Gradovi
  i Fabrike sortiraju klikom na zaglavlje, prvi klik bira red, a drugi (ili Enter) otvara grad
- Mapa kao glavni ekran (REQ-SW-586): mapa puni prostor partije; traka alata, legenda i paneli (jedinica, drzava, grad)
  plutaju preko nje; klik na grad otvara panel sa "Otvori grad"; Esc zatvara panele, a tek onda otvara pauzu
- **Alati, legenda i desni detalj mape** (REQ-SW-955): alati su gore po grupama, legenda lijevo, a izabrana država, grad,
  jedinica, nova baza i pretraga „Pronađi“ desno. Zum i nivo jedinica su uz desnu ivicu.
  Esc zatvara samo najgornji sloj, a legenda se uključuje na traci.
  Meni pauze na dnu privremeno prikazuje oznaku otvorene stranice sa dugmetom „Kopiraj“ (debug, REQ-SW-1402).
  U vojnoj grupi alata, dugme „Jedinice“ uključuje ili isključuje oznake jedinica pri pregledu mape.
- **Vid vojske na mapi** (REQ-SW-1418): uz „Jedinice“ biraš Sve, KoV ili RV i PVO. Vid zavisi od tipa jedinice, pa se PVO
  bataljon iz kopnene brigade vidi pod RV i PVO. Izbor okvirom i naređenja važe samo za prikazane jedinice.
- Na mapi izaberi aktivnu jedinicu i opciju **Pošalji savezniku** (REQ-SW-936..940). Jedinica nastupa pod
  oznakom saveznika, a naredbe joj i dalje daješ sa mape. Vrati je sa mape ili iz kartice **Jedinice kod saveznika**.
- Magla rata i mapa za igraca (REQ-SW-616): u SP i MP mapa (i API) pokazuje tudje jedinice, baze i bitke samo u
  vidokrugu (tvoja teritorija +2 polja, jedinice +3, baze +5, tvoje bitke; konfederacija dijeli vidokrug); ostalo kopno
  je zatamnjeno, granice i gradovi ostaju poznati (napredak tudjih bitaka van vidokruga se ne vidi). GM i GM multiplayer nemaju maglu.
  Vlade u egzilu koje je tvoja drzava osnovala ili sponzorisala vidis bez magle, kao saveznika (REQ-SW-803). Traka ima "Moja drzava"
  (centrira na glavni grad); okupacija ima crvenu isprekidanu ivicu, bitka prsten u bojama strana, jedinice sjenku.
- Editor mapa (REQ-SW-585, REQ-SW-607): "Editor mapa" u glavnom meniju (/maps/new) pravi mapu bez partije (Drzave,
  Raspored, Gradovi, Dekor, **Scenario**, Pregled; Ctrl+S cuva, Esc izlazi uz potvrdu za nesacuvane izmjene). Scenario
  zadaje pocetne vojske (podrazumijevano / bez vojske / imena + udio budzeta) i udio budzeta clanica konfederacije.
  "Mape" (/maps) nudi Nova mapa, Uredi, Dupliraj i Obrisi za moje mape; ugradjena mapa se otvara kao osnova nove
  ("Uredi kao novu") i ostaje netaknuta, a moja mapa ima i "Sacuvaj kao novu". API: GET/POST /api/maps,
  GET/PUT/DELETE /api/maps/:id, POST /api/maps/:id/duplicate; moja mapa odmah je u izboru mape nove igre
- **Okvir editora mapa** (REQ-SW-1060, REQ-SW-1061, izgled REQ-SW-1461): otvara se iz kataloga „Scenariji“ („Nova mapa“, „Uredi“,
  „Uredi kao novu“). Gore su putanja „Scenariji / Editor mapa“, ime mape, status čuvanja tekstom, „Sačuvaj“ (Ctrl+S) i
  „Izađi“ (Esc). Lijevo su koraci u grupama „Slojevi mape“, „Scenario“ i „Provjera“ (strelice, Home i End biraju
  korak, Enter ga otvara), a ispod njih „Svojstva mape“ sa greškama uz polje. Ako mapa još ne može da se sačuva, „Sačuvaj“
  pokazuje prvu prepreku i dugme koje vodi na korak ili polje gdje se ispravlja. Esc u polju samo skida fokus.
  Izlazak sa nesačuvanim izmjenama, brisanje popunjene države i vraćanje generatora traže potvrdu.
  Potvrdu za nesačuvane izmjene traže i Nazad i Naprijed pregledača (REQ-SW-1201).
  Uređivati se može i dok čuvanje traje: kasniji unos ostaje kao nesačuvana izmjena, a poruka to kaže (REQ-SW-1202).
- Ucitaj partiju i Srediste (REQ-SW-584, REQ-SW-600): "Ucitaj partiju" je ekran glavnog menija (strelice, Enter
  ucitava, Delete brise uz potvrdu; "Nastavi kao <igrac>" kada ovaj racunar ima zapamceno sjediste), sortiran po
  posljednjem potezu; pocetna partije je "Srediste".
- **Zahtjevi republika** (REQ-SW-1410): zahtjevi iz istog poteza stižu kao jedna depeša. U tabeli se porede, „Prihvati sve“ ili
  „Odbij sve“ popuni odgovore, a za svaku republiku se može odabrati izuzetak ili kontraponuda prije jednog slanja.
  „Ubuduće odgovaraj ovako“ (REQ-SW-1444) pravi trajno pravilo; spisak pravila je u „Ekonomija → Konfederacija → Pravila republika“.
  Kontraponuda mijenja doprinos i svako traženo pravo posebno: UN, vojsku, naoružanje, univerzitete i spoljne poslove (REQ-SW-1501, #1125).
- **Središte** (REQ-SW-954): naslov je država koju vodiš. „Za ovaj potez“ (REQ-SW-1401) je jedan spisak u tri grupe:
  „Ističe sada“ (propada na kraju ovog poteza), „Čeka odluku“ (kasniji rokovi, ponude mira, predlozi, glasanja u UN-u,
  prazna mjesta u vladi, manjak opreme, kasa koja ide u minus, fabrike koje gube nivo bez novca) i „Može bolje“ (novac koji stoji, nezaposlenost, slobodni
  inženjeri). Svaki red ima jedno dugme koje otvara baš tu stavku; ako vodiš više država, piše i koja je. Depeše imaju isti
  spisak i isti broj; savjeti „Može bolje“ se ne broje i mogu se sakriti na pet poteza. Ako dio podataka nije stigao, piše
  koji. Ispod je
  „Šta se promijenilo kod mene“ (REQ-SW-1423): kasa, stanovništvo, vojna snaga i teritorija sa razlikom od prošlog poteza i do
  dva domaća događaja sa vezom na mjesto događaja; kad ih nema, traka je jedan red. Desno je sažeta karta sa maglom rata i „Otvori mapu“. Učitavanje, greška i
  „Ništa ne čeka“ su različita stanja. GM umjesto zadataka vidi stanje svijeta, vijesti i top liste. Predlozi se otvaraju u
  bočnom panelu, a „Promijeni igrača“ je u meniju pauze (mrežna igra).
  Ispod spiska je „Stanje države“ (REQ-SW-1445): kasa, stanovništvo, vojna snaga i odnos sa susjedima, sa promjenom i linijom.
- **Moja država** (REQ-SW-621, REQ-SW-956): zaglavlje sa imenom u boji države, glavnim gradom, članstvom, „Vodiš i“
  (ostale tvoje države) i „Nazad na mapu“ kada si došao sa mape. Pokazatelji su „Budžet poslije obračuna“, teritorija i
  gradovi; „Budžet“ je u HUD-u (GM ga vidi i u zaglavlju). Sekcije su u jednom redu ispod zaglavlja, u grupama Komanda /
  Država / Teritorija / Sila sa bedževima i upozorenjima; sadržaj ide cijelom širinom. Prečice: strelice pa Enter,
  [ ] prethodna/sljedeća sekcija, Alt+1..9 direktno. Pregled počinje odlukama koje čekaju („Sve odluke u Središtu“).
- Pregled "Moje drzave" (REQ-SW-622): komandni pult poteza - jedna lista "Odluke i upozorenja" (hitno prvo, svaka
  stavka sa jednom akcijom), "Novac ovog obracuna" (budzet + stize - placa se = poslije, trake po kategoriji), šest
  pokazatelja sa trendom i linijom posljednjih poteza, grafikon „Razvoj države“ (REQ-SW-1424) za izabrani pokazatelj sa
  oznakama rata, mira, prekretnica države, teritorije i vlade (REQ-SW-1480), lična karta države i ratovi i odnosi.
- UN ima kartice u traci modula i prečice iz Pregleda do glasanja, prijedloga, arhive, nadzora i trezora.
  Adresa čuva izabranu oblast, potkarticu i filtere arhive.
- Registri država i gradova pamte pretragu, filtere i sortiranje u adresi. Link iz dosijea vraća na prethodni spisak,
  a iz grada otvorenog preko sekcije **Narod** vraća na izabrani grad za univerzitet.
- **Svijet → Fabrike** (REQ-SW-1388) otvara registar tvojih fabrika; „Sve“ prikazuje i ostale. Traka daje zbir prikazanih
  fabrika, a desno je dosije izabrane fabrike sa nivoom, radnicima, profitom i gubitkom XP. Svoju fabriku odatle otvaraš u
  dosijeu grada, a povratak vraća na isti red i filtere. Adresa sa `?state=` ili `?q=` prikazuje fabrike svih država.
- **Svijet → Kompanije** (REQ-SW-1389) otvara registar AI kompanija i dosije izabrane: strategija, sjednica uprave, ciljevi,
  kupci i proizvodi. Pretraga, status, sortiranje, izabrana firma i odjeljak stoje u adresi, a vijest o kompaniji iz Hronike
  otvara njen dosije. Igrač samo prati; GM u istoj traci ima **Statistiku** i **Pravila tržišta**, a u dosijeu sve sekcije.
- Iz diplomatske ponude u Središtu dugme **Otvori u diplomatiji** vodi na tu ponudu.
  Povratak iz dosijea države čuva prethodnu sekciju diplomatije i perspektivu izabrane države.
- **Država → Ekonomija** (REQ-SW-1296, REQ-SW-1387) u Samostalnoj i običnoj Mrežnoj igri ima kartice **Novac**,
  **Obaveze** i **Knjiga**, a konfederacija i svoju. Traka modula uvijek pokazuje sljedeći obračun izabrane države.
  Novac počinje slikom toka: prilivi, kase i plaćanja, a debljina trake je iznos (REQ-SW-1425). Kartica kase kaže stanje,
  promjenu i dokle staje za obaveze: pomjeri udio i odmah vidiš novi tok i stanje. Čuva se kad je zbir 100%; nacrt ostaje pri prelasku između kartica.
  Prenos između kasa je u detalju izabrane kase i prikazuje obje kase prije potvrde. Obaveze razdvajaju šta se plaća u sljedećem
  obračunu, šta kasnije i šta stiže nama, svaki dio sa zbirom (REQ-SW-1427):
  dugovi i potraživanja, rate ugovora, održavanje, plate i UN, uz filter vrste. Izabrana obaveza je službeni dokument na papiru,
  sa zbirom i potpisom nadležnog ministra, a radnje su ispod njega (REQ-SW-1428).
  U Knjizi izaberi vrstu, period i stavku za detalje i povezane obaveze, kredite ili transakcije (REQ-SW-1297).
  Članica može pregledati novac i knjigu zajedničke kase. Stari linkovi na raspodjelu i dugove i dalje rade.
- **Raspodjela do 100%** (REQ-SW-1419): kase i budžeti vojski imaju klizač, broj i bravu. Ostale stavke se same poravnaju, zaključane
  se ne diraju, a klizač stane na minimumu i kaže zašto. Kod vojski se prvo troši neraspoređeni dio.
  Kartica Industrije kaže koliko fabrike traže po potezu da zadrže nivo i upozorava kad udio ne stiže (REQ-SW-1516).
  U konfederaciji kartica kaže šta plaća konfederacija, a šta republike, i upozorava samo kad nešto fali (REQ-SW-1550, REQ-SW-1551).
- **Otvaranje ekrana bez „Učitavanje…“** (REQ-SW-1420): već otvoren ekran odmah prikazuje posljednje podatke, a novi stižu u pozadini.
  Pri prvom otvaranju prethodni ekran ostaje do 400 ms, a poruka se vidi tek poslije toga. Potez, radnja i promjena sjedišta brišu stare podatke.
- **Vlada kao okrugli sto** (REQ-SW-1421): premijer na čelu, ministri ukrug, odluke koje čekaju u sredini. Klik na mjesto otvara prozor
  ministra, „Imenuj“ odmah daje kandidate (premijer pri izboru ministra oduzima ono što inženjer donosi na svom mjestu), a „Zamijeni ministre“ ispod stola uključuje izbor ministara na samom stolu.
- **Godišnji izvještaj vlade** (REQ-SW-1665..1668): dugme na ekranu Vlada kaže koliko se vraća od posljednjeg uloženog EUR i
  kako se to mijenjalo. Kad vrijednost pada tri godine zaredom ili dobrih ulaganja nema za pola novca za razvoj, premijer
  upozorava (i u spisku „Za ovaj potez“) i kaže šta fali: inženjeri za prazna mjesta, grana ili vrsta razvojne kompanije.
  Jedan klik vodi na mjesto rješenja. Naučne centre vlada mjeri po poenima istraživanja, tek poslije tri godine.
- **Prozor ministra** (REQ-SW-1422): za svaku smjernicu piše šta je uradila i šta planira; prekidač se čuva odmah, parametri na
  „Sačuvaj smjernicu“, a zatvaranje sa nesačuvanom izmjenom prvo pita. Odbrana odatle ima ulaz u svoj puni ekran.
- Vlada "Moje drzave" (REQ-SW-624; ovaj raspored ostaje u ranijem prikazu): odluke koje cekaju premijera kao kartice (ko predlaze, posljedica, rok) sa
  Prihvati / Odbij / Kontra na kartici, sema kabineta (premijer gore, ministri u redu, traka kompetencije, prazno mjesto "Imenuj";
  oznaka AI/igrac samo u GM) i resor u bocnom panelu: smjernice, vremenska linija resora i poredjenje kandidata.
  Prečice iz pregleda kabineta premještaju fokus na odluke ili sastav vlade.
  Izbor kandidata za funkciju (REQ-SW-1313) pokazuje staž svakog inženjera i ima filtere „Staž najviše N poteza“
  (karijera traje 40 poteza, pa krije one koji uskoro idu u penziju) i „Samo perk ovog resora“; filter se pamti
  za sljedeće imenovanje, a „Poništi filtere“ vraća sve kandidate.
- **Mapa** (REQ-SW-1301) koristi sažetu traku komandi, zasebnu legendu i jedan desni inspektor. Izaberi sloj
  ili otvori Prikaz za gradove, opštine i detalje. Povratak iz dosijea zadržava kameru i vidljivu selekciju.
  Mapa se prvi put otvara na tvojoj državi, a zatim tamo gdje si je ostavio; „Cijela mapa“ prikazuje sve (REQ-SW-1447).
- **Vojska → Vojske** (REQ-SW-1302) čuva izbor, opseg i filter pri povratku iz detalja. Raspored i inventar
  zadržavaju izabranu jedinicu. Stablo se otvara preko cijelog ekrana, a iz putanje se direktno bira nadređena grupa.
- **Ministarstvo odbrane** (REQ-SW-1298) otvori iz kartice Odbrana u Vojsci ili izborom resora u Vladi.
  Pregled (REQ-SW-1411) na jednom ekranu pokazuje kasu i troškove, manjak opreme sa dugmetom „Naruči“, ministra sa
  „Imenuj“, mandat i posljednjih pet odluka. Klik na trošak, smjernicu ili „Istorija“ otvara Potrošnju, Izvještaj ili
  Istoriju desno. Mandat i Budžeti vojski su zasebne kartice. Budžeti vojski (REQ-SW-1320, REQ-SW-1325) su u stilu Komandnog stola, kao Raspodjela u
  Ekonomiji: lijevo tabela vojski i neraspoređenog dijela sa „Važi sada / Nacrt / Razlika“, stanjem, obavezama i
  pokrivenošću, nalaz o vojskama u minusu i čuvanje procenata na dnu; desno dosije izabrane vojske, pravila i prenos
  novca u dijalogu. Mirovne snage i slanje jedinica savezniku su na kartici „Izvan države“ (samo kada država njima
  upravlja). Stara adresa `?tab=armies` svoje države u SP/MP vodi na Budžete vojski. Izvještaj razdvaja zaključeni potez i plan za sljedeći; povratak vodi na prethodno odredište.
  U Mandatu su uporedo važeća smjernica, nacrt i granice. Potvrda prikazuje izmjene prije čuvanja, a poslije uspjeha je dostupan izvještaj te smjernice (REQ-SW-1299).
- **Država → Vlada** (REQ-SW-1300) prikazuje resore po roku odluke, nosioce, prazna mjesta i skoru penziju.
  Izaberi resor za nosioca, smjernice, izvještaj ili istoriju. Imenovanje i rekonstrukcija koriste postojeće
  kandidate, ograničenja i potvrdu. Odbrana otvara svoju radnu stranicu i vraća se u isti kabinet.
- "Moja drzava" (REQ-SW-613): meni i Srediste vode na stranicu igraceve drzave (`/simulations/:id/states/:stateId`);
  igrac tamo vidi traku "Moja drzava" sa prekidacem izmedju svojih drzava (konfederacija / republika), "Ceka me"
  (ukljucujuci dvogodisnje zahtjeve AI republika za budzet/prava, REQ-SW-614: prihvati / odbij / kontra-doprinos),
  (odluke, predlozi, ponude, ponude mira, ratovi) i jednokratno preuzimanje republike; "Uredi" je samo GM alat.
  Stara adresa `/my-state` samo preusmjerava
- Tudje drzave (REQ-SW-615, REQ-SW-647): u SP/MP klik na tudju drzavu (lista Drzave, mapa, Ministarstvo) otvara isti URL
  `/states/:id` kao diplomatski pregled (odnos prema tvojoj drzavi, sporazumi, javna snaga, etnicka raspodjela
  stanovnistva) — ne GM dossier.
  Svoja drzava i GM admin stranica ostaju nepromijenjeni
- Ogranicenja sporazuma (REQ-SW-908..911, REQ-SW-931, Issue #393): vlada koja jos nije stupila na scenu (bez teritorije, nikad je
  nije imala) sklapa sporazume samo sa maticnom drzavom (osnivacem) i njenom KF. Republika konfederacije ima nivo
  autonomije u spoljnim poslovima koji odobrava KF (Pravila republika, kolona "Spoljni poslovi"): bez samostalne
  politike / ogranicena (samo trgovinski sporazum i pakt o nenapadanju, podrazumijevano) / puna. Sa KF i clanicama
  iste KF sporazumi su uvijek dozvoljeni; zabranjene vrste su onemogucene u formi "Ponudi sporazum" sa razlogom, a
  postojeci sporazumi traju do isteka. Visi nivo republika trazi u "Predlozi uslove konfederaciji" (polje "Spoljni
  poslovi"); AI KF uz pozitivnu spremnost daje najvise jedan nivo po pregovoru, a igrac-KF prihvata ili odbija
- Cekaonica (REQ-SW-617): partija sa vise igraca nema host/join; svaki igrac na svom racunaru ucita istu partiju
  (nova igra ili "Nastavi") i izabere svoje sjediste. Partija krece za sve tek kada su sva sjedista (koliko je kreator
  zadao) zauzeta sa razlicitih racunara; jedan racunar drzi jedno sjediste. API: GET /multiplayer/lobby.
- Ulaz u partiju (REQ-SW-962): izbor igrača i čekaonica su samostalan ekran prije HUD-a, i kad link vodi na
  vojsku, rat ili market. Mjesto ima stanje, prisustvo na mreži i radnju; čekaonica imenuje ko nedostaje. Samostalna
  igra ulazi sama, a neuspjelo zauzimanje mjesta ima "Pokušaj ponovo"
- Zauzimanje sjedista (REQ-SW-583): ulaz u partiju sa igracima je ekran "Izaberi igrača" (Slobodno / Zauzeto /
  Tvoje mjesto); zauzeto sjediste (aktivno u posljednjih 30 s na drugom racunaru) trazi potvrdu "Preuzmi mjesto",
  a racunar koji izgubi sjediste dobija poruku; bez naloga, svaki pregledac ima svoju nasumicnu oznaku
- Multiplayer (REQ-SW-582, Beta): 2-8 igraca na mrezi, a drzave bez igraca vodi AI; mapa partije ima legendu vlasnika
  (igraci u svojim bojama; stavka "AI drzave" samo u GM, REQ-SW-604)
- Single player (REQ-SW-580, Beta): partija iz "Nova igra" sa jednom drzavom igraca; sjediste se bira samo, traka
  pise "Igras kao <drzava>", a HUD ima "Završi potez" (Enter ili razmak) i ime drzave koje vodi na njenu stranicu. Potez se izvrsava
  odmah (bitke po podrazumijevanom predlogu), AI drzave vode svoje vlade, a tudje drzave i vojske su samo za citanje
- Katalog mapa (REQ-SW-578, REQ-SW-605): za novu igru Balkanika je trenutno jedini dostupan ugrađeni scenario. Ostali ugrađeni scenariji imaju zasivljene kartice s kosom trakom **Uskoro** u katalogu i pri izboru nove igre.
  Glavni meni -> "Mape" prikazuje ugradjene mape (Balkanika, Balkan 1997,
  Westeros, Srebrno more i tri evropske regije) sa mini-pregledom; na plocici je primarno **"Nova igra"**
  (`/simulations/new?map=<id>`), a Uredi je sekundarno (Enter takodje pokrece Novu igru). Wizard cita `?map=` i
  preskace korak izbora mape. Mape su JSON u `backend/src/presets/maps/` (API `GET /api/maps`, `GET /api/maps/:mapId`);
  `node backend/scripts/seedBalkan1950.js` / `seedBalkan1997.js` prave partije iz ugradjenih balkanskih mapa
- Izmisljeni kontinent Srebrno more (REQ-SW-628): ugradjena mapa "Srebrno more: Carstvo i kraljevine" - rucno nacrtan svijet sa
  Zlatnim Carstvom (konfederacija cetiri kraljevine oko Srebrnog mora) i sest nezavisnih drzava, rijekama, jezerima i
  scenarijem (vojske, savezi, neprijateljstva). Mapa se ponovo pravi sa `node backend/scripts/maps/buildFantasyMapPreset.js`
  (crtez je u `backend/scripts/maps/fantasy/`).
- Scenario mape (REQ-SW-606, REQ-SW-608): mapa moze nositi polje `scenario` sa pocetnim uslovima partije, po imenu
  drzave: `armies` (tacan spisak vojski `{ name, budgetSharePercent }`, `[]` = drzava bez vojske), `armyNames`
  (samo imena koja ce drzava kasnije davati, bez kreiranja vojski), `startingInfrastructure` (isti nivo za sve
  gradove), `relations` (`{ a, b, value }`, -100..100) i `treaties` (`{ kind, a, b, terms }`). Nova igra ih
  primjenjuje u svakom modu; drzava van scenarija dobija vojsku kao ranije. Ugradjene mape Balkanika, Balkan 1997,
  Srednja / Zapadna Evropa i Skandinavija pocinju bez vojski, fabrika i univerziteta, sa jednakom infrastrukturom (50)
- Pocetna stranica simulacije sa:
  - nazivom simulacije
  - trenutnim mesecom i godinom u igri
  - brojem drzava
  - brojem vojski
  - tri top tabele (budzet, teritorija, poeni) prikazane jednu pored druge
  - **ljuskom partije** (REQ-SW-572) umjesto zaglavlja sajta i bocnog menija:
    - gore HUD, isti na svim ekranima (REQ-SW-953): partija, država, potez i datum, budžet, depeše, pauza i krajnje
      desno kontrola poteza: „Završi potez“ (SP), „Spreman za potez“ / „Povuci spremnost“ uz „Spremni 2 od 4“ (MP),
      „Sljedeći potez“ (GM). Ko vodi više država bira svoju državu u HUD-u; izbor određuje budžet i „Moju državu“.
      Pri uvećanju pregledača HUD prelazi u dva reda i zadržava državu, potez, datum i budžet (REQ-SW-1189)
    - lijevo komandna traka; u SP/MP je prva grupa „Moja igra“ (Središte, Mapa, Moja država, Moji gradovi, Moje vojske,
      Ratovi i bitke), zatim "Pregled", "Drzave", "Vojska" i "Diplomatija"; sklapa se u ikone,
      a na uskom ekranu je fioka koju otvara ☰ u HUD-u
    - meni zavisi od moda (REQ-SW-598): GM i GM multiplayer imaju pun meni; Single player i Multiplayer imaju
      suzen meni igraca u postojecem prikazu (bez Fabrika i Kompanija; na Komandnom stolu su obje u meniju Svijet; Gradovi/Moji gradovi, Univerziteti i Inzenjeri su u traci; grupa "Drzave"),
      a skrivene stranice i dalje rade preko direktnog linka
    - u play meniju (REQ-SW-599, REQ-SW-615, REQ-SW-632) "Moja drzava" / "Moji gradovi" / "Moje vojske" su precice na
      vlasnistvo; "Drzave", "Gradovi", "Univerziteti", "Inzenjeri" i "Vojske" otvaraju pune liste (tudja drzava =
      diplomatski pregled); GM zadrzava pun meni ukljucujuci Fabrike i Kompanije
    - precice: 1 Srediste, 2 Mapa, 3 Drzave/Moja drzava, 4 Vojske/Moje vojske, 5 Ratovi, 6 Diplomatija, 7 UN,
      8 Hronika, 9 Statistika, M Mapa; K/N/G Kreni, Napadni i Garnizon za izabranu jedinicu (REQ-SW-1436); u Podešavanjima (REQ-SW-1091) biraš „Jednim tasterom“, „Uz Shift“ ili
      „Isključene“ (pamti se u localStorage `armiskop.shortcuts`), a Esc, Enter, strelice i Alt+broj rade uvijek;
      prečice ne reaguju dok kucaš u polje
    - **Ctrl+K** (Cmd+K) ili lupa u gornjoj traci: pretraga država, gradova, vojski, fabrika, ekrana i radnji, i bez kvačica; bez
      upisa nudi posljednja otvorena mjesta. Strelice biraju, Enter otvara, Esc zatvara (REQ-SW-1440)
    - **Esc** zatvara najviši otvoreni dijalog ili bočnu fioku. Kada nema otvorenog panela, otvara meni pauze: Nastavi, **Tutorijal** (ponovni vođeni obilazak), **Podrska** (bug / unapredjenje / predlog; pamti stranicu i kreira **GitHub Issue** preko `POST /api/feedback`, REQ-SW-636/724; vidi `CONTRIBUTING.md`), Podešavanja (tema, kretanje i prečice), Promijeni igrača (MP), Učitaj partiju, Glavni meni; nacrt prijave ostaje dok je pauza otvorena, a fokus se po zatvaranju vraća otvaraču (REQ-SW-1092)
    - **First-play tutorijal** (REQ-SW-682..684): pri prvom ulasku u partiju (ovaj pregledac je jos nije otvarao) nudi se vođeni spotlight obilazak Sredista, HUD-a, komandne trake i glavnih ekrana; odabir se pamti u localStorage po partiji; ModeGuide (pravila moda) ostaje odvojen
    - **Pauza i Podrška** (REQ-SW-1310): otvori Pauzu tipkom Esc ili dugmetom u gornjoj traci. „Podrška“ pamti stranicu i nacrt dok je pauza otvorena. „Tutorijal“ ponavlja obilazak, a korak bez vidljive kontrole prikazuje objašnjenje i dugme za nastavak.
    - **Znak „?“** (REQ-SW-1446): uz naziv ekrana otvara objašnjenje samo tog ekrana. Ponuda tutorijala se prikazuje jednom po partiji, a započet obilazak nastavlja se iz Pauze od koraka na kojem je stao.
    - **Partije iz starijih verzija** (REQ-SW-1131): stari linkovi (`?tab=education`, stari `?view=` ekonomije, `/economy`, `/my-state`) i zapisi u localStorage (posljednja partija, tutorijal, tema) padaju na važeće vrijednosti; oštećen zapis tutorijala znači da se tutorijal ponovo nudi. Sistemsko smanjeno kretanje gasi animacije u cijeloj igri (REQ-SW-1132); ranija opcija „Kretanje“ je uklonjena, a njen zapis se ne čita
    - **Feedback board** (REQ-SW-639): `http://localhost:3001/feedback-board/` (ispisuje `./start.sh`) — lista otvorenih GitHub Issues + legacy MD arhiva. Tiketi: https://github.com/bagi002/ARMISKOP/issues
    - posle poteza ekran sam ucitava nove podatke, bez osvjezavanja stranice
  - slojem **"igraj kao drzava"** (REQ-SW-573): u svakom modu sa igracima (GM multiplayer, Single player, Multiplayer)
    igrac upravlja samo svojim drzavama; GM alati (kreiranje drzave, pravila bitaka, zatvaranje UN glasanja,
    diplomatske ponude, podesavanja trzista) ostaju vidljivi kao zakljucani (katanac + "Samo GM"),
    a tudja drzava se otvara kao panel "Tudja drzava"
  - **AI drzavama** (REQ-SW-574) u Single player i Multiplayer partiji: drzava bez igraca je AI (cip "AI" u tabeli,
    legendi mape i diplomatiji); mir, kredit i savez sa AI drzavom cekaju AI odluku u sledecem potezu, AI sam objavljuje
    rat, a njegove odluke nikad ne cekaju igraca
  - **ladicom depesa** u HUD-u (REQ-SW-575): odluke na cekanju sa zlatnim brojacem, puna desna lista (portal van HUD-a),
    dosije sa predlagacem/rokom/posljedicom (Enter potvrdi, Esc zatvori); posle novog poteza red pokreće „Riješi zahtjeve“
    u izvještaju poteza (REQ-SW-1383); igrac vidi i rjesava samo odluke svojih drzava
  - **diplomatijom za vlasnika drzave** (REQ-SW-576): u partiji sa igracima igrac salje ponude i ultimatume sa stranice
    svoje drzave (kartica Odnosi), prihvata i odbija ponude upucene svojim drzavama, povlaci svoje ponude i najavljuje
    raskid svojih saveza; AI drzava odgovara na ponudu u sledecem obracunu
  - **novim potezom bez ponovnog ucitavanja stranice** (REQ-SW-577, REQ-SW-619): u partiji sa igracima podaci se
    osvjeze meko (nema punog reload-a); ruta, sjediste i inbox ostaju, a posle svakog poteza slijede Hronika i izvještaj poteza; u GM-u i kad
    izvještaj nije učitan prikazuje se prelazni ekran "POTEZ N · datum" sa kljucnim promjenama („Nastavi“, Enter ili Esc; Tab ga zadržava, REQ-SW-1190); spremnost igraca je u HUD-u,
    a kad veza sa računarom koji je pokrenuo igru padne, iznad imena partije piše „Veza je prekinuta“ do oporavka (REQ-SW-1209)
  - putanjom (breadcrumbs) kao nadnaslovom svake stranice simulacije: simulacija > grupa > stranica > entitet (REQ-SW-252)
  - ekrani van partije (lista partija, nova igra) imaju samo traku "‹ Glavni meni"; tema se bira u Podesavanjima
  - prikazom teritorije kao km² (superscript)
  - poenima drzava izracunatim kao zbir poena svih njihovih vojski
  - klikom na "Sledeci potez" koji:
    - ako postoje aktivne bitke za obradu, prvo otvara prozor "Obracun bitaka" (REQ-SW-090): svaka bitka je
      sklopivi blok sa sazetkom (ukljucujuci odnos snaga na kopnu i u vazduhu u procentima); panel "Snaga pred
      krug" prikazuje ATK, DEF, HELTH i efektivni fond obe strane za kopno i vazduh sa trakom i odnosom
      napad : odbrana u procentima; gubici su prikazani zbirno po kategorijama naoruzanja za napad i odbranu, a
      gubici svake kategorije i pomeraj fronta koriguju se dugmadima -10% / +10% u odnosu na predlog (uz
      povratak na predlog i zivi prikaz da li se bitka zavrsava); potez se izvrsava tek po odobrenju obracuna
      svih bitaka
    - uvecava budzet svake drzave za 2 * broj teritorija
    - racuna bruto prihod poteza svake drzave (`2 * broj teritorija` + porez gradova + profit fabrika, REQ-SW-124)
    - primenjuje doprinos clanica ka konfederaciji prema procentu njihovog bruto prihoda poteza (u interfejsu „% bruto prihoda poteza“)
    - premijer KF trosi prema stvarnom doprinosu (Issue #337, REQ-SW-855..858): sto clanice daju manje od 100%,
      KF vise cuva vojsku, a najvise smanjuje infrastrukturu i fabrike (pri 50%: zelja infrastrukture/fabrika x0.25,
      tezina vojske x2). Uz primijenjen budzet KF salje republikama koje zadrzavaju bar 15% budzetsku preporuku
      (Issue #351, REQ-SW-879/880): koliko KF smanjuje svoja ulaganja po kasi (npr. infrastruktura -75%) i koliko
      budzeta preporucuje republici po kasama (sada -> preporuka, zbir 100%). Preporuka nema posljedica na odnos;
      AI vlada republike je prati koliko zeli (stav i odnos prema KF) i koliko moze (obaveze, rat, kase koje vec imaju
      dovoljno novca), a separatisticka je potpuno preskoci (Issue #1120, REQ-SW-1498). Igrac je vidi na Ekonomiji
      republike -> Budzeti (kartica "Preporuka KF")
    - KF cuva vojni budzet kada prihod padne (Issue #360, REQ-SW-885): ako je ocekivani priliv manji nego u
      prethodnom primijenjenom ciklusu, premijer KF dize procenat Vojske (najvise 50%) dok vojska ne dobije isti
      iznos po potezu; razliku daju infrastruktura i industrija, pa obrazovanje, pa spoljne obaveze (ne ispod obaveza)
    - igrac koji vodi KF salje preporuku i rucno (Issue #345, REQ-SW-873..878): Ekonomija KF -> Konfederacija ->
      kartica "Budzetske preporuke republikama" (izbor kasa: infrastruktura, fabrike, obrazovanje i univerziteti;
      preporucene su oznacene sa *). Obrazovanje se preporucuje po upravljanju univerzitetima (autonomija x1.3,
      smjernice KF x1.2 pri doprinosu 50%; bez univerziteta jos vise i savjet za prvi univerzitet). KF i republika
      vide koliko procenata preporuke republika ispunjava (dio puta od ranijih do preporucenih procenata) i zasto; konacna
      ocjena je poslije jednog budzetskog ciklusa republike, u panelu KF i izvjestaju budzeta premijera KF, bez kazni
    - kad konfederacija ostane sa jednom clanicom, automatski se raspada: novac, vojske, teritorija i UN
      stolica prelaze na tu clanicu, a KF prestaje da postoji (REQ-SW-648)
    - naplacuje po jednu aktivnu kreditnu ratu (duznik -> poverilac) za svaki otvoren kredit
    - naplacuje po jednu ratu svake aktivne reparacije ugovorene mirovnim sporazumom
    - naplacuje danak iz mirovnih sporazuma (procenat bruto prihoda poteza platioca) dok obaveza traje
    - naplacuje UN taksu clanicama prema rezolucijama koje su usvojene i nisu stavljene van snage; osnovica je bruto prihod tog poteza (teritorija + porez gradova + profit fabrika; za konfederaciju doprinosi koje prima), bez obzira na trenutno stanje budzeta, kredite i druge tokove
    - procentualna UN taksa se naplacuje i kada je budzet clanice nula ili negativan; redovni i aktivni sankcijski procenti se sabiraju
    - naplacuje novcanu kaznu clanicama koje krse obaveze iz vazecih UN rezolucija
    - naplacuje po jednu aktivnu MMF ratu clanicama koje imaju otvoren MMF kredit i vraca sredstva u UN trezor
    - isplacuje po jednu ratu ekonomske pomoci iz UN trezora za svaku vazecu UN meru "Ekonomska pomoc" (bez dovoljno sredstava isplata se odlaze)
    - naplacuje porez gradova (1 EUR po nezaposlenom, 2 EUR po zaposlenom) i profit fabrika, pa racuna smrtnost,
      rodjene na nivou sveta raspodeljene po infrastrukturi, migracije unutar drzave i degradaciju infrastrukture
      i fabrika (REQ-SW-114/115/123)
    - racuna stanje naoruzanja iz starosti (REQ-009, REQ-SW-024/105): svaki stack i ponuda cuvaju
      bazne parametre (`base_attack/defense/health`), a trenutne performanse su `bazni parametri x stanje`;
      stanje zavisi samo od starosti u mesecima, pa se umanjenja ne gomilaju
      - vojska (od datuma kupovine, umanjeno za podmladjivanje modernizacijom): 1.5% godisnje do 10 godina,
        3% godisnje od 10 do 20, 5% godisnje posle 20; stanje nikad ispod 25%
      - market (od datuma izlaska ponude): 1% / 2% / 4% godisnje u istim pojasevima; najmanje 40%;
        povucena ponuda zadrzava stanje sa datuma povlacenja
      - kada tabela naoruzanja vojske objedini vise stackova istog oruzja u jedan red, kolona Stanje
        prikazuje prosek stanja tih stackova ponderisan kolicinom
      - cena se uvek ponovo izvodi iz trenutnih performansi; kupljeno naoruzanje preuzima trenutne
        performanse ponude kao svoje bazne parametre
    - obracunava nabavku i proizvodnju sedam AI kompanija u istoj transakciji: dospele rate, proizvodnju
      po linijama, predaju placenih serija, penale, troskove, projekte, operativne politike i ucenje
      agenata; posle commit-a sledi sjednica uprave svake firme (vidi "AI kompanije" ispod)
    - pre ekonomskih mutacija izvrsava po jedan odobreni borbeni krug svake aktivne bitke koja nije zamrznuta
      vazecim privremenim prekidom vatre,
      stabilnim redosledom po ID-u bitke, i automatski zatvara bitke i ratove koji
      ispune uslov zavrsetka; jedinstveno ogranicenje po bitci i potezu sprecava
      dvostruku obradu istog kruga
    - pomera datum simulacije za 3 meseca unapred
    - uvecava trajni redni broj poteza koji se koristi za in-game trajanje ratova
      i za hladjenje od 3 poteza izmedju bitaka istog rata
- Racunanje poena (REQ-018, REQ-SW-021):
  - poeni jedinice naoruzanja (indeks borbene moci): `(ATK x 1.0 + DEF x 0.8 + HELTH x 0.3) / 3`
    (jedinstvena formula u `shared/weapons/weaponPoints.js`, ista u backendu, SQL upitima i frontendu)
  - poeni vojske: zbir poena svih stackova naoruzanja u toj vojsci
  - poeni drzave: zbir poena svih vojski te drzave
- Stranica "Drzave u simulaciji" (`/simulations/:simulationId/states`) sa:
  - dugmetom "Kreiraj drzavu" i iskacucim prozorom
  - toolbar metrikama (ukupno drzava, broj konfederacija, broj clanica)
  - izborom tipa drzave (obicna drzava ili konfederacija)
  - tabelarnim prikazom svih drzava i konfederacija
  - stilom kartice i tabele uskladjenim sa stranicom "Vojske"
  - sortiranjem po svim kolonama tabele
  - kolonom poena sa prikazom zaokruzenim na ceo broj
  - kolonom Stanovnistvo (bez kolona Prihod / potez, BDP po stanovniku, Savez i Akcije; BDP po stanovniku je na
    stranici drzave i u Statistici) - REQ-SW-129
  - kolonama za kategorije naoruzanja (oklopna vozila, artiljerija, tenkovi, PVO, helikopteri, avioni)
  - vizuelnim tagovima konfederacija i drzava clanica konfederacije
  - kod konfederacije, tag prikazuje tekst "Konfederacija"
  - kod clanica, tag prikazuje naziv konfederacije kojoj drzava pripada
  - svaka konfederacija ima svoju boju taga, a istu boju koriste i tagovi svih njenih clanica
  - malom oznakom **AI** pored naziva kad premijer i sva ministarstva imaju ukljucene sve opcije
    upravljanja (`aiGoverned` u payloadu; REQ-SW-543)
  - istim stilom bojenja redova za obicne drzave, konfederacije i clanice
  - modalom za transfer budzeta izmedju drzava (bespovratno ili kredit)
  - kreditnim transferima sa kamatom i brojem rata koji se automatski vracaju kroz naredne poteze
  - panelom za pregled aktivnih i zatvorenih transfera/kredita
  - klikom na red za uredjivanje podataka drzave kroz modal
  - uredjivanjem naziva svake drzave
  - opcijom "Obrisi drzavu" u edit modalu
  - brisanjem dozvoljenim samo ako drzava nema vojske i nema teritorije
  - za konfederacije: u "Uredi drzavu" samo pregled clanica (bez Dodaj/Ukloni); doprinosi (%) na Ekonomiji;
    tamo su i **pravila republika** (REQ-SW-611 / REQ-SW-668 / REQ-SW-669): smije li republika u UN, smije li
    imati vojsku i najvise koliko vojnika; **ciljevi clanice** su kontinuum: `powerBias` −50…+50
    (− jaca republika, + jaca KF) i `independenceDesire` 0…100% (zelja za nezavisnoscu). Ne postavljaju se
    rucno: scenario ih sije u `confederationRules`, a dalje se same pomjeraju na interakcijama (prihvat/odbijanje
    zahtjeva, promjena doprinosa) i rasporedom AI clanice. **Odnosi → Konfederacija** (REQ-SW-673): clanica vidi
    svoj stav na dva mjeraca, stav KF prema sebi, prava i stav svih clanica; na samoj KF tab **Clanice** daje
    pregled rizika (separatisticke, prosjecna zelja, najrizicnija clanica) i sve clanice; Pravila republika
    prikazuju stav samo za citanje. AI premijer KF balansira zahtjeve (sto manje prava, ustupak pri masovnoj klimi
    "jace republike", prioritet opstanka KF);
    **tezina glasa i veto** (REQ-SW-897): u glasanjima KF (prijem clanice, ustanici, odgovor na nezavisnost)
    republika ima poslanike prema snazi (`max(1, round(snaga / 10))`, 1-10) i prikazuje se kao "N poslanika" na
    kartici Stav clanica; svaka republika ima i veto jednom u dvije godine (8 poteza) koji obara odluku KF;
    igrac ga bira na odluci glasanja, AI samo kada joj odluka jako steti;
    **raspored stava** (REQ-SW-670): scenario po clanici moze dati `stanceSchedule`
    (`[{ "fromYear": 1967, "toYear": 1971, "powerBias": -30, "independenceDesire": 50 }]`); dok clanicu vodi AI,
    stav se svaki potez pomjera najvise 3 boda ka cilju aktivnog raspona; igraceva clanica se ne pomjera;
    raspored je interna mehanika AI i ne prikazuje se u UI; `"stanceLocked": true` (REQ-SW-675) cini stav
    trajnim dok je drzava clanica (bez drifta i rasporeda);
    **snaga clanice** (REQ-SW-671 / REQ-SW-685, samo prema ostalim clanicama: stanovnistvo, vojnici, prihod po potezu, teritorija, BDP po stanovniku i univerziteti)
    zajedno sa biasom i zeljom
    pomjera pragove KF: jaka separatisticka clanica dobija ustupke i mir, slaba separatisticka cvrst stav i
    rat na nezavisnost, slaba lojalna stroza prava; zelja do 50% je teznja ka autonomiji i ne ucjenjuje KF (REQ-SW-741); KF bez igraca jednom godisnje mijenja odnos prema clanici.
    Albanija od 1997. finansira vladu u egzilu Republika Kosovo (Srbija), a trostruko manje i Republika Ilirida
    (Makedonija), dok ne uspiju (REQ-SW-950, Issue #463). Partija u toku: `node backend/scripts/addAlbanianGoals463.js <id> --apply`.
    Balkanika (FNRJ/SFRJ) ima istorijske rasporede stava i nacionalnih ciljeva (REQ-SW-688 / REQ-SW-704 / REQ-SW-705):
    članice počinju 1945. (start Balkanike) s doprinosom od 100% bruto prihoda poteza, univerzitetima pod KF, bez UN-a
    i vojske (centralizovana FNRJ, REQ-SW-848; ranije 63% za start 1960).
    **Politika ustupaka KF** (REQ-SW-849..851, Issue #332): scenario moze dati `confederationPolicy`
    (`{ "FNR Jugoslavija": [{ "fromYear": 1974, "toYear": 1989, "policy": "broad" }] }`; politike `central`,
    `selective`, `broad`, bez rasporeda `balanced`). Politika mijenja otpor AI KF na zahtjeve, a `selective` (jake
    clanice) i `broad` (sve clanice) svake druge godine sami daju manji doprinos (do 85% / 70%) i stepen autonomije
    univerziteta. Balkanika: 1945-1962 centralizam, 1963-1973 selektivna, 1974-1989 siroka decentralizacija, od
    1990 centralizam; politika se cita iz preseta, pa vazi i za postojece partije. Republike traze svakog januara
    male korake (3-5 p.p., poslije odbijanja 3 p.p. bez nove vojske; lojalne 3 p.p. do 90% i univerzitete do
    smjernica KF); mali zahtjev (do 3 p.p.) AI KF prihvata minimalnim korakom i u centralizmu, uz toleranciju
    politike; kartica clanice prikazuje politiku KF.
    Republika koja se priprema za izlazak (zelja bar 60%, odnos ispod 30) ulaze u vojsku do 15% prihoda,
    srazmjerno jacini pripreme, najvise koliko joj limit KF dozvoljava, i kad limit smeta trazi njegovo povecanje
    (#1213). Doprinos KF u racunu rezerve vlade tezi cetvrtinu.
    Startni budžet svih država i članica je 0. Odnosi FNRJ sa pet susjeda razlikuju se na početku partije.
    mapa ukljucuje Madjarsku; od 1980 HR/MK (i SI) teze nezavisnosti, BiH od 1985
    (teznja = AI bias, ne instant izlazak); Srbija od 1990 protect_kin + form_state RSK pa RS
    (AI osniva vladu u egzilu i sponzorise ustanak tek kad se domacin odvaja, teznja >= 70:
    Hrvatska od 1990, BiH od 1992; Knin za RSK, Banja Luka za RS). Cilj je ispunjen tek kad
    nova drzava drzi teritoriju. FNRJ, Madjarska, Bugarska, Grcka, Albanija i Rumunija su clanice UN.
    Balkan 1997 ima trajan stav: FBiH +50 / 0% (jaka BiH),
    RS −40 / 75% (odcjepljenje). Postojece partije iz tih mapa to dobijaju jednokratnom migracijom pri startu
    backenda (REQ-SW-672 / REQ-SW-675);
    primi postojecu clanicu na Upravljanju; izlazak preko nezavisnosti
  - pretvaranjem postojece obicne drzave u konfederaciju kroz podelu njene teritorije na novokreirane clanice
  - pravilom da jedna drzava ne moze biti clanica dve konfederacije
  - proglasenjem nezavisnosti clanice (Upravljanje): clanstvo se odmah prekida, preostale clanice glasaju
    o ratu ili mirnom razlazu (REQ-SW-802), a konfederacija izvrsava ishod ili bira sama kada nema glasova; mirno
    rjesenje (obavezan unos N poteza prolaza i % raspada jedinica; republici ide +10 p.p., REQ-SW-844); po isteku
    prolaza 60% snage preostalih federalnih jedinica ide republici, 40% se prinudno povlaci
  - u ratu za nezavisnost i ustanku ratuju samo matica (KF sa clanicama / ciljna drzava) i pobunjenici
    (REQ-SW-905, Issue #398): trece drzave ne ulaze u rat (ni GM, premijer, poziv saveznika ni UN); one koje
    su vec usle izlaze uz povratak zauzetog (REQ-SW-906), a prijatelji strane (odnos >= 40) salju pomoc:
    novac iz Spoljne kase, naoruzanje iz Rezerve i jednom po ratu dobrovoljacki bataljon (REQ-SW-907)
  - formiranjem nove republike-clanice: na Upravljanju konfederacije dugme
    "Formiraj republiku..." (modal sa mapom; obavezan izbor celija konfederacije ili clanica;
    podrazumevano se odmah priznaje zvanicna granica da gradovi ne budu okupirani)
  - raspodjelom teritorije van mira (REQ-SW-544): na Upravljanju kartica "Raspodjela teritorije"
    — predaj federalne celije republici ili oduzmi celije republici u federalnu kontrolu
    (`POST .../transfer-territory`); okupirani plijen ostaje okupiran (official se ne
    „pere“); i dalje postoji i odredba u mirovnom sporazumu
  - privremenom federalnom kontrolom osvojene teritorije (holder = konfederacija,
    ukljucujuci dzepove uz granicu clanica) do raspodjele republici; zvanicna teritorija clanice vraca se
    odmah, a teritorija protivnika ostaje federalna dok traje rat; tek poslije mira konfederacija je nudi
    clanici (zvanicni vlasnik ili najbrojnija nacija), koja mora prihvatiti: AI odmah, igrac kroz odluku
    "Ponude teritorije konfederacije"; odbijena oblast ide sledecoj clanici (REQ-SW-772, REQ-SW-807)
- Stranica "Vojske" (`/simulations/:simulationId/armies`) sa:
  - tabelarnim prikazom svih vojski u simulaciji
  - kolonama: naziv vojske, drzava, poeni i broj naoruzanja po kategorijama
  - kolonom poena sa prikazom zaokruzenim na ceo broj
  - sortiranjem po svim kolonama (podrazumevano po poenima opadajuce)
  - dugmetom "Kreiraj vojsku" koje otvara modal
  - modalnim unosom nove vojske (naziv + izbor drzave kojoj vojska pripada)
  - klikom na red vojske za prelazak na stranicu konkretne vojske
- Stranica "Ratovi i bitke" (`/simulations/:simulationId/wars`) - REQ-019, REQ-027:
  - aktivnom stavkom u meniju simulacije
  - metrikama aktivnih ratova, aktivnih bitaka, ukupnih gubitaka i pomerene teritorije
  - tabovima **Aktivni**, **Mir u toku** (otvoreni pregovori o miru) i **Istorija** (REQ-SW-610), tab je u adresi
    (`?tab=peace`); u partiji sa igracima podrazumijevano "Svi ratovi" (i tudji) uz prekidac "Moji ratovi", a kartica rata
    pokazuje "Pregovor o miru u toku" / "Ceka tvoj odgovor"; u ratu je tab "Bitke" sa statusom posljednje runde
  - pretragom po nazivu rata, nazivu strane i nazivu ucesnika
  - sortiranjem po datumu pocetka, nazivu, trajanju, broju ucesnika, broju bitaka i gubicima
  - karticama rata sa statusom, in-game datumom pocetka, trajanjem, brojem aktivnih i zavrsenih bitaka,
    zbirnim gubicima, vodecom stranom i neto teritorijalnim rezultatom
  - GM: dugmetom "Kreiraj rat" i sirokim modalom za naziv rata, nazive strana i pocetne ucesnike
  - **Objava rata (REQ-SW-1392):** igrac u Samostalnoj i Mreznoj igri ima **Objavi rat** (Vojska → Ratovi i bitke, Drzava → Odnosi
    ili pregled tudje drzave). Bira protivnika, a prozor pokazuje odnos snaga, saveznike, povod za rat i posljedice: odnose,
    reputaciju, sporazume koji padaju, ko odmah ulazi u rat i ko moze uci. **Nastavi na potvrdu** otvara drugi korak sa
    predlozenim nazivom, a tek **Objavi rat** u njemu objavljuje rat. Ako se stanje u medjuvremenu promijeni, igra pokazuje
    nove posljedice i rat nije objavljen. Vise ucesnika se dodaje istim spiskom.
  - izborom jedne ili vise drzava i konfederacija na svakoj strani, bez mogucnosti da isti akter bude na obe strane
  - atomskim cuvanjem rata i svih pocetnih ucesnika u SQLite bazi, sa snapshot nazivima
  - jasnim loading, error i praznim stanjima
- Stranica konkretnog rata (`/simulations/:simulationId/wars/:warId`) - REQ-027:
  - zaglavljem sa statusom, in-game datumom pocetka, trajanjem u mesecima i godinama, vodecom stranom
    i kalendarskim datumom isteka hladjenja za novu bitku; interni brojevi poteza se ne prikazuju
  - akcijama dozvoljenim samo aktivnom ratu: pokretanje bitke, dodavanje ucesnika, izmena naziva i mirovni sporazum
  - tabom "Pregled" sa dve paralelne kolone strana: ucesnici, datumi ulaska i izlaska, razlog izlaska
    i gubici po svih sest kategorija naoruzanja (kolicina i poeni)
  - tabovima "Aktivne bitke" i "Zavrsene bitke" sa karticama bitke, mini prikazom linije fronta i gubicima obe strane
  - tabom "Mirovni sporazumi" sa tipom sporazuma, potpisnicima, akterima koji izlaze, rokom prekida
    vatre, uredjenim odredbama i trenutnim stanjem reparacija
  - tabom "Hronologija" sa svim dogadjajima rata od pocetka do zavrsetka
  - u partiji sa igracima (REQ-SW-609) mir je **pregovor**: "Ponudi mir" otvara rundu, druga strana (igrac ili AI
    na kraju poteza) prihvata, odbija ili salje **kontra-ponudu** (carobnjak popunjen uslovima runde), najvise 6
    rundi; tab "Pregovori" prikazuje runde kao korake; AI drzava i sama nudi mir igracu kao pregovor
  - modalom za dodavanje novih aktera na izabranu stranu aktivnog rata
  - modalom mira u pet koraka (Osnovno, Strane, Teritorija, Odredbe, Pregled) koji razdvaja delimicni,
    sveobuhvatni i privremeni prekid vatre, zahteva potpisnika sa obe strane i na pregledu prikazuje koliko
    aktera izlazi, koje se bitke zavrsavaju ili zamrzavaju, da li se rat zavrsava i teritorijalni bilans po drzavama
  - teritorijalnim razgranicenjem mira (REQ-SW-134, REQ-SW-139):
    - teritorija saveznika koju drzi saveznik (npr. Konkordija oslobodi zemlju Lakonije) automatski se vraca savezniku;
    - "Razgranicenje razmenom" (podrazumevano): ako jedna strana drzi X km2 protivnicke zemlje, a druga Y km2,
      obe vracaju min(X, Y), a strana sa vecim zauzecem zadrzava razliku (npr. Carstvo vraca zemlju Lakonije
      koliko Konkordija vraca zemlje Carstva);
    - "Zadrzavanje osvojenog" (uti possidetis), "Povratak okupiranog" (status quo ante) ili "Rucno razgranicenje"
      (sve sporne zone krecu srafirane i rasporedjuju se rucno; potpis je moguc kad nista nije srafirano);
    - mapa "Posle sporazuma" boji svaku celiju drzavom koja ce je drzati (legenda sa bojama drzava), teritorija
      vracena savezniku je odmah u njegovoj boji, srafirano je samo nerasporedjeno, a celije koje menjaju drzaoca
      imaju isprekidan beli obris; "Sada i plan" prikazuje trenutno stanje; mapa prikazuje i gradove, a ispod je
      spisak gradova koji menjaju drzavu;
    - alati mape (REQ-SW-147): "Pomeri mapu", "Cela zona" (klik prebacuje vrati sve / zadrzi sve) i cetka
      (1, 7, 19 ili 37 celija) "vraca se" / "ostaje" / "nerasporedjeno"; cetka crta prevlacenjem, obris cetke
      prati kursor, Shift + prevlacenje pomera mapu, "Ponisti" ili Ctrl+Z vraca poslednju izmenu na mapi, a
      statusna linija opisuje zonu ispod kursora (ko drzi, cija je, koliko se vraca, ostaje i nije rasporedjeno);
    - za svaku zonu klizac udela vracanja (0-100%) i dugmad Zadrzi/Vrati/Po principu; vraca se deo najblizi
      granici zvanicne drzave, pa se linija razgranicenja pomera od granice ka dubini;
    - procena u formi racuna istim redosledom kao server: bitke koje se zatvaraju na liniji fronta, povratak
      saveznicima, zone, pa odredbe; pregled prikazuje bilans po drzavi (bitke, saveznicima, zone, odredbe, neto,
      priznato); prekid vatre ne menja granice
  - odredbama sporazuma sa jasnim parametrima i stvarnim posledicama (REQ-SW-141..146); opsta odredba bez
    parametara vise ne postoji (stari zapisi se i dalje prikazuju). Izbor je grupisan i uz svaku vrstu
    prikazuje posledicu:
    - Teritorija: korekcija teritorije, ponistavanje teritorijalnih promena rata i demilitarizovana zona
      (celije oznacene cetkom na mapi; dok traje, nova bitka ne moze ulaziti u zonu, sto prikazuje i mapa bitke);
    - Finansije: reparacija u ratama, jednokratna isplata (odmah, uz proveru budzeta platioca) i danak
      (procenat 1-50% bruto prihoda poteza platioca, svaki potez dok traje);
    - Vojska: razoruzanje (odmah uklanja procenat komada kategorije iz svih vojski drzave) i ogranicenje
      naoruzanja (kupovina iznad zadate ukupne kolicine kategorije se odbija dok traje);
    - Bezbednost: pakt o nenapadanju (dok traje, dve drzave ne mogu biti na suprotnim stranama novog rata,
      ulaska u rat ni bitke);
    - Politika: istupanje clanice iz konfederacije i raspodjela federalne teritorije republikama.
    Trajanje obaveza je 3-240 meseci u koracima od 3 meseca; svi akteri odredbe moraju biti potpisnici.
    Korekcija teritorije se zadaje "duz granice" (km2 i opciono klik na tacku granice) ili "celijama na mapi"
    (cetka prevlacenjem, Dodaj/Ukloni, Ponisti); izabrane celije moraju pripadati davaocu, biti van aktivnih
    bitaka i povezane sa primaocem, sto proveravaju i forma i server
  - tabom "Mirovni sporazumi" koji za svaki sporazum prikazuje princip, poravnate zone i dugme
    "Prikazi na mapi" sa istaknutim pripojenim, vracenim i prenetim celijama
  - atomskim izvrsavanjem sporazuma: ako jedna odredba nije moguca, nijedan deo sporazuma se ne cuva
  - bitke vise ne nastaju wizardom: nastaju same kada se jedinice zaracenih drzava sretnu na mapi
    (vidi "Bitke susreta i vazduhoplovne baze"); wizard, izbor granice i rezervacija granice su uklonjeni
    (REQ-SW-359)
- Stranica konkretne bitke (`/simulations/:simulationId/wars/:warId/battles/:battleId`) - REQ-028, REQ-029:
  - karticama Pregled, Jedinice, Krugovi i Gubici; Pregled objedinjuje front, sazetke strana i odnos snaga,
    detaljne tabele su u Jedinicama, a zavrsetak je izdvojen blok sa potvrdom; navigacija podrzava tastaturu
  - zaglavljem sa statusom, in-game datumom pocetka, brojem odigranih krugova, ciljanom teritorijom,
    zaledjem i trenutnim frontom; datumi krugova se takodje prikazuju bez internih brojeva poteza
  - horizontalnom skalom fronta od negativnog zaledja do pozitivne ciljane teritorije, sa oznacenim tackama
    0, napadackim pragom od 50 posto i oba krajnja cilja, uz jasnu razliku privremene i konacno prenete teritorije
  - panelom "Odnos snaga" u kartici Pregled (REQ-SW-091): za kopno, vazduh i prodor na frontu prikazuje
    efektivne fondove obe strane, sirove ATK/DEF, prenete poene, traku udela u bojama strana, presudu ko
    nadjacava i koliko puta, kao i procenu pomeranja fronta u sledecem krugu; zavrsena bitka prikazuje
    odnos iz poslednjeg kruga. Vazdusni fond je steta nanesena protivnickim avionima/helikopterima: ako ih
    protivnik nema, avioni strane ceo ATK usmeravaju na kopno ("avioni na kopno: ATK x"), a presuda to
    objasnjava umesto "samo druga strana ima snage u vazduhu"
  - uslovnim akcijama za zavrsetak bitke na zahtev napadaca ili odbrane, sa prikazanim tacnim neispunjenim uslovom
    kada je akcija blokirana i aplikacionom potvrdom pre trajnog prenosa teritorije
  - paralelnim prikazom snaga obe strane: ucesnici, sazet spisak naziva angazovanih jedinica bez detalja
    njihovog naoruzanja ili gubitaka, kategorijski ATK/DEF/HELTH zbirovi i izracunati AIR i GROUND fondovi
  - pojacanja vise ne idu iz ovog ekrana: jedinica ulazi u bitku kada na mapi stigne u njen radijus
    (ili naredjenjem "Pridruzi se bici"); bitka susreta ovdje pokazuje snagu strana prema pragovima,
    mapu okoline i dugme "Promijeni ime" (REQ-SW-360)
  - akcijom "Povuci jedinice" za svaku stranu aktivne bitke: modal nudi samo njena aktivna angazovanja,
    podrzava izbor vise jedinica, prikazuje preostalo naoruzanje i poene i upozorava kada povlacenje
    poslednjih operativnih snaga zavrsava bitku i ponistava teritorijalni dobitak povucene strane
  - trajnim prikazom dobrovoljno povucenih jedinica medju oslobodjenim angazovanjima, bez brisanja
    njihovog istorijskog snapshot-a ili ranije pretrpljenih gubitaka
  - tabom "Krugovi" sa zbirnim fondovima, potrosenim poenima, relativnom nadmoci i pomerajem fronta,
    bez prikaza pojedinacnog redosleda unistenja
  - tabom "Gubici" koji prikazuje samo jednu tabelu izgubljenih kolicina po svih sest kategorija,
    sa odvojenim kolonama za napadacku i odbrambenu stranu
  - bez posebne sekcije ili taba sa pravilima borbenog obracuna
  - potpuno read-only prikazom zavrsene bitke
  - detaljan audit konkretnog obracuna bitke 12 dostupan je u
    [`Docs/reports/battle_12_bitka_za_kasarne.md`](Docs/reports/battle_12_bitka_za_kasarne.md)
- Borbeni model bitaka (REQ-028, REQ-029):
  - jedan borbeni krug svake aktivne bitke izvrsava se pri sledecem potezu, pre budzetskih i degradacionih mutacija
  - oba fonda obe strane racunaju se iz istog pocetnog snapshot-a, pa je medjusobno unistenje u istom krugu moguce
  - rebalans `battle-v2`/`battle-v3`/`battle-v4` (REQ-SW-097): fond stete `A*A/(A+4*D)`, bez platoa od 20%; svaki DEF bod moze pomoci
  - avioni (`battle-v5`) salju u AIR deo ATK jednak udelu HELTH-a protivnickih aviona i helikoptera u HELTH-u
    svih njegovih ciljeva, ostatak na kopno (jedan protivnicki helikopter vise ne odvlaci pola ATK); bez
    protivnicke avijacije sav ATK ide na kopno; stari krugovi `battle-v2..v4` cuvaju podelu pola/pola
  - PVO ATK ide samo u AIR protiv aviona/helikoptera; AIR ne pogadja tenkove ni PVO, a GROUND moze unistiti PVO
  - utvrdjenje 1.15 odnosi se samo na kopneni DEF strane na sopstvenoj teritoriji, prema trenutnom frontu
  - AIR i GROUND dele limit `max(35% ukupnog HELTH, najmanji HELTH)` po ostvarivom pritisku, bez fiksne prednosti AIR
  - ako pocetni limit blokira sve mete, dozvoljen je jedan cilj koji fond moze platiti; izuzetak se belezi
  - srazmerni gubici (`battle-v6`, REQ-SW-106): svaki stack ima izlozenost `W = kolicina x HELTH`
    (bez starog `Qmax/Q` koji je puske cinio stitom); sledeci cilj je stack sa najmanjim
    `(izgubljeni HELTH + HELTH/2) / W`, pa gubitak HELTH-a prati udeo HELTH-a u domenu — teško
    naoruzanje strada srazmerno, a ne tek nakon nestanka svih pusaka; nerešeno i dalje ide
    ka nizam kvalitetu / stabilnom ID; iste performanse bez zavisnosti od grupisanja
  - faktor srece (`battle-v4`, REQ-SW-107): AIR i GROUND fond svake strane mnozi se faktorom iz trouglaste raspodele
    u opsegu `[0.85, 1.15]` (krajnosti su retke); seed `battle-<id>-round-<n>` daje isti rezultat u predlogu i
    izvrsenju kruga; nominalni fondovi i faktori se cuvaju u balance snapshot-u i prikazuju u tabu "Krugovi"
  - kopnena vatra i dalje placa helikopter dvostrukim HELTH-om
  - **tacka 8 analize nije implementirana**: prenos ostaje na strani bitke po AIR/GROUND domenu,
    ogranicen cenom najtezeg legalnog cilja; nema ostecenja po sredstvu niti resetovanja starog prenosa
  - prodor `PUSH=min(GROUND,M)`, gde je M zbir kvaliteta prezivelih tenkova i oklopnih vozila;
    iznad praga prednosti 5%, pomeraj (tempo `battle-v4`) po tromesecnom krugu je
    `round(min(0.31 * M * min(1, abs(prednost)/0.5), 0.25 * dubina operacije))` km2
    (M je nepodeljen indeks `ATK + 0.8 DEF + 0.3 HELTH`, tj. 3 x poeni; 0.31 km2 po jedinici cuva tempo battle-v3);
    pun tempo je pri prednosti 2:1, a dubina je cilj za napadaca i zaledje za odbranu
  - cilj i zaledje ogranicavaju front i najveci pomeraj po krugu, ne povecavaju tempo istih snaga;
    bez tenkova/oklopnih vozila nema osvajanja
  - unistena ili potpuno povucena strana gubi neodrzivi teritorijalni dobitak; eksplicitna GM korekcija
    fronta pri odobravanju kruga ostaje moguca i evidentirana
  - nova pravila vaze od sledeceg obracuna, bez rekalkulacije starih bitaka ili upisa u postojecu bazu;
    verzija pravila je deo tokena predloga i snapshot-a kruga
  - bitka se automatski zavrsava na celoj ciljanoj teritoriji, celom zaledju ili kada strana ostane bez naoruzanja
  - rat se automatski zavrsava kada strana ostane potpuno bez naoruzanja u svim svojim vojskama
  - angazovana jedinica je ekskluzivno rezervisana za jednu aktivnu bitku, ali ostaje logisticki i
    organizaciono aktivna: dozvoljeni su kupovina, premestanje i transfer naoruzanja u jedinicu ili iz nje,
    modernizacija, povlacenje naoruzanja iz upotrebe, dodavanje podgrupa, preimenovanje i premestanje cvora
    unutar iste vojske; detalji aktivne bitke i naredni borbeni krug koriste trenutno zivo stanje
  - brisanje angazovane jedinice/njenog pretka, konverzija pretka ili holdinga u jedinicu, transfer cele angazovane
    grupe u drugu vojsku i brisanje angazovane vojske ili drzave ostaju blokirani dok se jedinica ne povuce iz bitke
  - angazovana jedinica moze se pretvoriti u holding (REQ-SW-132): uz bar jednu novu jedinicu; borbu u istoj bitci
    nastavljaju sve nove jedinice tog holdinga, a prvobitno angazovanje se zatvara ("Pretvorena u holding")
  - UN kontingent (REQ-SW-089, REQ-SW-127): UN nije ucesnik rata, ali jedinice UN vojski mogu se poslati u bitku
    (pri kreiranju ili kao pojacanje) samo na stranu rata za koju vazi usvojena rezolucija o mandatu UN vojske;
    bez mandata UN snage se ne nude, a detalj rata na kartici strane prikazuje rezoluciju mandata; u jednoj bitci UN podrzava samo jednu
    stranu, UN jedinice su oznacene u wizardu i detalju bitke, a njihovi gubici se racunaju strani
    koju podrzavaju i prikazuju zasebno u detalju rata
- Stranica konkretne vojske (`/simulations/:simulationId/armies/:armyId`) - REQ-013:
  - zaglavlje (REQ-SW-270): "← Vojske", naziv i drzava vlasnik, dugme "Naruci naoruzanje" i 4 pokazatelja (borbeni poeni,
    naoruzanje, struktura grupa/jedinica, odrzavanje po potezu)
  - pod-kartice (REQ-SW-271, `?view=`): "Pregled" (jedan ekran: 6 kategorija sa poenima i udelom - klik otvara tabelu
    kategorije `?view=weapons&cat=`, spremnost i odrzavanje sa pravilima ispisanim kao tekst, 6 najjacih jedinica, nabavke),
    "Raspored" (org-chart preko celog prostora; desni klik na karticu otvara iskacuci prozor sa zaglavljem i akcijama
    tog cvora, zatvara se na ✕, Escape ili klik van prozora - REQ-SW-502), "Naoruzanje" (lepljivo stablo jedinica levo, desno
    kartice kategorija - bez izbora najjaca kategorija - i tabela) i "Nabavke" (ugovori vojske)
  - klik na red tabele naoruzanja otvara bocni panel tipa: podaci (kolicina, poeni, ATK/DEF/HELTH, godina, stanje,
    lokacija) i 4 dugmeta akcija (prebaci u drugu grupu, u drugu vojsku, modernizuj, povuci / prodaj); onemoguceno
    dugme prikazuje razlog; ×, Escape ili klik van zatvara panel
  - akcije izabranog cvora su u meniju "Uredi cvor" (ikonica, naslov, opis ili razlog zabrane)
  - akcija "Obrisi vojsku" potpuno je sakrivena dok vojska ima makar jedan stack naoruzanja; kada vojska ostane bez naoruzanja, akcija postaje vidljiva i nakon potvrde uklanja kompletnu vojsku i sve njene prazne grupe, uz nezavisnu backend proveru istog pravila
  - org-chart dijagram prikazuje celu organizaciju: koren "cela vojska" i kartice grupa/jedinica povezane linijama hijerarhije
  - nazivi cvorova tipa jedinica i holding grupa prikazuju se velikim slovima u karticama, breadcrumb putanji, detaljima, lokacijama naoruzanja i svim modalima bez promene izvorno unetog naziva; nazivi vojski ostaju nepromenjeni
  - kartica cvora prikazuje naziv, tip, ukupnu i direktnu kolicinu naoruzanja i poene, a na hover kartice se za svaku od 6 kategorija prikazuje "ima / planirano"
    (planirano = ima + nepredate serije otvorenih ugovora vojske, raspodeljene po jedinicama kao pri isporuci;
    kategorija u kojoj je nesto naruceno je istaknuta, isto vazi i za karticu "Cela vojska"); hover prikazuje i poene kategorije.
    Okvir je dovoljno širok da brojevi ima / planirano stanu unutar ćelije (REQ-SW-1330)
  - zaglavlje izabranog cvora (cela vojska, holding ili jedinica) uvek prikazuje "Poeni po kategorijama": zbirne poene
    sa svim podcvorovima, broj komada i udeo u poenima cvora za svaku od 6 kategorija (REQ-SW-286)
  - dijagram je visine po sadrzaju (sa gornjom granicom) i pomera se prevlacenjem misa (drzi levi klik i vuci levo/desno/gore/dole)
  - kartica holding grupe ili jedinice moze se prevuci na drugu holding grupu radi vizuelnog premestanja celog cvora sa podstablom; spustanje na "Cela vojska" premesta cvor na korenski nivo
  - tokom prevlacenja posebno su oznaceni izvor, dozvoljene mete i aktivna meta; jedinice, sopstveno podstablo i trenutni roditelj ne prihvataju spustanje
  - prevlacenje kartice premesta cvor, dok prevlacenje prazne povrsine i dalje pomera dijagram
  - svaka kartica sazima ili siri svoje podredjene cvorove, uz akcije "Rasiri sve" i "Skupi sve"
  - pretraga strukture oznacava pogodjene cvorove i automatski siri njihove nadredjene cvorove
  - kreiranje novih grupa/jedinica, izmena naziva i promjena holding grupe kojoj pripadaju
  - brisanje grupe/jedinice uz pravila validacije (holding bez podgrupa, jedinica bez naoruzanja); dugme je onemoguceno uz objasnjenje razloga
  - panel naoruzanja izabranog cvora prikazuje breadcrumb putanju, statistiku cvora (ukupno, direktno, poeni, broj direktnih podcvorova) i akcije nad cvorom
  - naoruzanje je podeljeno po kategorijama (kartice sa brojem komada; "Sve" prikazuje sve kategorije sa zbirom)
  - tabela tipova naoruzanja ima sortiranje po kolonama, sticky zaglavlje, desno poravnate brojeve, indikator udela kolicine i brze filtere po kategoriji
  - u jednom trenutku je prikazano naoruzanje samo jednog cvora (izbor cvora u stablu ili dijagramu)
  - red naoruzanja prikazuje kolicinu, ATK/DEF/HELTH, poene po jedinici i ukupne poene po tipu u posmatranom cvoru (male vrijednosti, npr. poeni puške ispod 1, ostaju sa decimalama; REQ-SW-1328)
  - u svakom redu prikazuje se i godina kupovine (ako nije dostupna: "N/A") i nivo modernizacije (MOD 0-3)
  - za holding i korenski cvor, isti tip naoruzanja iz vise jedinica prikazuje se kao jedan objedinjeni red sa zbirnom kolicinom
  - i u cvoru tipa jedinica stackovi sa identicnim nazivom, karakteristikama, godinom kupovine i nivoom modernizacije prikazuju se kao jedan objedinjeni red
  - u prikazu se stackovi istog naziva, kategorije i nivoa modernizacije objedinjuju ako se svaka ATK/DEF/HELTH vrednost razlikuje najvise za 5, a godina kupovine je ista ili unutar +/-1; backend zadrzava strozi identitet kanonizovan na 8 decimala, ukljucujuci rezultate degradacije, i pri inicijalizaciji popravlja samo stvarne fizicke duplikate
  - akcije Prebaci/U drugu vojsku/Modernizuj/Povuci su dostupne i na tim objedinjenim redovima (primenjuju se na sve izvorne stackove)
  - akcija "Povuci / prodaj" (REQ-SW-152..153) nudi: povlacenje bez naknade, prodaju trecoj strani van igre po fiksnih
    80% trzisne cene po komadu, ili prodaju drugoj drzavi po dogovorenih 80-110% trzisne cene (bira se vojska i grupa kupca,
    komadi prelaze kupcu sa svim karakteristikama); trzisna cena je cena marketa za trenutne ATK/DEF/HELTH steka;
    prodaja se odbija za naoruzanje u aktivnoj bitci, pod UN embargom na trgovinu oruzjem, bez budzeta kupca,
    uz UN zabranu kupovine kategorije kupcu ili preko ogranicenja naoruzanja iz mirovnog sporazuma; UN vojske samo povlace
  - svaki cvor ima akciju za promenu tipa: jedinica se moze pretvoriti u holding grupu, a holding grupa u jedinicu
  - pri pretvaranju jedinice u holding grupu otvara se modal u kome se definisu nove jedinice ispod tog cvora i rasporedjuje celokupno naoruzanje izvorne jedinice u njih (uz akciju "Ravnomerno rasporedi" i prikaz nerasporedjene kolicine); ako izvorna jedinica nema naoruzanje, moze se potvrditi i bez novih jedinica
  - pri pretvaranju holding grupe u jedinicu, celo naoruzanje iz podstabla se upija u tu jedinicu, a svi podcvorovi se brisu (modal prikazuje posledice pre potvrde)
  - nabavka naoruzanja iskljucivo ugovorom sa jednom od sedam AI kompanija ("Naruci naoruzanje"): modal prikazuje
    kartice kompanijskih ponuda sa istaknutim **poenima po komadu i ATK/DEF/HP**, pa cijenama sa stanja i
    iz proizvodnje, zalihom i rokom. Dostupni su pretraga po modelu/kompaniji i sortiranje po poenima.
    Svaki model prikazuje **najvecu kolicinu koju kompanija moze da isporuci** (slobodna zaliha + slobodan
    kapacitet linija u narednih 16 poteza, REQ-SW-224); kolicina u narudzbini je ogranicena na taj broj
    (dugme "Postavi najvise"). Kolicina iznad maksimuma ili model bez slobodnog kapaciteta ("kapacitet zauzet")
    ne blokiraju slanje: dugme postaje "Posalji upit", kompanija odbija ili nudi manje, a upit se biljezi kao
    signal potraznje koji podstice prosirenje kapaciteta (REQ-SW-225).
    Sazetak racuna poene trazene kolicine po specifikaciji modela istom formulom kao vojska, a statistike
    ostaju vidljive i tokom pregovora. Zeljeni uslovi ugovora otvaraju se po potrebi. Modal trazi ponudu
    i u istom prozoru vodi pregovor i potpis; roba ulazi u vojsku kada se njen deo plati i preda
  - jedinica koja prima naoruzanje bira se tek posle potpisa ugovora: zahtev za ponudu sadrzi samo vojsku, a odmah posle
    potpisa oprema ide u Rezervu vojske (bez pitanja gdje rasporediti; odatle se dalje rasporedjuje);
    podrazumevano je izabran cvor iz kog je nabavka pokrenuta, a na nivou cele vojske "Rezerva"
  - "Rasporedi kasnije" zatvara prozor; ugovor u panelu "Nabavke vojske" nosi oznaku "Ceka raspored" i dugme
    "Rasporedi u jedinice". Roba sa stanja se ne predaje dok raspored ne bude izabran; ako ga nema do obracuna
    poteza, isporuka ide u Rezervu bez penala firmi. I na marketu se raspored bira ispod potvrde potpisa
  - placanje ide iz budzeta drzave kojoj vojska pripada, po ratama ugovora; UN vojska kupuje istim ugovorom i placa iz UN trezora
    (UN nije medju drzavama kupcima na marketu i kompanije mu ne salju proaktivne ponude); UN je za svaku firmu
    kupac najsigurnije klase A (uslovi A: osnovni avans, do 4 rate, rok do 12 poteza)
  - modal prikazuje raspoloziv budzet drzave, okvirnu vrednost i preostali novac; konacnu cenu daje ponuda kompanije
  - panel **"Nabavke vojske"** je jedino mjesto za pracenje i korekciju ugovora vojske:
    - sazetak (aktivni ugovori, komada u isporuci, preostale rate, dospelo neplaceno) i kalendar rata za 8 poteza
    - filter aktivne / zavrsene i otkazane; red prikazuje ugovor, proizvod, tip, kompaniju, preostalo, sledecu isporuku i ratu
    - "Upravljaj" otvara red sa novcem (placeno firmi / predato / placeno a nepredato / vraceno), serijama i ratama i akcijama:
      uplata sledece ili svih rata, aneks (pomak 1-4 poteza) i otkaz ostatka (firma vraca placeno a nepredato umanjeno za naknadu za otkaz od 10%
        nepredate vrednosti, predato ostaje kupcu; REQ-SW-223)
    - svaka uplata drzave (avans pri potpisu, rata, ranija uplata) odmah je na racunu firme i firma je koristi kako zeli;
      koliko se placa na startu, a koliko kasnije, odredjuju uslovi dogovoreni u pregovoru (udeo avansa, rate po serijama)
    - firma avans vrednuje kroz plan novca ugovora: za svaki paket trazi najmanji avans uz koji moze finansirati
      proizvodnju (slobodan novac + kreditni prostor), trosak finansiranja ulazi u ocjenu posla, a popust/doplata za
      avans prati stvarnu ustedu (0,5%/potez sopstveni novac, 2%/potez kredit, najvise +-8%); avans je siguran novac,
      ostatak se mnozi verovatnocom placanja; prenizak avans u kontraponudi odbija se uz navedeni minimum
    - ako ugovor raskine zbog neplacanja kupca, firma od placenog a nepredatog zadrzava iznos do troska vec proizvedenog
    - proizvodnja se deli u najvise 4 ravnomerne serije koje se predaju cim su gotove
    - serije posle kreditnog roka klase kupca ne traze 100% unaprijed, vec avans koji pokriva njihov trosak proizvodnje;
      odbijena kontraponuda navodi stvarni razlog (kreditni rok ili novac firme) i najmanji avans
    - ocjena kupca raste od svake uplate na vrijeme (pri potpisu, rata, ranija uplata); otkaz placenog ugovora je ne kvari;
      javni rizik kupca racuna se iz njegovih neplacenih rata, a ne iz odnosa budzeta i prihoda
    - roba sa stanja se u ocjeni posla vrednuje po marzi (cijena - trosak), kao i proizvodnja
    - prognoza traznje racuna ugovor kao kolicinu po potezu od potpisa do poslednje serije
    - uprava firme stvarno pokrece razvoj nove verzije ili porodice kada proizvod zastari; istrazivanje se finansira
      samo kada donosi korist (tehnologija nije vec daleko ispred proizvoda), a ulazak u novu kategoriju je ostvarljiv
      za firmu sa dovoljno novca i manjom odbojnoscu prema riziku
    - jedan razvojni projekat po proizvodu; stari model se gasi tek kada naslednik prodje probnu seriju,
      a probna serija se radi odmah posle ugovora i iz istog novca
    - proizvod je "rasprodat" samo kada nova narudzbina zatekne praznu zalihu; nova linija u kategoriji
      se ne narucuje dok prethodna jos nije izgradjena
    - rokovi se prikazuju kao datum i udaljenost, npr. "04/1971 (za 2 poteza)"
  - izbor cilja kupovine jasno razdvaja holding grupe od jedinica i zadrzava dubinu cvora u hijerarhiji
  - ako je u rasporedu posle potpisa izabran holding, uz svaku jedinicu prikazuju se postojeca kolicina izabrane kategorije i poeni, a raspodela podrzava sablone ravnomerno, sve na nulu, izjednaci stanje i dodaj divizijama sa manje poena; rucna korekcija ostaje dostupna
  - godina kupovine se postavlja automatski na backend-u
  - prebacivanje naoruzanja izmedju grupa iste vojske, uz jasno odvojene holding grupe i jedinice u izboru cilja
  - za holding cilj se uz svaku jedinicu prikazuje koliko naoruzanja iste kategorije vec ima i koliko poena jedinica poseduje, a raspodela podrzava sablone: ravnomerno, sve na nulu, izjednaci postojece stanje i dodaj divizijama sa manje poena; rucna korekcija ostaje dostupna
  - jedinica koja salje naoruzanje inicijalno dobija 0 ako se nalazi unutar ciljnog holdinga, ali korisnik tu vrednost moze rucno promeniti uz obavezno poklapanje ukupnog zbira
  - klik na akciju "Prebaci" u redu konkretnog naoruzanja otvara modal za prebacivanje u drugu grupu iste vojske
  - klik na akciju "Modernizuj" u redu konkretnog naoruzanja otvara modal za modernizaciju stack-a
  - svaki model ima predefinisan naziv za sva tri nivoa modernizacije (REQ-SW-1473), npr. T-55 → T-55M → T-55AM2 → T-55AMV; prozor prikazuje nazive preostalih nivoa
  - u prozoru se bira predefinisan, ranije korišćen, sadašnji ili svoj naziv; popunjen je posljednji naziv koji je igrač sam izabrao, inače predefinisani
  - predlozi se pamte po simulaciji nakon svake modernizacije, a dodatno se izvode iz vec postojecih stackova (isto market naoruzanje na nivou modernizacije +1), pa rade i za modernizacije uradjene ranije
  - modernizacija je moguca do 3 nivoa po stack-u, svaki nivo daje +20% ATK/DEF/HELTH, najvise do
    apsolutnog maksimuma kategorije; dio preko granice kategorije kosta kao u novom modelu, 3-6 puta vise (REQ-SW-1495)
  - modernizacija naplacuje razliku izvedene vrednosti posle i pre poboljsanja po jedinici i skida se sa budzeta drzave vlasnika vojske
  - podrzana je delimicna modernizacija kolicine iz stack-a (stack se po potrebi razdvaja)
  - modernizovana kolicina se uvek spaja sa postojecim stackom identicnih karakteristika u istoj grupi, pa se ne stvaraju dupli redovi istog naoruzanja
  - prebacivanje naoruzanja u drugu vojsku kroz akciju "U drugu vojsku" u redu konkretnog naoruzanja
    - u modalu se bira ciljna vojska (prikazuju se sve ostale vojske simulacije sa drzavom kojoj pripadaju), zatim ciljna grupa te vojske i kolicina
    - struktura ciljne vojske se ucitava dinamicki nakon izbora vojske
    - ako je ciljna grupa holding, vazi ista pravila raspodele kao unutar vojske (podrazumevano ravnomerno po jedinicama ciljne vojske, uz rucnu korekciju)
    - naoruzanje zadrzava karakteristike, godinu kupovine i nivo modernizacije, a u ciljnoj grupi se spaja sa identicnim stackom
    - kada objedinjeni red koristi vise izvornih stackova, svi se salju jednim batch zahtevom i izvrsavaju u jednoj backend transakciji; greska vraca ceo transfer
    - transfer je besplatan i ne dira budzete drzava
  - prebacivanje cele grupe/jedinice u drugu vojsku kroz akciju "Prebaci u drugu vojsku" (u komandnoj traci i u zaglavlju detalja izabranog cvora)
    - grupa se prebacuje sa celim podstablom: svim podgrupama, holding grupama, jedinicama i njihovim naoruzanjem
    - bira se ciljna vojska i nadredjena holding grupa u njoj, ili se grupa ostavlja kao korenska grupa ciljne vojske
    - modal prikazuje sta se tacno prebacuje (broj podcvorova, holdinga, jedinica, ukupno naoruzanje i poeni)
    - ne moze se prebaciti ni default grupa "Rezerva" ni bilo koji roditelj cije podstablo sadrzi `Rezervu`, kako izvorna vojska ne bi ostala bez podrazumevanog odredista za kupovinu
    - poeni i brojevi naoruzanja se transferom automatski prenose sa izvorne na ciljnu vojsku
  - povlacenje naoruzanja iz upotrebe (delimicno ili potpuno)
  - automatsko kreiranje default grupe "Rezerva" tipa jedinica pri kreiranju svake vojske
  - odrzavanje naoruzanja i rezerva (REQ-SW-266, REQ-SW-267):
    - pri svakom obracunu poteza drzava placa odrzavanje svakog komada: 2,5% tekuce cene po potezu za aktivno
      naoruzanje, 5 puta manje (0,5%) za naoruzanje u rezervi, 3 puta manje (0,83%) u rezervnom sastavu;
      tekuca cena = (ATK x 120 + DEF x 90 + HELTH x 45) x faktor kategorije (1, a 1,5 za PVO, helikoptere i avione); iznos je rashod "Odrzavanje naoruzanja" (grupa Vojska)
      na kartici "Ekonomija", a procena je u "Sledeci obracun poteza" i u tabeli "Odrzavanje naoruzanja" po tipu
    - rezervu cine grupa "Rezerva" i celo njeno podstablo; naoruzanje u rezervi stari 50% brze (+1.5 mesec istrosenosti po potezu)
    - premestanje u rezervu traje 1 potez, a iz rezerve 2 poteza (stack, grupa sa podstablom, i u drugu vojsku);
      naoruzanje u prebacivanju je vec u ciljnoj grupi sa oznakom "Ide u rezervu" / "Izlazi iz rezerve - potez N",
      ne moze se ponovo premestati, ne ulazi u bitke i odrzava se kao aktivno
    - nova isporuka nabavke ide direktno u izabranu grupu bez cekanja
    - komandna traka vojske prikazuje odrzavanje po potezu i podelu Aktivno / Rezerva / Rezervni sastav / U prebacivanju
  - raspustanje jedinice (REQ-SW-539): u meniju "Jos" akcija **Raspusti jedinicu** — ljudstvo se
    demobilise, sve naoruzanje prelazi u Rezervu, jedinica se brise (zabranjeno u bici)
  - rezervni sastav jedinice (REQ-SW-268):
    - dugme "Prebaci u rezervni sastav" / "Aktiviraj jedinicu" u zaglavlju izabranog cvora; vazi za jedinicu ili
      holding grupu sa celim podstablom (ne za Rezervu, ni za grupu unutar drugog rezervnog sastava)
    - ulazak i aktivacija traju po 2 poteza; tokom prelaza naoruzanje se odrzava kao aktivno i ne moze se premestati
      u jedinicu niti iz nje
    - naoruzanje u rezervnom sastavu placa 3 puta manje odrzavanje i stari samo 10% brze (+0.3 meseca po potezu)
    - jedinica u rezervnom sastavu ili u prelazu ne moze se angazovati u bitci
    - ni "Rezerva" ni jedinice u njoj ne ucestvuju u bitci (REQ-SW-299): ne nude se pri izboru snaga za bitku i
      pojacanje, izbor nadredjene grupe ih preskace, a jedinica u aktivnoj bitci ne moze se premestiti pod Rezervu
    - bitka bez odbrane (REQ-SW-306): ako odbrambena strana nema nijednu slobodnu aktivnu jedinicu, bitka se
      ipak pokrece bez odbrambenih snaga (u multiplayeru i kada automatska odbrana nema jedinica). Do obracuna
      branilac moze poslati pojacanje; inace se bitka u prvom obracunu zavrsava kao "unistena odbrana" u korist
      napadaca. Ako strana ima slobodne jedinice, mora se izabrati bar jedna
    - premestanje naoruzanja u stabilan rezervni sastav iz druge zone traje 2 poteza ("Ide u rezervni sastav")
  - backend model stackova podrzava REQ-014, REQ-017 i REQ-018
- Stranica "Vojni market" (`/simulations/:simulationId/market?state=&tab=`), market ugovora sa sedam AI kompanija:
  - traka "Kupujes za": drzava kupac, budzet, obaveze narednih 8 poteza, dospelo neplaceno, UN zabrana
  - kupac se bira automatski (poslednja izabrana drzava, inace prva; u multiplayeru samo drzave igraca), pa se odmah
    moze naruciti; "Samo pregled" gasi narucivanje; precice "Otvoreni pregovori" i "Vojske drzave"
  - kartica **Ponude**: kartice naoruzanja (ili tabela, prekidac Kartice / Tabela) sa animiranom siluetom kategorije,
    oznakama Novo i trzisne korekcije, trakama ATK/DEF/HP, uslovima "Sa stanja" i "Proizvodnja" (cena, kolicina, rok)
    i dugmetom **Naruci**; filteri kategorija sa ikonicama i brojem ponuda, pretraga, kompanija, samo dostupno, sortiranje
  - **svaka kupovina je ugovor sa jednom kompanijom**, i kada je roba na stanju; tendera nema. Zahtev sadrzi kolicinu,
    vojsku i grupu kupca i opcione zelje (avans, dinamika, rok, trazeni popust). Kompanija prema zalihi i kapacitetu nudi
    do tri varijante (npr. sve odmah sa stanja, deo odmah + serije iz proizvodnje, sve kasnije), sa serijama, cenom po
    seriji i planom placanja; kontraponuda ima najvise tri kruga
  - kontraponuda trazi izmjenu **jednog** uslova (kolicina, avans, rok isporuke, popust ili dinamika "sve odjednom").
    Kompanija taj uslov postuje ako moze, uz korekciju ostalih (kasniji rok, manja kolicina, veci avans, povlacenje
    ranijeg popusta), ili odbija kontraponudu uz razlog; tada prethodna ponuda i dalje vazi. Panel pregovora
    prikazuje posljednju kontraponudu i njen ishod
  - prekratak rok ili prevelika kolicina ne odbacuju cijeli zahtjev: firma nudi dostupnu kolicinu do roka,
    punu kolicinu kasnije kada staje u plan, ili djelimicnu kolicinu iz raspolozive zalihe i kapaciteta.
    Do tri varijante cuvaju ove razlicite alternative; razlika od zahtjeva je vidljiva prije potpisa.
    Kreditni rok ogranicava rate, dok 100% unaprijed placena proizvodnja moze koristiti cijeli horizont planera.
    Zabrane kupovine i stvarni nedostatak robe, kapaciteta ili finansijske izvodljivosti i dalje vaze.
    Potpisuje se ponudjena kolicina; rucna raspodela djelimicne ponude proporcionalno se smanjuje na cijele
    komade i rasporedjuje po ugovorenim serijama.
  - otvoren pregovor rezervise robu i kapacitet kao da je narudzba potpisana (REQ-SW-235): druge drzave vide
    slobodnu zalihu umanjenu za rezervacije i oznaku "u pregovorima", a drzava koja je prva usla u pregovor moze
    potpisati ponudu sa stanja i ako je neko drugi u medjuvremenu sklopio ugovor. Rezervacija nestaje potpisom,
    odustajanjem, odbijanjem ili istekom ponude; proaktivna ponuda kompanije rezervise tek posle kontraponude.
  - upit iznad zalihe ili mogucnosti isporuke biljezi privatni signal agentu kompanije po verziji pregovora.
    Ponovljen isti kontrazahtjev ne pravi novi signal; za kupca/proizvod/potez uzima se najveci manjak.
    Poslednja 4 poteza uticu na plan dopune (25% manjka / 4, najvise jedan tekuci kapacitet ili prognoza po potezu)
    i razmatranje prosirenja ako opterecenje predje cilj. Ostaju ogranicenja novca, marze, povrata i rasta linija.
  - prosirenje kapaciteta (REQ-SW-225): usko grlo se procenjuje za celu kategoriju (zbirni ugovoreni rad svih
    modela na zajednickim linijama); kapacitet pun ceo horizont od 16 poteza je usko grlo, a ne "bez cekanja";
    odbijeni upiti kupaca zamenjuju rast narudzbina i racunaju se kao rasprodatost. Prosirenje pokriveno
    ugovorenim radom nosi do 75% manji rizik i sme da koristi limit rasta 50% za 4 poteza (inace 25%);
    uz zaostatak od 8+ poteza nova linija je 50% kapaciteta kategorije i dozvoljene su dve paralelne gradnje.
  - nestasica kategorije na celom trzistu (REQ-SW-226): slobodno isporucivo svih firmi u 16 poteza (zaliha +
    slobodna proizvodnja, jednom po firmi jer modeli dele linije) poredi se sa traznjom poslednja 4 poteza
    (potpisano + odbijeni upiti, najveci manjak po kupcu); ako pokriva manje od 8 poteza traznje to je nestasica,
    a ispod 4 poteza ozbiljna. Svaka firma sa linijama u kategoriji to odmah tretira kao usko grlo (bez cekanja na
    rasprodatost ili rast narudzbina), sa vecom linijom i manjim rizikom ulaganja.
  - privlacnost ulaska u kategoriju (REQ-SW-236) koristi istu nestasicu ponude (ozbiljna = pun deo, obicna 0,6)
    umesto samo korekcije cena, pa rasprodajni popusti ne skrivaju ispraznjeno trziste; kada u kategoriji niko
    ne moze da proizvodi, deo "konkurencija" je pun bez obzira na ranije udele.
  - ulazak u ispraznjenu kategoriju (REQ-SW-237: niko ne proizvodi niti moze proizvoditi, a nestasica je ozbiljna;
    ostaci u rasprodaji se ne racunaju) dobija blag dodatak korisnosti (+0,1 rast i +0,1 profit); prag,
    finansiranje i jedna kapitalna odluka po sjednici ostaju isti.
  - ozbiljna nestasica uz najvise 2 proizvodjaca (REQ-SW-774, racunaju se i firme koje pripremaju ulazak) daje isti
    dodatak; u oba slucaja rizik ulaska racuna se upola.
  - drzava u ratu sa manje od 1000 pusaka (REQ-SW-774) ima prednost u proizvodnji do te kolicine, a gotova serija
    joj se placa i isporucuje odmah ako vojska ima novca.
  - prazna kategorija (REQ-SW-291): kada nijedna firma ne moze da proizvodi, racuna se bar kao obicna nestasica
    (blago privlacnija za ulazak, bez prisilnog ulaska); firma koja je ranije proizvodila kategoriju ulazi ponovo
    sa nivoom max(T, 80% najviseg dostignutog) i 20% jeftinijim ulaskom.
    Upiti nisu prodaja niti prihod; poslije potpisa racuna se samo neispunjeni ostatak zahtjeva.
  - kompanije drze zalihu na stanju i za modele koje niko jos nije narucio: planska traznja je najveca od
    prognoze modela, udjela traznje kategorije (narudzbine kategorije po potezu / broj ponuda) i osnovne traznje
    (jedan potez ucinka linije podijeljen modelima firme u kategoriji, za rast i zrelost). Cilj zalihe je planska
    traznja puta ciljni broj poteza zalihe agenta; kriza, marza i finansijske rezerve i dalje mogu zaustaviti dopunu.
    Po proizvodu postoji najvise jedan nezapoceti nalog za zalihu; svaki potez se preplanira sa tekucim troskom,
    a zapoceti nalozi se zavrsavaju.
  - finansije kompanija: fiksni troskovi (linije, skladiste, podrska, kamata) i dospeli dug imaju prednost pred
    proizvodnjom; kredit se povlaci samo za ugovorni rad koji linije stvarno mogu uraditi u potezu, zaliha se pravi
    samo iz sopstvenog viska novca. Kamata = 2% na pocetno stanje kredita + polovinu povlacenja u potezu. Prisilna
    otplata kredita iznad limita i penali za kasnjenje placaju se samo iz postojeceg novca (neplaceni penal se
    naplacuje kasnije, najkasnije pri predaji serije), pa racun firme ne ide u minus.
  - proizvod bez ijedne narudzbine 8 poteza (dve godine) je uspavan: prelazi u opadanje, ne pravi zalihu, placa
    nizu podrsku, a slobodna zaliha ide u likvidaciju (do ukupne donje granice cene). Kategorija u kojoj firma ima
    udeo ispod 5%, nema ugovornog rada ni projekta i svi modeli su uspavani je u zetvi: linije bez posla odmah idu u
    konzervaciju i mogu da se prodaju (30% investicije) posle 8 poteza bez posla; modeli ostaju u ponudi po
    narudzbini. Kategorije u zetvi ne trose limit kategorija ni portfolio, u njih se ne ulaze u istrazivanje, a
    otkup njihovih linija moze finansirati ulazak u novu kategoriju (ako fond i otkup pokrivaju trosak).
  - firma u krizi: dodatnih -3% cene za zalihu iznad poteza prognoze, proaktivne ponude samo sa zalihe i odmah
    prodaje konzervisanu liniju ako je visak ili kategorija u zetvi; poslednja linija kategorije sa prodajom ostaje.
  - kartica **U toku** (REQ-SW-1458) spaja pregovore i tendere
  - **Pregovori**: moji pregovori i proaktivne ponude kompanija (za njih se pri potpisu bira vojska)
  - **Tenderi** (`?tab=tenders`, REQ-SW-287..292): drzava raspisuje tender (kategorija, kolicina, vojska,
    opciono rok "isporuka za najvise N poteza", minimalni napad/odbrana/zdravlje i min. poena po jedinici) i odmah dobija ponude svih
    kompanija; svaka ponuda pokazuje cenu po komadu, ukupnu cenu i avans zajedno i isporuku "za N-M poteza":
    - ponuda iz proizvodnje (REQ-SW-300): firma nudi iste varijante kao kad direktno trazis ponudu za njen model
      (svi modeli u ponudi koji ispunjavaju kriterijume, sve varijante do roka, i za manju kolicinu - "N od M kom");
      odbijanje ima isti razlog kao direktna ponuda (npr. nema kapaciteta)
    - ponuda sa razvojem: firma bez linije u kategoriji (npr. niko ne pravi avione) nudi razvoj modela i nove
      linije; cena je 1,2 x osnovna vrednost + pola troska ulaska po komadu, a trazi veci avans (bar 30% troska
      ulaska, najvise 60% ugovora); prva isporuka je 2 poteza posle zavrsetka razvoja
    - poseban model (REQ-SW-1483..1487): kad nijedan gotov model ne ispunjava uslove, kompanija koja kategoriju proizvodi
      moze razviti model bas za taj tender (3-5 poteza). Obrazac za svaku kategoriju pokazuje najvise moguce vrijednosti,
      granicu bez doplate, sta kompanije sada mogu razviti i najjaci model na trzistu. Preko granice se moze do 20%, ali
      taj dio kosta 3-6 puta vise. Uslov iznad najviseg moguceg server odbija; granice daje `GET /api/simulations/:id/tenders/limits`,
      a pravila su u `shared/weapons/weaponLimits.js`
    - ocena: 0,55 cena po komadu + 0,2 brzina + 0,15 kvalitet + 0,1 manji avans, srazmerno ponudjenoj kolicini; drzava bira "Izaberi", a ako ne izabere
      do kraja poteza, posle obracuna se automatski bira najbolja ponuda koja prodje provere (budzet, UN, mir)
    - izbor razvoja (REQ-SW-297): drzava odmah placa avans, firma pokrece ulazak u kategoriju i ugovor je odmah
      potpisan (model "U razvoju", do 4 serije od drugog poteza posle razvoja, ostatak ratama po seriji); ugovor se
      odmah vidi i rasporedjuje u "Nabavke vojske", a kada se model razvije krece proizvodnja serija ugovora
    - tender se moze raspisati i sa stranice vojske (REQ-SW-293): "Naruci naoruzanje" -> "Raspisi tender"
      (vojska i kategorija iz kataloga su unapred izabrane; ispod su tenderi te vojske sa ponudama)
    - izbor ponude je zakljucen ugovor (REQ-SW-295); oprema ide u Rezervu vojske bez pitanja gdje rasporediti
      (REQ-SW-205 / REQ-SW-301), i u nabavci vojske i na kartici Tenderi
    - panel "Tenderi u toku" na stranici vojske prikazuje tendere koji jos cekaju izbor ponude (REQ-SW-294);
      zakljucen tender je obican ugovor u tabeli "Nabavke vojske" i u vesti "Nabavka naoruzanja" u hronici (REQ-SW-298)
  - potpisani ugovori se ne prate na marketu nego u panelu "Nabavke vojske" na stranici vojske
    (stari link `?tab=contracts` otvara karticu Ponude)
  - kartica **Pregled trzista**: porudzbine i rast po kategoriji, udeli kompanija, HHI, signali, najave, pouzdanost
    isporuka i javni registar isporuka
    - ukupno naruceno po tipu naoruzanja (REQ-SW-800, Issue #162): komadi iz neisporucenih serija (cekaju
      proizvodnju ili su spremne) aktivnih i pauziranih ugovora, uz vrijednost i broj ugovora; kolona
      "Naruceno ukupno" vazi za cijelo trziste, a uz izabranog kupca (`?state=`) i kolona "Naruceno (drzava)";
      iznad tabele je zbir; API `GET /api/simulations/:id/market/overview?stateId=`
  - kartica **Statistika** (`?tab=statistics`): kretanje trzista kroz zavrsene poteze
    - presek poslednja 4 poteza po kategoriji: porudzbine, vrednost, ugovorena cena po komadu, isporuceno, ponude,
      zaliha, zaostale narudzbine, HHI i lider sa udelom
    - grafikon po kategorijama sa izborom pokazatelja (porudzbine, vrednost, cena/kom, isporuceno, otkazano, prosecna i
      najniza cena ponude, broj ponuda, zaliha, kapacitet, zaostalo, HHI) i tabelom promena
    - udeli kompanija i njihove porudzbine za izabranu kategoriju
    - porudzbine, isporuke, novac, prihodi i rashodi firmi vide se i za poteze pre ove funkcije; zaliha, cene ponuda i
      kapacitet pune se od prvog sledeceg poteza (snimak industrije na kraju poteza)
  - kartica **Povuceno naoruzanje** (REQ-SW-222): odvojena tabela povucenih proizvoda kompanija sa datumom
    postavljanja na market, datumom povlacenja i vremenom na trzistu, a ispod nje stari katalog marketa (pre kompanija);
    tabela Ponude ima kolonu "Na trzistu od" (pocetni katalog nosi datum ulaska kompanije i oznaku "od pocetka") i
    sortiranje "Najnovije na trzistu"; proizvod bez zalihe i bez moguce proizvodnje smatra se povucenim;
  - na kartici kompanije, sekcija Proizvodi prikazuje samo proizvode u ponudi, a povuceni su u tabeli "Povuceno
    naoruzanje" ispod; potez povlacenja se cuva u `simulation_company_products.withdrawn_turn`, a proizvodi povuceni
    pre ove izmene imaju oznaku "pre evidencije"
  - kasnjenje kompanije nosi penal 1% vrednosti serije po potezu (najvise 5%); potezi kasnjenja koje je izazvao kupac
    (neplacena rata, vojska ne moze da primi) ne ulaze u penal; ako kupac ne plati ratu, ugovor se pauzira i proizvodnja
    za njega staje, a posle tolerancije ostatak se otkazuje i firma zadrzava naknadu od 20% nepredate vrednosti
    (najvise koliko je uplaceno); gotovi komadi se vracaju u slobodnu zalihu (REQ-SW-223)
  - zivotni ciklus proizvoda (REQ-SW-223): probna serija novog proizvoda se stvarno proizvodi; proizvod bez ijedne linije
    u kategoriji ide u rasprodaju; dugo uspavan proizvod ili uspavan proizvod sa naslednikom automatski se povlaci;
    zapoceti nalog za zalihu se skracuje kada zaliha vise nije potrebna; neiskoriscena linija se posle 4 poteza konzervise,
    a osnovna zaliha se planira i iz kapaciteta konzervisanih linija
- Meni **"Kompanije"** (`/simulations/:simulationId/companies/:companyId?/:section?`):
  - **SP/MP samo pregled** (REQ-SW-603): bez `canUseGmTools` igrac vidi listu firmi i karticu sa Pregledom i
    Proizvodima (status, cijene, kapacitet); nema Statistike, Agenta, Uredi ni GM podesavanja trzista. GM zadrzava
    puni workspace.
  - **Sve kompanije**: zbirni novac, prihod i dobit industrije, broj firmi za pracenje i pregledne kartice
    sa stanjem, prihodima, dobiti, pouzdanoscu isporuka i linkom za otvaranje firme. Strategija, tehnologija,
    trzisni udjeli i globalna GM politika otvaraju se po potrebi.
  - **Statistika** (`?view=statistics`): poredjenje firmi kroz zavrsene poteze
    - uporedna tabela (novac, prihod / neto tok / ugovoreno za 4 poteza, udeo, zaliha, zaostalo, ugovori, isporuke na
      vreme); klik na zaglavlje sortira, najbolja vrednost u koloni je istaknuta
    - **Poslovanje kompanije** (izbor firme; isti panel je i u sekciji Finansije svake firme kao "Poslovanje kroz
      vreme"): novac sada i promena, ukupni prihod, rashodi i neto tok, neto/prihod, prihod poslednja 4 poteza sa
      trendom, potezi u plusu, najbolji i najslabiji potez, kredit; grafikon novca, prihoda, rashoda, neto toka i
      kredita; tabela po potezima sa rashodima po grupama (proizvodnja, linije/skladiste/podrska, kamata, razvoj,
      penali). Novac i kredit se racunaju iz knjige firme, pa istorija postoji za sve odigrane poteze
    - grafikon firmi sa izborom pokazatelja (novac, prihod, rashodi, neto tok, ugovoreno, isporuceno, udeo na trzistu,
      zaliha, vrednost zalihe, zaostalo, kapacitet, otvoreni ugovori, isporuke na vreme, kredit) i tabelom promena
    - jedna izabrana firma po kategorijama: porudzbine po potezu i udeo u kategoriji
  - po jedna kartica za svaku kompaniju sa sekcijama Pregled, Proizvodi, Proizvodnja, Ugovori, Finansije, Razvoj,
    Agent i Uredi; aktivna firma i sekcija su oznacene, a pregled radi i na uskim ekranima
  - **Proizvodi**: kartice sa pretragom po nazivu/kategoriji, cijenom, zalihom, rezervacijama, kapacitetom,
    prognozom i signalima neispunjene traznje; specifikacije, trosak, korekcije i potreba za nasljednikom
    dostupni su u dodatnim detaljima. Misija, istorija ucenja i dnevnik odluka su sklopive cjeline u sekciji Agent
  - **agent kompanije je klasicni AI**: skup parametrizovanih pravila i formula, bez jezickog modela i neuronske mreze.
    Pravila racunaju troskove, rokove, kapacitet, cene i korisnost opcija; agent bira prema misiji i parametrima firme
  - **modeli prate godinu** (REQ-SW-1488..1489): svaka verzija ima godinu pojave i ulogu. Scenario iz 1945. pocinje sa
    T-34-85 i F-80A, a nova porodica ne izlazi prije svoje godine (najvise 5 godina ranije za firmu sa najvise znanja).
    Dok nova porodica nije stigla, firma pravi novu verziju, npr. T-34-85 M1947. Uloga mijenja odnos napada, odbrane i zdravlja
  - **firma bez narudzbi ne propada** (REQ-SW-1490..1491): glavna kategorija i kategorija posljednjeg proizvodjaca se ne
    zatvaraju, izvoz i remont pokrivaju odrzavanje jedne linije, a novac iznad rezerve ide u novi model i istrazivanje
    glavne kategorije. Firme sa povoljnim naoruzanjem ulazu i u jeftiniju izradu (do 9%)
  - firma sa znanjem od 0,8 moze sama ponuditi jedan premijum model preko granice kategorije (REQ-SW-1492)
  - rasprodaja traje najvise 8 poteza: popust raste od 10% do 40%, pa ostatak ide u izvoz (REQ-SW-1493)
  - Pregled kompanije ima odjeljak **U razvoju** sa nazivom modela, ulogom, generacijom i datumom izlaska (REQ-SW-1496)
  - **misija nema slobodan tekst**: to su fokus kategorija, pozicije proizvoda, nagib pocetnih parametara i tezine
    ciljeva, jer pravila citaju samo te podatke
  - **ucenje je samostalna korekcija parametara prema trzistu**: svaki potez agent posmatra poslednja 4 poteza
    (prihvatanje svojih ponuda, marzu, rasprodate i neprodate proizvode, udeo, zastoje placanja) i pomera parametar
    za jedan korak gore ili dole (npr. kupci odbijaju ponude -> veca popustljivost; roba se rasprodaje -> veca ciljna
    zaliha i cena); posle promene parametar miruje 2 poteza. Nema uskih raspona: granice su samo logicke (npr. avans
    0-100%). Eksperimenti idu jedan za drugim: agent na 4 poteza pomeri polugu najslabijeg cilja, zadrzi je samo uz
    izmereno poboljsanje, a vracen korak kasnije proba u suprotnom smeru
  - sekcija **Agent**: misija u pravilima, stanje ucenja, tezine ciljeva (GM, sa pregledom najslabijeg cilja pre
    cuvanja), parametri po oblastima sa objasnjenjem i logickim granicama (GM moze postaviti vrednost), eksperimenti,
    istorija parametara i dnevnik odluka sa filterom
  - sekcija **Uredi**: identitet, intervencija novca, korekcija zalihe i rucno dodavanje proizvoda (cena iz statistika,
    samo u kategoriji u kojoj firma ima liniju); nijedna izmena nije prodaja ni prihod
  - nazivi proizvoda su stvarne oznake naoruzanja po stilu firme (istocni T-XX / BMP-X, zapadni MXXX / F-XX,
    evropski Leopard / CV90), bez izmisljenih naziva

Opsezi parametara pri rucnom dodavanju proizvoda kompaniji (cena nema nezavisan opseg):

| Kategorija | ATK | DEF | HELTH |
| --- | --- | --- | --- |
| Oklopna vozila | 10-40 | 12-50 | 16-62 |
| Artiljerija | 25-95 | 7-30 | 25-80 |
| Tenkovi | 35-110 | 45-120 | 62-180 |
| PVO | 20-85 | 35-115 | 34-84 |
| Helikopteri | 40-125 | 20-72 | 50-150 |
| Avioni | 65-210 | 30-98 | 126-261 |

- Stranica "UN" (`/simulations/:simulationId/un`) je reimplementirana i sada sadrzi:
  - plavu UN temu (REQ-SW-208): sve boje UN stranice izvode se iz CSS promenljivih u
    `frontend/src/styles/simulation-un-theme.css` (`--un-accent-rgb`, `--un-accent-deep-rgb`, `--un-tint-rgb`,
    `--un-line-rgb`, `--un-surface-rgb`, `--un-neutral-rgb` i nekoliko gotovih boja); promena palete = promena tih
    vrednosti, a globalne promenljive (`--accent`, `--success`, `--border`...) su preklopljene samo unutar `.un-page`
  - zaglavlje sa UN amblemom i karticama metrika: clanice i prag vecine, otvorena glasanja, rezolucije na snazi,
    prekrsaji i trezor; kartice koje traze paznju (otvorena glasanja, prekrsaji) su posebno istaknute
  - pet glavnih tabova (Pregled, Skupstina, Rezolucije, Nadzor, Trezor) sa kratkim opisom i oznakom broja stavki koje traze
    paznju (zahtevi za prijem, rezolucije na glasanju, clanice u prekrsaju, aktivni MMF krediti)
  - tab "Pregled" (pocetni): lista "Trazi paznju" (otvorena glasanja sa trakom glasova i clanice u prekrsaju) sa precicom
    "Glasaj" / "Nadzor" koja otvara tacan tab i celinu, stanje trezora sa poslednjim prilivima i MMF dugom, clanice kao
    oznake sa inicijalima i najnovijih 6 dogadjaja
  - poruku posle akcije koja se moze zatvoriti i nestaje pri promeni taba
  - zaglavlje svakog taba sa naslovom i segmentiranom podnavigacijom celina (sa brojem zapisa)
  - glasanje (prijem i rezolucije): slozena traka ZA / PROTIV / bez glasa sa oznakom praga vecine i porukom koliko glasova
    ZA nedostaje; hover na traci/arhivi nabraja koje su drzave glasale ZA i PROTIV (REQ-SW-551); listic je mreza plocica clanica sa izborom ZA / PROTIV / bez glasa
  - tab "Skupstina":
    - celine "Clanice / Prijem / Hronologija"; kada postoje zahtevi za prijem tab se otvara na "Prijem"
    - clanice kao kartice (budzet, teritorije, poeni vojski, UN taksa, ogranicenja kao oznake, istupanje i iskljucenje
      u podnozju kartice) sa pretragom i sortiranjem po nazivu, budzetu, poenima vojski ili prekrsajima
    - prijem u dve kolone: levo forma zahteva sa objasnjenjem pravila prijema, desno otvorena glasanja
    - hronologiju kao vertikalnu vremensku liniju grupisanu po godinama
    - podatke clanica: budzet, teritorije, poeni vojski, efektivna UN taksa, ogranicenja i status uskladjenosti
    - podnosenje zahteva za prijem drzave ili konfederacije (automatski prijem dok UN ima najvise 2 clanice)
    - glasacki listic na kome svaka clanica glasa jednim klikom (ZA / PROTIV / BEZ GLASA), sa mogucnoscu izmene glasa
    - zivi rezultat glasanja (ZA, PROTIV, bez glasa, prag vecine i napredak) i rucno zatvaranje glasanja
    - istupanje clanice iz UN i iskljucenje clanice (iskljucenje samo uz vazecu rezoluciju sa pravilom ciljanim na tu clanicu)
    - "Hronologiju UN" (najnovije prvo) sa prijemima, odbijanjima, istupanjima i iskljucenjima, zahtevima za prijem, predlozenim/usvojenim/odbijenim/ukinutim rezolucijama i odobrenim MMF kreditima, uz filtere Sve / Clanstvo / Rezolucije / MMF
  - tab "Rezolucije":
    - sekundarnu navigaciju "Glasanja / Novi predlog / Arhiva" sa brojem zapisa, pri cemu je istovremeno otvorena samo jedna radna celina
    - sazete redove otvorenih i zavrsenih rezolucija; mere, rezultat i glasacki listic prikazuju se tek kada se konkretna rezolucija prosiri
    - arhivu (REQ-SW-154) sa tabovima Sve / Na snazi / Zavrsene / Zamenjene i ukinute / Odbijene i brojem zapisa,
      pretragom (broj, naslov, predlagac, ciljna drzava), filterom po vrsti i redosledom; prikaz "Sve" deli rezultate
      u odeljke po statusu, a kartice imaju boju grupe, vrstu, vezu sa drugom rezolucijom i traku glasova ZA/PROTIV
    - rezolucija kao skup odredbi (REQ-SW-203): vrsta rezolucije govori samo da li je "Nova", "Izmena postojecih"
      (menja 1-5 vazecih rezolucija) ili "Ukidanje" (ukida 1-5 vazecih rezolucija, bez odredbi);
      nova rezolucija i izmena sadrze proizvoljnu kombinaciju odredbi: trajna pravila (npr. UN taksa, embargo, limiti, sankcije),
      vise mera sa parametrima (do 8) i opcioni mandat UN vojske u ratu, npr. ista rezolucija moze uvesti UN taksu,
      ekonomsku pomoc i zabranu ulaska u rat; usvajanjem izmene ili ukidanja sve navedene rezolucije prestaju da vaze
    - mandat UN vojske u ratu (REQ-SW-126, REQ-SW-552, REQ-SW-556) je odredba: bira se aktivan rat, strana i tip misije
      (puna podrska / samo povrat teritorije / samo odbrana); novi usvojeni mandat za isti rat gasi raniji;
      podrazumijevana je samo odbrana (tampon zona, REQ-SW-782), a UN jedinice tada u bitci mogu biti samo na strani koja brani (REQ-SW-783);
      puna podrska i povrat teritorije traze tesku povredu protivnika: pakt ili savez prekrsen tim ratom, ili krsenje limita vazece UN rezolucije;
      u ratu za nezavisnost UN ne moze stati na stranu drzave od koje se druga strana otcijepila, a otcijepljenu moze braniti;
      UN vojske uvijek vodi AI general, a ciljevi dolaze iz mandata (bez mandata nema napada);
      usvajanje mandata ili mirovne misije automatski otvara UN vojsku ako je nema (REQ-SW-558, "UN Force")
    - UN vojska u miru i ratu (REQ-SW-818, #261): UN uvijek ima stalni mali sastav ("UN Force" nastaje i bez mandata);
      general UN trosi budzet regulisano (kupovina najvise 15%, plate 10%, modernizacija 10% raspolozivog po potezu);
      sastav su lake mirovne snage (pjesadija i mehanizovana, bez trke u naoruzanju i bez obaveznih RV/PVO):
      3 jedinice u miru + 2 po zaristu, najvise 12;
      zarista su aktivni rat stranih drzava, napeti susjedi (odnos -50 ili losiji) i gradovi sa rizikom ustanka
      (manjina od bar 35% cija maticna drzava ima odnos -20 ili losiji sa drzavom grada);
      bez zarista sastav ceka u baznom gradu, a sa zaristima se postepeno grupise u tampon gradove clanica uz granicu
      (najvise trecina sastava krece u jednom potezu, rat se ne ceka); u ratu sa mandatom vaze ciljevi mandata
    - mirovna misija (REQ-SW-554): odredba omogucava clanicama da posalju bataljon pod UN komandu na N poteza; po isteku ili ukidanju se vraca;
      UN snage se na mapi kreću slobodno (REQ-SW-555), a u borbu ulaze samo uz mandat
    - mere sa parametrima (REQ-SW-148..151); svaka navodi 1-20 aktivnih clanica:
      - "Obaveza ulaska u rat": aktivan rat i strana; usvajanjem clanice odmah ulaze u rat na tu stranu
        (preskacu se clanice koje su vec u ratu, na suprotnoj strani ili vezane paktom o nenapadanju)
      - "Ekonomska pomoc": iznos po drzavi i broj rata (1-40); UN trezor svaki potez isplacuje po ratu,
        a kada nema dovoljno sredstava isplata se odlaze za sledeci potez
      - "Zabrana ulaska u rat": dok je rat aktivan navedene drzave ne mogu uci u njega
      - "Embargo na trgovinu oruzjem": navedene drzave ne mogu prodavati ni kupovati naoruzanje od drugih drzava
      - "Finansijske sankcije": navedene drzave ne mogu slati ni primati transfere budzeta izmedju drzava
    - forma predloga (REQ-SW-204) ima dve kolone: levo osnovni podaci (vrsta kao tri kartice, rezolucije koje se
      menjaju/ukidaju kao lista za izbor) i odredbe, a desno stalno vidljiv pregled sa brojem odredbi, porukom sta jos
      nedostaje i dugmetom "Predlozi rezoluciju" koje je aktivno tek kada je predlog ispravan
    - odredbe se dodaju iz palete grupisane po temi (Ekonomija, Naoruzanje i trgovina, Rat i bezbednost, Obaveze clanica,
      Sankcije) i prikazuju kao kartice sa parametrima i dugmetom "Ukloni"
    - cilj po odredbi: svako pravilo (UN taksa, embargo, zabrana kategorija, limiti) vazi za sve clanice ili za izabrane
      clanice, npr. UN taksa za sve, a embargo samo za jednu drzavu; sankcije pogadjaju samo clanicu koja krsi obavezu
      koja se na nju odnosi; mere imaju svoju listu clanica, a mandat se odnosi na rat
    - iskljucenje clanice trazi vazecu rezoluciju sa bar jednim pravilom ciljanim na tu clanicu
    - odredba "Odobravanje MMF kredita": rezolucija navodi predloge MMF kredita na cekanju; usvojena ih isplacuje, odbijena vraca na cekanje
    - mere koje vaze odmah: embargo na market, zabrana kupovine po kategoriji, UN taksa u procentu bruto prihoda sledeceg poteza
    - obaveze clanice: najvise poena vojske, najvise teritorija i najvise komada po kategoriji,
      gde se maksimum unosi zasebno za svaku kategoriju naoruzanja
    - pri kupovini naoruzanja modal "Kupi naoruzanje" uz svaku kategoriju prikazuje "UN limit N" ili "UN embargo";
      za izabranu kategoriju kartica pokazuje najstroziji limit, koliko drzava sada ima (zbirno u svim vojskama),
      preostalo, stanje posle kupovine i rezolucije iz kojih limit potice; kupovina preko limita je dozvoljena
      uz upozorenje da aktivira sankcije, a kategorija pod embargom ne moze da se kupi
    - sankcije koje se aktiviraju dok clanica krsi obavezu: embargo, zabrana kategorija, dodatna taksa i novcana kazna
    - citljiv pregled svih mera pre slanja predloga
    - automatski broj rezolucije (od 1000, +1 po novoj) i automatski glas ZA predlagaca
    - glasanje kroz isti listic kao i za prijem clanica, sa rucnim zatvaranjem glasanja
    - ukidanje ili izmena postojece rezolucije iskljucivo predlogom nove rezolucije, izborom ciljeva i redovnim glasanjem; direktna akcija povlacenja ne postoji
    - ciljevi se stavljaju van snage tek kada rezolucija o izmeni/ukidanju bude usvojena, uz trajnu vezu izmedju brojeva rezolucija
    - izmena sadrzi kompletan novi skup odredbi; kada bude usvojena, nova rezolucija postaje "Na snazi", a izmenjene istovremeno dobijaju status "Zamenjena" i prestaju da vaze
    - arhivu sa statusima "Na snazi", "Usvojena", "Odbijena", "Zamenjena" i "Van snage": samo usvojene nezamenjene i neukinute rezolucije sa trajnim merama imaju status "Na snazi", dok usvojena odluka o ukidanju nema aktivan status
  - tab "Nadzor":
    - sazetak u karticama (pod nadzorom, sa ogranicenjima, sa prekrsajima, ukupno prekrsaja);
      svaki prag je traka trenutno / dozvoljeno, crvena kada je prekrsen
    - filtere Sve / Sa prekrsajima / Sa ogranicenjima / Uskladjene sa brojem clanica i pretragu po nazivu;
      clanice sa najvise prekrsaja su prve
    - tablu sprovedbe koja za svaku clanicu prikazuje efektivne zabrane, zabranjene kategorije, zbirni procenat, osnovicu (bruto prihod poteza iz trenutnih teritorija, gradova i fabrika) i iznos UN takse
    - sve obaveze iz rezolucija sa trenutnom vrednoscu clanice i jasno oznacenim prekrsajima uz broj i naziv rezolucije
    - aktivnu novcanu kaznu za clanice u prekrsaju
  - tab "Trezor":
    - zbir priliva po vrsti (rucni transferi, takse, kazne) i knjigu priliva / MMF otplata sa oznakom vrste; UN vojske kao kartice
    - stalni finansijski sazetak (iste kartice metrika kao zaglavlje) sa stanjem trezora, ocekivanom taksom u sledecem potezu i brojem aktivnih MMF kredita
    - sekundarnu navigaciju "Prilivi / MMF krediti / UN vojske", tako da je samo izabrana finansijska celina prikazana
    - forme za novi transfer, predlog MMF kredita i UN vojsku otvaraju se tek na zahtev korisnika
    - rucne transfere clanica ka UN i istoriju priliva u kojoj su rucni transfer, taksa i novcana kazna razlicito oznaceni
    - MMF mehanizam: bilo koja drzava predlaze kredit bilo kojoj drzavi (bez uslova clanstva ili krize); predlog se cuva bez
      isplate dok ga usvojena rezolucija ne odobri, a predlagac ga moze povuci dok nije u rezoluciji na glasanju; po usvajanju
      glavnica ide iz trezora korisniku (ako trezor nema dovoljno, kredit je "Nije isplacen"), a rate se po potezu vracaju u trezor
    - MMF kredite prikazane u responzivnim karticama sa glavnicom, preostalim dugom, ratom, kamatom i napretkom otplate
    - kreiranje UN vojski i brzi link ka detalju svake vojske
  - jedinstveno stanje trezora: trezor i budzet UN entiteta su uvek ista vrednost; SQLite trigger sinhronizuje ogledalo pri svakoj promeni budzeta, pa kupovina i modernizacija naoruzanja UN vojske trajno umanjuju trezor
  - modal kupovine i modernizacije naoruzanja za UN vojsku prikazuje raspolozivi budzet "UN trezor" (stanje trezora), ukupnu cenu i preostali iznos
  - sprovedbu rezolucija pri kupovini naoruzanja (blokada kupovine globalno ili po kategoriji za pogodjene clanice)
  - dvostepenu potvrdu u samom interfejsu za istupanje i iskljucenje clanice; ukidanje rezolucije prolazi kroz skupstinsko glasanje
- Prosiren sadrzajni kontejner (manji levi/desni prazni prostor u odnosu na prethodno stanje)
- Zaglavlje aplikacije sa samo imenom igre (blago redizajnirano)
- API endpoint za cuvanje simulacije i drzava u SQLite bazu
- API endpoint za brisanje cele simulacije sa povezanim podacima
- API endpoint za detalje simulacije po ID-u
- API endpoint za dodavanje drzave ili konfederacije u postojecu simulaciju
- API endpoint za izmenu naziva drzave, clanica konfederacije i konverziju obicne drzave u konfederaciju
- API endpoint za dodavanje vojske u postojecu simulaciju
- API endpoint za detalje konkretne vojske
- API endpoint-i za UN clanstvo, UN rezolucije, transfere ka UN, MMF kredite i kreiranje UN vojske
- CORS podrska za localhost i LAN razvojne adrese (npr. `172.16.x.x`)

## Teritorijalna mapa svijeta (REQ-031/032, REQ-SW-099..104)
Mapa je samo vizualizacija: km2 drzava ostaju osnova za prihod, UN, rangiranja i bitke.
- Jedan kontinent od heksagonalnih celija od 100 km2; velicina je zbir teritorija svih drzava, bez neutralne zemlje.
- (Do REQ-SW-579) stari carobnjak kreiranja imao je 5 koraka: "Podaci i drzave", "Raspored drzava na mapi", "Gradovi", "Detalji mape" i "Pregled"; danas ga zamjenjuje nova igra iz mape, a ti koraci ostaju osnova editora mapa (US-09).
  U koraku rasporeda:
  - prevuci oznaku drzave i granice se odmah preracunavaju;
  - spusti oznaku na drugu drzavu da zamene mesta;
  - zakljucaj polozaj drzave (katanac);
  - izaberi sa kim drzava mora graniciti; neispunjene granice su oznacene narandzasto i isprekidanom linijom na mapi;
  - koristi "Automatski raspored", "Novi oblik kontinenta", Ponisti/Ponovi (Ctrl+Z / Ctrl+Y), zum tockicem, pomeranje i "prikazi sve";
  - biraj boju drzave; boja konfederacije daje nijanse clanicama.
- Meni simulacije ima karticu "Mapa": politicka mapa, prekidac Drzave/Konfederacije i legenda sa isticanjem.
  Teritorija promenjena u ratu je srafirana (boja drzave koja je drzi, pruge zvanicne drzave) dok je mir ili kraj rata ne priznaju.
- Stara simulacija bez mape: "Mapa" nudi "Napravi mapu" istim alatom. Pre upisa se pravi backup
  `backend/data/backups/before-map-simulation-<id>-<vreme>.sqlite`. Aktivne bitke dobijaju podrazumevani deo granice.
- Bitka u simulaciji sa mapom moguca je samo izmedju drzava koje se granice. U koraku "Teritorija" klikni na deo granice
  i podesi sirinu fronta; crveno je podrucje napada, plavo zaledje, sivo srafirano zauzeto drugim bitkama.
- Mirovni prenos teritorije ide duz zajednicke granice, a vracanje na stanje pre rata vraca bas celije koje je rat promenio.
- Saveznicka teritorija (REQ-SW-133): ako strana u bitci osvoji celije koje zvanicno pripadaju njenom savezniku (ista
  strana rata, ukljucujuci clanice konfederacija), po zavrsetku bitke te celije i njihovi km2 vracaju se savezniku.
- Pretvaranje drzave u konfederaciju (izmena drzave) prikazuje raspored clanica unutar teritorije drzave.
- Nova drzava ima 0 km2 i nije na mapi; UN nema teritoriju.
- Deterministicki engine je u `shared/map/` i koriste ga i backend i frontend (Web Worker), pa pregled uvek odgovara upisu.

## Nova mapa: detalji i nivoi zuma (REQ-040, REQ-SW-335..341)
- Kartica "Mapa" se crta na **Canvas 2D** (`frontend/src/utils/mapRenderer/`). Renderer je iza interfejsa
  `MapRenderer` (`setScene`, `setCamera`, `setOptions`, `resize`, `render`, `playTransition`, `stopTransition`, `pick`, `destroy`), pa se moze
  zamijeniti WebGL-om bez izmjena ostatka. Mali uredjivaci (raspored drzava, mirovne mape, postavljanje bitke)
  ostaju na SVG-u.
- Kozmeticki detalji se generisu deterministicki iz `seed`-a, liste gradova i podesavanja detalja
  (`shared/map/mapDecor.js`) i ne uticu na igru: rijeke tecu dolinama (priority-flood), glavna rijeka na ~320
  celija, duge bar 9 celija, vijugaju glatko, pritoke se ulivaju, dio zavrsava u jezeru; talasi uz obalu; sume
  ~22% kopna u vecim povrsinama (manje oko gradova); putevi (razapinjuce stablo + veza do najblizeg susjeda,
  magistrala do glavnog grada), pruge izmedju velikih gradova, mostovi i naselja u 5 velicina. Stare simulacije
  sa mapom dobijaju podrazumijevani izgled.
- **Korak "Detalji mape" pri kreiranju** (izmedju "Gradovi" i "Pregled", REQ-SW-343/344): klizaci (broj,
  duzina i vijugavost rijeka, jezera, pokrivenost i velicina suma, dodatni putevi, prag za prugu), "Novi
  izgled", "Podrazumijevano", Ponisti/Ponovi (Ctrl+Z / Ctrl+Y) i alati: Uredi rijeku (prevuci tacke, klik na
  liniju dodaje tacku), Nacrtaj rijeku (slobodno, od izvora ka usucu), Jezero, Suma +/− (cetka), Put (dva grada)
  i Gumica. Shift + prevlacenje pomjera mapu. Podesavanja se cuvaju u `simulation_maps.decor`; uredjivanje
  postoji samo pri kreiranju.
- Tri nivoa zuma (oznaka gore lijevo): **Kontinent** (drzave, granice, imena, glavni gradovi, bitke kao ikone),
  **Region** (gradovi i imena, putevi, rijeke, pruge) i **Detalj** (sume, naselja, imena rijeka, radijusi bitke
  30 km i zauzimanja grada 10 km). Slojevi se pojavljuju postepeno kroz providnost.
- Zum tockicem oko kursora, prevlacenje, dugmad +/−/⤢ (do 14x). Prelaz misem prikazuje oblacic i istice drzavu;
  klik na svoj grad otvara grad, klik na ikonu bitke otvara bitku. Legenda, "Sakrij gradove" i
  "Sakrij detalje" (rijeke/sume/putevi) rade kao ranije.
- Performanse: staticni sloj se kesira u offscreen canvas po stepenu zuma, detalji su Path2D napravljeni jednom
  po sceni, a crta se samo kada se kamera ili isticanje promijene. Jedinice na mapi (paket N) ce se crtati NATO
  oznakama i grupisati po nivou zuma (`groupUnitsForDisplay`: jedinica dalje od 30 km od tezista se crta posebno).

## Gradovi, stanovnistvo i ekonomija (REQ-SW-109..119)
- Svaka teritorijalna drzava (obicna drzava ili clanica konfederacije) automatski dobija gradove:
  glavni grad i jos gradova prema velicini (`1 + floor(sqrt(km2 / 4000))`, najvise 12).
  Pocetni broj stanovnika drzave je `3 x km2`; glavni grad je najveci, ostali gradovi su razlicitih velicina.
  Broj stanovnika drzave je uvek zbir stanovnika njenih gradova.
- Korak "Gradovi" pri kreiranju: korisnik unosi samo imena; prazno polje dobija podrazumevano ime iz skupa imena
  (koren + nastavak, npr. Belograd, Dubovac, Lipica), jedinstveno u simulaciji i prikazano kao placeholder.
  Broj stanovnika i pocetni polozaj na mapi su automatski i prikazani na pregledu mape.
- Polozaj grada se u istom koraku menja prevlacenjem markera na mapi: grad se lepi za najblizu slobodnu celiju
  svoje drzave (ne moze u drugu drzavu niti na celiju drugog grada). Pomereni gradovi imaju oznaku "Pomeren ↺"
  (klik vraca automatski polozaj), a dugme "Vrati automatske polozaje" ponistava sva pomeranja. Izabrane celije
  se salju kao `map.cityCells`; server ih proverava istom deljenom funkcijom (`resolveCityCells`) i nevazece ignorise.
- Postojece simulacije sa mapom pri prvom otvaranju Mape ili Gradova automatski dobijaju gradove sa
  podrazumevanim imenima (imena se mogu promeniti). Simulacija bez mape dobija gradove kada se napravi mapa.
- Dok su gradovi prikazani na mapi, ime drzave se automatski pomera na najblize slobodno mesto u drzavi tako da
  ne preklapa markere gradova ni njihova imena (proracun se ponavlja pri zumu).
- Grad pripada drzavi koja zvanicno drzi njegovu celiju: kada teritorija zvanicno predje drugoj drzavi
  (mir, podela na konfederaciju), grad prelazi sa fabrikama; drzava bez glavnog grada proglasava najveci grad glavnim.
- Kartica "Mapa" prikazuje gradove (glavni grad zlatan sa prstenom, velicina po broju stanovnika, ime pri zumu);
  klik na grad otvara stranicu grada. Dugmad "Sakrij gradove" i "Sakrij detalje" iskljucuju slojeve.
- Kartica "Gradovi" (`/simulations/:id/cities`, stara adresa `/economy` preusmerava ovde): jedna sortabilna
  tabela svih gradova sa pretragom i filterom po drzavi (`?state=ID`); kratak pregled sveta je u zaglavlju.
  Klik na grad otvara stranicu grada, klik na drzavu otvara stranicu drzave; gradovi sa fabrikama koje
  sledeceg poteza padaju nivo imaju oznaku "N pada nivo".
- Kartica "Fabrike" (`/simulations/:id/factories`): zbir (broj fabrika i nivoa, radnici, profit, gubitak XP po
  potezu) i sortabilna tabela svih fabrika svih drzava sa pretragom i filterom po drzavi (`?state=ID`).
  Klik na fabriku otvara njen grad, klik na drzavu stranicu drzave.
- Stranica drzave (`/simulations/:id/states/:stateId`): otvara se klikom na red u tabeli "Drzave u simulaciji"
  (dugme "✎ Uredi drzavu" u zaglavlju stranice otvara modal za izmenu i brisanje; tabela vise nema kolonu Akcije).
  Stranica je komandni centar (REQ-SW-259): baner u boji drzave (amblem, ime sa oznakama Konfederacija / UN /
  U egzilu, glavni grad, broj gradova, teritorija, fabrike, veze ka konfederaciji/clanicama, blok "Riznica" sa
  budzetom i prihodom po potezu, precice Mapa / Statistika / Uredi) i navigacija sekcija koja ostaje vidljiva pri
  skrolovanju (ikonica, broj, "!" za fabrike u padu, okupaciju, egzil i odliv mozgova). Kartica "Pregled" staje
  na jedan ekran: 4 pokazatelja (stanovnici, zaposlenost, indeks znanja, vojna moc; klik otvara karticu),
  "Sta trazi paznju" (REQ-SW-255: Hitno / Paznja / Predlog, svaka stavka sa akcijom) uz brze akcije, i tri kratke
  kartice - prihod po potezu po izvorima, 3 najveca grada i obrazovanje - svaka sa dugmetom ka detaljima.
  Sekcija "Narod" spaja stanovnistvo i obrazovanje (REQ-SW-625): pokazatelji sa trendom, rizik odliva
  mozgova, izbor grada za "Otvori univerzitet", nacionalnosti sa prstenom i legendom i izvjestaj obrazovanja.
  Kartica "Gradovi" je imenik: brzi filteri sa brojem (glavni grad,
  okupirani, fabrike u padu, nezaposlenost > 25%, bez fabrika), pretraga, sortiranje i prikaz Kartice
  (podrazumevano) / Tabela (`?tab=cities&filter=&sort=&view=table`). Link "Drzava" (i putanja) sa stranice grada otvara ovaj imenik
  (`?tab=cities&city=<id>`) sa istaknutim gradom sa kojeg se doslo. Plocica neokupiranog grada nudi
  "Proglasi glavnim gradom" vlasniku drzave ili konfederacije; promjena je besplatna.
  Sekcija "Fabrike" ima pokazatelje, grupno ulaganje sa cijenom i stanjem kase Industrija, pa tabelu
  nivoa, XP i pada. "Vojska" prikazuje raspodjelu budzeta, kartice vojski (BP, aktivni/rezervni vojnici,
  popuna puskom i aktivne bitke) i naoruzanje po kategorijama. Popuna i bitke se ucitavaju iz postojecih
  detalja svojih vojski; greska jedne kartice ne skriva ostale. "Odnosi" ima trake −100 do 100, aktivne
  sporazume i akcije uz svaku drzavu; forma bira kliknutog primaoca. Ponude i istorija ostaju ispod.
  "Upravljanje" se prikazuje samo GM-u. Igracke akcije osnivanja grada, ulaganja u infrastrukturu,
  prijema clanice, raspodjele teritorije i nezavisnosti nalaze se u Gradovima; slanje UN kontingenta u Vojsci.
  Za konfederaciju se prikazuju gradovi, fabrike i vojske clanica (i vojske same konfederacije). Grupna akcija
  naplacuje zbir cijena jednom, atomski; bez dovoljno novca u namjenskoj kasi nista se ne mijenja.
  **Osnivanje grada** (REQ-SW-542): u Gradovima (obicna drzava ili konfederacija, ne UN), a za GM i na Upravljanju, kartica "Novi grad" otvara
  modal sa unosom imena i klikom na mapu — bira se prazna kopnena celija koju drzi ta drzava (holder, ukljucujuci
  okupiranu), bez postojeceg grada i bez vazduhoplovne baze. Bez cene, cooldowna i minimuma; grad nastaje sa 0
  stanovnika i 0 infrastrukture (ako je prvi grad drzave, postaje glavni) i dalje se ponaša kao obican grad. AI
  nikad ne osniva gradove. `POST /api/simulations/:id/states/:stateId/cities { name, cell }`.
- Kartica "Ekonomija" na stranici drzave (`?tab=economy`, REQ-SW-262 - REQ-SW-265, REQ-SW-269, REQ-SW-273, REQ-SW-307):
  - na vrhu uvek traka: Budzet sada + Stize pri obracunu - Placa se pri obracunu = Budzet posle obracuna (procena);
    ispod su pod-kartice (`?view=`), prikazuje se samo jedna tema:
  - "Pregled": kratke liste sta stize pri obracunu (redovni prihodi, rate datih kredita, reparacije, danak) i sta
    se placa (odrzavanje naoruzanja i univerziteta, rate kredita i reparacija, UN taksa i kazna, danak, doprinos
    konfederaciji, rate nabavke), brzi pokazatelji koji vode na detalje i tabela "Po godinama" za tekucu i
    prethodnu godinu (prihodi, rashodi, bilans; REQ-SW-273);
  - "Budzeti" (REQ-SW-307): ukupan budzet podeljen je na kase Vojska, Obrazovanje, Industrija, Infrastruktura i
    Spoljne obaveze, UN i krediti (zbir kasa = ukupan budzet; nema kase "Ostalo"). Drzava bira procente (celi
    brojevi, zbir 100, podrazumevano 35/15/20/15/15) kojima se deli svako primanje; kase se akumuliraju. Rashod se
    placa samo iz svoje kase (vojska: nabavka, kupovina, modernizacija, odrzavanje; obrazovanje: univerziteti;
    industrija: fabrike; infrastruktura; spoljne obaveze: rate MMF i kredita, UN, transferi, konfederacija,
    reparacije, danak, mir). Akcija igraca se odbija ako njena kasa nema dovoljno; rata ugovora o nabavci se tada
    ne placa (ugovor se pauzira). Obavezni rashodi poteza se placaju uvek (kasa moze u minus). Svuda gde se trosi
    novac kao raspolozivo se prikazuje samo kasa te akcije (stranica grada: Pregled i Stanovništvo = Infrastruktura, Privreda =
    Industrija, Nauka = Obrazovanje; grupne akcije drzave; kupovina, modernizacija, prodaja i trziste
    naoruzanja = Vojska; transfer drugoj drzavi = Spoljne obaveze). Minimum procenta pokriva obaveze sledeceg
    obracuna koje stanje kase ne pokriva (odrzavanje vojske, rate kredita...) i automatski se primenjuje na pocetku
    svakog poteza i pri cuvanju procenata. Na vrhu kartice Ekonomija uvek je istaknuta traka "Namenski budzeti"
    (raspodela novca, stanje i procenat svake kase, upozorenje za minus, dugme "Upravljaj budzetima"); pod-kartica
    ima sazetak, obojenu karticu po budzetu (pokrivenost obaveza, klizac procenta, priliv i procena posle
    obracuna), traku raspodele procenata i prenos sa brzim iznosima. U multiplayeru menja samo vlasnik drzave.
    Tabele: `simulation_state_budget_pots`, `simulation_state_budget_shares`; postojece drzave dobijaju kase
    automatski pri pokretanju backenda, a ranija kasa "Ostalo" se tada deli na preostale kase srazmerno procentima;
  - "Prihodi" i "Rashodi": izbor godine (tekuca "u toku" i prethodna) i tabela Stavka / Iznos / Udeo /
    poredjenje / Promena po grupama - od cega je zaradjeno i na sta je potroseno u godini (prihodi: redovni, od
    drugih drzava, krediti i pomoc, ostalo; rashodi: vojska, razvoj, otplata dugova, spoljne obaveze, UN).
    Godina zbira poteze ciji datum pada u tu godinu (4 poteza po godini); tekuca godina = knjizeno + procena
    obracuna poteza u toku (oznaka "procena") i poredi se sa istim delom prosle godine ("Isti period lani"),
    a prethodna sa celom godinom pre nje ("Godina pre"). Nepotpuna godina (evidencija uvedena usred godine)
    ima napomenu sa brojem poteza.
    Evidencija prihoda: `simulation_state_turn_incomes` (od `income_ledger_since_turn`);
  - "Krediti": nas dug i koliko placamo po potezu, koliko nam drugi duguju i koliko nam stize po potezu
    (1 rata = 1 potez), tabela MMF kredita, kredita drugih drzava i ratnih reparacija i tabela potrazivanja;
  - "Odrzavanje vojske": ukupno po potezu i po spremnosti (aktivno, rezerva, rezervni sastav, u prelazu),
    filter po kategoriji i tabela po tipu naoruzanja (kolicina, spremnost, cena po komadu, odrzavanje po komadu i
    po potezu), plus zbir po vojsci kada ih ima vise;
  - "UN" (procenat i procena takse/kazne, ukupno placeno: taksa, kazne, dobrovoljno, MMF);
  - evidencija: svaki izdatak budzeta knjizi se u `simulation_state_turn_expenses` po kategoriji (nabavka,
    kupovina i modernizacija naoruzanja, infrastruktura, fabrike, univerziteti i njihovo odrzavanje, UN taksa,
    kazne i uplate, MMF i krediti drzava, transferi, doprinos konfederaciji, reparacije, danak, isplate iz mira).
    Placanja obracuna poteza pripadaju potezu koji se zatvara, rate nabavke novom potezu, a akcije potezu u kom su
    izvrsene. Potezi pre uvodjenja evidencije (`simulations.expense_ledger_since_turn`) nemaju podatke.
- Stranica grada (`/simulations/:id/cities/:cityId`, REQ-SW-214): zaglavlje u boji drzave (putanja, amblem,
  oznake Glavni grad / Okupiran, veza ka drzavi, "Preimenuj", brze veze) sa trakom pokazatelja (budzet drzave,
  stanovnici, nezaposlenost, infrastruktura, prihod po potezu, fabrike); okupiran grad ima upozorenje. Ispod su
  kartice (REQ-SW-1580, izbor se čuva u URL-u `?tab=&factory=&university=`; stare adrese `factories`, `universities` i
  `infrastructure` otvaraju novu karticu sa istom stavkom):
  - „Pregled“ (REQ-SW-1582): šta grad donosi, šta traži pažnju i šta se može uraditi sada, pa broj stanovnika i radna mjesta;
  - „Privreda“ i „Nauka“ (REQ-SW-1581): fabrike, odnosno univerziteti. Spisak postoji tek za dvije i više stavki, a detalj
    ima jedno ulaganje sa ishodom (REQ-SW-1453), stanje, inženjere ili diplomce i usmjerenje, sa pravilima na zahtjev;
  - „Stanovništvo“ (REQ-SW-1583): sastav po nacionalnosti, kretanje i privlačnost, udio rođenih i infrastruktura.
  Nezaposlenost i kasa otvorene kartice stoje u zaglavlju grada (REQ-SW-1324, REQ-SW-1327).
  Posle svake akcije prikazuje se kratka potvrda. Grad koji nije glavni grad ni okupiran ima dugme "★ Glavni grad"
  (prethodni glavni grad drzave gubi oznaku).
  - Okupacija (REQ-SW-130): cim front aktivne bitke obuhvati celiju grada (isto sto prikazuje mapa), grad nestaje sa spiska branioca i prelazi
    napadacu kao okupiran ("Okupiran (drzava)"). Napadac od njega dobija samo 30% poreza i profita fabrika
    (kazna -70%), a branilac nista dok ga ne povrati. Ako je zauzet glavni grad, glavni grad branioca se automatski
    premesta na njegov najveci preostali grad. Okupiran grad ne moze biti glavni grad (`409 city_occupied`). Posle
    mirovnog sporazuma (ili kraja rata) grad postaje punopravno vlasnistvo napadaca sa punim prihodom; povraceni
    grad se braniocu vraca bez kazne, ali bez automatskog vracanja statusa glavnog grada. Ako se front povuce, grad se
    odmah vraca braniocu. Gradovi se uskladjuju posle svake runde bitaka, zavrsetka bitke i mira.
  - Infrastruktura nema gornju granicu; cena poena na nivou L je `0.1 x max(stanovnici, 1000) x (1 + L/100)` EUR
    (najvise 1000 poena po jednom ulaganju), opada 2% po potezu. Privlacnost za rodjene je `(L/100)^2`.
    Brzi izbor +1/+5/+10/+25/+50 prikazuje cenu, a pre potvrde se vidi novi nivo i ukupna cena.
  - Fabrika se ne kvari; ima XP poene iz kojih se izvodi nivo (kao level i XP u igrama). Izgradnja kosta
    `60.000 x (1 + 0.5 x broj fabrika u gradu)` EUR (60.000, 90.000, 120.000, ...; nivo 1, 0 XP). Prelaz L -> L+1
    trazi `100 x L` XP, bez gornje granice nivoa; XP poen kosta 300 EUR (najvise 100.000 XP po ulaganju).
    Svaki potez fabrika gubi 1.5% svog XP-a, pa bez ulaganja pada nivo (najmanje 1). Odrzavanje raste istim
    tempom kao kapacitet, pa svaki podignuti nivo uz pune radnike vraca oko 5.7% ulozenog po potezu na nivou 2,
    a oko 8% na nivou 20, vise od
    druge fabrike u istom gradu (oko 3.7%) - isplati se podizati nivo umesto graditi mnogo fabrika nivoa 1.
    Kapacitet ne raste linearno, vec srazmerno ulaganju u nivo: `1500 + 7.5 x (XP prag nivoa)` radnika
    (1.500, 2.250, 3.750, 6.000, 9.000, 12.750, 17.250, ...), pa prelaz L -> L+1 dodaje `750 x L` radnih mesta; svaki radnik donosi
    1.2 EUR x nivo^0.25 profita po potezu (REQ-SW-1512): 1.20 na nivou 1, 1.79 na nivou 5, 2.13 na nivou 10, 2.63 na
    nivou 23, bez gornje granice. Stare fabrike pri prvom
    pokretanju dobijaju XP koji odgovara njihovom dotadasnjem nivou.
  - Sve placa drzava vlasnik grada; bez dovoljno budzeta akcija se odbija i nista se ne upisuje.
  - Kartica "Nova fabrika" unapred upisuje predlog imena iz skupa imena fabrika (vrsta + naziv, npr.
    "Celicana Iskra"); ime se moze promeniti, a dugme "Predlog" vraca predlog.
  - Panel "Fabrike" (REQ-SW-155): traka sazetka (prosecan nivo, zaposleni, profit, gubitak XP, broj ugrozenih)
    i lista u kojoj je svaka fabrika jedan red (ime, nivo i XP, radnici, profit, dugme "Nivo N · cena");
    redosled je uvek redosled izgradnje, bez sortiranja. Ugrozene fabrike imaju obojenu ivicu i oznaku,
    a strelica na kraju reda otvara detalje i proizvoljno ulaganje XP. Ikonica ✎ pored imena (pri prelasku misem)
    preimenuje fabriku (Enter cuva, Esc odustaje), besplatno; ime je obavezno i jedinstveno u simulaciji.
    Nova fabrika se gradi iz reda ispod liste.
- Jedinstvena imena: u jednoj simulaciji dva grada, dve vojske (i UN vojske) ni dve fabrike ne mogu imati isto
  ime. Poredjenje ne razlikuje velika/mala slova ni visestruke razmake ("Novi Sad" = "novi  sad"). Korak
  "Gradovi" pri kreiranju oznacava ponovljena imena i ne pusta dalje; server vraca 409 za zauzeto ime grada,
  fabrike ili vojske (bez skidanja budzeta).
- Sledeci potez (posle postojecih budzetskih mutacija):
  - porez: 1 EUR po nezaposlenom i 2 EUR po zaposlenom stanovniku + profit fabrika, na stanju pre promena poteza;
    profit fabrike je srazmeran popunjenosti (600 od 1.000 radnika = 60% punog profita); detalj fabrike to pise
    eksplicitno (koliko radnika nedostaje i koliko profita se gubi po potezu), a lista uz profit prikazuje
    "X% punog". Inzenjeri racionalizacije smanjuju broj potrebnih radnika, pa isti ljudi popunjavaju veci deo
    fabrike i donose veci deo profita;
  - u svakom gradu umire 0.6% stanovnika;
  - rodjeni na nivou sveta pokrivaju umrle i dodaju blag rast od 0,1% po potezu (najmanje jednog stanovnika ako svet nije prazan) i dele se na
    sve gradove srazmerno `(infrastruktura/100)^2 x (1 - 0.75 x nezaposlenost) x sqrt(stanovnici)`, bez obzira
    na drzavu (grad bez nezaposlenih privlaci 4 puta vise od grada gde su svi nezaposleni);
  - migracije unutar drzave (REQ-SW-123): iz gradova cija je nezaposlenost bar 5 p.p. iznad proseka drzave seli se
    2% nezaposlenih u gradove iste drzave ispod proseka (vise ide u vece gradove sa manjom nezaposlenoscu);
    stanovnistvo drzave se migracijom ne menja, a stranica grada i kolona "Promena (pret. potez)" u tabelama
    gradova (i na stranici drzave) ukljucuju migraciju prethodnog poteza; okupirani gradovi ne ucestvuju;
  - iseljavanje iz okupiranih gradova (REQ-SW-131): tokom rata iz okupiranog grada svaki potez odlazi 2% stanovnika
    u neokupirane gradove maticne drzave (srazmerno njihovoj velicini); ako ih nema, niko ne odlazi. Posle mira
    grad postaje punopravno vlasnistvo i iseljavanje prestaje;
  - svetska selidba (REQ-SW-210): racuna se prosecna nezaposlenost sveta `A = nezaposleni / stanovnici` (svih
    gradova). Iz grada sa nezaposlenoscu `u > A` odlazi `stanovnici x 0.5% x (u - A) / (100 - A)` (npr. pri A = 40%
    grad sa 41% gubi skoro 0%, a grad sa 100% gubi 0.5%). Iseljeni se dele gradovima sa `u < A` srazmerno `A - u`
    (vise ide tamo gde je nezaposlenost manja); broj iseljenih je tacno jednak broju useljenih. Dodaje se na
    postojece migracije; stranica grada prikazuje i svetski deo migracije prethodnog poteza;
  - ratna selidba (REQ-SW-304): dok traje rat, iz svakog grada drzave koja gubi rat odlazi 1% stanovnika, a iz
    drzave koja pobedjuje (ili je rat izjednacen) 0.5%. Ko pobedjuje odredjuje vodeca strana rata (teritorija, pa
    unisteni poeni); clanice konfederacije u ratu dele njen status, a drzava u vise ratova dobija najlosiji status.
    Izbeglice odlaze u neokupirane gradove drzava koje pobedjuju ili nisu u ratu (ne u sopstvenu drzavu): drzava
    dobija srazmerno jacini ekonomije (porez + profit fabrika njenih gradova), a unutar drzave po broju stanovnika.
    Zadrzavaju nacionalnost i sabiraju se uz postojece migracije;
  - nacionalnost (REQ-SW-209, REQ-SW-641): svaki stanovnik ima nacionalnost iz kataloga partije. Gradovi iz scenarija
    pocinju sa njegovim sastavom, ostali sa titularnom zvanicnog vlasnika; rodjeni prate shemu rodjenih grada
    (REQ-SW-642), umrli se oduzimaju srazmerno sastavu, a migranti (sve vrste migracije) zadrzavaju nacionalnost.
    Sastav se cuva u tabeli `simulation_city_population_nationalities`;
  - prikaz nacionalnosti (REQ-SW-211): stranica grada i stranica drzave imaju karticu "Nacionalnosti" sa donut
    grafikonom i listom (broj stanovnika i procenat po nacionalnosti, oznaka domace nacionalnosti); konfederacija
    sabira gradove svojih clanica. Na stranici grada kartica je kompaktna (mali donut + lista) i stoji u levoj
    koloni ispod kartice Stanovnistvo;
  - infrastruktura opada 2%, a fabrike gube XP; istorija poteza je u `simulation_economy_turns`.
  - porez gradova i profit fabrika ulaze u bruto prihod poteza, koji je osnovica doprinosa clanica konfederaciji
    i UN takse (REQ-SW-124); obracun je u `backend/src/services/territoryIncomePolicy.js`.
    BDP konfederacije je zbir cijelih BDP-ova svih članica, a ne samo njihovih doprinosa (REQ-SW-1508).
- Pravila su u `shared/economy/` (plan gradova, stanovnistvo, infrastruktura, fabrike, zaposlenost), a polozaji
  gradova u `shared/map/cityPlacement.js`; iste funkcije koriste backend i frontend.

## Perkovi inženjera (REQ-SW-1650..1658)

Inženjer perk bira sam, a igrač ga samo vidi u dosijeu. Sa diplome ima perk svoje vještine, a na nivou 5 i 8 bira perk
mjesta na kojem radi. U fabrici su to **Majstor pogona** (njegova vještina vrijedi 25 % više) i **Poslovođa** (ostali u
fabrici stiču 20 % više iskustva). Perk radi samo u svojoj vrsti mjesta. Ministri, diplomate i nezaposleni biraju kad se
vrate na posao, a u započetim partijama stariji inženjeri biraju kroz 8 poteza. U naučnom centru biraju **Istraživača**
(25 % više poena istraživanja) ili **Mentora** (diplomci tog univerziteta kreću sa 10 % više iskustva), a u razvojnoj
kompaniji **Konstruktora** (10 % više prihoda) ili **Vođu tima** (5 % više prihoda za njega i dvoje kolega). I posao biraju
imajući u vidu svoje perkove. Vladin perk je zaseban.

## Univerziteti i inzenjeri (REQ-SW-244..251)
- Univerzitet se gradi na stranici grada (kartica "Nauka"): prvi u gradu 150.000 EUR, svaki sledeci 50%
  skuplji. Ima XP i nivo kao fabrika (400 EUR po XP poenu, pad 1,5% po potezu, nivo bez granice) i odrzavanje
  2.500 + 1.500 x nivo EUR po potezu, koje se placa i kad je budzet prazan. Pri gradnji se bira pocetni profil
  ("opsti" ili fokus na jednu vestinu). Posle osnivanja editor "Usmerenje" na kartici univerziteta (REQ-SW-260)
  menja tezine vestina 0-10 u bilo kom trenutku, bez troska (brze postavke + klizaci, udeo uzivo): udeo vestine
  medju diplomcima je tezina / zbir tezina, a prikazani profil se izvodi iz najvece tezine. U okupiranom gradu univerzitet
  se ne gradi, a postojeci je zatvoren (bez odrzavanja i diplomaca, XP i dalje opada).
- Svaki potez univerzitet ocekivano daje 0,2 x nivo^0,8 inzenjera (bez gornje granice); pocetni nivo je
  1 + floor(nivo univerziteta x (0,3 + 0,4 x slucajno)). Inzenjer je drzavljanin drzave univerziteta, radi
  40 poteza (10 godina) i onda se brise. U fabrici dobija 10 + 2 x nivo fabrike XP po potezu.
- Vestine (efekat u fabrici = max x (1 - e^(-zbir nivoa / k)), bez ogranicenja broja inzenjera):
  racionalizacija (do 40% manje radnih mesta uz isti osnovni profit), produktivnost (do 60% veci profit),
  razvoj (do 50% jeftiniji XP poen fabrike, i u grupnom ulaganju drzave) i odrzavanje (do 80% manji pad XP-a).
- **Struka i sklonost (REQ-SW-1590).** Diplomom inzenjer dobija struku (industrija, gradnja, energetika, medicina,
  racunarstvo, vojna tehnika) i sklonost (praksa, nauka, razvoj). U fabrici struka nije vazna. Univerzitet se usmjerava
  na struke na istom mjestu kao na vjestine (prekidac „Vjestine / Struke“).
- **Inzenjer sam bira posao (REQ-SW-1593, REQ-SW-1594).** Drzava ga ne moze premjestiti ni zakljucati, mijenja samo
  uslove. `privlacnost = zarada x napredovanje x sklonost`: zarada je ono sto bi bas on dodao prihodu drzave uz ljude
  koji su vec tu (isti racun kao obracun prihoda, uz usteden novac za odrzavanje fabrike), napredovanje +3% po nivou
  mjesta, sklonost +20% na odgovarajucem mjestu (u fabrici praksa). Nezaposlen trazi svakog poteza, prvi bira visi nivo;
  zaposlen mijenja posao poslije 4 poteza i samo za mjesto koje vrijedi bar 30% vise (sansa `min(30%, 20% x (odnos - 1))`).
  Dosije inzenjera kaze zasto radi bas tu i zasto je promijenio posao. Kad grad
  promijeni vlasnika, ostaju samo drzavljani novog vlasnika. Iz drzave sa BDP po stanovniku ispod 75% svetskog
  proseka ili indeksom znanja ispod 50% svetskog proseka inzenjeri mogu otici u bogatiju ili obrazovaniju
  drzavu (odliv mozgova).
- Indeks znanja (REQ-SW-261) je faktor rangiranja drzava: svaki univerzitet koji radi donosi 10 + 5 x nivo
  (okupirani gradovi se ne racunaju), a svaki inzenjer koji radi u drzavi 1,25 x nivo (srazmjerno nivou: inzenjer
  nivoa 10 vrijedi 5 puta vise od inzenjera nivoa 2, Issue #350); konfederacija ima zbir
  clanica. Pri seljenju se najbolja ponuda u ciljnoj drzavi mnozi sa 0,75 + 0,25 x min(3, indeks / svetski
  prosek), pa obrazovane drzave privlace inzenjere. Indeks se vidi u vitalnim znacima drzave i na kartici
  "Obrazovanje" (rang, skala prema svetskom proseku sa zonom odliva, udeo univerziteta i inzenjera, mnozilac
  privlacnosti), na stranici "Statistika" (pokazatelj "Indeks znanja") i u tabeli "Top 3 drzave po
  indeksu znanja" na pocetnoj stranici simulacije. Pravila: `shared/education/knowledgeIndexPolicy.js`,
  racunanje: `backend/src/services/education/knowledgeIndexService.js`.
- Prikaz: red fabrike ima inicijale inzenjera u boji vestine i zbir efekata, a detalji fabrike efekat svake
  vestine i snizenu cenu XP poena. Meni "Inzenjeri" (`/simulations/:id/engineers`) ima pokazatelje,
  raspodelu po vestinama, filtere (drzava, status, vestina, sortiranje) sacuvane u URL-u, tabelu ili kartice
  i bocni detalj sa doprinosom fabrici, projekcijom nivoa i karijerom. Pregled drzave ima karticu
  "Obrazovanje" (vestine, univerziteti, odrzavanje, priliv i odliv, upozorenje o odlivu mozgova).
- Meni "Univerziteti" (`/simulations/:id/universities`, REQ-SW-254) je lista svih univerziteta sveta: zbir
  (broj, zatvoreni, diplomci po potezu, aktivni diplomci, odrzavanje, najvisi nivo), filteri po drzavi i profilu
  i tabela sortirana klikom na zaglavlje (filteri u URL-u). Klik na univerzitet otvara njegov grad na kartici
  "Univerziteti"; kartica "Obrazovanje" drzave vodi na listu filtriranu po drzavi.
- Obe stranice imaju isti imenik (REQ-SW-258): kompaktna traka pokazatelja, cipovi vestina (inzenjeri) ili
  profila (univerziteti) sa ikonicom i brojem, jedna alatna traka (pretraga, drzava, status, sortiranje,
  broj prikazanih, "Tabela/Kartice") i tabela pune sirine. Tabela je podrazumevan (dominantan) prikaz na
  obe stranice; `?view=cards` prikazuje kartice (univerziteti: profil, nivo sa napretkom, diplomci, odrzavanje,
  oznaka "Zatvoren"). Izuzetak je vojni market, gde ostaju kartice naoruzanja.
- Korak obrazovanja ide u sledecem potezu posle obracuna prihoda i ekonomije. Pravila su u `shared/education/`,
  potez u `backend/src/services/educationTurn/`, API i citanje u `backend/src/services/education/`, a tabele su
  `simulation_universities`, `simulation_engineers` i `simulation_education_turns`.
- API: `POST /api/simulations/:id/cities/:cityId/universities` (`{ name, profile }`),
  `POST .../universities/:universityId/invest` (`{ points }`), `PATCH .../universities/:universityId`
  (`{ name?, profile?, skillWeights? }`; `skillWeights` = `{ rationalization, productivity, development,
  maintenance }` sa celim brojevima 0-10), `GET /api/simulations/:id/universities`, `GET /api/simulations/:id/engineers`,
  `GET /api/simulations/:id/engineers/:engineerId`.

## Vlada drzave: premijer, ministri i perkovi (REQ-SW-308..311)
- Svaka drzava (osim UN entiteta) na stranici drzave ima karticu **Vlada**: premijer i sedam ministarstava
  (Odbrana, Obrazovanje, Industrija, Infrastruktura, Spoljni poslovi, Finansije, Unutrasnji poslovi).
- Kartica prikazuje simbolicnu semu vlade: premijer na vrhu, ispod sedam ministarstava sa imenom ministra (ili
  "Prazno") i oznakom "Upravlja" kada ministar sam upravlja. Klik na funkciju otvara bocni panel: ko je ministar,
  sta daje drzavi, dugme **Imenuj** za prazno mjesto, a za premijera i **Promeni / Razresi** (spisak kandidata sa pretragom; za svakog perk sa nivoom i
  konkretan bonus koji bi dao na toj funkciji) i, za
  industriju, infrastrukturu i obrazovanje, karticu "Upravljanje". Premijerov panel prikazuje i sve bonuse vlade.
- **Rekonstrukcija vlade** (REQ-SW-777): ministri se ne mijenjaju pojedinacno. Dugme **Rekonstruiši vladu** mijenja
  najmanje dva ministra odjednom, uz premijera na funkciji i najmanje 8 poteza od prethodne rekonstrukcije iste drzave.
  Prelazak ministra na mjesto premijera trosi isti razmak (i kad premijera bira AI unutrasnjih poslova).
  Prazan resor se uvijek moze popuniti. Isto vazi za AI i igraca.
  AI bira ministre i premijera kojima je do penzije ostalo bar 12 poteza, ako takvih ima.
- Na funkciju se imenuje inzenjer koji **radi u toj drzavi**. Ministar napusta fabriku i trziste rada, ne seli se
  i ne skuplja fabricko iskustvo; plate nema. Razresenje ga vraca na trziste, penzija oslobadja funkciju.
- **Penzija ministra** (REQ-SW-1180..1183, Issue #554): ministar odlazi u penziju posle 40 poteza karijere, kao svaki
  inženjer (pravilo se ne mijenja). Kad funkcija ostane upražnjena zbog penzije, država igrača dobija depešu u tabu
  Vlada i u ladici depeša (ime, funkcija, razlog) sa dugmetom „Procitano“; u GM partiji depešu dobija svaka država.
  Depeša se sama zatvara čim imenuješ novog nosioca (REQ-SW-1510).
  Pri imenovanju i rekonstrukciji svaki kandidat prikazuje „Do penzije: N poteza“, a kandidat kome su ostala najviše
  3 poteza ima upozorenje (imenovanje je i dalje dozvoljeno). Ministar pred penzijom na kartici kabineta nosi oznaku
  „Penzija za N“.
- Svaki inzenjer ima jedan perk zauvek (19 perkova po ministarstvima), nivo 1-10. Prelaz L -> L+1 trazi 20*L perk XP;
  po potezu: ministar u ministarstvu svog perka +10, premijer +8, ministar u drugom ministarstvu +4, rad u fabrici +1.
- Snaga perka je `1 - e^(-L/4)`. Ministar bez perka svog ministarstva daje 1/3 osnovnog perka ministarstva.
  Premijer mnozi doprinos svih ministara sa `1 + 0.25*snaga` i daje svoj perk na pola snage (isti perk se ne sabira).
  Prvi potez na funkciji daje 50% bonusa.
- Bonusi deluju na odrzavanje vojske, mobilizaciju, cenu nabavke, porez gradova, profit/propadanje/cenu XP fabrika,
  infrastrukturu, univerzitete, pocetni nivo diplomaca, iseljavanje inzenjera i stanovnistva, privlacnost gradova,
  UN porez, reparacije i danak, prodaju oruzja i kamatu kredita. **Integrator**: svakog poteza do 1% stanovnika drugih
  nacionalnosti u zvanicnim gradovima drzave prelazi u nacionalnost drzave. **Red i mir**: prag ustanka protiv drzave
  raste sa 80% do 92%, iseljavanje iz okupiranih gradova pada sa 2% do 1% po potezu.
- Stranica Inzenjeri prikazuje perk, filtrira po perku ili ministarstvu, sortira po nivou perka i ima status "U vladi".
- Pri pokretanju backenda postojeci inzenjeri automatski dobijaju perk (nivo 1 + floor(nivo/4)) i nastaje tabela
  `simulation_government_posts`.
- Kod: `shared/government/`, `backend/src/services/government/`, `backend/src/services/educationTurn/turnGovernment.js`,
  `backend/src/repositories/simulationGovernment*.js`, `frontend/src/components/government/`.
- API: `GET /api/simulations/:id/states/:stateId/government`, `POST .../government/appoint` (`{ post, engineerId }`),
  `POST .../government/dismiss` (`{ post: 'premier' }`), `POST .../government/reshuffle`
  (`{ assignments: [{ post, engineerId }] }`); `post` je `premier` ili kljuc ministarstva.

### Mandati ministara: industrija, infrastruktura, obrazovanje (REQ-SW-312..314)
- Na kartici Vlada klik na **Industriju**, **Infrastrukturu** ili **Obrazovanje** otvara panel sa karticom
  "Upravljanje": prekidac (npr. "Ministar sam ulaze u fabrike") i cetiri kartice: **Pregled** (stil, koliko % kase sme
  da potrosi, sta radi i sta ne radi, sta bi uradio sledeceg poteza), **Ciljevi** (ciljevi po prioritetu sa strelicama,
  prag klizacem, "+ dodaj" za iskljucene), **Novac** (rezerva u kasi i ogranicenja po ulaganju) i **Gradovi**
  (okupirani / rizik pobune, pretraga, za svaki grad Normalno / Prvo ovde / Nikad). Traka na dnu pokazuje sledeci potez,
  a izmene se cuvaju dugmetom **Sacuvaj**. Kada je mandat ukljucen (bez ministra radi vrsilac duznosti), ministar svakog
  poteza, **cim svi prilivi tog poteza (teritorija, porez, profit fabrika) stignu u kase**, a pre pada XP-a i odrzavanja
  univerziteta, sam ulaze **samo iz kase svog ministarstva** (dakle i novac koji je tek stigao, do dozvoljenog %;
  kartica "Novac" pokazuje stanje sada, procenu priliva i koliko sme ovog poteza),
  istim putem placanja kao rucno ulaganje. Perk ministra ne menja nacin rada. Redosled u potezu: industrija,
  infrastruktura, obrazovanje.
- **Industrija**: stilovi Uravnotezen, Cuvar, Zaposljavac, Profiter; ciljevi Cuvanje nivoa, Razvojne kompanije,
  Zaposljavanje, Najbolji povrat, Zavrsavanje nivoa, Fabrike sa inzenjerima i Nova fabrika (ukljuceni ciljevi zavise od
  stila). Poslije ciljeva ministar trosi i do cetvrtine kase na visak (prekidac "Trosi i visak" na kartici Novac).
  Cuvanje nivoa ulaze toliko da fabrika posle poteza uopste nije u fazi "Pada nivo", ne samo da ne padne nivo.
- **Infrastruktura**: stilovi Uravnotezen, Cuvar, Graditelj; ciljevi Cuvanje infrastrukture (nadoknadi pad do 2%),
  Podizanje zaostalih (do cilja, podrazumevano 90) i Vise rodjenih (gde evro najvise povecava privlacnost za rodjene,
  do zadatog nivoa); najvise po gradu u potezu.
- **Obrazovanje**: stilovi Uravnotezen, Cuvar, Razvoj; ciljevi Cuvanje nivoa, Naucni centri, Zavrsavanje nivoa, Vise
  diplomaca, Manjak radnika i Novi univerzitet (najvise jedan po potezu, u najvecem gradu bez univerziteta). U okupiranim
  gradovima ministar ne ulaze. Ministar uvek
  ostavlja u kasi novac za odrzavanje univerziteta u tom potezu; zatvoreni univerziteti (okupirani gradovi) se preskacu.
  Kada "Novi univerzitet" fali samo novac, ministar stedi kasu do cijene (samo cuvanje nivoa smije trositi; bez faze
  viska) i u izvjestaju pise "Stedi za univerzitet u gradu X: imamo A od B EUR" (REQ-SW-717).
  Drzava ili clanica konfederacije bez ijednog univerziteta dobija prvi u svom najvecem gradu i ispod praga
  stanovnistva; to smije i savezni ministar za clanicu, i takva clanica ima prednost pred drugim gradovima (REQ-SW-746).
  Ogranicenje "Najvise u jedan univerzitet" (podrazumevano 200.000 EUR u potezu) raste kada drzavi fali radnika:
  na pragu cilja "Manjak radnika" (3%) ostaje isto, a linearno do nezaposlenosti 0,5% raste do dvostrukog. Prvi pun
  nivo i dalje prolazi preko ogranicenja; za sljedeci izvjestaj pokazuje zbir vec ulozenog i cijene (REQ-SW-747).
- Pregled za sledeci potez racuna se uzivo istim planerom kao potez (`shared/government/ministryDirectiveRegistry.js`)
  dok menjas podesavanja; linija "Prosli potez" (i oznaka u detalju fabrike za industriju) pokazuju sta je ministar uradio.
- Ovi mandati su od paketa A opcije `industry.invest`, `infrastructure.build` i `education.invest` (vidi "Mandati v2").
- API: `GET` i `POST /api/simulations/:id/states/:stateId/government/directives/:ministry` (`{ directive }`),
  `ministry` je `industry`, `infrastructure` ili `education`.

### Mandati v2: opcije funkcija, dozvola premijeru, v.d. i odluke na cekanju (REQ-044, REQ-SW-373..380)
- Svaka funkcija (premijer, sedam ministara i `general:<armyId>`) ima mandat sastavljen od **opcija**; svaka se
  posebno ukljucuje i podesava. Klik na bilo koju funkciju na kartici Vlada otvara panel sa karticom "Upravljanje":
  opcije kao kartice (prekidac, "sta radi", prosli potez, "Podesi" za opcije ulaganja), prekidac **Premijer smije
  mijenjati** (samo kod ministara) i **Istorija izmjena** (ko: GM, igrac ili premijer; potez; sta je promijenjeno).
- Opcije ulaganja su `industry.invest` (fabrike i razvojne kompanije), `infrastructure.build` i `education.invest`
  (univerziteti i naucni centri; dok je ukljucena, granu centara bira vlada). Ostale funkcije imaju svoje opcije.
  `premier.tuneMinisters` podesava samo vec ukljucene smjernice.
- GM (u multiplayeru vlasnik drzave) uvijek moze sve. Premijer mijenja opcije nekog ministra samo dok su ukljuceni
  i njegova opcija `premier.tuneMinisters` i zastavica te funkcije; samu automatiku premijera donosi paket B.
- **Vrsilac duznosti:** ukljucena opcija radi i kada funkcija nema nosioca, bez perka; izvjestaj tada nosi oznaku v.d.
- **Odluke koje cekaju potvrdu:** opcije koje to traze (npr. objava rata u paketu F) prave zapis koji se pojavljuje u
  traci na vrhu kartice Vlada (Potvrdi / Odbij). Posle "Sledeci potez" preostale odluke (drzave bez AI saglasnosti)
  iskacu jedna po jedna; opcija **Cekaj sledeci potez** pomjera rok. Isticu tek pri ulasku u potez poslije
  `expires_turn`.
- Pri prvom pokretanju backenda stare tabele `simulation_ministry_directives` i `simulation_ministry_reports` se
  prepisu u `simulation_mandates` i `simulation_mandate_reports` i obrisu; nista se ne radi rucno.
- API: `GET .../states/:stateId/government/mandates/:post`, `POST .../mandates/:post/options/:optionKey`
  (`{ enabled?, params? }`), `POST .../mandates/:post/settings` (`{ premierMayTune }`),
  `GET .../government/pending-decisions`, `POST .../pending-decisions/:decisionId/confirm|reject`.

## Ljudstvo, tipovi jedinica, formacijska tablica i puske (REQ-037, REQ-SW-317..325)
- Svaka jedinica van Rezerve ima **tip** (pjesadijska, motorizovana, mehanizovana, oklopna, artiljerijska, PVO,
  vazduhoplovna, helikopterska, specijalna) i **50-1.500 ljudi** (podrazumijevano po tipu, npr. pjesadijska 600,
  oklopna 450). Holding prikazuje zbir ljudi i izveden tip (vise od 50% ljudi jednog tipa, inace "Mjesovita").
  Grupa "Rezerva" nema ljude ni ogranicenje.
- **Formacijska tablica** (`shared/weapons/unitFormationPolicy.js`) daje maksimum po kategoriji na 100 ljudi
  (`floor(ljudi / 100 x tablica)`). Premjestanje, prebacivanje izmedju vojski, kupovina od drzave i podjela
  jedinice odbijaju visak (HTTP 409). Isporuke ugovora i pretvaranje holdinga u jedinicu salju visak u Rezervu.
  Smanjenje ljudi ili pogibija salje visak u Rezervu uz uobicajen prelaz.
- **Vojnici iz stanovnistva:** dodavanje ljudi odmah uzima stanovnike iz neokupiranih gradova drzave srazmjerno
  velicini (konfederacija iz clanica, UN iz drzava clanica, drzava bez gradova iz dijaspore). Demobilizacija ih
  vraca kao nezaposlene. Brisanje jedinice ili vojske demobilise ljude. Tabela drzava ima kolonu "U vojsci".
- **Plate:** 2 EUR po vojniku po potezu (rezervni sastav 20%), rashod "Plate vojnika" iz vojne kase.
- **Puske** (`small_arms`) su sedma kategorija naoruzanja: jeftine, slabe po komadu (ATK 0.3-1.8, DEF 0.2-1.2,
  HELTH 0.5-2.4, dvije decimale), u kopnenom fondu borbe i mogu zauzimati teritoriju. Na startu simulacije
  C02 Vektor i C04 Orion proizvode puske (sekundarna kategorija), pa market odmah ima ponudu; ostale firme
  mogu uci u kategoriju kada formacijski manjak vojski pokaze ozbiljnu nestasicu.
- **Gubici u ljudima:** svaki izgubljen komad ubija posadu (puska 1, tenk 3, oklopno vozilo 2, artiljerija 2,
  PVO 2, helikopter 2, avion 1).
- **Popuna:** pregled jedinice ima trake "ima / maksimum / nedostaje" po kategoriji i dugme **Popuni iz Rezerve**
  (holding popunjava sve jedinice ispod). Prekidac "Automatska popuna" u editoru jedinice radi isto svakog poteza.
- Editor grupe ima tip jedinice, broj ljudi i automatsku popunu. Pretvaranje jedinice u holding trazi tip i ljude
  za svaku novu jedinicu (zbir mora biti isti kao kod izvorne jedinice).
- **Prelaz postojecih baza:** pri pokretanju backenda jednokratna migracija `army-personnel-v1` pravi backup
  `backend/data/backups/armiskop-before-army-personnel-v1-*.sqlite`, zatvara aktivne bitke (razlog `army_reform`,
  zauzeta teritorija ostaje), svo naoruzanje prebacuje u Rezervu i brise ostale grupe.
- API: `POST /api/simulations/:id/armies/:armyId/groups` i `PATCH .../groups/:groupId` primaju
  `{ unitType?, personnel?, autoRefill? }`; `POST .../groups/:groupId/convert` prima iste podatke po novoj
  jedinici; `POST .../groups/:groupId/refill` popunjava cvor iz Rezerve.

## Vojnik je covjek sa puskom (REQ-037, REQ-SW-345)
- Broj vojnika jedinice je `min(ljudi, puske)`. Puske se ogranicavaju brojem ljudi, a tenkovi, oklopna vozila,
  artiljerija, PVO, helikopteri i avioni brojem vojnika: jedinica bez pusaka nema mjesta ni za sta drugo.
- Cim broj vojnika padne (puske premjestene, prodate, povucene, izgubljene u bici, manje ljudi, razoruzanje),
  visak ostalog naoruzanja odmah ide u Rezervu; na kraju poteza se provjeravaju sve jedinice. Popuna iz Rezerve
  prvo dopunjava puske.
- Stranica drzave, tabela drzava i tabela vojski prikazuju samo **Vojnika** (bez kolone Puske). Unutar vojske
  ostaju ljudi, puske i koliko pusaka fali.
- Pretvaranje jedinice u holding (REQ-SW-342): naoruzanje se dijeli do tablice novih jedinica (puske prve,
  najjace prvo); ono sto ne stane ide u Rezervu (kolona "U Rezervu"), a modal prije slanja javlja koja jedinica
  prelazi tablicu. Dugmad "Ravnomerno rasporedi" i "Rasporedi po tablici".

## Sabloni imenovanja jedinica (REQ-038, REQ-SW-326..330)
- Naziv formacije zavisi od broja nivoa ispod nje (najduza grana): jedinica je **bataljon**, holding sa jednim
  nivoom ispod **brigada**, sa dva **divizija**, sa tri **armija**. Holding se uvijek racuna kao bar jedan nivo,
  pa nova prazna holding grupa dobija naziv brigade. Ispod vojske su najvise **4 nivoa**: promjena koja pravi
  peti nivo vraca HTTP 409 sa kodom `army_depth_exceeded`. Grupa "Rezerva" je izuzeta.
- Broj podjedinice je broj nadredjene sa dopisanim rednim brojem (1. brigada -> 11., 12. bataljon;
  1. divizija -> 11. brigada -> 111. bataljon). Formacije na vrhu vojske imaju poseban brojac po nivou. Zauzet broj
  na istom nivou ili zauzet redni broj brata istog nivoa daje sledeci slobodan: nova divizija je "1. divizija" i kad
  ispod iste nadredjene vec postoje brigade 1-6 (REQ-SW-815, #254). Postojece partije jednom dobijaju zbijene brojeve
  formacija sa automatskim nazivom (redoslijed ostaje).
- Tip ulazi u naziv ("11. oklopni bataljon", "1. oklopna brigada", "12. bataljon PVO", "1. mjesovita divizija").
  Tip holdinga je tip sa vise od 50% ljudi podstabla.
- Posle svake promjene strukture (pravljenje, izmjena, premjestanje, brisanje, pretvaranje, prebacivanje u drugu
  vojsku) automatski nazivi se preracunavaju navise i nanize. Rucno izmijenjen naziv se ne dira; editor prikazuje
  "Sablon: ..." i dugme **Vrati na sablon**. Grupe postojece pri uvodjenju paketa ostaju sa rucnim nazivima.
- Nove jedinice pri pretvaranju u holding bez upisanog naziva dobijaju naziv po sablonu.
- API: `POST/PATCH /api/simulations/:id/armies/:armyId/groups[/:groupId]` primaju `nameIsAuto` (true = naziv po
  sablonu, naziv moze biti prazan); struktura vojske za svaku grupu vraca `nameIsAuto`, `templateName`,
  `nameLevel`, `nameDepth` i `canAddChild`.

## Promjena imena vojske (REQ-013, REQ-SW-460)

Na stranici vojske klikni olovku ✎ pored naslova, upiši novo ime i potvrdi sa **Sacuvaj** ili Enter (Escape odustaje). Ime je obavezno, ima najviše 60 znakova i mora biti jedinstveno među vojskama simulacije. API: `PATCH /api/simulations/:simulationId/armies/:armyId/name` sa `{ "name": "..." }`.

## Jedinice na mapi i kretanje (REQ-041, REQ-SW-346..352)
- Svaka jedinica ima celiju na mapi; holding je teziste svojih jedinica. Rezerva je u glavnom gradu i nije na mapi.
  Nove jedinice (i one izasle iz Rezerve) nastaju u **baznom gradu** vojske (izbor u zaglavlju vojske,
  podrazumijevano glavni grad). Pri stvaranju jedinice moze se izabrati **Grad mobilizacije**: svaki grad koji je
  zvanicno nas i koji drzimo, ne i okupirani (REQ-SW-941..943, Issue #427; API `cityId`). Na mapi panel svog grada
  nudi **Mobilisi pjesadijski bataljon** u tom gradu i **Napredna mobilizacija** (Raspored sa unaprijed izabranim
  gradom; REQ-SW-1280, REQ-SW-1281, Issue #659). AI general u ratu mobilise
  u bezbjednom gradu najblizem sektoru kome fali snage, a u miru u najslabije popunjenom vojnom okrugu. U rezervni sastav ulazi samo jedinica u gradu i tamo stoji.
- Na mapi: klik na oznaku bira jedinicu/formaciju, **Shift + prevlacenje** bira okvirom, **desni klik** daje
  "Kreni ovdje", "Napadni" i "Pridruzi se bici". Za **samo avijaciju** nema "Kreni ovdje" — desni klik
  na svoj grad/bazu daje **Rebaziraj ovdje**. Dok traje **Garnizon** ili **Premjesti u bazu**, klik na
  oznaku jedinice u gradu racuna se kao klik na taj grad. Dugme **Sakrij detalje** gasi rijeke, sume,
  puteve i naselja (pamti se). Panel izabrane jedinice ima dugmad naredjenja (Kreni, Napadni, Drzi
  poziciju, Pridruzi se bici, Povlacenje, Garnizon, Patrola; avijacija "Premjesti u bazu" i "Ukljuci
  u bitku") i pokazuje za koliko poteza stize; putanja se crta sa brojem poteza dolaska.
- **Glavne naredbe** (REQ-SW-1436, Issue #910): Kreni (**K**), Napadni (**N**) i Garnizon (**G**) su velike u prvom redu, a
  avijacija tu ima Premjesti u bazu (**G**) i Ukljuci u bitku. Naredba koja sada nije moguca je zakljucana i pise zasto.
  Dok biras cilj, uz pokazivac stoje trajanje puta (isti obracun kao kod izdavanja naredjenja) i odnos snaga vidljivih
  jedinica. API: `GET /api/simulations/:id/armies/:armyId/groups/:groupId/order-preview`.
- **Zona odgovornosti** (REQ-SW-1246, Issue #648): klik na brigadu, diviziju ili armiju iscrtava njenu zonu
  (blago zasjencena i sa obrisom), a panel pise "Zona odgovornosti: <naziv>". Najvise formacije drzave dijele svu
  teritoriju koju drzava drzi; svaka formacija dijeli svoju zonu medju podredjenima bez preklapanja, srazmjerno
  snazi i prema njihovom polozaju na mapi. Bataljon nema zonu, a samostalni bataljon pored formacija ne pokriva
  teritoriju (Issue #665); u avijaciji i PVO jedinica bez formacije ima svoju zonu (Issue #1118, REQ-SW-1497). Vazdusne formacije (avioni i helikopteri), samostalne PVO formacije i kopnene
  formacije imaju nezavisna pokrivanja teritorije — ne dijele zonu jedne sa drugima, dok PVO unutar kopnene
  formacije ostaje u njenoj zoni (Issue #672, #678). Isto vazi i u mjesovitoj vazduhoplovnoj diviziji RV i PVO
  (helikopterski puk i PVO brigada): puk ostaje u vazdusnom, a brigada u PVO pokrivanju, dok je zona divizije
  unija zona njenih podredjenih. Svaka jedinica je u svojoj zoni i u zoni svoje brigade,
  divizije i armije (Issue #680). Vojska konfederacije dijeli celije koje drze clanice (Issue #660), jer mapa teritoriju
  vodi po clanicama, ne po federaciji. Poslije mirnodopskog rasporeda AI generala jedinice brigade
  stoje u povezanom sektoru, pa zona brigade, divizije i armije na povezanoj teritoriji nije rascjepkana
  (Issue #690, REQ-SW-1290).
- Kada grad padne a u njemu je jedinica u **rezervnom sastavu**, ona gubi 50% ljudstva i naoruzanja,
  odmah se aktivira i premjesta u najblizi neokupirani grad svoje strane (REQ-SW-536).
- **Avijacija i helikopteri** ne ostaju u okupiranom gradu ni na izgubljenoj vazduhoplovnoj bazi: gube 50%
  ljudstva/naoruzanja i premjestaju se u najblizi grad ili bazu koje jos drzi njihova strana (REQ-SW-567).
- Naredjenje igraca formaciji salje sve njene jedinice na **istu izabranu celiju**, brzinom najsporije
  (REQ-SW-948); general (AI) cuva raspored formacije. Jedinice koje ne mogu krenuti (avijacija,
  prinudno povlacenje, nema puta) panel navodi sa razlogom. Posebno naredjenje izdvaja jedinicu. Brzine (celija/potez): pjesadija 6, motorizovana 12, mehanizovana i oklopna 10,
  artiljerija, PVO i specijalna 8.
- U miru vojska smije samo po svojoj teritoriji (i prolazu/savezu), u ratu i po neprijateljskoj i saveznickoj (ista strana rata).
- **Automatski povratak** (REQ-SW-568): ako kopnena jedinica stoji na teritoriji na koju nema pravo (npr. posle
  mira bez prava prolaza), na pocetku koraka kretanja dobija prinudno povlacenje ka najblizoj dozvoljenoj
  celiji; ako je odsjecena, ide preko tudjeg kopna do granice. Naredjenje se ne moze otkazati dok ne stigne.
- Obracun poteza posle rundi bitaka: 12 koraka kretanja; posle svakog koraka **zona kontrole** (celije
  neprijatelja oko jedinice, bez gradova i bez neprijateljskih jedinica, postaju okupirane), na kraju
  **dzepovi** (odsjeceni dio bez jedinica i gradova pada neprijatelju sa najduzom granicom). Pad gradova i
  bitke iz susreta opisani su u sledecem odjeljku (paket O).
- Stranica vojske: "Lokacija" (najblizi grad) i "Prikazi na mapi" (`/simulations/:id/map?unit=<id>`).
- API: `POST/DELETE /api/simulations/:id/armies/:armyId/groups/:groupId/order`,
  `PATCH /api/simulations/:id/armies/:armyId/base-city`; mapa vraca `units`.

## Bitke susreta i vazduhoplovne baze (REQ-042, REQ-SW-353..360)
- **Nastanak:** posle svakog koraka kretanja, kada su kopnene jedinice dvije drzave u ratu (bez primirja) na
  30 km ili manje (3 celije), nastaje bitka. Centar je celija izmedju najblizeg para, radijus 30 km; ucesnici su
  sve naoruzane jedinice strana tog rata u radijusu i staju (avijacija ako je bitka u dometu baze). Branilac
  je strana koja drzi celiju centra. Jedinica koja kasnije udje u radijus ulazi automatski. Ime je
  "Bitka kod <najblizi grad>", uz rimski broj kada se ponavlja ("Bitka kod Lipice II"); mijenja se dugmetom
  "Promijeni ime" u detalju bitke.
- **Obracun:** jedna runda po potezu postojecim pravilima (predlog i odobravanje ostaju); bitka nastala u potezu N
  ima prvu rundu u potezu N+1. Bitka ne mijenja teritoriju. Jedinica sa naredjenjem "Garnizon" u radijusu grada
  ima +20% DEF.
- **Kraj:** napadac gubi kada padne na 40% referentne snage (zbir borbenih poena pri ulasku, plus pojacanja),
  branilac na 25%; ako padnu oba praga, gubi strana sa manjim odnosom. Bitka se zavrsava i kada jedna strana
  povuce sve jedinice. Rucni zavrsetak sa prenosom teritorije ne postoji za bitke susreta.
- **Prinudno povlacenje:** porazene jedinice idu na najblizu svoju ili saveznicku celiju bar 50 km od centra,
  samo preko te teritorije; naredjenje se ne moze promijeniti dok ne stignu, a u povlacenju ne zauzimaju i ne
  ulaze u bitke. Opkoljena jedinica se probija do najblize svoje teritorije i gubi 30% ljudi i naoruzanja;
  drzava bez teritorije gubi jedinicu.
- **Grad pada** kada je neprijateljska jedinica u radijusu 10 km, a u istom radijusu nema branilaca.
- **Vazduhoplovne baze:** svaki grad je baza; dugme "Gradi vazduhoplovnu bazu" na mapi gradi bazu na svojoj
  celiji van grada za 120.000 EUR iz vojne kase, odrzavanje 3.000 EUR po potezu. Domet grada i baze je 150 km
  (crta se na nivou Detalj i oko baze izabrane avijacije). Baza na okupiranoj celiji prelazi okupatoru.
  Avijacija ulazi automatski kada je bitka u dometu baze; "Ukljuci u bitku" i dalje ulazi odmah u istom
  potezu. "Premjesti u bazu" prima grad ili vazduhoplovnu bazu.
- **Pravila po simulaciji:** panel "Pravila bitaka" na stranici Ratovi i bitke (izmjena van multiplayera):
  rastojanje susreta, radijusi bitke, grada i baze, pragovi poraza, dubina povlacenja, gubici proboja, bonus
  garnizona.
- **Prelaz:** pri prvom pokretanju servera migracija `contact-battles-v1` (uz backup u `backend/data/backups/`)
  zatvara aktivne bitke starog modela razlogom "Prelaz na bitke susreta jedinica" i zadrzava teritoriju fronta.

## Diplomatija (REQ-043, REQ-SW-361..372)
- **Odnosi:** svaki par drzava ima odnos od -100 do +100 (start 0, susjedi -10 jednom kada simulacija ima mapu).
  Svaki potez odnos opada 5% ka nuli. Dogadjaji: grant +5..+15 (prema udjelu u budzetu primaoca), otplacen kredit
  +5, kredit u kasnjenju -20 (jednom po kreditu; kasnjenje = budzet duznika manji od rate), isti glas u UN +2,
  sankcija UN -15 (svaki koji je glasao za), objava rata -60, mir +20, odbijen ultimatum -25, prihvacen -10,
  okupiran grad -2 po potezu, odbijen poziv saveznika -40. Nivoi: neprijateljski, hladni, neutralni, dobri, savez.
- **Reputacija:** 0..100 po drzavi (start 70). Krsenje pakta ili saveza -25 (i -5 odnosa sa svima), odbijen poziv
  saveznika -15, ispunjen ugovor sa firmom +2. Niska reputacija povecava rizik kupca za firme (do +20%).
- **Sporazumi:** pakt o nenapadanju (8..40 poteza, blokira objavu rata, +1/potez), pravo prolaza (4..40, smjer
  obostrano ili jednostrano; jedinice prolaze kroz tudju teritoriju u miru), savez (bez roka, +2/potez, raskid uz
  najavu od 2 poteza), trgovinski (8..40, 5% popusta pri prodaji naoruzanja izmedju drzava, +1/potez). Ponuda vazi
  2 poteza. Objava rata drzavi sa kojom postoji pakt ili savez krsi sporazum; prolaz i trgovina se ponistavaju.
- **Ultimatum:** zahtjev (granicne celije 1..40, grad koji nije prijestonica, novac, izlazak iz saveza) uz rok 1..2
  poteza. Prihvatanje izvrsava zahtjev odmah; odbijanje ili istek daje povod za rat (vidi se u pregledu i hronici).
- **Poziv saveznika:** kada se objavi rat drzavi koja ima saveznike, svaki saveznik dobija poziv sa rokom od 1
  poteza. Prihvatanje ga uvodi u rat na strani napadnutog; odbijanje ili istek: odnos -40, reputacija -15.
- **Ekrani:** stranica "Odnosi i sporazumi" (`/simulations/:id/diplomacy`): matrica odnosa, sporazumi, ponude,
  povodi za rat, dogadjaji, forme za ponudu i ultimatum. Kartica "Odnosi" na stranici drzave: stanje i sta ceka
  odgovor, lista svih drzava sa detaljem, ambasade i istorija (REQ-SW-680).
- **Ko odlucuje:** ponude salje i odgovara GM. U multiplayer simulacijama sve POST rute diplomatije su odbijene
  (samo pregled); automatski dogadjaji i diplomatski korak poteza rade normalno. Ministar spoljnih poslova
  preuzima ovo kada se uvede u vladu.
- **Potez:** posle kretanja i teritorijalnih poraza: pocetni odnosi susjeda, istek sporazuma i najavljenih
  raskida, istek ponuda (ultimatum = odbijen, poziv = odbijen), opadanje odnosa, bonusi sporazuma, kazna okupacije.
- **API:** `GET /api/simulations/:id/diplomacy`, `GET .../diplomacy/states/:stateId`,
  `POST .../diplomacy/offers` (`{ kind, senderStateId, receiverStateId, terms }`, kind = `non_aggression`,
  `passage`, `alliance`, `trade`, `ultimatum`), `POST .../diplomacy/offers/:offerId/accept|reject|withdraw`,
  `POST .../diplomacy/treaties/:treatyId/cancel` (najava raskida saveza).
- **Hronika:** potpisani i raskinuti sporazumi, ultimatumi (poslat, prihvacen, odbijen), pozivi saveznika i krsenja
  sporazuma ulaze u kategoriju politike.

## Budzeti vojski i plate (REQ-045, REQ-SW-381..388)
- **Model:** kasa Vojska drzave ostaje ukupan vojni novac i dijeli se na budzete vojski i nerasporedjeni dio
  ministarstva odbrane (nerasporedjeno = kasa Vojska - zbir budzeta vojski). Budzet vojske moze otici u minus.
  UN vojske nemaju budzete i trose iz UN trezora.
- **Priliv:** svaka vojska ima procenat priliva (cijeli broj 0-100, zbir najvise 100); dio priliva koji stigne u
  kasu Vojska odmah se dijeli vojskama, a ostatak ostaje nerasporedjen. Nova vojska dobija 0%.
- **Placanje:** iz budzeta vojske idu plate njenih vojnika (2 EUR aktivan, 20% rezervni sastav), odrzavanje
  njenog naoruzanja, rate i uplate ugovora te vojske, kupovina naoruzanja u tu vojsku i modernizacija. Plate i
  odrzavanje se placaju i u minus; rata ceka ako budzet vojske ne pokriva ratu. Vazduhoplovne baze i ugovori bez
  vojske placaju se iz nerasporedjenog dijela. Prenos iz kase Vojska u drugu kasu smije uzeti samo pozitivan
  nerasporedjeni dio.
- **Kupovina posle obaveza:** kupovina od druge drzave, modernizacija, uplata pri potpisu (i avans tendera) i
  ranija uplata rata odbijaju se ako budzet vojske ne pokriva iznos plus obaveze vojske sledeceg obracuna
  (plate, odrzavanje, rate do sledeceg poteza).
- **Testovi (REQ-SW-596):** `warBattleTestHarness.createArmyWithUnit` odmah puni `simulation_army_budget_pots`
  (i udio 100%), jer direktan INSERT vojske inace ostavlja 0 EUR i lomi nabavku/modernizaciju/prodaju u testovima.
  UI moduli `battleForceSelectionUi` / `battleWizardUi` / `battleMapPlacementUi` ostaju u frontendu zbog wizard
  politika i backend UI-testova.
- **Modularnost (REQ-SW-597):** fajlovi preko 200 linija (UN politika predloga, nezavisnost, simulation rute,
  obrazovni planer, battle repository, database) podijeljeni su u manje module; javni importi ostaju isti.
  Test `modularityLimits.test.js` cuva limitu.
- **Brisanje i prelaz:** brisanje vojske brise njen budzet i procenat (novac ostaje nerasporedjen). Pri prvom
  pokretanju servera sa novim tabelama postojece vojske drzava dobijaju jednake procente, a postojeci novac
  kase Vojska ostaje nerasporedjen; GM ga rasporedjuje prenosom.
- **Ekrani:** stranica drzave, kartica Vojska, sekcija "Budzeti vojski": sazetak (kasa Vojska, nerasporedjeno,
  obaveze, vojske u minusu), kartica po vojsci (stanje, pokrivenost u potezima, plate/odrzavanje/rate po potezu,
  raspolozivo za kupovinu, potroseno proslog poteza, klizac procenta), traka raspodjele, "Jednako svima", cuvanje
  procenata i prenos. Karta Vojska u Ekonomija -> Budzeti ima vezu "Budzeti vojski". Komandna traka vojske prikazuje "Budzet vojske"; forme kupovine i modernizacije prikazuju budzet
  vojske posle obaveza.
- **Ko odlucuje:** GM (u multiplayeru vlasnik drzave); kasnije ministar odbrane (paket H).

## General - AI upravljanje vojskom (REQ-046, REQ-SW-389..402)
- **Gdje:** stranica vojske, kartica **General** (`?view=general`). Svaka vojska (osim UN) ima generala; to je
  mandat sa funkcijom `general:<armyId>` i 8 opcija sa prekidacem i parametrima: kretanje i borba, popuna iz
  Rezerve, kupovina, reorganizacija, regrutacija, modernizacija, rezervni sastav i povlacenje naoruzanja.
- **Ciljevi po prioritetu:** odbrana cijele drzave (podrazumijevano, 20% snaga u rezervi), odbrana granice ili
  zone (grad + poluprecnik), napad na drzavu (do zadatog % njene teritorije), zauzimanje gradova, pomoc savezniku
  (najvise zadati % snaga), strateska rezerva i oslobadjanje okupiranog. Strelicama se mijenja prioritet.
- **Sektori:** iz ciljeva general racuna sektore fronta (celije uz neprijatelja ili metu, grupisane na 50 km) i
  snagu protivnika u 100 km; slobodne jedinice salje na sektore po prioritetu, pojacava bitke, salje avijaciju,
  povlaci jedinice pred slomom i drzi rezervu kod baze.
- **Kretanje bez dezorijentacije (Issue #396, REQ-SW-900..904):** napad bez zajednicke granice ide samo na grad
  mete do 120 km od svoje teritorije (nema dubokog prodora preko cijele federacije); ministar odbrane napada samo
  dosezne neprijatelje, najvise 2 fronta po vojsci, a odnos snaga prema clanici KF racuna i vojsku KF. Odlozen
  napad na grad u tudjoj teritoriji ne vuce jedinice; drzava u ratu bez fronta drzi mirnodopske garnizone, a
  jedinica bez zadatka staje (ili se vraca u svoj grad) umjesto da ide po starom nalogu. Ustanici napadaju do 150 km.
- **Kada radi:** posle obracuna poteza (posle sjednice kompanija); naredjenja izvrsava sledeci potez. Dira samo
  jedinice bez naredjenja ili sa svojim naredjenjem; rucna i prinudna naredjenja nikad. Trosi iz budzeta vojske
  posle obaveza; kupljeno naoruzanje stize u Rezervu. Svaka opcija pise izvjestaj (radnje, preskoceno, potroseno).
- **Ekran:** opcije sa "sta bih uradio sledeceg poteza", prosli potez i parametri; ciljevi (dodaj, izmijeni,
  obrisi, prioritet); sektori; zahtjev za budzet po potezu (obavezno: plate, odrzavanje, rate; popuna: manjak
  formacijske tablice; rast: snaga za ciljeve napada). Zahtjev se samo prikazuje (ministar odbrane - paket H).
- **Mapa:** putanja naredjenja generala je narandzasta, gusce isprekidana i sa oznakom "AI"; NATO oznaka
  jedinice dobija AI stanje, a panel jedinice "Naredjenje generala (AI)".
- **API:** `GET /api/simulations/:id/armies/:armyId/general`, `POST .../general/goals` `{kind, params}`,
  `POST .../general/goals/:goalId` `{params}`, `POST .../general/goals/:goalId/move` `{direction: up|down}`,
  `DELETE .../general/goals/:goalId`; opcije: `POST .../states/:stateId/government/mandates/general:<armyId>/options/:optionKey`
  `{enabled, params}`.

## Ministar odbrane (REQ-047, REQ-SW-403..409, REQ-SW-475)

Ministar odbrane je AI funkcija drzave (post `defense` u mandatnom okviru). GM je ukljucuje u panelu **Ministarstvo odbrane → Upravljanje**, opciju po opciju. Svaka opcija ima prekidac, dugme **Podesi** sa parametrima, pregled onoga sto bi ministar uradio u sledecem potezu i liniju poslednjeg izvjestaja. API je postojeca mandatna ruta (`GET/POST /api/simulations/:id/states/:stateId/mandates/defense...`), a odgovor sada nosi i `preview` po opciji.

Ministar radi posle COMMIT-a poteza, posle sjednice kompanija i prije generala. Opcije se izvrsavaju ovim redom:

- **`defense.createArmy`**: ako drzava nema vojsku ili ima front koji nijedna vojska ne pokriva, pravi novu vojsku (najvise `maxArmies`). Ime je `Vojska <drzava>`, a ako je to ime zauzeto, `<N>. vojska <drzava>`. Nova vojska dobija bazni grad i 0 jedinica.
- **`defense.generals`**: podrazumijevano ukljucuje generale na novim i netaknutim vojskama (`enableGenerals=true`); `defense.createArmy` odmah pali svih 8 opcija generala na novo napravljenoj vojsci (REQ-SW-637). Ciljeve vojski postavlja iz ratova (samo gdje GM nije dirao generala): svakog neprijatelja dobija vojska cija je baza najbliza neprijateljevom gradu. Branilac dobija `defend_border`, a agresor `attack_state` (do `maxTerritoryPercent`). Uz `counterAttack` i branilac napada kada zbir vojnih poena svojih drzava dostigne `counterAttackPercent` % poena svih neprijatelja; zapoceti kontranapad traje dok je drzava bar jednako jaka. Kada premijer sprema rat (`prepareForWar`), vojska najbliza meti dobija cilj `prepare_attack`: general okuplja slobodne jedinice na granici, ali ne napada dok meta nije neprijatelj. Ako ima okupiranih gradova, `liberate` dobija vojska najbliza okupiranom gradu i ide **ispred** `attack_state` (prvo oslobadjanje zvanicne teritorije, pa osvajanje; REQ-SW-550); na kraju svaka vojska dobija `defend_state`. Ciljevi koje postavi ministar imaju `set_by = minister`, a na kartici General prikazana je oznaka „ministar odbrane”. Cim GM doda, izmijeni, pomjeri ili obrise cilj, ciljevi te vojske prelaze na GM-a i ministar ih vise ne dira.
- **`defense.airBases`**: gradi vazduhoplovne baze (najvise `maxPerTurn` po potezu) na sopstvenoj celiji koja nije grad, najmanje 30 km od celija prijetnje, i to tamo gdje pokrivaju najvise nepokrivenih granicnih celija (najmanje `minUncoveredCells`). Sa `onlyAtWar` (labela: samo granica prema prijetnji) u ratu gradi prema neprijatelju; u miru prema najgorem susjedu (odnos ≤ -20 ili meta rata kojeg premijer sprema).
- **`defense.armyBudgets`**: dijeli vojnu kasu na vojske prema zahtjevima generala. Radi svakih `cycleTurns` poteza, a odmah (rebalans) kada se promijene ratovi ili vojske ili kada neka vojska ne pokriva obaveze. Redosljed raspodjele: obavezno, zatim popuna vojski u ratu, zatim popuna ostalih, pa rast po tezini (rat ×`warWeight`, napadni cilj ×`attackWeight`). Nerasporedjeni dio je najmanje `unassignedPercent` %, a veci dok se gradi baza. Sa `transferSurplus` visak iz nerasporedjenog dijela odmah se prenosi vojskama. Novac se nikad ne uzima vojskama.
- **`defense.reform`** (reforma vojske, REQ-SW-1532..1534; radi prije raspodjele budzeta, samo u miru):
  - **Rasformira** najslabije jedinice u dva slucaja: kad drzava ni za godinu dana ne moze popuniti sve jedinice, ili kad je vojska veca od snage koju je odobrio premijer. Slabost je odnos sadasnje snage jedinice i pune jedinice istog roda sa danasnjim naoruzanjem. Naoruzanje ide u Rezervu i popunjava ostale jedinice, a ljudi se vracaju kucama. Bez viska snage nestaje samo jedinica cije naoruzanje ostale mogu primiti. Posljednja jedinica roda i jedinice pod naredjenjem igraca se ne diraju, a ne ide se ni ispod osnovne odbrane teritorije.
  - **Snagu** odobrava premijer uz budzet: poredi sta vojska kosta (odrzavanje i plate) sa opasnoscu koju smanjuje i ciljem prema suparniku. Sto bi se vojska duze obnavljala, to dalje gleda unaprijed i racuna sa vise neizvjesnosti u odnosima.
  - **Cekanje:** dok se postojece jedinice ne popune, ili dok premijer ne odobri novac za jacu vojsku, generali ne prave nove jedinice i ne kupuju za njih (najvise godinu dana poslije posljednjeg poteza reforme). Rat to odmah prekida.
  - **Prodaje zastarjelo** iz Rezerve, ono sto jedinicama ne treba i vrijedi manje od `obsoletePercent` % poena najbolje ponude. Kupac je AI drzava sa kojom odnos nije los, kojoj ta kategorija nedostaje, koja ima novca i kojoj je po poenu jeftinije od nove ponude. Novac samo prelazi iz njene vojne kase. Bez kupca oruzje ostaje, a general ga otpisuje po svom pragu.
  - **Organizacija po dobu** (`periodOrganization`): do 1950. najvise pjesadije i artiljerije i vise rezervista, oko 1990. zdruzeni rodovi, od 2010. manje i spremnije jedinice sa vise mehanizacije, avijacije i helikoptera. Izmedju tih godina prelaz je postepen i vazi samo za nove jedinice.
  - AI drzave je imaju ukljucenu, i u postojecim partijama. Kod igraca je iskljucena dok je sam ne ukljuci.

Izvjestaj ministra (radnje i preskoceno) cuva se kao i ostali mandatni izvjestaji. Kada funkcija nema nosioca, ministar radi kao v.d.

Kada premijer u istom potezu primijeni novi budzet vlade, `defense.armyBudgets` odmah radi rebalans („rebalans: novi budzet vlade”).

## Premijer, godisnji budzet, rat i mir iz vlade (REQ-048, REQ-049, REQ-SW-410..423, REQ-SW-472..474)

Premijer je AI funkcija drzave (post `premier`). GM ga ukljucuje u panelu **Vlada → Premijer → Upravljanje**, opciju po opciju, kao i ministra odbrane: prekidac, **Podesi**, pregled sledeceg poteza i poslednji izvjestaj. Kada funkcija nema nosioca, premijer radi kao v.d.
AI igra (REQ-SW-545..548, REQ-SW-559..563): u patu sa prednoscu nudi *zadrzi okupirano* i trazi reparacije od gubitnika; iscrpljenost iza ustupa keep_occupied da se AI-AI pat zavrsi; napetost broji saveznike i kaznjava vec aktivne ratove; militaristicki profil ne gasi industriju; general prvo brani, odlaze neostvariv napad ali drzi liniju, siri snagu po celijama fronta (ne gomila u jedan seed), u miru tezi granicnim gradovima, ne hrani beznadezne bitke; legacy naredjenja bez issuedBy smije prepisati, igraceva ostaju; oslabljene jedinice dopunjava ljudima do formacije pa odmah refill iz Rezerve; mir ne zamrzava pobjedu zbog minusa u kasi Vojska niti zbog starog gubitka dok se teritorija vraca. UN vojska trosi trezor na kupovinu/regrutaciju. Ministar odbrane: kontranapad po neprijatelju, raspodjela frontova, createArmy, balance. Bez automatskog paljenja AI premijera/ministara pri potezu (REQ-SW-566); Full AI samo seed ili rucni prekidaci.

Premijer radi posle COMMIT-a poteza u dvije faze. Prva faza je prije ministra odbrane:

- **`premier.appoint`**: popunjava prazna ministarstva najboljim inzenjerom drzave (ocjena = snaga doprinosa na funkciji). Kada nema lokalnih slobodnih kandidata, uzima inzenjere iz iste konfederacije (prednost titularne nacionalnosti) i seli im `work_state` u tu drzavu. Ministra mijenja samo kada je kandidat bar `minGainPercent` % bolji, a ministar je na funkciji bar `minTurnsInPost` poteza. Premijera bira GM / `interior.successor`.
- **`premier.strategy`**: profil drzave (Uravnotezen, Militaristicki, Ekonomski, Razvojni) prelazi u Militaristicki kada je drzava u ratu ili joj je grad okupiran. Na profil koji je izabrao GM vraca se posle `calmTurns` mirnih poteza, ako nijedan susjed nema odnos ispod `relationFloor`.
- **`premier.budget`**: svakih `cycleTurns` poteza (i vanredno uz `rebalanceOnEvents`: promjena neprijatelja, gubitak glavnog grada, UN mjere, krediti/reparacije/danak, novi premijer, kasa koja ne pokriva obaveze, nagla promjena opasnosti od susjeda) skuplja ponude ministara i postavlja procente priliva (REQ-SW-1521..1530).
  - Svaki ministar nudi projekte: koliko kostaju i koliko vrijede drzavi u EUR. Industrija racuna novi prihod, infrastruktura nove stanovnike, obrazovanje nove inzenjere, odbrana manju vjerovatnocu izgubljenog rata i cilj da stigne (ili pretekne) neprijateljskog susjeda, a spoljni poslovi pomoc susjedu sa kojim bolji odnos najvise smanjuje opasnost.
  - Obavezno se pokriva prvo, pa prvi univerzitet. Svaki sledeci dio novca ide ponudi koja po EUR vrijedi najvise, dok novac u rezervi ne vrijedi vise. Nijedna kasa nema propisan najmanji ni najveci udio, a profil samo pomjera vrijednost.
  - Rezerva je u kasi Spoljne obaveze, UN i krediti. Prvi EUR rezerve vrijedi najvise, a velika rezerva skoro nista, pa se novac ne gomila. Dobra ulaganja bez novca traze kredit od drugih drzava.
  - Vlada pamti sta je koji ministar obecao i ostvario: ko ne ispuni obecano, sledeci put dobija manje. Izvjestaj kaze sta je trazeno, odobreno i odbijeno, i zasto.
  - Postojece partije prelaze na ova pravila od sledeceg budzeta. Drzava bez ukljucenog premijerovog budzeta radi kao ranije.
- **`premier.tuneMinisters`**: kod ministara kojima je GM dozvolio („Premijer smije mijenjati”) podesava stil/parametre **vec ukljucenih** opcija prema profilu; ne pali nove AI opcije (REQ-SW-566).

Druga faza je posle generala:

- **`premier.war`**: racuna ratnu napetost prema svakoj mogucoj meti, odnosno susjedu drzave ili njenog saveznika koji nije u ratu sa njom (clanice iste konfederacije nisu mete dok traje clanstvo). Napetost se racuna iz odnosa, povoda, nadmoci, profila, pakta, UN mjera i stanja kase Vojska.
  - Nadmoc je manja od dva odnosa: snaga uz granicu i vojni poeni prema meti zajedno sa njenim konfederacijskim blokom i saveznicima. Slabija drzava gubi do 30 napetosti (puna kazna vec na pola snage), pa AI rijetko napada jacega (ukljucujuci saveznu vojsku KF kada meta nema svoju).
  - Iznad praga `minTension` odlucuje o ratu sa sansom ((T − prag)/(100 − prag))² × `chancePercent` %. Bacanje je ponovljivo po potezu i paru drzava.
  - Uz `prepareTurns` > 0 odluka prvo pravi **rat u pripremi**: ministar odbrane salje vojsku na granicu mete, a predlog objave dolazi posle `prepareTurns` poteza. Priprema se otkazuje kada meta vise nije moguca ili napetost padne.
  - Predlog je odluka na traci **Odluke koje cekaju potvrdu**. Potvrda odmah pravi rat (drzava je strana A).
  - Uz `joinWars` drzava ulazi u tudji rat samo kada strana prijatelja zajedno sa njom ima bar `joinStrengthPercent` % vojnih poena druge strane.
- **`premier.peace`**: kada drzava gubi teritoriju `losingTurns` poteza zaredom, izgubi vise od `lostTerritoryPercent` % od pocetka rata ili je kasa Vojska u minusu, nudi prekid vatre „status quo” na `ceasefireTurns` poteza (× 3 mjeseca). Ponuda ide protivniku koji drzi najvise njene teritorije.
  - **Pobjednik** (`offerVictoryPeace`): kada protivnik gubi rat, a drzava drzi njegove celije, nudi mir „zadrzi okupirano” uz `victoryReparationsPercent` % reparacija.
  - **Pat i iscrpljenost**: kada se teritorija `stalemateTurns` poteza ne mijenja (vise od 1%) ili rat traje `exhaustionTurns` poteza, nudi prekid vatre. Posle ponude pata ili pobjede drzava u tom ratu 3 poteza ne nudi ponovo. Vrijednost 0 iskljucuje pravilo.
  - Ponuda je odluka drzave protivnika. Ako protivnik ima `premier.peace` sa `answerOffers`, njegov premijer odgovara u istom potezu: prihvata ako ne dobija teritoriju ili i sam gubi — osim kada drzi prednost na terenu (`weHold > theyHold`), tada odbija slab prekid vatre i ceka bolje uslove (REQ-SW-547). Inace odgovara GM, a u multiplayeru vlasnik drzave. Za jedan rat i par drzava u potezu se prihvata najvise jedna ponuda, a pobjednik odbija ponudu drzave kojoj je sam ponudio mir.
  - Rat sa vazecim prekidom vatre ne daje neprijatelje za kretanje, generale i ministra odbrane.

Stranica **Ekonomija → Budzeti** prikazuje kase, procente priliva i prenos; blok **Budzet vlade** (profil / ciklus premijera) je uklonjen sa te stranice (REQ-SW-417). Profil i godisnji budzet ostaju na mandatu premijera. Rucna izmjena procenata dok je `premier.budget` ukljucen i dalje zakljucava budzet do sledeceg redovnog ciklusa.

API (pod `/api/simulations/:id/states/:stateId/government`):

- `GET budget-cycle`
- `POST strategy-profile {profile}`
- `POST budget-override {active}`

Odluke se potvrdjuju postojecim rutama `pending-decisions/:id/confirm|reject`.

AI faze premijera, ministra odbrane, ostalih ministara i generala dijele kes faze (REQ-SW-476, REQ-SW-562): mapa, susjedstvo, gradovi, jedinice, stekovi i vojni poeni citaju se jednom po fazi (kes se brise posle mutacije), a ratovi, sporazumi, kase i odluke uvijek svjeze. SQLite radi u WAL rezimu. Za mjerenje trajanja faza poteza: `ARMISKOP_TURN_TIMING=1` u okruzenju backend-a. Tokom obracuna poteza ista SELECT naredba ne ponavlja se prema bazi dok se ne upise u neku od tabela koje cita (REQ-SW-742, REQ-SW-791), a izvedeni podaci ucitani kroz `cachedTurnLoad` su zajednicki i samo za citanje (REQ-SW-792); skripte popravki nad bazom pokreci dok potez ne traje; `ARMISKOP_SQLITE_VERBOSE=1` ukljucuje sqlite3 stack trace za otklanjanje gresaka.

## Imena inzenjera i vlade (REQ-048, REQ-SW-557)

Inzenjeri (ukljucujuci premijere i ministre) dobijaju ime i prezime iz baze `ENGINEER_FIRST_NAMES` / `ENGINEER_LAST_NAMES`. Forsiranje imena "Niki" za lidera vlade (stari REQ-SW-457) je uklonjeno.

## Glavni grad konfederacije (REQ-011, REQ-SW-459)

Konfederacija ima svoj jedan glavni grad (npr. SFRJ: Beograd), odvojen od glavnih gradova republika. Na stranici konfederacije zvjezdicom ★ je oznacen samo glavni grad konfederacije, a glavni gradovi republika praznom zvjezdicom ☆. Glavni grad se mijenja bez troska na kartici **Upravljanje** stranice konfederacije; ako postane okupiran, automatski se bira najveci neokupirani glavni grad republike.

## AI vlada gradi fabrike i univerzitete (REQ-048, REQ-SW-462)

Drzava koju vodi AI premijer razvija se i od nule:

- Ministar industrije (stilovi Uravnotezen i Zaposljavac) gradi novu fabriku u gradovima sa visokom nezaposlenoscu, najvise jednu po gradu u potezu, prvo u gradovima bez fabrike.
- Ministar obrazovanja (stilovi Uravnotezen i Razvoj) gradi prvi univerzitet u najvecem gradu; iz njega stizu inzenjeri za ministre i premijera.
- Dok drzava nema univerzitet, kasa Obrazovanje cuva namjensku rezervu i ima prednost u prilivu posle obaveza, i u ratu
  (REQ-SW-758). Kartica Budzeti pokazuje koliko je rezervisano, koliko fali i zasto uplata eventualno izostaje.
- Premijer prvo podesava mandate ministara, pa pravi budzet, i ponovo primjenjuje stil kada stil dobije nove ciljeve (postojece AI drzave ih dobijaju same u sledecem potezu).
- Nova ili rasformirana vojska pokrece vanredni budzetski ciklus.
- AI vlada ne gomila novac: ministar u potezu smije potrositi 75-80% kase (Uravnotezen) ili 90-95% (aktivni stilovi), gradi novu fabriku kada dizanje nivoa ne prolazi ogranicenje po fabrici (podrazumijevano 150.000), a obrazovanje gradi univerzitete u vise gradova odjednom.

## Mirnodopska snaga AI vojske (REQ-046, REQ-SW-463)

General AI vojske i u miru gradi vojsku koliko drzava moze, da prati druge drzave:

- Cilj je veci od osnovne odbrane (jedna jedinica na 400 celija) i prosjecne snage drugih drzava po celiji; najvise 3 nove jedinice po vojsci u potezu.
- Kupovina za to nabavlja puske (market ili tender), a regrutacija od njih pravi nove jedinice ili javlja koliko pusaka ceka.
- Zahtjev budzeta vojske cijeni kategoriju bez ponude referentnom cijenom, a koliko novca vojska dobija odlucuje premijer po vrijednosti ponude ministra odbrane (REQ-SW-1524).
- Drzava bez vojske dobija je preko ministra odbrane (`defense.createArmy`) cim su mandati ukljuceni.

## Raspored kupljenog naoruzanja po slobodnom mjestu (REQ-013, REQ-SW-480)

Kada se potpisani ugovor rasporedjuje u holding, podrazumijevana raspodjela je "Po slobodnom mjestu": naoruzanje ide samo u jedinice koje po formacijskoj tablici imaju mjesta za tu kategoriju (tenkovi ne idu u pjesadiju), a visak ide u Rezervu. Dok se raspodjela rucno ne mijenja, tacan raspored racuna se pri isporuci. Kod jedinice bez dovoljno mjesta raspored upozorava koliko ide u Rezervu.

## Konfederacija u filterima lista (REQ-011, REQ-SW-479)

Stranica grada clanice uz "Grad drzave" prikazuje i link ka konfederaciji (REQ-SW-481). Na listama Univerziteti, Fabrike, Gradovi i Inzenjeri filter po drzavi nudi i konfederaciju (npr. "SFR Jugoslavija (konfederacija)"); njen izbor prikazuje stavke svih republika clanica. Arhiva hronike moze da se filtrira i po konfederaciji.

## Manjak ispod holdinga i "Modernizuj iz Rezerve" (REQ-037, REQ-SW-477, REQ-SW-478)

Izabrani holding bilo kog nivoa (i vid vojske) na stranici vojske prikazuje po tipu naoruzanja koliko fali jedinicama ispod njega, koliko jedinica ima manjak, koliko pokriva Rezerva i koliko treba nabaviti. Dugme **Modernizuj iz Rezerve** (jedinica ili holding) mijenja najslabije komade u jedinicama za jace komade iste kategorije iz Rezerve, komad za komad, po poenu po komadu (napad, odbrana, izdrzljivost); zamijenjeni idu u Rezervu, a broj komada u jedinici ostaje isti. To nije nadogradnja (modernizacija) naoruzanja, nego preraspodjela; prebaceni komadi prolaze uobicajeni prelaz Rezerva/aktivni sastav.

## Vidovi vojske: KoV, RV i PVO, RM (REQ-038, REQ-046, REQ-SW-470, REQ-SW-471)

Holding grupa na vrhu vojske moze biti vid vojske (polje "Vid vojske" u modalu grupe). Vid se ne prikazuje na mapi, ne ulazi u nazive ni nivoe formacija (brigada u KoV ostaje "1. pjesadijska brigada") i ne trosi jedan od 4 nivoa. Postojece grupe na vrhu nazvane KOV, RV i PVO ili RM automatski postaju vidovi. AI general svaki potez pravi KoV i RV i PVO ako ih vojska nema i premjesta grupe sa vrha vojske u njihov vid (avijacija, helikopteri i PVO u RV i PVO, ostalo u KoV).

## Mirnodopski raspored jedinica generala (REQ-046, REQ-SW-469, REQ-SW-530, REQ-SW-531, REQ-SW-811, REQ-SW-812, REQ-SW-865, REQ-SW-866, REQ-SW-1290)

Kada nema rata, AI general (Kretanje i borba) daje svakoj slobodnoj aktivnoj i rezervnoj kopnenoj jedinici (bataljonu) njen garnizon. Prvi garnizon je bazni grad vojske (prijestonica), zatim gradovi najudaljeniji od vec pokrivenih, pa visak po opterecenju, a granicu pojacava uz odnos od -60 ili losiji, ili prema meti pripreme napada. Pregled i izvjestaj poteza pokazuju pokrivene gradove, zadrzane i nove garnizone i razlog pojacanja. Avijacija i helikopteri u miru idu rebase-om po gradovima i vazduhoplovnim bazama; u ratu van dometa sektora premjestaju se ka frontu sa najmanje vazduhoplovnog pokrica (REQ-SW-535). Formacije su teritorijalne. Drzava je u miru podijeljena na **vojne okruge** (otprilike jedan na 3 kopnene jedinice; sjediste prvog je prijestonica). Svaki okrug dobija jednak dio jedinica rasporedjenih po svojim gradovima, a brigada nastaje od jedinica istog okruga i ostaje u njemu (REQ-SW-812, Issue #236/#242). Unutar okruga brigade dijele celije na **povezane teritorijalne sektore**; bataljoni brigade garnizoniraju gradove samo u njenom sektoru, pa zona brigade, divizije i armije nije rascjepkana (REQ-SW-1290, Issue #690). Pregled poteza navodi broj povezanih sektora brigada. U ratu jedinice na frontu ostaju na borbenim zadacima, a slobodne jedinice van fronta dobijaju isti teritorijalni garnizon pozadine. RV i PVO se rasporedjuje nezavisno od KoV i pokriva cijelu zemlju: bataljoni PVO ne ulaze u okruge, prvi je u prijestonici, a svaki sledeci u gradu najdaljem od vec pokrivenih; formacije RV i PVO nisu vezane za okrug ni razmak (REQ-SW-817, #260). Drzava nastoji da su joj jedinice uvijek grupisane: ostatak okruga cini manju brigadu (npr. pjesadija i artiljerija), a jedinica bez ikakvog partnera ide u najblizu brigadu (Issue #246). Divizija ili armija ne nastaje ako bi bila razbacana preko dvostrukog radijusa. Divizija (300 km) i armija (600 km) nastaju od susjednih formacija. Nova jedinica se grupise tek kad dobije garnizon, a divizija ili armija ciji su garnizoni razmaknuti vise od dvostrukog radijusa se rasformira. Pregled poteza navodi okruge, sjedista i broj jedinica po okrugu. Nove jedinice regrutacije odmah ulaze u KoV ili RV i PVO; orfan jedinice sa vrha se u reorganizaciji premjestaju u vid. U miru nema udjela snage zarobljenog u baznom gradu. Ponasanje se iskljucuje parametrom "U miru rasporedi jedinice po gradovima".

**Vojska konfederacije i stanje u republikama (REQ-SW-865, REQ-SW-866, Issue #339).** KF u miru drzi vise jedinica u republikama sa visokom zeljom za nezavisnoscu i losim odnosom prema KF, a manje u lojalnim. Napetost republike je 0.65 x zelja (30% -> 0, 80% -> 1) + 0.35 x odnos (+10 -> 0, -60 -> 1); faktor gradova je 1 + 0.9 x napetost (najvise 1.9), a lojalna republika (bez napetosti, powerBias bar 15) ima 0.7. Okrug dobija udio jedinica srazmjeran faktoru, ali najmanje 2 jedinice, a grad uz neprijateljsku granicu ne pada ispod tezine 1. Izvjestaj generala ima belesku "Unutrasnja sigurnost KF". U ratu KF iz rezerve drzi po jednu jedinicu u sredisnjem gradu do 3 republike sa napetoscu bar 0.5 koje nisu strana u ratu (najvise pola rezerve). **Vojna snaga republike (REQ-SW-893, Issue #375):** dio napetosti od zelje mnozi se mnoziocem snage: 0.4 za republiku bez vojske, pa logaritamski raste (3% snage KF ~0.82, vise nego duplo; 10% ~1.13; pola snage KF i vise 1.6); republika bez zelje (do 30%) ne postaje prijetnja samo zbog snage, a faktor je najvise 2.25. Beleska navodi snagu vojske republike u procentima vojske KF.

**Teritorijalni rebalans okruga (REQ-SW-898, Issue #388).** Brigada se u miru ne razbija, ali ne smije trajno prepuniti svoj okrug. U periodu reorganizacije (prvih 6 mjeseci parne godine) ili pri teskom disbalansu (nekom okrugu fale bar 2 jedinice, a drugi ima bar dvostruki udio) cijela brigada iz punog okruga prelazi u okrug sa najvecim manjkom (najvise 2 brigade po potezu). Kada je neki okrug prazan, reorganizacija iz brigada sa 3+ bataljona u prepunim okruzima odvaja par manevarskih bataljona; raspored ih salje zajedno u okrug sa manjkom, a sljedeca reorganizacija od njih pravi novu brigadu. Izvjestaj generala navodi "Teritorijalni rebalans" i "Teritorijalna reorganizacija".

## Konfederacija u vojnim vijestima hronike (REQ-007, REQ-SW-468)

Hronika racuna konfederaciju (npr. SFRJ) kao jednu vojnu silu: njena zajednicka vojska plus vojske republika. Vijesti o najjacoj vojsci, rekordima i rastu vojske zato vide i JNA, a republike se ne broje dvaput. Ekonomske vijesti ostaju po republikama.

## Brza izmjena ljudstva jedinice (REQ-046, REQ-SW-467)

Na stranici Raspored (i Naoruzanje) formacijska tablica izabrane jedinice ima red "Ljudstvo": upis broja ljudi (50-1.500), -50/+50, precice "Formacija" i "Po puskama" i Sacuvaj, bez otvaranja modala.
Jedinica ne smije imati podgrupe (REQ-SW-541): ako se u stablu nadje takav cvor, pri otvaranju rasporeda
automatski postaje holding, a direktni ljudi/naoruzanje prelaze u novu jedinicu ispod njega; LJUDI na
formaciji je zbir svih podjedinica.

## AI glasa i predlaze u UN (REQ-051, REQ-SW-466, REQ-SW-519, REQ-SW-565)

Ministar spoljnih poslova (UN politika) glasa o svakoj rezoluciji po sadrzaju: protiv mjera koje pogadjaju nas ili saveznike, za mjere protiv drzave sa kojom smo u ratu, po odnosu sa predlagacem (za od 20, protiv do -20), a u neutralnom odnosu za malu globalnu UN taksu (do 1%). Prazna rezolucija sa niskim interesom ide uzdrzan, ne automatski za. U ratu podrzava mirovnu misiju. Predlaze odbrambeni mandat UN vojske na nasoj strani (napadacki tip po snazi samo uz tesku povredu protivnika; maticna drzava u ratu za nezavisnost ga ne trazi, REQ-SW-782), glasa protiv mandata koji krsi ta pravila, sankcije/embargo, ukidanje i mirovnu misiju; u ratu `autoProposeInConflict` radi i kad su pojedine zastavice iskljucene. Clanstvo odbija neprijatelja. Sporazumi preferiraju susjede i zajednicke neprijatelje.

## Manjak naoruzanja u jedinicama (REQ-046, REQ-SW-465)

Pregled stranice vojske prikazuje po tipu naoruzanja koliko fali jedinicama (po formacijskim tablicama), koliko pokriva Rezerva, koliko stize iz ugovora i koliko jos treba nabaviti; klik otvara naoruzanje te kategorije.

## Poeni vojske samo iz jedinica (REQ-018, REQ-SW-464)

Poeni vojske i drzave (stranica drzave, statistika, hronika, UN) racunaju samo naoruzanje u jedinicama; Rezerva bez ljudstva ne donosi poene (tezina `RESERVE_POINTS_WEIGHT` u `shared/weapons/weaponPoints.js`, npr. `1 / 3` za trecinu).

## Ulaganja konfederacije u republike (REQ-011, REQ-SW-461)

Konfederacija gradove svojih clanica vidi kao svoje i ulaze u njih iz svojih kasa:

- **Grad otvoren sa stranice konfederacije** (Pregled, Gradovi) prikazuje kase i popuste vlade konfederacije. Infrastruktura, gradnja i ulaganje u fabrike i univerzitete tada se placaju iz kasa konfederacije. Isti grad otvoren sa stranice republike placa republika.
- **Grupna ulaganja** na kartici **Upravljanje** konfederacije (infrastruktura svih gradova, sve fabrike) obuhvataju gradove svih clanica.
- **Raspodjela teritorije** (REQ-SW-544): predaja federalnih celija republici ili oduzimanje republici u federalnu kontrolu, cetkom na mapi, bez mirovnog sporazuma.
- **Ministri konfederacije** (industrija, infrastruktura, obrazovanje) sa ukljucenim mandatom ulazu svaki potez u gradove svih clanica. Odrzavanje univerziteta i dalje placaju republike.
- U multiplayeru grad clanice moze otvoriti i igrac konfederacije; ulaganje koje placa konfederacija pokrece samo on.
- **Univerziteti grada clanice** (REQ-SW-1322, Issue #788): igrac konfederacije u gradu otvorenom kao grad KF gradi, ulaze, preimenuje i usmjerava univerzitete; usmjerenje autonomnih univerziteta republike ne mijenja.

## Ministar finansija, unutrasnjih i spoljnih poslova (REQ-050, REQ-051, REQ-SW-424..442)

Tri AI funkcije drzave (postovi `finance`, `interior`, `foreign`) GM ukljucuje u panelu **Vlada → funkcija → Upravljanje**, opciju po opciju: prekidac, **Podesi**, pregled sledeceg poteza i poslednji izvjestaj (isto kao premijer i ministar odbrane). Rade posle COMMIT-a poteza u tri faze:

1. **Nasljednik** (prije premijera): `interior.successor` imenuje premijera kada ga drzava nema, inzenjera sa najvecom koordinacijom (ministra sa druge funkcije samo uz `allowMinisters`). Bez lokalnog kandidata bira iz rezerve iste konfederacije (REQ-SW-725).
2. **Finansije** (posle premijera 'before', prije ministra odbrane):
   - `finance.forecast`: prognoza redovnog priliva = prosjek zadnjih `lookbackTurns` poteza + trend × `trendWeightPercent`. Kada je ukljucena, koriste je budzet premijera i ministar odbrane.
   - `finance.transfers`: kasa koja ne pokriva obaveze sledeceg poteza dobija manjak iz kase sa najvecim viskom (najvise `maxDonorPercent` % davaoca, davalac zadrzava obaveze za `donorKeepTurns` poteza).
   - `finance.repay`: kada je spoljna kasa iznad obaveza za `surplusTurns` poteza, otplacuje ostatak duga sa najvecom kamatom (pun ostatak uz ugovorenu kamatu, bez popusta).
   - `finance.borrow`: kada kase ne pokrivaju obaveze za `coverTurns` poteza, trazi kredit od drzave sa najboljim odnosom (kamata 3-25 % po odnosu). Zahtjev je odluka drzave zajmodavca. Bez zajmodavca i uz `useImf` predlaze MMF kredit, a clanica UN uz njega i rezoluciju.
   - `finance.lend`: visak spoljne kase nudi kao kredit drzavi sa manjkom (ponuda je odluka primaoca).
     Jedna ponuda po primaocu (REQ-SW-674): ne nudi drzavi koja vec ima ponudu na cekanju, dobila je ponudu u
     zadnja 4 poteza ili vec trazi kredit; zajmodavcu cija je ponuda odbijena pauza je 12 poteza.
3. **Spoljni i unutrasnji** (posle premijera 'after'):
   - `foreign.treaties`: odgovara na ponude sporazuma po pragovima odnosa, predlaze sporazume (razmak 8 poteza), odgovara na ultimatume (popusta jacem posiljaocu do `maxMoneyPercent` %). Uz `sendUltimatums` salje ultimatum samo slabijem susjedu sa losim odnosom (novac = % njegovog priliva ili celije).
   - `foreign.un`: trazi clanstvo, glasa o clanstvu i rezolucijama po sadrzaju, predlaze mandat/sankcije/embargo/PK/ukidanje (REQ-SW-565), dobrovoljna uplata iz viska.
   - `foreign.grants`: grant susjedu dok odnos ne dodje do `targetRelation`, samo iz viska spoljne kase.
   - `foreign.confederation`: zahtjev za pristup konfederaciji sa dobrim odnosom (odluka konfederacije), izlazak kada odnos padne ispod `leaveRelation`, ili (uz `leaveForKinState`) kada postoji samostalna drzava iste titularne nacionalnosti — clanica prvo stice nezavisnost pa tek onda moze ujedinjenje (REQ-SW-645); podesavanje procenta doprinosa.
   - `foreign.peaceTerms`: sablon ponude mira premijera - 1 prekid vatre na N poteza, 2 status quo, 3 zadrzi okupirano, uz opcione reparacije (% bruto prihoda K poteza). Ponuda koja stigne ocjenjuje se po uslovima, a konacnu odluku donosi premijer.
   - `interior.occupied`: gradove koje drzimo a nisu zvanicno nasi upisuje u mandate industrije, infrastrukture i obrazovanja kao "Prvo ovdje" (udio nase nacionalnosti iznad praga), "Normalno" ili "Nikad" (ispod praga ili rat sa zvanicnim vlasnikom).
   - `interior.uprising`: vlada u egzilu prvo gradi gerilu (`minOwnPoints`), pa pokrece ustanak u drzavi jurisdikcije kada meta ima dovoljno gradova iznad praga i procjena snage je povoljna.
   - `foreign.consent` (na kraju faze): odgovara na odluke drugih drzava - zahtjev i ponuda kredita, pristup nasoj konfederaciji, poziv saveznika u rat. Bez ove opcije odluku donosi GM (u multiplayeru vlasnik drzave).

**Prijevremena otplata (GM):** na kartici **Ekonomija → Krediti** aktivni MMF kredit ili kredit druge drzave ima dugme **Prijevremena otplata**. Ostatak duga (sa ugovorenom kamatom) placa se odmah iz spoljne kase. Kredit drzave ide zajmodavcu, a MMF kredit u UN trezor.

API: `POST /api/simulations/:id/states/:stateId/debts/repay {kind: 'state_credit' | 'imf', id}`.

## Samostalnost drzave (REQ-003, REQ-046, REQ-047, REQ-049, REQ-051, REQ-SW-443..453)

Kada su ukljucene sve opcije upravljanja, drzava sama radi i radnje koje je ranije mogao samo GM. Nove opcije i parametri se podesavaju u istom panelu **Vlada → funkcija → Upravljanje**:

- `premier.war`:
  - `autoDeclare` (iskljuceno): objava rata ide odmah, bez potvrde GM-a.
  - `joinWars` (iskljuceno): drzava bez neprijatelja ulazi u tudji rat na strani prijatelja sa odnosom bar `joinRelation` (70). Ne ulazi ako je na drugoj strani saveznik, prijatelj ili partner pakta o nenapadanju. Bez `autoDeclare` ulazak potvrdjuje GM (odluka `join_war`).
- `foreign.treaties`: uz `cancelAlliances` (ukljuceno) otkazuje savez kada odnos padne ispod `cancelAllianceRelation` (0). Otkazni rok je 2 poteza.
- `foreign.un`:
  - `leaveUn` (iskljuceno): izlazi iz UN kada je pod bar `leaveUnMeasures` (2) mjera UN.
  - `proposeRepeal` (iskljuceno): predlaze ukidanje usvojene rezolucije koja pogadja drzavu.
  - `proposeWarMandate` (iskljuceno): predlaze ratni mandat UN protiv agresora (strana A) u ratu gdje smo mi ili saveznik napadnuti.
  - U jednom trenutku drzava ima najvise jedan svoj prijedlog. Prednost ima ukidanje, pa mandat, pa sankcije.
- `general.buy`:
  - `useTenders` (ukljuceno): kada ponude na trzistu ne pokrivaju manjak formacije od bar `tenderMinQuantity` (20) komada, raspisuje tender sa rokom `tenderDeadlineTurns` (8). Najvise jedan otvoren tender po kategoriji.
  - `cancelLate` (ukljuceno): otkazuje ostatak ugovora koji kasni bar `lateTurns` (3) poteza.
- `general.retire`: uz `retireObsolete` (ukljuceno) povlaci zastarjelo naoruzanje iz zone Rezerve (podrazumevana grupa i podstablo), cija je snaga ispod `obsoletePercent` (40) % najbolje ponude na trzistu. Povlaci se samo visak iznad potreba formacija, od najslabijeg. Naoruzanje se ne prodaje. Kada nema sta povuci, izvjestaj / pregled nosi napomenu (stanje ispod praga + zasto nema zastarjelog u Rezervi, sa najboljom ponudom).
- `defense.armyBalance` (nova opcija ministra odbrane):
  - `moveUnits`: prebacuje jedinice u vojske sa manje od `minUnits` (2) jedinica, od vojske sa najvise jedinica, dok davalac zadrzava bar `donorKeepUnits` (4).
  - `deleteEmpty`: u miru brise praznu vojsku bez naoruzanja i otvorenih nabavki (nikad posljednju), a njen novac prebacuje vojsci sa najvise jedinica.
- `education.focus` (nova opcija ministra obrazovanja): podesava tezine vjestina univerziteta prema nedostajucim vjestinama inzenjera drzave (`minWeight`, `changeThreshold`, `includeUnemployed`).

## NATO oznake jedinica (REQ-039, REQ-SW-331..334)
- Svaka grupa vojske ima NATO (APP-6) oznaku u boji drzave: okvir sa tamnijom ivicom, simbol tipa (pjesadijska X,
  motorizovana X + linija, mehanizovana X + elipsa, oklopna elipsa, artiljerijska tacka, PVO luk + tacka,
  vazduhoplovna propeler, helikopterska rotor, specijalna "SF", mjesovita dva dominantna simbola) i oznaka
  velicine iznad okvira (II bataljon, X brigada, XX divizija, XXX armija). Rezerva nema oznaku velicine.
- Stanja: rezervni sastav = isprekidan, providan okvir i katanac; u bici = ukrsteni macevi; povlacenje = strelica
  unazad; AI = oznaka "AI" (povlacenje i AI stizu sa paketima kretanja i generala). Ispod okvira je broj formacije,
  a u zaglavlju izabranog cvora i traka popunjenosti po formacijskoj tablici (zelena >= 75%, narandzasta >= 40%).
- Oznaka se vidi u org semi, stablu vojske, zaglavlju cvora, izboru snaga za bitku i listi angazovanih jedinica.
  Geometrija je jedna (`shared/map/unitSymbols.js`): SVG komponenta `UnitSymbol` i `paintUnitSymbol` za Canvas.
- API: struktura vojske vraca `stateColor`, a grupe `nameNumber`, `dominantUnitTypes`, `fillRatio`,
  `engagedBattleId`, `engagedBattleName`, `hasEngagedDescendant`; stablo snaga za bitku vraca `unitType`,
  `dominantUnitTypes`, `nameLevel`, `nameNumber` i `stateColor` strane; angazovanja bitke `unitType` i `stateColor`.

## Drzava bez teritorije, ustanak i obnova drzave (REQ-035, REQ-SW-215..221)
- Okupacija: okupirani grad ima kaznu 70% na porez i profit fabrika, osim ako vise od 50% njegovih stanovnika
  ima nacionalnost okupatora (`occupationPenaltyExempt`). Nepriznata teritorija koju drzava drzi ne donosi
  prihod od teritorija.
- Vlada u egzilu: svaka drzava koja ne drzi nijednu celiju, bez obzira na rat i bez roka. Svaki stanovnik njene
  nacionalnosti placa drzavi domacinu 20% manje poreza (racunato posle kazne okupacije), a tih 20% ide vladi u
  egzilu (`diasporaIncome` u ekonomiji drzave, `diasporaTaxIncome` po gradu). Kad drzava ponovo dobije grad,
  najveci takav grad automatski postaje glavni.
- Automatski kraj rata: kada sve drzave jedne strane ostanu bez teritorije, rat se zavrsava razlogom
  `territory_lost`, a osvojena teritorija ostaje kakva jeste.
- Ustanak (tab "Ustanak" na stranici drzave, samo vlada u egzilu koja nije u aktivnom ratu):
  - izbija u svim gradovima drzave jurisdikcije sa vise od 35% stanovnika nacionalnosti egzila (REQ-SW-707);
  - grad i krug oko njega prelaze u drzanje ustanicke drzave (nepriznato, kao okupirano); radijus zavisi od
    broja stanovnika: do 20.000 je 1 prsten, do 60.000 su 2, a vise je 3 (najvise 37 celija po gradu);
  - najveci oslobodjeni grad postaje glavni, automatski pocinje novi rat, a evidencija je u `simulation_uprisings`;
  - konfederacija napadnute clanice ne ulazi automatski u rat ustanka; ostaje van, prati stanje i posreduje (REQ-SW-801);
  - API: `GET` i `POST /api/simulations/:simulationId/states/:stateId/uprising` (body `{ targetStateId }`).
- Zahtjevi stvorenim drzavama (Odnosi -> stvorena drzava -> Sunarodnici -> "Zahtjevi", REQ-SW-912..914, Issue #397): maticna
  drzava u bilo kom potezu moze od drzave koju je stvorila (vodi je AI) traziti ustanak, ulaganje u vojsku, ulazak
  u svoj rat, objavu rata drugoj drzavi, ponudu saveza ili zahladjenje/popravljanje odnosa sa trecom drzavom. Drzava prihvata ili odbija
  (odnos, zavisnost egzila, cijena, izgledi, zamor od cestih zahtjeva); procjena se vidi prije slanja, odbijanje
  kvari odnos (-4), a ishod ide u istoriju odnosa i hroniku. API: `POST
  /api/simulations/:simulationId/states/:stateId/national-support/requests` (body `{ movementStateId, kind, targetStateId?, warId? }`).
  Objava rata (REQ-SW-932, REQ-SW-933, Issue #418) ne trazi da maticna drzava ratuje sa metom: izbor je podijeljen na
  "U ratu sa nama" i "Ostale drzave", pristanak je tezi kada maticna nije u ratu sa metom, a maticna ne ulazi u novi rat.
- Revansizam poslije mira (REQ-SW-804, REQ-SW-805, Issue #181): kada je rat iz ustanka zavrsen, a ustanici drze
  bar jedan grad, ustanicka drzava trajno trazi gradove napadnute drzave u kojima je njena nacija bar na pragu
  ustanka (35%), a napadnuta drzava sve gradove ustanika. Oba cilja su prvi na listi ciljeva i daju povod
  "revansizam poslije ustanka"; AI objavljuje rat prvom pogodnom prilikom (protivnik je u drugom ratu ili nije
  bar 1.2x jaci, +20 napetosti; uz pakt o nenapadanju nema prilike). Vazi i kada su obje drzave clanice iste
  konfederacije: KF tada ne ulazi u rat, a formacija clanice zauzima samo trazene gradove. AI ustanici svakog
  poteza ulazu do 20% kase Infrastruktura u rast svoje nacije u gradovima napadnute drzave. Bez upisa u bazu.
- Jacanje vojske za oslobodjenje gradova (REQ-SW-926, REQ-SW-927, Issue #415): dok ustanik ili okupator drzi gradove
  drzave, ona ima izveden cilj "Jacanje vojske za oslobodjenje gradova" (vidi se u Vladi). Profil ostaje
  Militaristicki, tezina kase Vojska raste x1.2-1.5, a mirnodopska zelja x1.12-1.3, prema udjelu izgubljenih gradova; u miru
  zelja vojske ne prelazi 80% priliva, a obavezni izdaci ostalih kasa idu prvi. Cilj snage je 1.1x najjaceg drzaoca
  gradova. Ne vazi za konfederaciju. Za rat i dalje vaze pakt, odnos snaga i prag napetosti.
- Ulaganje u svoju naciju (REQ-SW-934, REQ-SW-935, Issue #423): dok titularna nacija cini ispod 50% stanovnika gradova koje
  drzava drzi, ministar infrastrukture (ukljucen mandat) prvo ulaze u udio rodjenih svoje nacije, srazmjerno manjku i najvise
  75% dozvoljenog budzeta; staje na 55%. U miru premijer kasi Infrastruktura dodaje do 12 p.p. priliva iz slobodnog dijela civilnih kasa, a
  Vojska zadrzava svoj procenat. U ratu je ulaganje upola manje i bez dodatnog priliva. Cijena ulaganja, porezi i doprinos KF
  su isti. Ne vazi za konfederaciju i UN. Razlog se vidi u izvjestaju ministra i kao cilj u Vladi.
- Sporni gradovi (REQ-SW-928, REQ-SW-929, Issue #415): dvije ustanicke drzave iz iste maticne drzave spore se oko grada koji
  jedna drzi, a druga ga trazi (bar 20% njene nacije, upisan cilj ili njen raniji ustanak). Obje dobijaju cilj "Sporni
  gradovi sa drugom ustanickom drzavom", odnos pada 2 po gradu (najvise 4) po potezu, a spor je povod za rat. Nema spora bez
  preklapanja, unutar iste konfederacije ni dok obje ratuju protiv istog neprijatelja.
- Mirovna klauzula "Obnova drzave" (`state_restoration`): bilo koji potpisnik moze traziti obnovu drzave bez
  teritorije na povezanim celijama ustupajuce strane; celije postaju zvanicna teritorija obnovljene drzave, a
  najveci grad postaje glavni. Obnovljena drzava ne mora biti ucesnik rata.

### Istorijska imena drzava (REQ-SW-709)
- Scenario mape (`nameSchedule`) moze mijenjati ime drzave od neke godine i/ili posle dogadjaja: izlazak iz
  konfederacije (`independence`) ili federacija sa najvise 2 clanice (`federation_rump`). Uz ime se moze
  promijeniti i ime vojske. Vazi zadnja stavka cije su sve uslove ispunjene; promjena izlazi u hronici.
- Ime koje je igrac sam promijenio se ne dira; zauzeto ime se preskace.
- Balkan 1960: FNRJ -> SFR Jugoslavija (1963) -> SR Jugoslavija (ostanu 2 republike, vojska postaje Vojska
  Jugoslavije) -> Srbija i Crna Gora (2003); NR republike -> SR (1963) -> Republika ... (1990-92), a pri izlasku
  iz federacije i svoja vojska (npr. Hrvatska vojska); Republika Bugarska (1990), Grčka Republika (1973),
  NSR Albanija (1976) i Republika Albanija (1991), SR Rumunija (1965) i Rumunija (1990).
- Editor mapa: korak Scenario, sekcija **Promjena imena**.

### Formacije republika u federaciji (REQ-SW-750..753)
- Dok je republika u SFRJ, njena osnovna formacija nosi istorijski naziv perioda, ne "vojska": do 1969 Narodna
  milicija, od 1969 Teritorijalna odbrana SR ..., od 1990-92 TO Republike ... Formacija se sama preimenuje kada
  pocne novi period (ime koje je igrac dao ostaje).
- AI federacija sama daje AI republikama malu teritorijalnu odbranu (800 vojnika, lako naoruzanje) samo kada
  njena politika iz scenarija to dozvoljava: pod Centralizmom (Balkanika 1945-1962) republike nemaju vojsku,
  a od decentralizacije 1963. je dobijaju (REQ-SW-915, Issue #669).
- Kada SFRJ republici poveca limit vojnika, AI formira dodatne formacije (scenario `memberFormations`): od 1000
  vojnika specijalnu jedinicu MUP-a, od 1500 Zbor narodne garde (Hrvatska), Patriotsku ligu (BiH) ili Manevarsku
  strukturu narodne zastite (Slovenija). Najvise jedna nova formacija po potezu.
- Formacije clanice samo brane teritoriju: bez napada i pripreme napada.
- Pri izlasku iz federacije osnovna formacija postaje prava vojska (Hrvatska vojska, Slovenska vojska, ARBiH...),
  a ostale formacije se postepeno gase: po potezu 2 jedinice prelaze u glavnu vojsku, zatim naoruzanje iz Rezerve,
  pa se prazna formacija brise (novac prelazi u glavnu vojsku).
- Postojece Balkan 1960 partije dobijaju novi raspored jednokratno pri startu backend-a.

### Otcjepljenje republike: rat i mir (REQ-SW-760, REQ-SW-763)
- AI konfederacija na proglasenje nezavisnosti odgovara ratom kada je bar 1.2x jaca. Miran razlaz je moguc bez te
  nadmoci, uz odnos bar 30, ili kada vec ratuje a u republici nema vece manjine naroda koji ostaju u KF.
- Pri otvaranju rata dio federalnih jedinica na teritoriji republike odmah prelazi u njenu vojsku (REQ-SW-526).
  Ratni procenat je 5 procentnih poena nizi od mirnog procenta u mandatu. Issue #322 (REQ-SW-844): na svaki procenat
  raspada dodaje se 10 procentnih poena (podrazumijevano mir 40%, rat 35%, istek prolaza 60%).
- Republika duze odbija povratak (REQ-SW-845): ne prije 8 poteza rata, pa tek kada KF drzi prag premijera + 30 p.p.
  (podrazumijevano 50%) njene teritorije; kod 90% okupacije odustaje odmah.
- KF priznaje nezavisnost posle predugog rata (REQ-SW-846): od 12 poteza rata, ako republika ne gubi, KF nudi i prihvata
  priznanje. Svaki izvor podrske republici skracuje prag za 1 potez (najvise 4).
- Lobiranje (REQ-SW-847): AI republika u ratu kroz UN politiku trazi clanstvo, mandat, misiju i sankcije, i svaki potez
  popravlja odnos (+3) sa drugim republikama KF van rata. Podrska: mandat UN za republiku, misija UN u ratu i republike
  sa odnosom bar 25.
- U tom ratu o miru pregovaraju samo konfederacija i republika; kada KF potpise izlaz, izlaze i njene clanice.
- Nema perioda cekanja (REQ-SW-786): i vracena republika moze odmah ponovo proglasiti nezavisnost. Sprecava je samo
  bitka u ratu u kojem ucestvuje i konfederacija.
- AI republika bira pogodan trenutak (REQ-SW-787): druga clanica je otisla u zadnja 4 poteza ili ratuje za nezavisnost,
  KF je u ratu ili nema nadmoc 1.2x. Uz zelju od bar 70% i odnos ispod 30 tada proglasava odmah. Poslije
  prisilnog povratka AI koristi priliku tek kad je poznat odnos snaga ispod 1.2; dogadjaji do poteza povratka
  ne daju novu priliku. Procjena koristi trenutne poene direktnih vojski KF i lojalnih clanica.
- Sto KF manje popusta (visok doprinos, bez vojske i UN), zelja za nezavisnoscu iznad 50% brze raste i ide do 20
  bodova iznad istorijskog cilja (REQ-SW-788).
- Uskladjeno otcjepljenje (Issue #338, REQ-SW-860..864): AI republika ne proglasava nezavisnost sama i slaba. Sansa =
  udio snage republike i saveznika (clanice sa zeljom >= 55%; puna snaga od 70% ili uz dogovor, inace pola) prema KF
  sa lojalnim clanicama, +5 p.p. po savezniku i po stranoj drzavi sa odnosom >= 25 (najvise po 3). Ispod 40% ceka.
  Dok ceka (zelja >= 70%, odnos < 30) lobira: saveznici +2 odnosa i +1 zelje (do 70%), dogovor o zajednickom izlasku
  (+5, u hronici), tri strane drzave +3. Kad saveznik iz dogovora proglasi, ostali ga slijede 6 poteza vec od 50%.
- Priprema za nezavisnost (Issue #378, REQ-SW-896): AI republika sa zeljom >= 60% i odnosom < 30 se priprema postepeno
  (jacina raste do 1/8 po potezu, pun nivo poslije 8 poteza). U miru joj zelja kase Vojska raste do +30% i drzi rezervu
  do 20% granice zelje; general jaca garnizone uz granicu sa KF i clanicama (do 1.8x) i u 3 najveca grada (do 1.5x).
  Redovno proglasenje ceka dok spremnost (65% snaga prema KF, cilj 40% ukupne snage; 35% rezerva, cilj 1 prihod poteza)
  nije bar 70 ili ne istekne 6 poteza pripreme; pogodan trenutak i talas bloka je zaobilaze. Republika igraca se ne dira.
- Popravka zatecene partije BALKANIKA (253): `node backend/scripts/repairCroatiaWar253.js` (plan), sa `--apply` upis
  uz kopiju baze. Igra mora biti ugasena.

### Glasanje clanica o nezavisnosti (REQ-SW-802)
- Kada clanica proglasi nezavisnost, sve preostale clanice glasaju: mirni razlaz ili rat. Odlucuje prosta vecina datih
  glasova; kod izjednacenja prevladava strana jacih clanica (zbir vojnih poena).
- AI clanica glasa za mir kada je `odnos sa republikom + 20 (ista nacija) + (zelja za nezavisnoscu - 40) * 0.5
  - teznja jacoj KF * 0.5` bar -10; clanica u ratu sa republikom glasa za rat.
- Clanica koju vodi igrac dobija odluku "Glasaj za mirni razlaz / Glasaj za rat". KF ceka njen glas do sledeceg poteza;
  glas koji ne stigne do roka se ne racuna.
- Ishod glasanja ima prednost nad odgovorom vlade KF; bez datih glasova KF odgovara kao ranije (REQ-SW-760).
  Rezultat je u biljesci odluke i u hronici.

### Vlada u egzilu: novac, gerila i prilika za ustanak (REQ-SW-761, 762, 764)
- AI vlada u egzilu nema skole ni fabrike, pa taj novac svakog poteza prenosi u Vojsku (75%) i Infrastrukturu (25%);
  isti odnos vazi i za redovni priliv.
- Kupuje samo puske; prva gerilska jedinica nastaje od 100 pusaka. Isto vazi i na pocetku ustanka, do 6 (upola manjih) jedinica.
- Drzava koja je proglasila nezavisnost u zadnjih 8 poteza je laksa meta: za ustanak je dovoljno 10% njene snage.

### Gradjanski rat: ustanicka vojska, budzet i selidba (REQ-SW-881..884, Issue #356)
- Vlada u egzilu i ustanicka drzava dok traje rat iz ustanka imaju upola manje bataljone (pjesadija 300 umjesto 600);
  postojeci puni bataljoni se reorganizacijom dijele, a poslije mira dopuna ih vraca na punu velicinu.
- Gerila prije ustanka salje po jedan bataljon u svaki grad iznad praga ustanka (veci gradovi prvi).
- Ustanicka vojska u ratu: garnizon u svakom svom gradu, napad samo na slabo branjene gradove (najvise 2 bataljona,
  nadmoc 1.5x, prvo gradovi sa nasim narodom), napusta bitku kad nema bar jednaku snagu i ne pojacava grad pred
  3 puta jacim neprijateljem.
- Ustanicka vlada ulaze sav priliv u vojsku; AI prebacuje visak svih ostalih kasa (preko 4 poteza obaveza) u Vojsku.
- Selidba: svaki potez 3% naroda ustanika iz gradova napadnute drzave prelazi u gradove ustanika, a 3% ostalih naroda
  iz gradova ustanika u gradove napadnute drzave; iz gradova ustanika nema obicnog egzodusa iz okupacije.

### Odnos KoV prema RV i PVO kod AI drzava (REQ-SW-765)
- AI general prvo gradi kopnenu vojsku: avioni, helikopteri i PVO zajedno imaju najvise trecinu poena KoV (3:1).
- Drzava ili republika sa manje od 1000 poena KoV ne formira RV i PVO. Zateceno naoruzanje ostaje.
- Izvjestaj generala navodi zasto RV i PVO cekaju. Rucna kupovina igraca nije ogranicena.

### Limiti po tipu naoruzanja clanice (REQ-SW-754..756)
- Uz limit vojnika KF zadaje i najvise komada po tipu. Od najlakseg ka najtezem ustupku (potrebna spremnost KF):
  oklopna vozila 25%, artiljerija 30%, PVO 35%, tenkovi 42%, helikopteri 50%, avioni 65%.
- AI republika ih trazi u dvogodisnjem pregovoru, a igrac u depesi za predlog uslova. Limit raste u malim koracima
  do 4-15% istog naoruzanja KF. Premijer KF ih mijenja na kartici **Pravila republika** (prazno = bez limita).
- Limit vazi za ugovore, tendere i prenos iz druge drzave; zateceno naoruzanje ostaje, a izlaskom iz KF limiti
  prestaju. General clanice ne planira nedozvoljeno naoruzanje.
- Pregled za sve clanice sa vojskom (limit i trenutno stanje po tipu): **Odnosi -> Konfederacija**, kartica
  **Limiti po tipu naoruzanja** (REQ-SW-757).
- Postojece Balkan 1960 partije: pocetni limit republike sa vojskom jednak je naoruzanju koje vec ima.

### Upravljanje univerzitetima republike (REQ-SW-813, #248)
- Pravilo republike **Univerziteti** ima tri nivoa: **Upravlja KF** (ministar obrazovanja KF usmjerava univerzitete
  republike, republika ih ne mijenja), **Smjernice KF** (podrazumijevano: republika usmjerava sama, a KF pri obradi
  poteza vraca svaku tezinu u granicu +-3 od svojih smjernica) i **Autonomija univerziteta** (KF ih ne dira).
- Premijer KF ga mijenja na kartici **Pravila republika**; republika ga trazi u depesi za predlog uslova, a AI KF
  ustupa najvise jedan stepen po pregovoru. Kartica **Univerziteti** grada republike prikazuje vazeci nivo.
- Pod **Smjernicama KF** editor usmjerenja sam ogranicava svaki klizac na cilj KF +-3 i uz vjestinu pokazuje
  smjernicu, stvarno usmjerenje i opseg; brza usmjerenja se svode u taj opseg (REQ-SW-814, #252).
- Isti opseg važi i za AI republike: njihov ministar bira sam, ali najviše 3 od smjernice. Usmjerenje koje igrač KF sačuva
  univerzitetu članice postaje smjernica za taj univerzitet; dok je ministru obrazovanja KF uključeno usmjerenje, smjernice
  određuje on (REQ-SW-1505, #1133).
- KF na gradu članice i u „Usmjeri univerzitete“ klizačima mijenja **smjernicu** (zlatno). Bijela crta je **stvarno** usmjerenje
  republike, a zlatna traka **dozvoljeni opseg**; brojevi za sve troje su u kolonama (REQ-SW-1513, #1145).

### Promjena boje drzave na mapi (REQ-SW-743)
- Scenario mape (`colorSchedule`) moze mijenjati boju drzave od neke godine i/ili posle dogadjaja (isti uslovi kao
  kod imena: `independence`, `federation_rump`). Boja se upisuje u partiju, pa ostaje u snimku; rucno odabrana boja
  se ne dira. Balkan 1960: svaka republika SFRJ pri izlasku iz federacije dobija svoju boju.
- Editor mapa: korak Scenario, sekcija **Promjena boje**.
- Balkan 1960 koristi svijetloplavu za nezavisnu Sloveniju da se razlikuje od tirkizne RSK (#196).
- Postojeća partija ili stariji raspored boja (zaustavi igru; bez `--apply` samo plan):

```bash
node backend/scripts/addSimulationColorSchedule.js 253 --apply
```

### Jurisdikcija i gerila vlade u egzilu (REQ-SW-697..703)
- **Jurisdikcija:** vlada u egzilu vlada samo jednom drzavom. Za vladu koju je osnovao sponzor to je izabrana
  drzava dijaspore; za vladu nastalu okupacijom to je drzava u cijim gradovima zivi najvise njene nacionalnosti
  (obicno okupator). Porez dijaspore, regrutacija i ustanak vaze **samo** za gradove te drzave.
- **Gerila** (Drzava -> Ustanak -> panel "Gerila"): kopnene jedinice vlade u egzilu oznacis kao gerilu ("Sve u
  gerilu" ili po jedinici). Gerila se pojavljuje u gradu jurisdikcije sa najvise tvoje nacije i krece se po
  teritoriji te drzave; jedinica koja nije gerila ostaje van mape. U bitku ulazi samo na **istoj celiji** sa
  neprijateljem. Bez rata susret sa vojskom domacina je **okrsaj**: gerila ima faktor zasjede 1,5, obje strane
  gube do 40%, gerila koja izgubi se povlaci (ili je unistena bez puta), a odnos pada za 10. Okrsaji se vide u
  panelu. Sa ustankom sve jedinice postaju regularne.
- **Utociste:** drzava (npr. iste nacionalnosti) koja vladi u egzilu da **pravo prolaza** pusta gerilu na svoju
  teritoriju.
- **AI:** general vlade u egzilu sve jedinice drzi kao gerilu, bjezi od jedinica domacina (prednost utocistu) i
  okuplja ih u gradovima svoje nacije; ministar unutrasnjih poslova ne dize ustanak dok vojska nema bar
  `minOwnPoints` poena, a premijer usmjerava priliv skoro samo u vojsku.
- **Prag ustanka (REQ-SW-707):** grad ustaje kada u njemu zivi vise od **35%** nacije ustanka (isto za vladu u
  egzilu, sponzorisan ustanak i AI); Red i mir domacina podize prag do 47%. Teritorija ustanka raste sa brojem
  sunarodnika u gradu. AI vlada u egzilu svakog poteza ulaze u udio svoje nacije u rodjenima gradova jurisdikcije
  (prvo grad tik ispod praga).
- **Ko vodi novu vladu (REQ-SW-706):** pri osnivanju biras "Vodi je AI" (podrazumijevano) ili "Ja prelazim na nju"
  (tada tvoja dosadasnja drzava prelazi na AI). Stare vlade koje je vodio igrac sponzora prelaze na AI pri startu.
- **Zahtjev sponzora:** postojeca vlada u egzilu moze odbiti sponzorisani ustanak samo kada je ekstremno slaba
  (ispod 10% snage mete) i u losim odnosima sa sponzorom (ispod -25); tada se nista ne placa.
- API: `GET` i `POST /api/simulations/:simulationId/states/:stateId/guerrilla` (body `{ groupIds, enabled }`).

## Nacionalnosti i ujedinjenje drzava (REQ-033, REQ-043, REQ-SW-641..644)
- **Model:** nacionalnost (naziv + boja) nije drzava. Katalog dolazi iz scenarija mape i tokom igre se ne siri;
  svaka drzava, i konfederacija, ima jednu titularnu. To je njena "svoja" nacija za okupaciju, egzil, ustanak i AI.
- **Nova mapa:** u editoru otvori korak **Nacionalnosti**, unesi katalog i titularnu svake drzave, pa po zelji po
  gradu sastav zivih i udio rodjenih (zbir 100%). Bez unosa grad je 100% titularna vlasnika. Mapa bez kataloga ili
  titularne moze da se sacuva, ali ne i da pokrene partiju.
- **Nova drzava ili republika:** forma trazi izbor jedne od postojecih nacionalnosti partije.
- **Udio rodjenih:** na stranici grada, kartica **Infrastruktura**, ulozi u udio svoje titularne nacije (do 100%,
  iz kase infrastrukture; `0,2 x max(stanovnici, 1000) x (1 + udio/100)` po procentnom poenu). Kada grad otvoris
  kao konfederacija, podizes njenu naciju.
- **Ambasade i odnosi (REQ-SW-652..654, REQ-SW-659):** na stranici tudje drzave je kartica **Ambasada** (GM: kartica
  Odnosi te drzave). Clanice iste KF ne grade ambasade medjusobno ni u KF / KF u clanici. Nivo 1-5 kosta
  15.000 x nivo iz kase Spoljne obaveze, prima toliko diplomata i jaca svakog za 25% po nivou. Diplomata je
  inzenjer koji napusta fabriku i svakog poteza popravlja odnos (1,5-3 x mnozilac; prvi potez 50%).
  Drzava -> Odnosi pokazuje zasto se svaki odnos mijenja u sljedecem potezu (blijedi 5% ka nuli).
- **Tuđa država (REQ-SW-1391):** Svijet → Države → izaberi državu → Otvori pregled. Stranica poredi tvoju i tu državu
  („Mi i oni“), nudi radnju koja odgovara odnosu (trgovina, pakt, savez ili ultimatum), crta odnos kroz poteze i uz
  ambasadu piše koliko odnosa po potezu donosi tvoj diplomata. Republika iz tvoje konfederacije umjesto ambasade
  pokazuje svoje uslove u konfederaciji.
- **Strane ambasade (REQ-SW-655):** Drzava -> Odnosi pokazuje ko sve ima ambasadu u toj drzavi, njen nivo, svakog
  diplomatu po imenu i koliko po potezu dize odnos.
- **Sunarodnici (REQ-SW-649..650, REQ-SW-657, REQ-SW-708):** Drzava -> Odnosi -> izaberi drzavu -> odjeljak
  **Sunarodnici** (pregled nacije, vlade i kasa, pa Vlada u egzilu / Ustanak / Rast nacije; filter „Naši sunarodnici“ REQ-SW-1364). Pri osnivanju
  vlade u egzilu biras drzavu dijaspore (vidis broj tvoje nacije po gradu; ne smije biti tvoja titularna),
  uplatas najmanje 10.000 EUR (jedna vlada u egzilu po drzavi dijaspore, a vise za razlicite drzave; AI drzava po jednu za svaki cilj formiranja drzave, REQ-SW-821 / REQ-SW-950), mozes platiti ustanak gdje tvoja nacija
  prelazi 35% (0,5 EUR po stanovniku, najmanje 20.000) i podizati udio u rodjenima tudjih gradova po 3x cijeni.
  Rast nacije u gradovima van tvoje drzave placa kasa Spoljne obaveze (i AI vladi u egzilu), a u svojoj drzavi
  kasa Infrastruktura (REQ-SW-820, #269); rashod se vodi kao "Rast nacije u tudjim gradovima".
  Vlada u egzilu dobija porez dijaspore samo iz drzave dijaspore (jurisdikcija, REQ-SW-697), a ustanak je moguc
  samo u njoj.
- **Postojeci prikaz kartice Odnosi (REQ-SW-658, REQ-SW-680; u razvoju preko /dev/ui):** na vrhu su „Gdje stojimo“ (rat, sporazumi, konfederacija,
  reputacija) i „Ceka tvoj odgovor“. Ispod su tabovi Drzave, Konfederacija, Ambasade, Sunarodnici i Istorija.
  U tabu Drzave klik ili strelice gore/dolje biraju drzavu, a desno su prognoza, radnje, sporazumi i razlozi
  odnosa. Lista ima pretragu, filtere i sortiranje; izbor ostaje u adresi i poslije poteza.
- **Ujedinjenje:** Drzava -> Odnosi -> izaberi drzavu -> **Ponudi ujedinjenje**. Trazi istu titularnu, odnos +60, bez medjusobnog
  rata; clanica konfederacije prvo izlazi, a drzava koja se pripaja ne smije biti u ratu. Predlagac je domacin i
  preuzima teritoriju, gradove, vojsku, novac i obaveze. Trajno je; u multiplayeru igrac bez drzave postaje
  posmatrac. AI odgovara na kraju poteza i ne utapa se u slabijeg.
- **Stare partije:** pri prvom startu backend pravi kopiju baze u `backend/data/backups/` i dodaje novi model
  (nacija po imenu drzave, stari podaci ostaju). Realne nacije i parovi za ujedinjenje traze novu partiju.
- **Ugradjene mape:** podaci su u `backend/scripts/maps/nationalities/<id>.json` (gradski procenti su procjene).
  Posle izmjene: `node backend/scripts/maps/applyPresetNationalities.js`.

## Statistika (REQ-SW-120..121)
- Kartica "Statistika" (`/simulations/:id/statistics`) prikazuje kretanje kroz poteze na linijskim grafikonima.
  - "Drzave": izbor pokazatelja (teritorija, stanovnistvo, poeni vojske, prihod po potezu, BDP po stanovniku,
    indeks znanja) i drzava; tabela sa
    trenutnom vrednoscu i promenom od prethodnog poteza i od prvog snimka. Konfederacija prikazuje zbir clanica,
    a prihod je njen sopstveni.
  - "Vojska po kategorijama" (REQ-SW-1314, Issue #757): grafikon vojske jedne drzave po kategorijama naoruzanja
    (poeni ili broj komada) je na svojoj kartici, pa kartica "Drzave" nema drugi panel ni skrol; drzava je u adresi
    (`?tab=categories&state=`).
  - "Prihod po potezu" zamenjuje raniji prikaz stanja budzeta: to je bruto prihod ostvaren u tom potezu
    (teritorija + porez gradova + profit fabrika; konfederacija: doprinosi clanica). Upisuje se u snimak poteza
    tokom obracuna sledeceg poteza; potezi pre ove verzije nemaju vrednost i preskacu se na grafikonu.
  - Raspored: izbor pokazatelja (kartice sa kratkim objasnjenjem), jedan red kontrola iznad grafikona
    (raspodela / izbor serija sa Sve-Nijedna), grafikon i tabela promena ispod.
  - Stanovnistvo po nacionalnosti (REQ-SW-213) je na istom grafikonu: pokazatelj "Stanovnistvo" + prekidac
    "Po nacionalnosti", izbor drzave ili "Ceo svet", "Broj stanovnika" ili "Udeo %", linija za svaku
    nacionalnost (do 8, ostale zbirno kao "Ostali"), donut poslednjeg snimka i tabela promena. Snimak
    sastava se pravi zajedno sa ostalim snimcima poteza (tabela
    `simulation_population_nationality_stats`); potezi pre uvodjenja nacionalnosti nemaju vrednost.
  - "Vojske": ukupni poeni izabranih vojski kroz vreme i grafikon jedne vojske po kategorijama.
  - Prelaz misem preko grafikona prikazuje tacne vrednosti za taj potez.
  - Prikazuju se samo zavrseni potezi: snimak se pravi na kraju poteza (pre obracuna sledeceg), a trenutni
    potez se ne vidi dok se ne zavrsi. Pre prvog sledeceg poteza statistika je prazna.
- Snimak stanja se upisuje na kraju svakog poteza (i pre obracuna, za trenutni potez); pri otvaranju statistike
  poslednja tacka se osvezava trenutnim stanjem. Postojece simulacije nemaju istoriju pre ove verzije -
  prvi snimak nastaje pri prvom otvaranju statistike ili sledecem potezu.

## Ulaz u igru na Komandnom stolu

„Nova igra“ vodi od načina igre i scenarija do izbora država i brifinga. U Samostalnoj igri državu biraš na karti
scenarija: desno su težina sa razlozima, polazno stanje, susjedi i prvi cilj. „Vodi ovu državu“ otvara kratak uvod, a „Započni
odmah“ pravi partiju sa imenom i godinom scenarija. Kada je moguć jedan scenarij, njegov korak se preskače (REQ-SW-1438). „Učitaj partiju“ otvara Biblioteku sa
pretragom, kartom scenarija i poznatom ulogom. U mrežnoj čekaonici otvori adresu partije na drugom računaru iste
mreže i izaberi svoje mjesto. Poslije prekida „Pokušaj ponovo“ provjerava prisustvo (REQ-SW-1309).

## Hronika: vesti posle svakog poteza (REQ-SW-238..243, REQ-SW-272, REQ-SW-274..284, REQ-SW-302)
- Posle svakog "Sledeceg poteza" iskace izdanje **Hronike sveta**: glavna vijest,
  do 8 sporednih vesti, do 16 kratkih vesti (ostale vesti poteza su u rubrikama i pretrazi arhive) i traka svetske statistike (stanovnistvo, nezaposlenost,
  aktivni ratovi, ukupna vojna moc, trezor UN) sa promenom od prethodnog izdanja.
- **Novine se listaju, ne skroluju (REQ-SW-1379).** Strana zauzima visinu ekrana, a na širokom ekranu su dvije strane jedna do
  druge. Listaj dugmadima „Nazad“ i „Listaj dalje“, klikom na ugao strane, točkićem ili tastaturom (strelice, Page Up, Page Down,
  Home, End). Kartice iznad papira vode na rubriku, a „Preko cijelog ekrana“ u arhivi otvara isti list u punoj veličini. Dug
  članak i tekst rezolucije se nastavljaju na strani koja je navedena uz članak.
- **Slike u novinama:** uz vijesti stoje arhivske fotografije i ilustracije iz perioda izdanja (REQ-SW-1380), karte granica na dan izdanja i
  grafikoni iz igre (REQ-SW-1381). Konfederacija je na karti svijeta jedna država sa debljom granicom, a uz vijest o članici vide se i
  članice (REQ-SW-1426). Biblioteka od 249 slika je u `frontend/public/novine` i radi bez interneta. Nova slika traži datoteku,
  red u `photosLand.js` ili `photosState.js` (period 1–4, a 0 važi za sve) i red u izvorima. Licence, autori i izvornici su na `/novine/izvori.html`, do koje vodi impresum na posljednjoj strani. Izdanja iz
  poteza odigranih prije ove izmjene nemaju kartu i zadržavaju stari tekst.
- Rubrike: Naslovna, Ratovi, Politika i UN, Ekonomija, Industrija i Rekordi (sa brojem vesti); u multiplayeru i "Moje drzave".
  Linkovi vode na drzavu, grad, rat, bitku, kompaniju ili UN; drzave drugih igraca su u multiplayeru samo tekst.
- Ratni izvestaji (REQ-SW-243): za svaku bitku sa krugom u potezu izvestaj sa bojista (pomeraj fronta u km2,
  procenat zauzetog cilja ili prodor u zaledje, prevlast u vazduhu, kopnena snaga, gubici obe strane i najvise
  izgubljena oruzja), a za svaki rat sa borbama pregled stanja (trajanje, aktivne i zavrsene bitke, pomeraj
  fronta, teritorijalni bilans strana, gubici u potezu i od pocetka rata, ko je u prednosti). Kartica "Ratovi"
  prikazuje sve ratne vesti poteza; kada se bitka ili rat zavrse, izvestaj se pripaja vesti o zavrsetku.
- Izvori vesti: zavrsene bitke, izvestaji sa bojista, objava i kraj rata, mirovni sporazumi, ustanci,
  UN dogadjaji (vidi ispod), plus promene izmedju dva izdanja: novi lider po budzetu, teritoriji, vojnoj moci,
  stanovnistvu, prihodu, BDP-u po stanovniku i indeksu znanja (vaznost 70 za teritoriju, vojsku i stanovnistvo,
  50 za ostale), pragovi stanovnistva drzava i gradova, budzet ispod nule / izlazak iz minusa, teritorija +-5%, okupacija i
  oslobodjenje gradova, premestanje prestonice, najveci grad sveta, drzava sa najmanjom nezaposlenoscu i
  rekordni nivo fabrike. Konfederacije i UN nisu u rang listama. Vesti o obrazovanju (REQ-SW-251): diplomac
  generacije, novi univerziteti i odliv mozgova. Vesti imaju okvir sa brojkama. Otvaranje univerziteta ima
  vecu vaznost (55) od vesti o kupovini naoruzanja (ugovori najvise 35, isporuka 25, trgovina oruzjem od 25).
- Nezaposlenost (REQ-SW-279): bez fiksnih pragova - vest kada drzava padne ispod polovine svetskog proseka
  ili predje dvostruki svetski prosek.
- Najveci rast poteza (REQ-SW-279): u svakom izdanju drzava koja je najvise ulozila u vojsku (rast poena),
  najvise povecala prihod, BDP po stanovniku i indeks znanja.
- Vojska (REQ-SW-274, REQ-SW-277): rast ili pad vojske za bar 500 poena ili 8%; jacanje i gubitak arsenala
  po kategoriji oruzja (bar 5 komada i 20%, ili prvi put); nova ili rasformirana vojska; novi lider po rodu
  oruzja (tenkovi, avioni, PVO...); spisak jedinica koje su iz rezervnog sastava presle u aktivni sastav,
  jedna vest po drzavi sa jedinicom i vojskom (REQ-SW-302, link vodi na vojsku).
- Fabrike, krediti i novac (REQ-SW-278): nove i zatvorene fabrike (vest po drzavi sa imenima i gradovima);
  kompanija uzela ili vratila kredit; kredit izmedju drzava (iznos, kamata, rate) i bespovratna pomoc;
  najvece ulaganje poteza u fabrike, infrastrukturu i univerzitete; modernizacija vojske samo kada najveci
  ulagac potrosi bar 10% budzeta; trgovina oruzjem izmedju drzava (kupci i prodavci).
- Najveca investicija u fabriku (REQ-SW-285): zasebna vest o fabrici sa najvecim ulaganjem poteza (grad,
  drzava, iznos, nivo pre i posle, dobijeno iskustvo). Ulaganja se belezi u `simulation_factory_investments`
  pri ulaganju iz grada ili drzave; starija ulaganja nisu zabelezena.
- Industrija (REQ-SW-275, REQ-SW-282, rubrika "Industrija"): kompanija u krizi / izlazak iz krize, svi novi
  proizvodi poteza u jednoj vesti, ugovori o nabavci potpisani od prethodnog izdanja (vest po drzavi kupcu),
  nestasica u kategoriji, skok prosecne cene za 15%+, novi najveci proizvodjac kategorije, kompanija u novoj
  kategoriji i najveca isporuka poteza.
- Ratna diplomatija (REQ-SW-281): primirje i istek primirja, uslovi mira (reparacije, teritorija, izlazak iz
  konfederacije) u detaljima, ulazak drzave u vec zapocet rat, izlazak iz rata bez mira, godisnjica rata i
  najkrvavija bitka poteza.
- Politika (REQ-SW-283): vlada u egzilu, osnivanje/pristupanje/napustanje/raspustanje konfederacije, uvodjenje
  i ukidanje UN sankcija, isplacene reparacije, prazan trezor UN i promena vecinskog naroda u gradu.
- Ekonomija i rekordi (REQ-SW-284): finansijska kriza (3 poteza u minusu), pad prihoda 3 poteza zaredom,
  prezaduzenost, talas migracija, rekord svih vremena (granice 1, 2, 5 x 10^n), rekordni inzenjer i
  univerzitet na nivou 5, 10, 15...
- Uredjivacka pravila (REQ-SW-276, REQ-SW-280): naslovna ima glavnu vest, do 8 sporednih (najvise 3 iz iste
  rubrike) i 16 kratkih, ostalo je u rubrikama; pri istoj vaznosti prednost ima veca vrednost; najveci rast
  vojske se spaja sa vescu o jacanju vojske; vest koja se ponavlja 3+ poteza zaredom dobija +10 vaznosti i
  oznaku "N. potez zaredom". Uz ostale vijesti stoji kratak pregled drugih tema izdanja.
- Ratno vreme (REQ-SW-305): dok traje bar jedan aktivan rat, sve vesti rubrike Ratovi (bitke, front, mir,
  gubici, modernizacija, trgovina oruzjem, aktivirane jedinice) i vesti o ugovorima za nabavku naoruzanja
  dobijaju +15 vaznosti, pa cesce zavrse na naslovnoj nego u miru. Ogranicenje od 3 sporedne vesti iz iste
  rubrike i dalje vazi.
- Procenti u vestima se zaokruzuju na jednu decimalu; novcani iznosi imaju oznaku valute (EUR), a kategorije
  naoruzanja srpske nazive (npr. "Oklopna vozila").
- UN vesti (REQ-SW-272): ulazak drzave u UN i izlazak iz UN (istupanje ili iskljucenje) su **uvek glavna vest**
  izdanja (sa brojem clanica); zatim zahtev za prijem i odbijen prijem, predlozena rezolucija (predlagac, na koga
  se odnosi, mandat UN vojske, ukidanje ranije rezolucije), usvojena ili odbijena rezolucija sa glasovima za i
  protiv, i odobreni MMF krediti (isplacen ili neisplacen zbog praznog trezora). Predlog odlucen u istom potezu
  objavljuje se samo kao ishod glasanja.
- Vest o usvojenoj rezoluciji (REQ-SW-315) sadrzi **ceo tekst rezolucije** kao zvanicni dokument UN: zaglavlje sa
  brojem i naslovom, predlagac i opis, numerisani clanovi po odeljcima (ranije rezolucije, obaveze clanica,
  ogranicenja, sankcije, mere, mandat UN vojske) i podnozje sa glasovima i datumom. Dokument je na stranama
  „Nastavci i dokumenti“; pretraga arhive pretrazuje i tekst rezolucija.
- Vesti o vladi (REQ-SW-316): kada drzava dobije novog premijera, hronika javlja da je imenovan **mandatar** i
  prikazuje ceo **sastav vlade** (premijer i svih 7 ministarstava sa imenom, nivoom i perkom, upraznjena mesta i
  oznaka "novo"). Imenovanja i odlasci ministara bez promene premijera izlaze kao jedna vest po drzavi, a odlazak
  premijera bez naslednika kao posebna vest. Prvo izdanje posle ove izmene samo belezi postojece vlade.
- Prvo izdanje nema vesti o promenama (nema sa cim da se poredi). Isti dogadjaj se nikad ne ponavlja
  (jedinstven kljuc), a tekst svake vesti je stalan (varijanta se bira iz simulacije, poteza i dogadjaja).
- Izdanje nastaje posle upisa poteza; ako generisanje ne uspe, potez ostaje upisan, a izdanje se napravi
  pri prvom citanju. Procitano izdanje se pamti u pregledacu po simulaciji i igracu.
- Na Komandnom stolu Hronika ima registar izdanja i zaseban novinski čitač. „Čitaj izdanje“ prebaci fokus u sadržaj, a „Na izdanja“ ga vrati na arhivu. Filteri i izabrano izdanje ostaju dostupni po povratku pregledačem (REQ-SW-1308).
- Dosije grada na Komandnom stolu drži navigaciju i raspoloživu kasu iznad radnog prostora. Pregled otvara fabrike,
  univerzitete i infrastrukturu, a dugački registri i detalji pomjeraju se unutar svojih ploča (REQ-SW-635).
- Meni "Hronika" (`/simulations/:id/chronicle`) je arhiva svih izdanja sa pretragom teksta i filterima po
  kategoriji, drzavi i godini.
- Implementacija: `backend/src/chronicle/`, `backend/src/services/chronicle/`,
  `backend/src/repositories/simulationChronicle*Repository.js`, `frontend/src/components/chronicle/`,
  `frontend/src/components/newspaper/` i `frontend/src/utils/newspaper/` (prelom, slike, karte, listanje),
  `frontend/src/pages/SimulationChroniclePage.jsx`; tabele `simulation_chronicle_events` i `simulation_chronicle_editions`.

## Multiplayer simulacija (REQ-036, REQ-SW-227..233)
- Pri kreiranju simulacije bira se tip: **Obicna** (jedan igrac, radi kao do sada) ili **Multiplayer**
  (2-8 igraca). Za multiplayer se unose imena igraca i svakoj drzavi se bira igrac; konfederacija i njene
  clanice pripadaju istom igracu. Kreiranje nije moguce dok neka drzava nema igraca ili neki igrac nema drzavu.
- Igra se na istoj mrezi (LAN): jedan racunar pokrece `./start.sh`, a ostali otvaraju
  adresu prikazanu u Mrežnoj igri. Prije kreiranja partije veza otvara Biblioteku, a na izboru igrača i u čekaonici
  otvara baš tu partiju. Na primjer, `http://192.168.1.5:5173/simulations/42`. Frontend šalje zahtjeve
  na backend istog računara (port 3001).
- Pri ulasku u multiplayer simulaciju bira se igrac na ekranu "Izaberi igrača"; izbor se pamti na tom racunaru
  ("Promijeni igrača" u meniju pauze). PIN ne postoji.
- Ako vodiš konfederaciju, **Odnosi → Članice** prikazuje zahtjeve po roku, važeće i tražene uslove i komande
  za odgovor. **Ekonomija → Konfederacija** ima odvojene kartice za doprinose, pravila i preporuke republikama.
- Igrac otvara i menja samo svoje drzave, vojske i gradove (okupirani grad pripada okupatoru). Tudje drzave,
  gradovi i vojske vide se u tabelama, statistici, na mapi i u ratovima, ali bez linka ka stranici.
- U UN-u igrac predlaze, glasa, salje u trezor i istupa samo za svoje drzave. Glasanje o rezoluciji i prijemu
  moze trajati kroz vise poteza; zatvara se samo automatski kada ZA dostigne 50% + 1, kada PROTIV onemoguci
  vecinu ili kada glasaju sve clanice (nema dugmeta "Zatvori glasanje").
- Kredit drzavi drugog igraca, mirovni sporazum sa drzavama drugih igraca i dodavanje drzave drugog igraca kao
  saveznika u rat postaju **predlog** koji drugi igrac prihvata ili odbija u traci igraca ("Predlozi"). Grant
  ide direktno; dodavanje tudje drzave na suprotnu stranu rata je napad i ne trazi pristanak.
- "Sledeci potez" oznacava igraca spremnim (moze se povuci). Potez se izvrsava kada su svi spremni; bitke se
  obracunavaju po podrazumevanom predlogu bez prozora za odobravanje. Traka igraca se osvezava na 4 sekunde i
  kada je novi potez izvrsen, posle kratkog obavestenja sama ponovo ucitava stranicu kod svih igraca (bez klika;
  dugme "Osvezi odmah" ucitava odmah).
- Rat i bitka (REQ-SW-303): igrac pokrece napad samo svojom drzavom i bira samo svoje jedinice. Kada napadne
  drzavu drugog igraca, odbranu automatski cine sve slobodne aktivne jedinice napadnute drzave (bez Rezerve,
  rezervnog sastava i vec angazovanih jedinica); branilac ih posle moze povlaciti i slati pojacanja.
  Pojacanja, povlacenje i zavrsetak bitke vide se i rade samo za stranu na kojoj igrac ima drzavu, i to samo
  sa sopstvenim jedinicama; naziv protivnicke strane rata menja samo njen igrac.
- AI kompanijama naoruzanja upravljaju iskljucivo njihovi agenti (REQ-SW-233): nema sekcije "Uredi", izmene
  ciljeva, postavljanja parametara agenta ni GM podesavanja trzista; kompanije se mogu samo pratiti.
- GM alati su iskljuceni (kreiranje/izmena/brisanje drzava, izrada mape).
  Simulacija se i dalje moze obrisati sa liste simulacija.

## Vizuelna tema (REQ-SW-234)

- U zaglavlju, desno, nalazi se prekidac **Standardna / Roza**. Izbor se pamti u pregledacu.
- "Roza" menja sve zelene nijanse interfejsa (iste svetline) u paletu: tamne pozadine u sljivu, akcenti u
  malina-roza, svetli detalji u toplu breskva-roza; crvena za greske, plava UN tema,
  zuta upozorenja i boje drzava na mapi ostaju iste. Povratak na "Standardna" vraca originalne boje odmah.
- Implementacija: `frontend/src/components/VisualThemeToggle.jsx`, `frontend/src/utils/visualTheme.js`,
  `frontend/src/utils/themeColorShift.js`, `frontend/src/styles/visual-theme.css`.

## Ekrani nauke, inženjera i razvojnih kompanija (REQ-SW-1740..1750, #1188)

- **Svijet → Inženjeri:** struka, sklonost, radno mjesto i perkovi; filteri po struci, vrsti mjesta i perku. Dok niko nije izabran, desna ploča kaže gdje su inženjeri i šta otvara posao.
- **Svijet → Razvojne kompanije:** sve razvojne kompanije po državama. „Kompanije“ su i dalje proizvođači oružja.
- **Država → Narod:** raspored sa naučnim centrima i razvojnim kompanijama, slobodni po struci i slobodna mjesta.
- **Univerziteti:** usmjerenje na struke i naučni centar uz univerzitet.
- **Vlada:** u prozoru premijera i ministra prosvjete naučne grane, ko ih bira i upozorenja na plafon i pad (REQ-SW-1750).
- **Statistika i izvještaj poteza:** prihod razvojnih kompanija, trošak centara, zbir nivoa tehnologije; nov ili izgubljen nivo otvara Nauku.

Inženjer posao i perkove bira sam; igrač mijenja samo uslove.

## Naučni centri i tehnologija (REQ-SW-1610..1626, #1180)

- **Centar** se gradi na stranici grada (kartica Nauka), uz univerzitet: 80.000 EUR iz kase Obrazovanje, 400 EUR po XP poenu,
  3 mjesta po nivou, oprema 300 EUR po istraživaču i potezu. Ne prelazi nivo univerziteta; u okupiranom gradu ne radi.
- **Tehnologija** pripada državi, a u konfederaciji je zajednička. Industrija diže profit svih fabrika 3,5 % po nivou.
  Računarstvo djeluje samo na prihod razvojnih kompanija (bez njih ne donosi ništa). Od nivoa 8 svaki nivo je još 35 % skuplji.
- **Ko odlučuje:** država bira granu po centru (Država → Nauka ili stranica grada); kad vlada vodi, bira premijer.
  Inženjeri sami biraju hoće li u centru raditi.

### Šest grana (REQ-SW-1695..1702, #1185)

| Grana | Po nivou | Djeluje na |
|---|---|---|
| Industrija | +3,5 % | profit fabrika |
| Računarstvo | +3,5 % | prihod razvojnih kompanija |
| Gradnja | cijena ÷ (1 + 3,5 % × nivo) | infrastrukturu i nove fabrike |
| Energetika | pad ÷ (1 + 12 % × nivo) | fabrike, centre i razvojne kompanije |
| Medicina | smrtnost ÷ (1 + 4 % × nivo) | stanovnike; broj rođenih drugih država se ne mijenja |
| Vojna tehnika | trošak ÷ (1 + 3 % × nivo) | održavanje i modernizaciju naoružanja |

Vrijednost grana po državi 1955, 1970. i 1985: `node tools/mjerac-ekonomije/grane.mjs --folder <folder> --sjeme 1`.


## Mjerač ekonomije (REQ-SW-1570..1578, #1178)

Odigra partije Balkanike 1945 bez servera, sa AI-jem u svim državama, i ispiše: posljednji uloženi EUR, godišnji prihod po
državi i izvoru, rast po periodima, inženjere po vrsti mjesta, tehnologiju i vojsku. Treba samo `npm ci --prefix backend`.
Radi na svojoj bazi i odbija putanju u `backend/data`.

```bash
# kratka provjera: 16 poteza, jedno sjeme (oko minut)
node tools/mjerac-ekonomije/mjeri.mjs --kratko
# puno mjerenje; isti --izlaz nastavlja započeto, pa ide i dio po dio (--potezi 40, pa 100, pa 200)
node tools/mjerac-ekonomije/mjeri.mjs --potezi 200 --sjemena 1,2 --izlaz ../mjerenje
# prije i poslije izmjene na istim sjemenima
git worktree add --detach ../prije origin/dev && npm ci --prefix ../prije/backend
node tools/mjerac-ekonomije/mjeri.mjs --potezi 100 --osnova ../prije --izlaz ../poredjenje
# ili dva već sačuvana mjerenja
node tools/mjerac-ekonomije/uporedi.mjs ../a/sazetak.json ../b/sazetak.json
```

Opcije: `--kod` (koji worktree se mjeri), `--paralelno` (koliko sjemena odjednom). U izlaznom folderu nastaju
`izvjestaj.md`, `sazetak.json`, uz `--osnova` i `razlika.md`. Potez traje 5–15 s po partiji (sporije kako partija odmiče), pa 200 poteza oko 30 minuta; sjemena idu paralelno.
Duga mjerenja mogu na GitHubu: Actions → **Mjerač ekonomije** → *Run workflow* (dugme se pojavljuje kad workflow stigne na
`main`). Nov izvor prihoda, vrsta mjesta ili ponuda dodaje se u `tools/mjerac-ekonomije/registar.mjs`. Polazne vrijednosti:
[`Docs/analysis/ekonomija_polazno_mjerenje.md`](Docs/analysis/ekonomija_polazno_mjerenje.md).

## Razvojne kompanije i limit inženjera u fabrici (REQ-052, REQ-SW-1630..1639, #1181)

- Razvojna kompanija se otvara na stranici grada sa univerzitetom (kartica Privreda): 100.000 EUR, svaka sljedeća u gradu 50 % skuplja. Dvanaest vrsta je u tabeli ispod.
- Zapošljava samo inženjere, 5 po nivou; XP poen 300 EUR, pad 1,5 % po potezu. Inženjer donosi 250 EUR x nivo kompanije^0,25 x nivo inženjera^0,75 (van struke 60 %). U okupiranom gradu ne radi.
- Fabrika prima 1 + nivo inženjera. U započetoj partiji višak ostaje još 8 poteza, pa sam traži novo mjesto.
- Razvojne kompanije nisu proizvođači oružja: modeli naoružanja i njihova tehnologija ostaju kod „Kompanija“ iz menija.

### Vrste razvojnih kompanija (REQ-SW-1720..1727, #1186)

| Vrsta | Struka | Otvara se | Osnova | Posebno (po nivou, najviše) |
|---|---|---|---|---|
| Projektni biro | gradnja | odmah | 250 EUR | |
| Konstrukcioni biro | industrija | odmah | 250 EUR | |
| Energetski inženjering | energetika | energetika 2 | 275 EUR | |
| Farmaceutska laboratorija | medicina | medicina 3 | 300 EUR | |
| Računarska kuća | računarstvo | računarstvo 3 | 325 EUR | |
| Vojnotehnički biro | vojna tehnika | vojna tehnika 3 | 250 EUR | modernizacija oružja jeftinija 1 %, 10 % (država) |
| Urbanistički zavod | gradnja | gradnja 4 | 200 EUR | pad infrastrukture grada manji 5 %, 30 % |
| Zavod za automatizaciju | industrija | industrija 5 | 225 EUR | fabrikama u gradu treba manje radnika 2 %, 15 % |
| Zavod za medicinsku opremu | medicina | medicina 5 | 225 EUR | smrtnost u gradu manja 2 %, 10 % |
| Telekomunikaciona kuća | računarstvo | računarstvo 5 | 300 EUR | ostale kompanije u gradu +2 %, 10 % |
| Institut za nuklearnu energetiku | energetika | energetika 6 | 350 EUR | otvaranje dvostruko skuplje |
| Zavod za raketnu tehniku | vojna tehnika | vojna tehnika 5 | 225 EUR | razvoj novog naoružanja na tenderu jeftiniji 2 %, 20 % (država) |

- Korist se računa po zbiru nivoa kompanija te vrste u kojima neko radi, pa više kompanija ne prelazi granicu.
- Uz granu nauke istog smisla množilac troška ne ide ispod: modernizacija 70 %, smrtnost 75 % (korist nikad ne kvari ono što grana već daje).
- Nova vrsta se dodaje samo u `shared/economy/developmentCompanyCatalog.js`; koristi su u `developmentPerkPolicy.js`.

## Tehnologija pri ulasku u konfederaciju i izlasku (REQ-SW-1680..1687, #1183)

- Prenosi se **nivo** svake grane, a poeni se računaju iznova po stanovništvu, pa manja država izlaskom ne dobija viši nivo.
- **Izlazak i raspad:** svaka bivša članica nosi isti nivo. **Ulazak:** po grani prosjek po stanovništvu, ali ne niže nego
  što je konfederacija imala. **Obnovljena ili ustanička država** kreće sa nivoom države od koje se odvojila.
- Izlazak pa povratak ne daje dobit: vraćaju se poeni koji su pri izlasku skinuti, umanjeni za zastarijevanje.
- Centri i kompanije ostaju u gradu i pripadaju onome ko grad drži. Inženjeri iz drugih članica vraćaju se kući.
- Prije potvrde izlaska igrač vidi šta nosi i šta gubi.

## Struktura repozitorijuma
- `frontend/` - React SPA (Vite)
- `backend/` - Express API + SQLite sloj
- `shared/map/` - zajednicki deterministicki engine teritorijalne mape (backend + frontend)
- `shared/economy/` - zajednicka pravila gradova, stanovnistva, infrastrukture i fabrika (backend + frontend)
- `backend/test/unit|integration|qa/` - testovi po nivoima; `backend/test/helpers/` su njihovi zajednički alati
- `ci/` - alati za CI: izbor testova na koje izmjena utiče, statička analiza i proba pokretanja (REQ-SW-1465)
- `Docs/requirements/` - high-level i softverski requirements
- `Docs/architecture/` - block, runtime i class dijagrami (PUML)
- `Docs/sphinx/` - Sphinx-Needs dokumentacija koja se gradi iz zahtjeva, dijagrama i testova (REQ-SW-1466)
- `Docs/stil/komandni-sto.md` - usvojena pravila izgleda igre (Komandni sto)
- `Automation/` - alati za dokumentaciju (AI ne menja)

## Setup
1. Pokreni setup skriptu iz root foldera:
   `./setup.sh`
2. Skripta instalira dependencies za `frontend/` i `backend/`.

## Dokumentacija
`Docs/sphinx/izgradi.sh` gradi Sphinx-Needs sajt u `Docs/build/html/index.html`: zahtjeve, dijagrame i testove povezane u
oba smjera, sa stranom Sljedivost. Treba Python 3, Java i Graphviz; PlantUML i Python pakete skripta sama preuzima.
Pri svakom izdanju dokumentacija se objavljuje na https://bagi002.github.io/ARMISKOP/dokumentacija/ (REQ-SW-1466).

## Izdanje nove verzije
Na GitHub-u: Actions → **Izdanje** → *Run workflow* → vrsta izdanja. Workflow provjeri `dev`, podigne verziju, spoji `dev` u
`main`, napravi tag i GitHub Release i objavi dokumentaciju (REQ-SW-1468). Spajanje u `dev` za to vrijeme ne prekida izdanje. Sa uključenom **Probom** ništa ne objavljuje.
Nov Issue sređuje GitHub Copilot, kad je postavljen secret `COPILOT_PAT` (REQ-SW-1474).
**Noćna provjera** svake noći pokreće sve provjere na `dev` i `main` (REQ-SW-1467). Detalji: `CONTRIBUTING.md`.

## Mir u ratu za nezavisnost

U detaljima rata otvori mirovni sporazum. Za trajni mir izaberi priznanje
nezavisnosti ili povratak republike u konfederaciju. Sporazum potpisuju
konfederacija i republika, a okupirane zone se vraćaju zvaničnim vlasnicima.
Za privremeni prekid borbi izaberi primirje i odredi trajanje.

Popravka partije BALKANIKA (253) iz prijave #121 ima pregled i upis.
Pregledaj plan komandom `node backend/scripts/repairSecessionPeace253.js`.
Dok je igra ugašena, dodaj `--apply` za upis uz rezervnu kopiju SQLite baze.
Skripta provjerava da je partija na potezu 110 i da sporazum 16 odgovara prijavi.

Pri otvaranju grada ili države sa mape, povratak na mapu obnavlja izabrani entitet ako je i dalje vidljiv, sloj prikaza i položaj kamere iz trenutka izbora.

Države i gradove koje mapa prikazuje moguće je izabrati i tastaturom: dugme „Pronađi“ na traci alata otvara u desnom detalju pretragu sa listom (strelice, Enter, Esc), a izbor otvara isti sažetak kao klik na mapi. Lista ne otkriva ništa što mapa ne prikazuje (magla rata, isključeni slojevi).

## Pokretanje
1. Pokreni aplikaciju iz root foldera:
   `./start.sh`
2. `start.sh` se uvijek izvrsava sa grane `main` (REQ-SW-734): ako je aktivna druga grana i nema nesacuvanih izmjena
   pracenih fajlova, sam radi `git switch main` (bez pull-a) i nastavlja; sa izmjenama ispisuje poruku i staje (exit 1).
   Ispisuje granu i kratki commit koji se pokrece.
   Na `main` grani skripta povlaci najnoviji `origin/main` sa GitHub-a (samo fast-forward, bez merge-a, stash-a ili
   prisile) i ponovo se pokrece. Ako GitHub ima noviji main, a osvjezavanje ne uspije (izmjene u pracenim fajlovima
   koje bi update pregazio, ili main koji se razisao), skripta staje sa greskom (exit 1), objasni razlog i sta uraditi,
   i ne dira nista. Ako GitHub nije dostupan (offline), ispisuje upozorenje i pokrece lokalni main.
   Ako update promijeni `package.json`/`package-lock.json`, pokreni `./setup.sh` prije sljedeceg pokretanja.
   Trenutna verzija igre je **2.31.1** (fajl `VERSION`, `backend/package.json`, `frontend/package.json`);
   `start.sh` ispisuje verziju sa vrha `main` grane.
3. `start.sh` startuje backend na `http://localhost:3001` i frontend na `http://localhost:5173`,
   ispisuje **Feedback board** (`http://localhost:3001/feedback-board/`) i link na
   **GitHub Issues** (tiketi; REQ-SW-636/639/724). Tok rada: `CONTRIBUTING.md`.
4. Za kreiranje Issue-a iz igre podesi `ARMISKOP_GITHUB_TOKEN` / `GITHUB_TOKEN` ili `gh auth login`.

## Scenarij Balkanika (REQ-SW-564, REQ-SW-848, REQ-SW-1245)
Scenario **Balkanika** (ranije "Balkan 1960" pa "Balkan 1950", Issue #327 / #618) podrazumijevano pocinje
**1945.** godine (id `balkan-1950` ostaje zbog postojecih partija):

- republike FNRJ na startu daju **100%** bruto prihoda federaciji i univerziteti su im pod KF
  (`universityControl: federal`);
- rasporedi stava republika, ciljeva drzava i politike KF pocinju 1945, kasnije istorijske godine su iste;
- pocetni odnosi FNRJ su iz 1945 (prije razlaza sa Informbiroom; gradjanski rat u Grckoj);
- u UN su na startu samo osnivacice FNRJ i Grcka (Albanija, Bugarska, Madjarska i Rumunija clanstvo traze u igri);
- partije kreirane kao "Balkan 1960" ili "Balkan 1950" rade dalje: stari id `balkan-1960` i imena
  "Balkan 1960" / "Balkan 1950" vode na isti scenario, a postojece partije se ne mijenjaju.

Jednokratna seed skripta pravi novu simulaciju "Balkanika" sa ugradjenom
mapom FNR Jugoslavije i susjeda:

- FNR Jugoslavija — igrac (mandati iskljuceni)
- Bugarska, Grcka, Albanija, Rumunija — Full AI

Pokretanje (backend mora biti zaustavljen ili baza dostupna za pisanje):

```bash
cd backend && node scripts/seedBalkan1950.js
```

Skripta ispisuje `simulationId` i putanju mape `/simulations/<id>/map`.

### Pregled privrede i migracija (REQ-SW-810)

Skripta čita SQLite bazu i ispisuje JSON izvještaj za do deset godina partije
Balkan 1960 (start 1960) ili Balkan 1950 (start 1950). Putanja u primjeru može biti kopija baze, a 253 je ID partije.

```bash
python3 backend/scripts/auditBalkan1960.py backend/data/armiskop.sqlite 253 --years 10
```

Godišnji iznos je `null` kada nedostaje četvrtina ili podatak iz tog perioda.
Pri računanju svjetskog zbira bruto prihoda izostavi federacije jer se njihov
prihod od doprinosa već nalazi u bruto prihodu njihovih članica. Svjetski
broj selidbi obuhvata sve evidentirane kanale, uključujući selidbe među
državama. Mjeri selidbe, pa se ista osoba može pojaviti više puta.

### Istorijski gradovi i teritorijalne pretenzije (REQ-SW-710..712)
- Mapa sa spiskom imena gradova stvara **svaki** imenovani grad (do 40 po teritoriji); broj po povrsini
  vazi samo bez imena. `population` u `scenario.cities` je istorijska velicina grada i odredjuje koliki
  dio stanovnistva drzave dobija grad.
- Balkan 1950 ima 240 gradova, uključujući Nevesinje, Konjic i Prijepolje, plus veće nedostajuće centre
  kao što su Kruševac, Loznica, Požarevac, Ptuj, Čakovec, Pernik i Braila. U šest jugoslovenskih republika
  model raspoređuje isti ukupni broj stanovnika prema veličini opština i gradskih područja iz popisa 1961.
  Pojedina mjesta predstavljaju okolnu opštinu. Izmjene se primjenjuju pri kreiranju nove partije.
- Geografski obuhvat uključuje Krajinu, Slavoniju, Bosnu, Vojvodinu, Sandžak, Kosovo i zapadnu Makedoniju,
  Pirin, Egejsku Makedoniju, Zapadnu Trakiju, Sjeverni Epir, Erdelj i Dobrudžu, sa sastavom po popisima
  1956-1961 i ciljevima po periodima (npr. Srbija: RSK/RS od 1990, Kosovo od 1998; Grcka: Sjeverni Epir,
  jace za vrijeme hunte; Albanija: Republika Kosovo 1997-2008).
- Cilj **Teritorijalna pretenzija** (`control_cities`) je trajan: drzava koja drzi trazeni grad daje povod
  za rat, a u ratu protiv nje ministar odbrane dodaje vojsci "Zauzmi gradove" ispred napada.
- Novi gradovi u gotovu mapu (pa osvjezavanje scenarija):

```bash
node backend/scripts/maps/addPresetCities.js balkan-1950
node backend/scripts/maps/applyPresetNationalities.js
```

- Partija u toku (prvo bez `--apply` za pregled; `--apply` pravi kopiju baze u `backend/data/backups`):

```bash
node backend/scripts/addSimulationCities.js <simulationId> balkan-1997-live --apply
node backend/scripts/setSimulationGoals.js <simulationId> balkan-1997-2011 --apply
# samo partija 253: ponistava preuranjene ustupke SFRJ Hrvatskoj (REQ-SW-741); prije upisa ugasi igru
node backend/scripts/repairCroatiaConcessions253.js --apply
# samo partija 253: ustupci iz poteza 88/89 po postepenim pravilima (REQ-SW-744, Issue #83)
node backend/scripts/repairKfConcessions253.js --apply
```

### Postepeni ustupci KF clanicama (REQ-SW-744)
- KF po jednom pregovoru smanjuje doprinos najvise 2-8 procentnih poena (velicina zavisi od pritiska).
- Vojska clanice raste u koracima 2-6% vojske KF, ukupno najvise 15% vojske KF; nikad bez ogranicenja.
- UN se nikad ne daje kao kontra; jaka clanica ispod praga dobija mali budzetski ustupak bez vojske.

### Pregovaracka moc clanice (REQ-SW-745)
- KF se opire ustupcima koliko moze, a nezavisnosti jos vise; ista formula vazi za AI i igraca.
- Moc clanice = snaga (prema ostalim clanicama) x odlucnost (zelja za nezavisnoscu, teznja republici) x ogorcenje (los odnos).
- Spremnost KF = moc + dobra volja (dobar odnos lojalne clanice) + prijetnja izlaskom (samo jaka clanica je vjerodostojna) - otpor
  (osnova, klima clanica, vec dati ustupci). Do 0 odbijanje, zatim samo budzet, od 25% i vojska u malom koraku.
- Ustupak popravlja odnos KF-clanica srazmjerno onome sto se da, i kad ga republika nije trazila (REQ-SW-1517): 1 za svaki procentni
  poen manjeg doprinosa, 10 za UN, do 16 za vojsku i naoruzanje, po 3 za stepen autonomije univerziteta i spoljnih poslova. Na zahtjev
  je najmanje +3. Povucen ustupak odnosi koliko je donio. Promjena doprinosa pomjera i stav clanice srazmjerno (REQ-SW-1531): 10
  procentnih poena manje je stav za 3 blizi konfederaciji i 2 manje zelje za nezavisnoscu, vise doprinosa isto toliko u drugom smjeru,
  svejedno da li odjednom ili u vise koraka. Kartice „Doprinosi“ i „Pravila republika“ pokazuju promjenu odnosa prije cuvanja.
- Odbijen zahtjev daje odnosu -6. AI KF bira rat na proglasenje nezavisnosti vec ispod odnosa -10
  (jaka clanica spusta prag ka miru).
- Kartica "Stav KF prema tebi" pokazuje moc u pregovorima i sta KF sada nudi.

### Uravnotezen AI budzet (REQ-SW-715)
- Premijer odmjerava kase po tezini profila x situaciji (nezaposlenost, univerziteti, infrastruktura) - postepeno,
  bez praga koji prebacuje sav novac na jednu stranu.
- Kada ministri traze vise nego sto ima, svako dobija dio po tezini (najvise koliko trazi); visak priliva dijele
  sva civilna ministarstva koja nesto traze; posle prvog budzeta procenti se mijenjaju postepeno (30% inercije).
- Obrazovanje nikad ne ostaje bez prvog univerziteta (Cuvar se ne koristi dok ga nema; mala drzava stedi za njega);
  ministar odbrane u miru trazi vise kada je neprijateljski susjed jaci.

### UN taksa i prihod UN (REQ-SW-717)
- Kada u UN nema vazece takse, AI ministar spoljnih poslova predlaze rezoluciju "Budzet UN: taksa X%"
  (X = parametar "Prihvata UN taksu za sve do", podrazumijevano 1%); ostale AI clanice glasaju za cistu taksu u toj
  granici bez obzira na odnos sa predlagacem. Iskljucuje se parametrom "Predlaze UN taksu kada UN nema prihod".
- Statistika -> Drzave: sacuvane konfiguracije drzava su kvadratici kao imena drzava (klik primijeni, x obrisi,
  "+ Sacuvaj izbor"), bez posebnog padajuceg izbornika (REQ-SW-716).

### Unapredjeni AI agenti (REQ-SW-718..720)
- General: u miru gradi brigade (vec od 2 bataljona, radijus x3) i rasporedjuje garnizone po cijeloj teritoriji.
- Ministar industrije: novac ide na najjeftinije radno mjesto u drzavi, ukljucujuci nove fabrike u gradovima bez posla.
- Ministar infrastrukture: prvo gradovi gdje rodjeni najvise vrijede (infrastruktura x zaposlenost).
  Nema najviseg nivoa (REQ-SW-759): svaki sledeci poen kosta vise, pa novac ide drugdje kad se grad vise ne isplati.
- Ministar spoljnih poslova: novac za grantove trazi ponudom (REQ-SW-1525); glasa o MMF kreditima; skuplja MMF zahtjeve u paket
  rezolucije (MMF samo za clanice UN); drzava druge nacije ne ulazi u konfederaciju samo zbog dobrog odnosa.

### Dopune AI agenata (REQ-SW-728..732)
- Premijer prebacuje industriju sa Profitera na Zaposljavaca vec iznad 5% nezaposlenosti, pa i gradovi bez fabrike
  dobijaju posao (REQ-SW-728).
- Drzava sa nacionalnim ciljem "Saveznistvo" zaista nudi savez ciljnoj drzavi, uz prag odnosa nizi za 5 (REQ-SW-729).
- General u RV i PVO pravi puk vec od 2 eskadrile istog tipa (REQ-SW-730).
- Bataljon koji nema partnera za novu brigadu ulazi kao peta jedinica u najblizu punu brigadu, umjesto da ostane
  neposredno pod KoV (REQ-SW-731).
- Prazan izvjestaj popune ili reorganizacije sada objasnjava zasto nema radnji (iznad praga popune, Rezerva nema
  kategorije, pune brigade, premalo jedinica za puk/brigadu, predaleko za radijus); isto i za ministra odbrane bez vojske
  (REQ-SW-732).

### Prijem u konfederaciju (REQ-SW-733)
- Nova clanica ulazi samo uz 2/3 glasova svih clanica. AI clanica je za kada joj je odnos sa kandidatom bar 50;
  igrac-clanica dobija depesu "Glasaj za / Glasaj protiv" i ima taj potez da odgovori.
- Drzava druge nacije u miru ulazi samo ako su sve clanice sa njom u dobrim odnosima.
- Drzava nastala ustankom protiv clanice (REQ-SW-775): AI clanici se od odnosa sa njom oduzima pola dobrog odnosa sa
  napadnutom clanicom, a stav prema konfederaciji dodaje ili oduzima do 10 poena. Igrac glasa slobodno.
- Za takvu drzavu (REQ-SW-797) ne vazi opsti prag odnosa ni 2/3: napadnuta clanica ne glasa (nema veto), a dovoljna
  je polovina ostalih clanica; AI clanica je za kada joj je ta podrska veca od 0.

### Ustanak na teritoriji konfederacije (REQ-SW-795, REQ-SW-796, Issue #158)
- AI konfederacija ponavlja ponudu posredovanja na svaka 4 poteza dok rat traje (prvi put poslije 12 mjeseci ustanka).
- Legitimitet ustanka: bar 12 mjeseci, drzi grad iz ustanka i nema manje teritorije nego prije 4 poteza.
- Kada rat traje bar 36 mjeseci, a ustanak je legitiman, ponuda je "Rjesenje rata": mir po trenutnom drzanju
  teritorije i prijem ustanika u konfederaciju (doprinos iz njihovog `foreign.confederation`). AI strane pristaju;
  drzave igraca odlucuju same. Ako ustanici gube rat, rjesenja nema.
- Brojke su konstante u `shared/confederation/uprisingSettlementPolicy.js` i cekaju potvrdu vlasnika.

### Prijem ustanika i poslije mira (REQ-SW-806, Issue #182)
- Dok ustanici drze grad iz ustanka protiv clanice i nisu clanica, AI konfederacija i poslije mira trazi njihov prijem:
  najvise jedna ponuda na 4 poteza, i to samo kada glasanje clanica moze proci.
- Stepen raste sa svakim uzastopnim odbijanjem: ponuda prijema -> ponuda pod pritiskom (odnos -10) -> ultimatum.
  Odbijen ili istekao ultimatum daje -25 odnosa i konfederaciji povod za rat (kao obican ultimatum).
- AI ustanici pristaju kada imaju ukljucen pristup konfederaciji; pod pritiskom i uz odnos bar 0; na ultimatum i kada je
  konfederacija bar 2 puta jaca. Drzava igraca dobija depesu "Ponuda prijema" i odlucuje sama.
- Prihvatanjem nastaje zahtjev za pristup (doprinos iz `foreign.confederation` ustanika). Glasaju clanice po REQ-SW-797,
  a na ponudu konfederacije AI clanica je za uz podrsku bar -25. Konstante: `shared/confederation/uprisingAdmissionPolicy.js`.

### Konfederacija i prekinut obracun (REQ-SW-722, REQ-SW-723)
- Odnosi -> Konfederacija: uz svaku clanicu se vidi doprinos, UN i vojska koje joj KF dozvoljava.
- Ako se server restartuje usred obracuna, AI faze tog poteza (premijer, ministri, generali, odgovori AI drzava)
  se dovrse na pocetku sledeceg obracuna.

## Scenarij Balkan 1997 (REQ-SW-640)
Ugradjena mapa bez Jugoslavije (startYear 1997): Slovenija, Hrvatska, BiH
(konfederacija Republika Srpska + Federacija BiH, Dayton granica), Srbija
(ukljucujuci Kosovo), Crna Gora, Makedonija, Bugarska, Grcka, Albanija,
Rumunija i Madjarska. Svaka teritorija je povezana, bez eksklava (RS preko Brckog).
Default: RS i FBiH smiju samo policiju do 500 vojnika (`armyLimit` 500;
Policija Republike Srpske / Policija Federacije BiH) i bez prava na UN;
BiH (KF) je pocetna UN clanica (`scenario.unMembers`; Srbija i Crna Gora nisu).
Planirana imena: OS BiH, Vojska Srbije, Vojska Crne Gore i nacionalne vojske
ostalih drzava. Limit 500 je pocetni; AI/igrac moze kasnije traziti promjenu
prava. AI KF maksimalno opire davanju UN republikama (odnos bar 95). Na
Odnosima clanica vidi karticu „Obaveze ka konfederaciji“ (REQ-SW-646); link
otvara budzet KF samo za pregled raspodjele i toka novca (REQ-SW-651).
Na Stabu clanica dobija obavjestenje o potrosnji KF u proslojm potezu, a na
Ekonomiji KF (i Toku novca drzave) kompaktan red „prosli potez“ sa dugmetom
Detalji otvara modal akcija i grupa (REQ-SW-656, REQ-SW-660, REQ-SW-663).
Dolazni predlozi sporazuma i ujedinjenja iskaču na Sredistu kao dosije
(REQ-SW-661); depese/pisma i dalje preko ladice depesa. U januaru svake 2.
godine igrac-clanica dobija depesu da predlozi uslove ka KF (REQ-SW-662).
Depesa pokazuje koliko KF sada prihvata (najveci korak smanjenja doprinosa i sta KF tada daje, istom odlukom
kao stvarni zahtjev) i unaprijed upisuje taj doprinos; veci zahtjev KF cesto racuna kao odbijanje (REQ-SW-1312).
AI KF odgovara u sljedecem potezu, igrac ili GM do isteka roka; odgovor stize
kao depesa, a stanje predloga je na Odnosima u „Obaveze ka konfederaciji“
(REQ-SW-664).
Novi potez se objavljuje tek kada se zavrse AI faze i hronika; novine se tada
otvaraju odmah, bez cekanja prelaznog ekrana (REQ-SW-665). Ako se nešto promijenilo na mapi, prije novina se preko ekrana
otvara **prikaz poteza** (REQ-SW-1378): jedinice klize do novih mjesta, osvojena teritorija mijenja boju, a nova bitka se
istakne. Zatvara se sam, odmah uz Enter ili Esc, a klik na mapu prikazuje kraj i ostavlja mapu otvorenu. „Ponovi potez“ na
traci alata mape pušta isti prikaz još jednom. Uz smanjeno kretanje prikaz se ne otvara sam.

Rat, pad glavnog grada, nezavisnost, mir i savez tvoje države ili susjeda prije Hronike dobijaju **cijeli ekran**: boje strana,
naslov, posljedicu i jednu radnju (REQ-SW-1439). Prikazuje se najviše jedan po potezu, a ostali su u izvještaju. Zatvaraju ga
Enter, Esc i klik.

Kada zatvoriš Hroniku, otvara se **izvještaj poteza** (REQ-SW-1382, REQ-SW-1383): stvarno i najavljeno stanje kase sa svakom
stavkom (zbir je uvijek jednak stvarnoj promjeni), šta je propalo, šta traži odgovor, šta se desilo kod nas i jedna vijest iz
svijeta. Ostaje otvoren dok ga ne zatvoriš. „Riješi zahtjeve“ otvara prvi zahtjev; depeše i pošta se za taj potez više ne
otvaraju same. „Izvještaj poteza“ na Središtu ponovo otvara posljednji izvještaj. Sa više država biraš zbir ili jednu državu.
GM partija zadržava kratki sažetak. API: `GET /api/simulations/:simulationId/multiplayer/turn-report`.

Dok obracun traje,
preko igre stoji ekran „Obrada poteza“ sa pješčanim satom, preletima i brojevima prelaza. Faze se označavaju
kad ih potvrdi status partije. Uz smanjeno kretanje prikaz miruje (REQ-SW-666).
Granicu mjesta uzeg od celije mijenjaj u `borderFixes` konfiguracije, ne u preset JSON-u.
RS nema suzenja od jedne celije, a mapa nema zatvorenog mora (crtalo bi se kao krug).
Poslije regeneracije samo osvjezi stranicu: katalog sam ucitava izmijenjen fajl.
Seed stavlja BiH kao igraca, ostale Full AI:

```bash
# regeneracija mape (treba i ne_10m_admin_0_countries.geojson u scripts/maps/data):
node backend/scripts/maps/buildRealMapPreset.js \
  backend/scripts/maps/configs/balkan-1997.json backend/scripts/maps/data

cd backend && node scripts/seedBalkan1997.js
```

## Direktno pokretanje po komponenti
- Backend:
  - `cd backend`
  - `npm run dev`
- Frontend:
  - `cd frontend`
  - `npm run dev`

## Automatska migracija starenja naoruzanja (weapon-aging-v2)

Pri prvom pokretanju backenda posle ove izmene `initializeDatabase` jednokratno
(marker `weapon-aging-v2` u tabeli `armiskop_data_migrations`):

- pravi kopiju baze u `backend/data/backups/before-weapon-aging-v2-<vreme>.sqlite`
  (ako postoji naoruzanje);
- rekonstruise originalne parametre market ponuda i datum kupovine stackova iz
  starih faktora po potezu (stara pravila su gomilala godisnje procente na svaki potez);
- upisuje bazne parametre, `purchase_month`, `refit_months = 0` i trenutne performanse
  `baza x stanje`; cenu ponovo racuna trigger;
- dodatni marker `weapon-aging-v2-withdrawn` postavlja povucenim ponudama stanje sa
  datuma povlacenja.

Za vracanje stanja dovoljno je zaustaviti backend i vratiti kopiju iz `backups`.

## Jednokratna HELTH migracija i reset Bitke za Kasarne

Komanda `cd backend && npm run migrate:weapon-health` namenjena je tacno
kontrolisanoj migraciji postojece baze. Pre prve izmene pravi SQLite backup u
`backend/data/backups/`, a zatim u jednoj transakciji:

- mnozi HELTH svih army stackova i svih aktivnih/povucenih market stavki sa 2;
- vraca simulaciju 9 / rat 17 / bitku 12 na stanje pre prvog kruga;
- vraca 24 obrisana hrvatska stacka (669 primeraka) i ponovo zakljucava svih 9
  angazovanih jedinica;
- ponistava prenos 12877 km2, brise krug i gubitke te vraca front na 0;
- provjerava referencijalni integritet i upisuje idempotentni audit marker.

Skripta odbija izvrsavanje ako zateceni snapshot, teritorije ili identiteti ne
odgovaraju analiziranom stanju. Ponovno pokretanje ne duplira HELTH jos jednom.
Konkretan rezultat i backup status dokumentovani su u
[`Docs/reports/weapon_health_x2_battle12_reset.md`](Docs/reports/weapon_health_x2_battle12_reset.md).

## Ciljane backend provere
- Testovi po nivoima: `npm --prefix backend run test:unit`, `test:integration` i `test:qa`. Samo ono na šta utiču izmjene
  grane: `npm --prefix backend run test:izmjene`. Statička analiza: `npm ci --prefix ci && node ci/staticka.mjs` (REQ-SW-1465)
- Pravila kompanija, nabavke i ucenja parametara, teritorijalne osnovice, UN sankcijskih procenata i atomskog batch transfera: `cd backend && npm test`
- Iste komande pokrivaju i borbeni model: AIR/GROUND formule, dozvoljene ciljeve, balans gubitaka
  gubitaka, pomeranje fronta, golden fixture krugove, kompletan zivotni ciklus rata i bitke i logiku wizarda
- Univerziteti i inzenjeri: `cd backend && node --test test/unit/educationPolicies.test.js test/integration/education.test.js test/integration/educationChronicle.test.js test/integration/universitySkillWeights.test.js test/integration/knowledgeIndex.test.js`
- Integracioni testovi rata i bitke rade nad privremenom bazom preko `ARMISKOP_DB_PATH` i ne diraju `backend/data/armiskop.sqlite`

## API (inicijalni)
- `GET /api/health` - provera statusa backend-a
- `GET /api/simulations` - lista simulacija
- `GET /api/simulations/:simulationId` - detalji simulacije (drzave, vojske i arhiva starog kataloga marketa)
- `GET /api/simulations/:simulationId/multiplayer/status` - igraci, spremnost za trenutni potez i predlozi (multiplayer)
- `POST|DELETE /api/simulations/:simulationId/multiplayer/ready` - igrac je spreman / povlaci spremnost; kada su svi spremni potez se izvrsava
- `POST /api/simulations/:simulationId/multiplayer/proposals/:proposalId/accept|reject` - odgovor na predlog koji trazi pristanak
- U multiplayeru svaki zahtev nosi zaglavlje `X-Player-Id`; nedozvoljena radnja vraca 403, a radnja koja trazi pristanak 202 `{ proposal, pendingConsent }`
- `GET /api/simulations/:simulationId/next-turn/battle-preview` - predlog obracuna kruga svake aktivne bitke (bez upisa)
- `GET /api/simulations/:simulationId/chronicle/editions?q=&category=&stateId=&year=` - arhiva izdanja hronike (filtrirano)
- `GET /api/simulations/:simulationId/chronicle/editions/latest` - izdanje trenutnog poteza (pravi se ako nedostaje)
- `GET /api/simulations/:simulationId/chronicle/editions/:turnNumber` - izdanje odredjenog poteza
- `GET /api/simulations/:simulationId/economy` - stanovnistvo sveta, drzave i gradovi (nezaposlenost, procena prihoda)
- `GET /api/simulations/:simulationId/states/:stateId/economy` - drzava sa pokazateljima (i `turnIncome`, `turnIncomeBreakdown`, `gdpPerCapita`) i spiskom gradova
- `GET /api/simulations/:simulationId/states/:stateId/finances` - kartica "Ekonomija": rashodi i prihodi po kategorijama i grupama za tekuci, poslednji i prethodni potez (`expenses`, `incomes`), krediti i potrazivanja (`debts`), placanja UN (`un`), odlivi sledeceg obracuna (`obligations`), prilivi sledeceg obracuna (`incomeForecast`) i odrzavanje po naoruzanju (`armyUpkeep`); tekuci potez ima i `estimated` (procena po kategoriji); `budgets` (kase po budzetu: stanje, procenat, minimum, obaveze, ocekivani prihod)
- `POST /api/simulations/:simulationId/states/:stateId/budget-shares` - procenti priliva po kasama `{ shares: { military, education, industry, infrastructure, foreign } }` (zbir 100; ispod minimuma se automatski podize)
- `POST /api/simulations/:simulationId/states/:stateId/budget-pots/transfer` - prenos izmedju kasa iste drzave `{ from, to, amount }`
- `GET /api/simulations/:simulationId/states/:stateId/army-budgets` - budzeti vojski: kasa Vojska, nerasporedjeni dio (`unassigned`), po vojsci procenat, stanje, obaveze (`salary`, `upkeep`, `installments`, `total`), `spendable`, `coverageTurns`, `lastTurnExpenses`
- `POST /api/simulations/:simulationId/states/:stateId/army-budgets/shares` - procenti priliva vojski `{ shares: { armyId: percent } }` (zbir najvise 100)
- `POST /api/simulations/:simulationId/states/:stateId/army-budgets/transfer` - prenos `{ fromArmyId | null, toArmyId | null, amount }` (null = nerasporedjeni dio; iznos bilo koji pozitivan do stanja izvora, UI korak 0.01 EUR)
- `GET /api/simulations/:simulationId/states/:stateId/government` - vlada drzave (funkcije, doprinosi, bonusi, kandidati)
- `POST /api/simulations/:simulationId/states/:stateId/government/appoint` - imenovanje `{ post, engineerId }`
- `POST /api/simulations/:simulationId/states/:stateId/government/dismiss` - razresenje `{ post }`
- `GET /api/simulations/:simulationId/states/:stateId/government/directives/:ministry` - mandat ministra (`industry`, `infrastructure`, `education`), ulaz za pregled i izvestaji
- `POST /api/simulations/:simulationId/states/:stateId/government/directives/:ministry` - cuvanje mandata `{ directive }`
- `GET /api/simulations/:simulationId/states/:stateId/government/mandates/:post` - mandat funkcije (opcije, v.d., dozvola premijeru, istorija)
- `POST /api/simulations/:simulationId/states/:stateId/government/mandates/:post/options/:optionKey` - opcija `{ enabled?, params? }`
- `POST /api/simulations/:simulationId/states/:stateId/government/mandates/:post/settings` - `{ premierMayTune }`
- `GET /api/simulations/:simulationId/states/:stateId/government/pending-decisions` - odluke na cekanju i nedavno rijesene
- `POST /api/simulations/:simulationId/states/:stateId/government/pending-decisions/:decisionId/confirm|reject`
- `POST /api/simulations/:simulationId/states/:stateId/infrastructure` - ulaganje `{ points }` u sve gradove drzave
- `POST /api/simulations/:simulationId/states/:stateId/factories/invest` - isti broj XP poena `{ points }` svakoj fabrici drzave
- `GET /api/simulations/:simulationId/factories` - sve fabrike svih drzava sa zbirom
- `GET /api/simulations/:simulationId/statistics` - istorija drzava (teritorija, stanovnici, budzet, poeni, kategorije) i vojski (poeni, kategorije) po potezima
- `GET /api/simulations/:simulationId/cities/:cityId` - grad sa fabrikama, cenama i budzetom drzave
- `PATCH /api/simulations/:simulationId/cities/:cityId` - promena imena grada `{ name }`
- `POST /api/simulations/:simulationId/cities/:cityId/capital` - grad postaje glavni grad svoje drzave
- `POST /api/simulations/:simulationId/states/:stateId/capital` - promena glavnog grada drzave `{ cityId }`
- `POST /api/simulations/:simulationId/cities/:cityId/infrastructure` - ulaganje `{ points }`
- `POST /api/simulations/:simulationId/cities/:cityId/factories` - izgradnja fabrike `{ name? }` (bez imena:
  predlog iz skupa imena fabrika; `GET .../cities/:cityId` vraca `suggestedFactoryName`)
- `PATCH /api/simulations/:simulationId/cities/:cityId/factories/:factoryId` - preimenovanje fabrike `{ name }` (409 `factory_name_taken`)
- `POST /api/simulations/:simulationId/cities/:cityId/factories/:factoryId/invest` - ulaganje XP poena `{ points }` u fabriku
- `POST /api/simulations/:simulationId/next-turn` - izvrsavanje sledeceg poteza (odobreni obracun bitaka, budzet,
  degradacija i datum; posle upisa sednica uprave kompanija i izdanje hronike); kada postoje bitke za obradu,
  telo mora sadrzati `battleRounds`:

```json
{
  "battleRounds": [
    {
      "battleId": 12,
      "snapshotToken": "9f1c20ab",
      "frontPositionAfter": 25,
      "attackerLosses": [{ "stackId": 301, "lostQuantity": 1 }],
      "defenderLosses": [{ "stackId": 402, "lostQuantity": 3 }]
    }
  ]
}
```

  Bez odobrenja API vraca 409 `battle_round_approval_required`; ako se stanje bitke promenilo posle
  predloga vraca 409 `battle_round_stale`, a nevalidna korekcija 400 bez ikakve promene.
- `GET /api/simulations/:simulationId/map` - mapa simulacije (`map` je `null` ako ne postoji), drzave sa bojama i podrucja aktivnih bitaka
- `POST /api/simulations/:simulationId/map` - "Napravi mapu" za postojecu simulaciju: `{ seed, anchors, colors }`; pravi backup baze, 409 `map_exists` ako mapa vec postoji
- `POST /api/simulations` prima opciono `map: { seed, anchors }` i `color` po drzavi/clanici; bitka u simulaciji sa mapom zahteva
  `mapPlacement: { x, y, widthFactor }` (greske `battle_map_placement_required`, `battle_states_not_bordering`, `battle_border_reserved`)
- `GET /api/simulations/:simulationId/wars` - pregled ratova, metrika i aktera dostupnih za novi rat
- `POST /api/simulations/:simulationId/wars` - atomsko kreiranje rata i pocetnih ucesnika na obe strane
- `GET /api/simulations/:simulationId/wars/:warId` - detalj rata: strane, bitke, sporazumi, hronologija i raspolozive snage
- `PATCH /api/simulations/:simulationId/wars/:warId` - izmena naziva rata i citljivih naziva strana
- `POST /api/simulations/:simulationId/wars/:warId/participants` - dodavanje novih aktera na izabranu stranu aktivnog rata
- `POST /api/simulations/:simulationId/wars/:warId/peace-agreements` - delimicni/sveobuhvatni mir ili prekid vatre sa tipizovanim odredbama
- `GET /api/simulations/:simulationId/wars/:warId/battles/:battleId` - detalj bitke: snage, krugovi i gubici;
  bitka susreta i `contact` (centar, radijus, snaga i referentna snaga strana, pragovi)
- `PATCH /api/simulations/:simulationId/wars/:warId/battles/:battleId` - promjena imena bitke (`{ "name": "..." }`)
- `GET|PUT /api/simulations/:simulationId/battle-rules` - pravila bitaka simulacije (PUT nije dozvoljen u multiplayeru)
- `GET|POST /api/simulations/:simulationId/air-bases` - vazduhoplovne baze (`{ "stateId": 1, "cell": 1234 }`)
- `POST /api/simulations/:simulationId/wars/:warId/battles/:battleId/withdrawals` - povlacenje izabranih aktivno angazovanih jedinica jedne strane
- `POST /api/simulations/:simulationId/wars/:warId/battles/:battleId/conclude` - zavrsetak bitke na zahtev napadaca ili odbrane

### Mirovni sporazum i odredbe

Sva tri tipa zahtevaju `name`, `scope`, `expectedVersion` i najmanje jednog aktivnog potpisnika sa obe
strane. `partial` dodatno zahteva `exitingParticipantIds`, `comprehensive` automatski izvodi sve aktivne
ucesnike, a `ceasefire` zahteva `ceasefireDurationMonths` od 3 do 120 u koracima od 3 meseca. Dok prekid
traje, rat i aktivne bitke ostaju sacuvani, nove bitke nisu dozvoljene, a automatski borbeni krugovi su
zamrznuti.

Primer sporazuma sa teritorijalnom korekcijom i reparacijom:

```json
{
  "name": "Sporazum o trajnom miru",
  "description": "Prestanak neprijateljstava i uredjenje posledica rata.",
  "scope": "comprehensive",
  "signatoryParticipantIds": [14, 18],
  "exitingParticipantIds": [],
  "clauses": [
    {
      "type": "territory_transfer",
      "fromParticipantId": 18,
      "toParticipantId": 14,
      "toTerritorialStateId": 31,
      "amountKm2": 250
    },
    {
      "type": "territory_restoration"
    },
    {
      "type": "reparation",
      "debtorParticipantId": 18,
      "creditorParticipantId": 14,
      "totalAmount": 1200000,
      "installmentCount": 12
    },
    {
      "type": "general",
      "title": "Povratak zarobljenika",
      "description": "Razmena se sprovodi bez dodatnih uslova."
    }
  ],
  "expectedVersion": 6
}
```

Kod `territory_transfer` obicna drzava koristi sopstvenu teritoriju. Ako je davalac ili primalac
konfederacija, obavezno se salje `fromTerritorialStateId`, odnosno `toTerritorialStateId`, sa ID-em
konkretne clanice koja nosi prenos. Clanica mora pripadati konfederaciji, biti obicna drzava i ne sme
biti aktivni ucesnik suprotne strane rata. Izvrseni prenos u istoriji prikazuje i politickog potpisnika
i stvarnu drzavu-nosioca.

Odredba `territory_restoration` nema dodatna polja i moze se navesti najvise jednom. Ona atomski
ponistava neto teritorijalne promene nastale u tom ratu do potpisivanja: uzima u obzir zavrsene bitke,
ranije teritorijalne odredbe i ranija ponistavanja. Direktne korekcije iz istog novog sporazuma ne ulaze
u taj povrat. Ako neto dobitnik nema dovoljno nerezervisane teritorije, ceo sporazum se ponistava.

Za `confederation_withdrawal` koriste se `confederationParticipantId` i `memberStateId`. Konfederacija
mora biti aktivni potpisnik, clanstvo mora jos postojati, a clanica ne sme biti teritorijalni nosilac
aktivne bitke. Teritorijalne i konfederalne promene nastaju odmah; reparacije pocinju od narednog poteza.

- `POST /api/simulations` - kreiranje simulacije
- `DELETE /api/simulations/:simulationId` - brisanje simulacije i povezanih podataka
- `POST /api/simulations/:simulationId/states` - dodavanje nove drzave (obicna ili konfederacija)
- `PATCH /api/simulations/:simulationId/states/:stateId` - izmena postojece drzave ili konverzija obicne drzave u konfederaciju
- `DELETE /api/simulations/:simulationId/states/:stateId` - brisanje drzave (samo bez vojski i bez teritorije)
- `POST /api/simulations/:simulationId/state-budget-transfers` - transfer budzeta izmedju drzava (grant ili kredit)
- `POST /api/simulations/:simulationId/armies` - dodavanje nove vojske
- `GET /api/simulations/:simulationId/armies/:armyId` - detalji konkretne vojske, grupa i stackova
- `DELETE /api/simulations/:simulationId/armies/:armyId` - brisanje kompletne vojske samo kada nema naoruzanja
- `POST /api/simulations/:simulationId/armies/:armyId/groups` - kreiranje grupe/jedinice u vojsci
- `PATCH /api/simulations/:simulationId/armies/:armyId/groups/:groupId` - izmena grupe (naziv + parent holding grupa)
- `DELETE /api/simulations/:simulationId/armies/:armyId/groups/:groupId` - brisanje grupe/jedinice uz pravila validacije
- `POST /api/simulations/:simulationId/armies/:armyId/groups/:groupId/convert` - promena tipa cvora (jedinica <-> holding grupa) uz raspodelu ili upijanje naoruzanja
- `POST /api/simulations/:simulationId/armies/:armyId/groups/:groupId/formation` - rezervni sastav jedinice/holdinga: `{ "action": "reserve" | "activate" }`, prelaz traje 2 poteza
- `POST /api/simulations/:simulationId/armies/:armyId/groups/:groupId/disband` - raspusti jedinicu (ljudstvo van, naoruzanje u Rezervu)
- `POST /api/simulations/:simulationId/armies/:armyId/groups/:groupId/transfer-to-army` - prebacivanje grupe sa celim podstablom i naoruzanjem u drugu vojsku
- `POST /api/simulations/:simulationId/armies/:armyId/weapon-stacks/:stackId/transfer` - prebacivanje stacka u drugu grupu
- `POST /api/simulations/:simulationId/armies/:armyId/weapon-stacks/:stackId/transfer-to-army` - prebacivanje stacka u grupu druge vojske
- `POST /api/simulations/:simulationId/armies/:armyId/weapon-stacks/transfer-to-army` - atomski batch transfer vise izvornih stackova u grupu druge vojske
- `POST /api/simulations/:simulationId/armies/:armyId/weapon-stacks/:stackId/modernize` - modernizacija stacka (+20% performanse, novo ime, max nivo 3, cena je razlika vrednosti posle i pre poboljsanja po jedinici)
- `POST /api/simulations/:simulationId/armies/:armyId/weapon-stacks/:stackId/retire` - povlacenje stacka iz upotrebe
- `GET /api/simulations/:simulationId/weapon-modernization-presets` - zapamcene i izvedene veze "izvorno naoruzanje -> modernizovano naoruzanje" za simulaciju (opcioni filteri `sourceName` i `modernizationLevel`)
- `POST /api/simulations/:simulationId/market-weapons/price-preview` - procena cene iz kategorije i ATK/DEF/HELTH bez upisa i bez vracanja koeficijenata
- `GET /api/simulations/:simulationId/market/offers?stateId=` - ponude svih kompanija i kontekst kupca (budzet, obaveze, UN ogranicenja)
- `GET /api/simulations/:simulationId/market/overview` - javni pregled trzista (udeli, signali, najave, pouzdanost, registar, arhiva)
- `GET|PUT /api/simulations/:simulationId/market/policy` - globalna politika trzista (limiti cena, velicina industrije, penali, kredit, `learningEnabled`)
- `GET /api/simulations/:simulationId/negotiations?stateId=&companyId=` - pregovori
- `POST /api/simulations/:simulationId/negotiations` - zahtev za ponudu ugovora (varijante kompanije)
- `GET /api/simulations/:simulationId/negotiations/:negotiationId` - jedan pregovor
- `POST /api/simulations/:simulationId/negotiations/:negotiationId/counter` - kontraponuda `{ parameter, value }`:
  `quantity`, `advanceShare` (0-1), `deliveryByTurn`, `requestedDiscount` (0-0.2) ili `scheduleKind` (najvise tri kruga)
- `POST /api/simulations/:simulationId/negotiations/:negotiationId/sign` - potpis izabrane varijante (idempotentno)
- `POST /api/simulations/:simulationId/negotiations/:negotiationId/cancel` - odustajanje od pregovora
- `GET /api/simulations/:simulationId/tenders?stateId=` - tenderi sa ponudama kompanija
- `POST /api/simulations/:simulationId/tenders` - raspisivanje `{ stateId, armyId, category, quantity, deadlineInTurns? | deadlineTurn?,
  minAttack?, minDefense?, minHealth?, minPoints? }`; odgovor sadrzi rangirane ponude
- `GET /api/simulations/:simulationId/tenders/:tenderId` - jedan tender
- `POST /api/simulations/:simulationId/tenders/:tenderId/award` - izbor ponude `{ bidId }`
- `POST /api/simulations/:simulationId/tenders/:tenderId/cancel` - otkaz otvorenog tendera
- `POST /api/simulations/:simulationId/tenders/:tenderId/allocation` - raspored `{ groupId, holdingDistribution? }`
  (pre ugovora pamti se na tenderu, posle ugovora rasporedjuje ugovor)
- `GET /api/simulations/:simulationId/contracts?stateId=&companyId=&armyId=` - ugovori sa serijama i ratama
- `GET /api/simulations/:simulationId/contracts/:contractId` - jedan ugovor
- `POST /api/simulations/:simulationId/contracts/:contractId/prepay` - ranija uplata sledece (`{}`) ili svih rata (`{ "all": true }`)
- `POST /api/simulations/:simulationId/contracts/:contractId/annex` - aneks: preostale serije i rate kasnije za `shiftTurns` (1-4)
- `POST /api/simulations/:simulationId/contracts/:contractId/cancel` - otkaz ostatka ugovora
- `POST /api/simulations/:simulationId/contracts/:contractId/allocation` - legacy raspored ugovora koji jos ceka cilj: `{ groupId, holdingDistribution? }` (novi potpisi idu u Rezervu automatski, REQ-SW-205)
- `GET /api/simulations/:simulationId/companies` - pregled industrije (sedam kompanija)
- `GET /api/simulations/:simulationId/companies/:companyId` - kartica kompanije (proizvodi, linije, ugovori, finansije, parametri, istorija, eksperimenti, dnevnik)
- `PATCH /api/simulations/:simulationId/companies/:companyId` - GM: naziv i stil oznaka
- `PUT /api/simulations/:simulationId/companies/:companyId/goals` - GM: tezine ciljeva misije (`{ "goals": { "profit": 0.3, ... } }`; svaka tezina se ogranici na 0.6, pa se zbir normalizuje na 1)
- `PUT /api/simulations/:simulationId/companies/:companyId/parameters/:paramKey` - GM: vrednost parametra u logickim granicama (`expectedVersion` sprecava prepisivanje novije izmene)
- `POST /api/simulations/:simulationId/companies/:companyId/cash` - GM: uplata ili isplata novca kompaniji
- `POST /api/simulations/:simulationId/companies/:companyId/stock` - GM: korekcija slobodne zalihe proizvoda
- `POST /api/simulations/:simulationId/companies/:companyId/products` - GM: rucno dodavanje proizvoda
- `POST /api/simulations/:simulationId/un/membership-requests` - zahtev drzave ili konfederacije za prijem u UN
- `POST /api/simulations/:simulationId/un/membership-requests/:requestId/votes` - glas clanice o prijemu kandidata (`vote`: `yes`, `no` ili `none` za povlacenje glasa)
- `POST /api/simulations/:simulationId/un/membership-requests/:requestId/close` - rucno zatvaranje glasanja o prijemu po tekucem rezultatu
- `DELETE /api/simulations/:simulationId/un/members/:stateId` - prestanak clanstva (`mode`: `withdrawal` ili `expulsion`)
- `POST /api/simulations/:simulationId/un/resolutions` - kreiranje nove UN rezolucije
- `POST /api/simulations/:simulationId/un/resolutions/:resolutionId/votes` - glas clanice o UN rezoluciji (`vote`: `yes`, `no` ili `none`)
- `POST /api/simulations/:simulationId/un/resolutions/:resolutionId/close` - rucno zatvaranje glasanja o rezoluciji
- `POST /api/simulations/:simulationId/un/transfers` - transfer budzeta clanice ka UN trezoru
- `POST /api/simulations/:simulationId/un/armies` - kreiranje UN vojske
- `POST /api/simulations/:simulationId/un/peacekeeping/contribute` - slanje bataljona u mirovnu misiju UN
- `POST /api/simulations/:simulationId/un/imf-loans` - predlog MMF kredita (`proposerStateId`, `toStateId`, glavnica, kamata, broj rata); isplata tek kroz rezoluciju (`imfLoanIds` u `POST /un/resolutions`)
- `POST /api/simulations/:simulationId/un/imf-loans/:loanId/withdraw` - povlacenje predloga (`proposerStateId`)

Primer payload-a za `POST /api/simulations`:

```json
{
  "name": "Balkanski balans 2030",
  "startYear": 2030,
  "states": [
    {
      "name": "Drzava A",
      "startingBudgetEur": 120000,
      "territoryKm2": 14
    },
    {
      "name": "Drzava B",
      "startingBudgetEur": 95000,
      "territoryKm2": 11
    },
    {
      "name": "Konfederacija C",
      "type": "confederation",
      "startingBudgetEur": 200000,
      "memberStates": [
        {
          "name": "Clanica C1",
          "startingBudgetEur": 60000,
          "territoryKm2": 7,
          "contributionPercent": 12
        },
        {
          "name": "Clanica C2",
          "startingBudgetEur": 70000,
          "territoryKm2": 9,
          "contributionPercent": 15
        }
      ]
    }
  ]
}
```

Primer payload-a za `POST /api/simulations/:simulationId/wars`:

```json
{
  "name": "Severni granicni rat",
  "sideAName": "Severna koalicija",
  "sideBName": "Juzni blok",
  "sideAParticipantIds": [2, 5],
  "sideBParticipantIds": [3]
}
```

Napomena: obe strane moraju imati najmanje jednog ucesnika, isti ID se ne sme
ponoviti niti pojaviti na obe strane, a svi ucesnici moraju biti drzave ili
konfederacije iste simulacije.

Bitka se vise ne kreira preko API-ja: nastaje susretom jedinica na mapi (REQ-SW-353). Primer payload-a za
`PUT /api/simulations/:simulationId/battle-rules` (salju se samo polja koja se mijenjaju; vrijednosti se
ogranicavaju na dozvoljeni opseg):

```json
{
  "contactKm": 30,
  "attackerBreakRatio": 0.4,
  "defenderBreakRatio": 0.25,
  "retreatKm": 50,
  "airBaseRadiusKm": 150
}
```

Primer povlacenja jedinica iz aktivne bitke:

```json
{
  "side": "attacker",
  "groupIds": [31, 44],
  "expectedVersion": 5
}
```

Svaki `groupId` mora biti aktivno angazovana jedinica na poslatoj strani iste bitke. Uspesno povlacenje
ne menja njeno naoruzanje, vec oslobadja rezervaciju za druge bitke i iskljucuje jedinicu iz narednog kruga. Ako strana
posle operacije nema aktivnu jedinicu sa naoruzanjem, bitka se zavrsava razlogom `attacker_withdrawal`
ili `defender_withdrawal` i trenutni front se trajno poravnava.

Za konfederaciju se dodatno salje `attackerTerritorialStateId` ili `defenderTerritorialStateId` - ID njene
clanice koja nosi teritoriju bitke. Clanica mora pripadati toj konfederaciji i ne sme biti aktivan ucesnik
suprotne strane rata, cime je podrzan gradjanski rat konfederacije protiv sopstvene clanice. Rezervacije i
konacno poravnanje teritorije vrse se nad teritorijalnim nosiocem, dok se politicki akter, gubici i
statistike i dalje vode na konfederaciji. Obicna drzava je uvek sama svoj teritorijalni nosilac.

Konflikti statusa, hladjenja, rezervacije, verzije ili zakljucane jedinice vracaju HTTP 409 sa stabilnim
`code` poljem (npr. `battle_cooldown_active`, `target_territory_unavailable`, `unit_already_engaged`),
nevalidan unos vraca 400, a nepostojeci resurs 404.

Primer payload-a za `POST /api/simulations/:simulationId/states` (konfederacija):

```json
{
  "name": "Konfederacija Sever",
  "type": "confederation",
  "memberBudgets": [
    { "stateId": 4, "contributionPercent": 18.5 },
    { "stateId": 7, "contributionPercent": 12 }
  ]
}
```

Primer payload-a za `PATCH /api/simulations/:simulationId/states/:stateId`:

```json
{
  "name": "Konfederacija Sever - Revizija",
  "memberBudgets": [
    { "stateId": 4, "contributionPercent": 20 },
    { "stateId": 7, "contributionPercent": 15 }
  ]
}
```

Primer payload-a za `PATCH /api/simulations/:simulationId/states/:stateId` (pretvaranje obicne drzave u konfederaciju):

```json
{
  "name": "Savezna Drzava A",
  "type": "confederation",
  "conversionMembers": [
    {
      "name": "Clanica A1",
      "startingBudgetEur": 0,
      "territoryKm2": 6,
      "contributionPercent": 10
    },
    {
      "name": "Clanica A2",
      "startingBudgetEur": 0,
      "territoryKm2": 8,
      "contributionPercent": 15
    }
  ]
}
```

Napomena: kod konverzije zbir `territoryKm2` svih `conversionMembers` mora biti jednak teritoriji drzave pre konverzije.

Primer payload-a za `POST /api/simulations/:simulationId/armies`:

```json
{
  "name": "1. Kopnena brigada",
  "stateId": 4
}
```

Primer payload-a za `POST /api/simulations/:simulationId/armies/:armyId/groups`:

```json
{
  "name": "Severni korpus",
  "type": "holding",
  "parentGroupId": null
}
```

Primer payload-a za `PATCH /api/simulations/:simulationId/armies/:armyId/groups/:groupId`:

```json
{
  "name": "Severni korpus - I",
  "parentGroupId": 5
}
```

Primer payload-a za `POST /api/simulations/:simulationId/negotiations` (zahtev za ponudu ugovora):

```json
{
  "productId": 14,
  "quantity": 8,
  "stateId": 3,
  "armyId": 5,
  "groupId": 12,
  "holdingDistribution": [
    { "groupId": 21, "quantity": 3 },
    { "groupId": 22, "quantity": 5 }
  ],
  "desired": { "advanceShare": 0.3, "scheduleKind": "standard", "deliveryByTurn": 18, "requestedDiscount": 0.02 }
}
```

Napomena: `desired` je opciono; bez njega kompanija sama bira uslove. `holdingDistribution` vazi samo za holding cilj.
Napomena: odgovor je pregovor sa `variants` (do tri) i `offerVersion`. Potpis salje
`POST .../negotiations/:negotiationId/sign` sa `{ "variantId": "stock_now", "offerVersion": 1 }`
(za proaktivnu ponudu kompanije jos i `armyId` i opcioni `groupId`). Budzet i UN ogranicenja se proveravaju pri potpisu.

Primer payload-a za `POST /api/simulations/:simulationId/armies/:armyId/weapon-stacks/:stackId/transfer`:

```json
{
  "targetGroupId": 19,
  "quantity": 3,
  "holdingDistribution": [
    { "groupId": 21, "quantity": 1 },
    { "groupId": 22, "quantity": 2 }
  ]
}
```

Napomena: kod transfera je `holdingDistribution` takodje opcion i vazi samo za holding cilj; zbir svih stavki mora biti jednak polju `quantity`.

Primer payload-a za `POST /api/simulations/:simulationId/armies/:armyId/weapon-stacks/:stackId/transfer-to-army`:

```json
{
  "targetArmyId": 7,
  "targetGroupId": 34,
  "quantity": 3,
  "holdingDistribution": [
    { "groupId": 36, "quantity": 1 },
    { "groupId": 37, "quantity": 2 }
  ]
}
```

Napomena: `targetArmyId` mora biti druga vojska iste simulacije, a `targetGroupId` grupa koja pripada toj vojsci; `holdingDistribution` vazi samo kada je ciljna grupa holding i odnosi se na jedinice ciljne vojske.

Primer payload-a za atomski batch `POST /api/simulations/:simulationId/armies/:armyId/weapon-stacks/transfer-to-army`:

```json
{
  "targetArmyId": 7,
  "targetGroupId": 34,
  "transfers": [
    { "stackId": 41, "quantity": 2 },
    { "stackId": 42, "quantity": 1 }
  ],
  "holdingDistribution": [
    { "groupId": 36, "quantity": 1 },
    { "groupId": 37, "quantity": 2 }
  ]
}
```

Napomena: zbir `holdingDistribution` mora biti jednak zbiru kolicina iz `transfers`; svi izvori i ciljni upisi se potvrdjuju ili ponistavaju zajedno.

Primer payload-a za `POST /api/simulations/:simulationId/armies/:armyId/groups/:groupId/transfer-to-army`:

```json
{
  "targetArmyId": 7,
  "targetParentGroupId": 30
}
```

Napomena: `targetParentGroupId` je opcion; ako je `null`, prebacena grupa postaje korenska grupa ciljne vojske. Nadredjena grupa mora biti tipa `holding` i pripadati ciljnoj vojsci, a nijedno prebaceno podstablo ne sme sadrzati default grupu "Rezerva".

Primer payload-a za `POST /api/simulations/:simulationId/armies/:armyId/weapon-stacks/:stackId/modernize`:

```json
{
  "name": "M-84A1 (MOD)",
  "quantity": 2
}
```

Primer payload-a za `PUT /api/simulations/:simulationId/companies/:companyId/goals`:

```json
{
  "goals": { "profit": 0.3, "growth": 0.3, "safety": 0.2, "reliability": 0.15, "innovation": 0.05 }
}
```

Primer payload-a za `PUT /api/simulations/:simulationId/market/policy`:

```json
{
  "marketLimit": 0.1,
  "penaltyRate": 0.01,
  "creditEnabled": true,
  "learningEnabled": true
}
```

Povezani HLR-ovi REQ-008/009/016/017/018/022 i izmenjeni softverski zahtevi
su `In Review`. Covek treba da pregleda implementaciju i uskladi stare
opise rucne cene u REQ-016 i naplate 30% u REQ-017 sa ovim zahtevom korisnika;
AI je u HLR fajlu menjao samo statuse.

Izvestaj o izvrsenoj rekalkulaciji i proverama: [Standardizacija cena](Docs/reports/weapon_pricing_standardization.md).

Analiza borbenih racunica i predlozi rebalansa (bez izmene pravila):
[Pregled bitaka](Docs/reports/battle_balance_review.md). Ponovljivi brojcani
primeri: `node backend/scripts/analysis/battleBalanceProbe.js` (bez aplikacije i baze).

Detalji primenjenog rebalansa i UI provera: [battle_balance_v2.md](Docs/reports/battle_balance_v2.md).

## Troskovi vojske po potezu (REQ-013, REQ-SW-486)
Pregled vojske prikazuje sve troskove po potezu: pokazatelj "Troskovi / potez" (ukupno, sa podjelom plate · odrzavanje · rate) i karticu "Troskovi po potezu" sa platama vojnika, odrzavanjem naoruzanja i ratama ugovora koje dospjevaju do sledeceg poteza. Baner vojske bez sopstvenog budzeta prikazuje ukupne troskove umjesto samog odrzavanja. Brza izmjena broja ljudi jedinice nalazi se u traci formacije ispod zaglavlja izabrane jedinice na Rasporedu i Naoruzanju.

## Aktivni i rezervni sastav u tabelama (REQ-018, REQ-SW-487)
Tabela vojski, tabela drzava i panel vojski na stranici drzave prikazuju vojnike odvojeno: "Aktivni vojnici" i "Rez. sastav". Naoruzanje jedinica u rezervnom sastavu ulazi u poene vojske i drzave sa 60% (Rezerva i dalje sa 0%), jer rezervni sastav ne ide u bitke dok se ne aktivira. Poeni na stranici same vojske ostaju nominalni.

## Elitnost jedinica (REQ-013, REQ-SW-488, REQ-SW-489)
Svaka jedinica ima elitnost od 1 do 4 (Redovna, Veteranska, Elitna, Gardijska), koja se bira na traci formacije izabrane jedinice; na borbenom rasporedu se vidi kao zvjezdice. Novo naoruzanje bez rucne raspodjele prvo popunjava najelitnije jedinice, pa sledeci nivo. Dugme "Uzmi jace iz manje elitnih" mijenja najslabije naoruzanje jedinice za jace iste kategorije iz jedinica nize elitnosti (ista zona, van bitke), a slabije im vraca komad za komad. Isto dugme postoji i na holdingu (njegove jedinice uzimaju iz manje elitnih), a na cijeloj vojsci dugme "Presortiraj vojsku po elitnosti" radi kompletno presortiranje (najelitnije jedinice prve dobijaju najjace naoruzanje). Jedinica moze uci u rezervni sastav i dok joj naoruzanje jos stize; ono po dolasku postaje dio rezervnog sastava.

- `PUT /api/simulations/:simulationId/armies/:armyId/groups/:groupId/elite` - `{ "eliteLevel": 1-4 }`
- `POST /api/simulations/:simulationId/armies/:armyId/groups/:groupId/pull-from-less-elite` - zamjena iz manje elitnih jedinica
- `POST /api/simulations/:simulationId/armies/:armyId/resort-by-elite` - kompletno presortiranje cijele vojske po elitnosti

## Grupisanje naoruzanja po tipu (REQ-013, REQ-SW-895)
Dugme "Grupisi naoruzanje po tipu" uz akcije izabranog cvora (jedinica, holding ili cijela vojska) preraspodjeljuje naoruzanje tako da svaka jedinica ima sto manje razlicitih tipova (umjesto jedne jedinice sa desetinama razlicitih modela). Komadi mijenjaju mjesta komad za komad medju jedinicama iste zone, pa kolicine po jedinici i popunjenost formacije ostaju iste. Ne dira Rezervu, jedinice u prelazu ili u bici i komade u prebacivanju.

- `POST /api/simulations/:simulationId/armies/:armyId/consolidate-weapons` - cijela vojska
- `POST /api/simulations/:simulationId/armies/:armyId/groups/:groupId/consolidate-weapons` - jedinica ili holding

## Nivo jedinica na mapi (REQ-013, REQ-SW-490)
Uz lijevu ivicu mape bira se koji nivo jedinica se vidi: Bataljoni, Brigade, Divizije, Armije ili Po zumu. Izabrani nivo vazi pri svakom zumu (manje jedinice se spajaju u formaciju tog nivoa); "Po zumu" vraca staro ponasanje. Podrazumijevano su Brigade, a izbor se pamti u pregledacu.

## Cijela sirina prozora (REQ-013, REQ-SW-491)
Sve stranice koriste cijelu sirinu prozora (mali razmak uz ivice), bez praznog prostora lijevo i desno, pa mapa, stranica vojske i tabele imaju vise mjesta.

## Uocljive oznake jedinica na mapi (REQ-013, REQ-SW-492)
Oznaka jedinice zadrzava boju drzave, ali se crta na tamnoj podlozi sa bijelim prstenom oko okvira, pa se jasno vidi i na teritoriji iste boje.

## Grupisanje po dubini i prelaz na raspored (REQ-013, REQ-SW-493)
Na izabranom nivou dubine (npr. Brigade) vidi se samo formacija tog nivoa; njene jedinice se ne prikazuju posebno ni kada su daleko od ostatka formacije. U panelu izabrane jedinice na mapi dugme "Otvori u rasporedu vojske" otvara tu jedinicu na kartici Raspored stranice vojske.

## Rezervni sastav sa bilo kog mjesta (REQ-013, REQ-SW-494)
U rezervni sastav moze se prebaciti bilo koja jedinica. Jedinica van grada sama krece ka najblizem gradu svoje drzave (kopnena kao garnizon, avijacija premjestanjem u bazu) i tamo ostaje; usput ne zauzima teritoriju i ne ulazi u bitke, a moze se preusmjeriti u drugi svoj grad (REQ-SW-501).

Formacija koja ima i jedinice u rezervnom sastavu moze dobiti naredjenje: uz **Kreni** i **Garnizon** aktivne jedinice idu na izabrano mjesto, a rezervni sastav duplo sporije u svoj grad najblizi tom mjestu; panel navodi gradove (REQ-SW-949, Issue #455). Ostala naredjenja (Napadni, Patrola...) vaze samo za aktivne (REQ-SW-495).

Jedinica u rezervnom sastavu moze se premjestiti u svoj grad dugmetom "Premjesti u grad" (kopnena kao garnizon, avijacija premjestanjem u bazu). Ide duplo sporije; dok putuje na mapi ostaje u gradu/celiji polaska, a na cilju se vidi kada stigne (ili odmah pri aktivaciji). Klik van grada salje je u najblizi svoj grad. Druga naredjenja i otkazivanje nisu dozvoljeni (REQ-SW-501).

General salje u rezervni sastav i jedinice van grada (na svojoj teritoriji, daleko od prijetnje), a u zahtjevu za budzet racuna samo snagu aktivnog sastava (REQ-SW-496).

General u miru drzi stabilan raspored po granicnim sektorima (bez premjestanja iz poteza u potez), a pri kupovini pokusava i do 3 alternativna proizvoda iste kategorije; popust vladinog pregovaraca nabavke vise ne izaziva odbijanje ponude (REQ-SW-497).

General razvija cijelu vojsku po ciljnom sastavu rodova: svaka vojska dobija vazduhoplovnu (RV) i PVO jedinicu, a ostale nove jedinice su rod koji najvise zaostaje. General prvo kupuje kljucno naoruzanje tih rodova, a regrutacija pravi jedinicu kada oprema stigne u Rezervu (REQ-SW-498).

General popunjava jedinice iz Rezerve kada im fali bilo koja kategorija naoruzanja (i u rezervnom sastavu), ponude na tender ne broji kao isporuke, a mirnodopsku snagu mjeri i prema jacini stranih susjeda; susjedna clanica konfederacije vrijedi koliko vojska konfederacije (REQ-SW-499).

Trka u naoruzanju: general prati druge drzave i susjede ne samo po poenima, nego i po broju ljudi i po svakoj kategoriji teskog naoruzanja (tenkovi, oklop, artiljerija, PVO, helikopteri, avioni); nove jedinice su rodovi koji najvise zaostaju, a rod bez ponude na marketu i bez dovoljno naoruzanja u Rezervi i ugovorima ne ulazi u plan, pa novac vojske ne ostaje neiskoriscen. Kupovina i regrutacija u izvjestaju navode u cemu drzava zaostaje (imamo/cilj) (REQ-SW-503).

Rival u trci naoruzanja (Issue #367, REQ-SW-886): drzava u miru postepeno prati jaku susjednu silu slicne velicine (teritorija bar 60% njene, odnos ispod 40): cilj je 85% snage rivala (100% kod neprijateljskog odnosa) puta odnos teritorija, a jedan korak trazi najvise +20% iznad sadasnje snage. Mala drzava ne juri mnogo vecu (npr. Makedonija Grcku).

General raspisuje tender samo kada za kategoriju nema nijedne ponude na marketu i odmah sam bira ponudu (prvo gotov proizvod, pa razvoj novog modela); bez prihvatljive ponude tender ceka rok (REQ-SW-504).

Ministar odbrane racuna odnos snaga prema neprijatelju po poenima i po ljudstvu; kontranapad tek kada je drzava jaca po oba (REQ-SW-505).

U industriji, ukljuceno Cuvanje nivoa ima prednost nad gradnjom i ulaganjem u rast (REQ-SW-312). Pregled mandata odvojeno prikazuje ciljeve stila i ulaganje viska.

Ulaganje viska kase: posle ciljeva mandata ministri industrije, obrazovanja i infrastrukture ulazu ostatak budzeta (najvise 25% kase po potezu) u fazi "Ulaganje viska": prvo prva fabrika u gradu bez fabrike sa visokom nezaposlenoscu (REQ-SW-748), pa nivoi fabrika po povratu i nove fabrike gdje ima nezaposlenih, nivoi univerziteta i univerziteti u manjim gradovima, infrastruktura po rodjenima. Ogranicenje po fabrici/univerzitetu uvijek dozvoljava jedan pun nivo u potezu; u fazi viska se skidaju i limiti po gradu/fabrici/univerzitetu, da novac ne ostane zarobljen kad su obicni ciljevi vec ispunjeni (REQ-SW-506). Kada je trziste rada zategnuto (niska nezaposlenost), AI industrija samo cuva fabrike, premijer stavlja obrazovanje na Razvoj, industrija ne prima priliv viska, a zaglavljeni novac iz Industrije ide Obrazovanju. Neiskoriscen saldo Infrastrukture iznad rezerve (obaveze i cuvanje za 2 poteza + potrosnja ovog poteza, najmanje 10% kase) ide Industriji kada je nezaposlenost bar 10% i ministru industrije fali novca, inace Obrazovanju; novac se u istom potezu ne vraca kasi iz koje je stigao (REQ-SW-749). Infrastruktura i dalje raste: premijer svaki ciklus racuna raise_low/births po prosjeku (i najslabijem gradu) + razmak stila, nije fiksni prag (REQ-SW-1121). Premijer svakoj kasi daje samo njenu zelju umanjenu za visak koji vec ima, a priliv preko svih zelja ide ministarstvima koja ga ulazu (industrija, obrazovanje, infrastruktura); ako niko nema invests, fallback je na civilna ministarstva — nikad Vojska ni Spoljni (REQ-SW-507, REQ-SW-549). U ratu Vojska prima priliv preko zelja samo dok kasa nije vec prezasicena; obrazovanje u fazi viska ulaze i djelimicni XP kad pun nivo ne stane u 25% kase. Vojska sa viskom novca posle sustizanja drugih cilja da bude najjaca (1.1 x najjaci susjed), samo kada popuna staje u pola raspolozivog novca i bez povecanja trazenog budzeta (REQ-SW-508); ministar odbrane ostatak nerasporedjenog novca prenosi vojskama po tezini (REQ-SW-509).

## Statistika (REQ-003, REQ-SW-500, REQ-SW-631)
Stranica Statistika pocinje karticom Drzave (grafikon i tabela promjena ispod); kartica Pregled sa „Ko vodi“ i rang listom je uklonjena (REQ-SW-1318, Issue #758), a stara adresa `?tab=overview` otvara Drzave. Paneli su GamePanel; prazna stanja EmptyState. Izbor perioda (6, 12 ili svi potezi) vazi za sve kartice; grafikoni podrazumijevano prikazuju najjace drzave i vojske, uz brzi izbor "Top 5". Hronika (REQ-SW-591/631): arhiva je vremenska linija u panelu igre, izdanje ostaje novinski izgled.

Dodatni pokazatelji drzava (REQ-SW-510): nezaposlenost, broj fabrika, broj univerziteta, prosjecna infrastruktura, broj vojnika, rashodi po potezu i saldo poteza (prihod - rashodi). Pokazatelji su u grupama Drzava i drustvo, Ekonomija i Vojska, a grafikon drzava ima izbor grupe. Za nezaposlenost je manje bolje. Nezaposlenost, fabrike, univerziteti, infrastruktura i vojnici se snimaju od prvog sledeceg poteza; rashodi i saldo postoje i za ranije poteze.

Povratak sa grada (REQ-SW-511): grad otvoren sa kartice Gradovi drzave ili konfederacije se linkovima "Drzava"/"Konfederacija" vraca na karticu Gradovi sa istim filterima, sortiranjem, prikazom i pretragom, uz istaknut grad.

Inzenjeri u konfederaciji (REQ-SW-512): diplomci i inzenjeri koji traze ili mijenjaju posao biraju fabriku u cijeloj konfederaciji, ne samo u svojoj republici; prelazak izmedju clanica nije emigracija. Vlada konfederacije (npr. SFRJ) moze izabrati bilo kojeg inzenjera koji radi u nekoj clanici. Smije uzeti i inzenjera iz vlade republike (REQ-SW-1390): njegovo mjesto u republici ostaje prazno, a izbor kandidata to kaze prije imenovanja. Republika ne moze uzeti ministra konfederacije ni druge republike. Uz drzavu rada inzenjer prikazuje i konfederaciju.

Povratak inzenjera pri izlasku iz konfederacije (REQ-SW-819, #266): kada drzava proglasi nezavisnost ili je mirovni ugovor oslobodi clanstva, zajednicko trziste rada prestaje. Inzenjeri preostalih clanica (i same konfederacije) koji rade u njoj vracaju se u svoje matice, a njeni inzenjeri iz preostalih clanica vracaju se u nju. Vraceni inzenjeri ostaju bez posla dok ih trziste rada ne zaposli, a u karijeri dobijaju zapis o povratku. Migranti iz trecih drzava i inzenjeri koji rade van konfederacije ostaju; ministar koji je otisao gubi funkciju na sledecem potezu.

Nazivi avijacije (REQ-SW-513): formacije aviona i helikoptera se po sablonu zovu eskadrila, puk, divizija i armija (npr. "11. vazduhoplovna eskadrila", "1. helikopterski puk"); divizija i armija su uvijek vazduhoplovne, i kad su sastavljene od helikoptera (REQ-SW-1499, #1123); kopnene jedinice i PVO zadrzavaju bataljon, brigadu, diviziju i armiju. Postojeci automatski nazivi se preimenuju pri pokretanju backenda.

Pretvaranje jedinice u holding (REQ-SW-514): broj ljudi svake nove jedinice je slobodan, samo zbir ne smije biti manji od broja ljudi izvorne jedinice; visak se regrutuje iz stanovnistva. Naoruzanje se dijeli kao i ranije, a ostatak ide u Rezervu.

AI general i ministar odbrane (REQ-SW-515, REQ-SW-516): general raspisuje tender za avione/helikoptere (i drugi rod) kada ih nema na marketu, a vojsci trebaju; manjak kupuje i od alternativnih ponuda kada najbolja ne daje dovoljno komada; popuna ne prijavljuje prazne radnje; visak pusaka postaje pjesadija. Ministar odbrane konfederacije vidi front i granicu preko teritorije clanica.

Hijerarhija vojske kod generala (REQ-SW-517): opcija Reorganizacija gradi strukturu koja raste sa vojskom. U svakom vidu bliske jedinice cine mjesovite brigade (2-4 bataljona: manevarski i artiljerija), u RV i PVO pukove (vec od 2 jedinice; avioni i helikopteri zajedno u mjesoviti vazduhoplovni puk, PVO posebno); slobodna jedinica se pripaja najblizoj nepopunjenoj brigadi, a formacija sa jednom podjedinicom se rasformira. Kada vid ima bar 12 jedinica (RV i PVO 6) brigade se grupisu u divizije, a kada ima bar 4 divizije, divizije u armije (parametri opcije, kao i radijus brigade, podrazumijevano 150 km). Divizija i armija nastaju od para najblizih formacija i rastu do 4 podjedinice; kompaktnost ima prednost, pa se u miru divizija ili armija od 4 podjedinice koja ne staje u radijus svog nivoa rasformira i preuredi u parove. KoV i RV i PVO broje formacije odvojeno, a premjestena formacija dobija najmanji slobodan broj; postojece partije jednom dobijaju zbijene brojeve svih automatskih naziva, i bataljona (REQ-SW-816, #258). Razbijena jedinica ostaje u svojoj brigadi kao dva bataljona.

Rast vojske iz viska novca (REQ-SW-518): general zadrzava sigurnosnu rezervu (podrazumijevano 10 poteza obaveza vojske), a polovinu novca iznad nje trosi na dodatne nove jedinice po sastavu vojske, i kada je vojska vec dostigla cilj susjeda (najvise 6 jedinica u planu). Skupa jedinica (npr. oklopna) ceka da se visak skupi. Parametri su u opciji Kupovina naoruzanja.

AI glasanje i predlozi u UN (REQ-SW-519, REQ-SW-565): ministar spoljnih poslova prvo gleda sadrzaj rezolucije, pa tek onda predlagaca. Glasa protiv ekonomske pomoci koju UN trezor ne moze da plati ili koja ide drzavi bogatijoj od prosjeka clanica, protiv mandata UN vojske i obaveze ulaska u rat na strani protiv nas ili saveznika, protiv sankcija prijateljskoj drzavi i protiv ogranicenja i visoke takse za sve clanice, i kada je predlagac prijatelj. Pomoc nama, savezniku ili prijatelju podrzava. Aktivno predlaze rezolucije u ratu; mir uzima u obzir i vojnu snagu (ne samo teritoriju).

Zastita od dvostrukog obracuna poteza (REQ-SW-520): backend obracunava najvise jedan potez istovremeno po simulaciji (upis i sve AI faze). Dugme "Sledeci potez" salje broj poteza koji je igrac video (expectedTurnNumber); isti broj salje i multiplayer kada su svi spremni. Upis poteza u bazi je CAS (`WHERE turn_number = ocekivani`); drugi upis istog poteza dobija 409. Frontend drzi modulsku/ref zastitu, ignorise drugi klik u nizu (dblclick) i na 409 samo osvezava simulaciju. U partiji sa igračima potvrda spremnosti nosi isti broj, a kontrola poteza je zauzeta dok se novi potez ne učita; ako učitavanje ne uspije, isto dugme ga ponavlja (REQ-SW-1213).

Spremnost vojske (REQ-SW-521): opcija generala "Rezervni sastav" drzi spremnu bar polovinu ukupne snage vojske i bar 60% spremne snage najjaceg susjeda (konfederacija se racuna kao jedan blok). Kada je spremna snaga ispod cilja, general aktivira rezervni sastav najblizi granici; u rezervni sastav salje samo visak iznad cilja, najdalje od granice. Ranije se udio racunao od trenutno aktivne snage, pa je vojska svakog poteza slala pola aktivnih jedinica u rezervu.

Univerziteti i trziste rada (REQ-SW-522, REQ-SW-553): dok drzava ima nezaposlenih, racionalizacija samo smanjuje radna mjesta, pa ministar obrazovanja na univerzitetima spusta njenu tezinu (od 5% nezaposlenosti navise na minimum). Nezaposlenost do 0,5% (ukljucivo; zaokruzivanje raspodjele radnika ostavlja par nezaposlenih i pri punom kapacitetu) je najjaci signal: mnozilac racionalizacije ide na maksimum 2 (profil racionalizacije na univerzitetima), premijer stavlja obrazovanje na Razvoj / industriju na Cuvar, a cilj "Manjak radnika" (do 3%) trosi kasu na nivoe do 30 i nove univerzitete u manjim gradovima.

## Task 36 — ostale sekcije Moje drzave (REQ-SW-625)
Narod, Gradovi, Fabrike, Vojska i Odnosi prate raspored pokazatelji → odluke → izvjestaj.
API, cijene, ogranicenja ulaganja i mehanike su nepromijenjeni. Nisu potrebne izmjene skripti pokretanja.
Provjere bez pokretanja aplikacije ili builda:
`node --test backend/test/unit/stateSectionDetailsUi.test.js backend/test/qa/stateSectionDetailsRender.test.js backend/test/unit/stateSectionsUi.test.js backend/test/qa/stylesConsolidation.test.js backend/test/unit/cityReturnPath.test.js backend/test/unit/diplomacyAccessUi.test.js`.
Za ljudski pregled: pet sekcija u GM/SP/MP, roze tema, promjena glavnog grada, cijena ulaganja i izbor
primaoca diplomatske ponude. REQ-SW-625, povezani REQ-SW-621 i REQ-003 su u statusu **In Review**.

Za ispravku pogrešne vijesti o egzilu SFRJ na potezu 111 simulacije 253
pokreni `node backend/scripts/repairExileChronicle253.js --apply`.
Skripta pravi rezervnu kopiju i preslaže izdanje iz sačuvanih događaja i snimaka.

Za uklanjanje suvišne vojske iz simulacije 253 pregledaj plan komandom
`node backend/scripts/repairSurplusArmy253.js`, pa ga primijeni dodavanjem
`--apply`. Skripta koristi postojeći postupak spajanja i pravi rezervnu kopiju.

Za ispravku ponovnog otcjepljenja Hrvatske na potezu 111 simulacije 253
pregledaj plan komandom `node backend/scripts/repairReintegration253.js`.
Dodavanje `--apply` pravi rezervnu kopiju, vraća članstvo i poništava rat 31.

Povratak glavnog grada Hrvatske u Zagreb u simulaciji 253 primjenjuje se
komandom `node backend/scripts/repairZagrebCapital253.js --apply` nakon
provjere kontrole nad gradom i izrade rezervne kopije.
