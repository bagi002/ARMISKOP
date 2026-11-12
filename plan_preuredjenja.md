# Plan preuređenja ARMISKOP: samostalna vlada, vojska na mapi, diplomatija

Datum: 11.11.2026.

Ovo je plan, nije implementacija. Kod, baza, requirements i dijagrami nisu
mijenjani. Svaki paket prolazi uobičajeni put iz `AGENTS.md`: čovjek piše
high-level requirement (za svaki paket je dat predlog teksta), AI piše
softverske requirements sa `refines`, ažurira runtime, class i block dijagram,
implementira i postavlja status "In Review".

Brojevi su početne vrijednosti za kalibraciju, osim gdje je naveden postojeći
kod. Jedan potez je tri mjeseca. Jedna ćelija mape je 100 km², pa je razmak
između centara susjednih ćelija oko 10,7 km (u planu: 1 ćelija ≈ 10 km).

## Sadržaj

0. Odluke iz razgovora (sažetak)
1. Pregled paketa i zavisnosti
2. Paket A: Zajednički okvir upravljanja (mandati v2) (Urađeno)
3. Paket B: Premijer i godišnji budžet (Urađeno)
4. Paket C: Ministar finansija i ministar unutrašnjih poslova (Urađeno)
5. Paket D: Diplomatija (odnosi, reputacija, sporazumi) (Urađeno)
6. Paket E: Ministar spoljnih poslova (Urađeno)
7. Paket F: Rat i mir iz vlade (Urađeno)
8. Paket G: Pod-kase vojski i plate (Urađeno)
9. Paket H: Ministar odbrane (Urađeno)
10. Paket I: General (AI upravljanje vojskom) (Urađeno)
11. Paket J: Ljudstvo, tipovi jedinica, formacijska tablica i puške (Urađeno)
12. Paket K: Šabloni imenovanja jedinica (Urađeno)
13. Paket L: NATO oznake jedinica (Urađeno)
14. Paket M: Nova mapa (renderer, detalji, nivoi zuma) (Urađeno)
15. Paket N: Jedinice na mapi i kretanje (Urađeno)
16. Paket O: Nove bitke (susret jedinica) i vazduhoplovne baze (Urađeno)
17. Redoslijed u obračunu poteza
18. Multiplayer i pripreme za buduće modove
19. Kalibracija i rizici

---

## 0. Odluke iz razgovora

Ovo su odgovori koji usmjeravaju cijeli plan. Ako se neki promijeni, mijenja
se i paket koji ga koristi.

**Igra i modovi**

- Ostaju samo dva moda: GM i GM multiplayer. Nema "AI države" ni moda
  "jedan igrač protiv AI". Plan samo priprema teren za taj mod kasnije.
- Država sama upravlja sobom tako što svaki nosilac funkcije (premijer,
  sedam ministara, general vojske) ima mandat sa opcijama. Kada su uključene
  sve opcije svih funkcija, vlada zajedno može uraditi sve što danas GM radi
  sa državom.
- Svaka opcija se uključuje posebno, isto kao danas mandati industrije,
  infrastrukture i obrazovanja. GM uvijek može da mijenja podešavanja.
  Premijer može da podešava mandate ministara samo ako mu to GM dozvoli.
- U multiplayeru igrač uključuje mandate za svoju državu. Za države bez
  igrača to radi GM.

**Vlada i budžet**

- Ako na funkciji nema nikoga, a postoji slobodan inženjer, premijer
  (ako ima tu opciju) uvijek imenuje najboljeg kandidata. Kasnije ga
  zamjenjuje boljim. Ako kandidata nema, funkciju vodi "vršilac dužnosti"
  bez perka.
- Budžet se radi jednom godišnje (svaka 4 poteza, N se podešava po
  simulaciji). Svaki ministar koji ima kasu predlaže svoj dio, a premijer
  određuje konačan budžet prema strateškom profilu države.
- Vanredni rebalans pokreću: početak rata, kraj rata ili mir, kasa u minusu
  (ne pokriva obaveze), gubitak glavnog grada, UN sankcije ili nova obaveza i
  novi premijer.
- Budžet se primjenjuje odmah. GM vidi izvještaj (predloge, odluku i
  obrazloženje) i može ga ručno pregaziti do sledećeg ciklusa.

**Diplomatija, rat i mir**

- Diplomatija ima: odnose -100..+100, reputaciju, pakt o nenapadanju,
  pravo prolaza, savez, ultimatum i trgovinski sporazum. Savez je samo
  obaveza ulaska u rat zbog saveznika, bez budžeta i vojske.
- Premijer smije uvijek objaviti rat, ali odluka zavisi od uslova i
  umjerenog slučajnog faktora ("rat je neophodan"). Objava čeka potvrdu
  GM-a (u multiplayeru potvrđuje vlasnik države).
- Mir: ministar spoljnih poslova sastavlja i ocjenjuje jednostavne
  sporazume, a premijer ima konačnu odluku. I to su posebne opcije.

**Vojska i general**

- General je samo AI opcija vojske, bez osobe. Postoji jedan general po
  vojsci. Svaka njegova opcija se uključuje posebno.
- Svaka vojska ima pod-kasu. Iz nje se plaćaju plate i održavanje, a
  kupuje se samo od onoga što ostane. Vojnik u rezervi dobija 20% plate.
- Naoružanje kupuje general iz budžeta svoje vojske. Ministar odbrane
  dijeli novac, pravi vojsku kada je nema i postavlja generale.

**Mapa**

- Dodaju se šume, rijeke i jezera, putevi i pruge i gradovi koji rastu. Teren
  je samo kozmetika. Postoje 3 nivoa zuma, a tehnologija je "šta god treba da
  bude dovoljno dobro".

**Jedinice na mapi**

- Svaka jedinica (bataljon) ima poziciju. Naređenje formaciji važi za sve
  njene podjedinice, a jedinica sa sopstvenim naređenjem se odvaja.
- Naređenja: kreni, napadni, drži poziciju, pridruži se bici, povlačenje,
  garnizon i patrola.
- Potez se dijeli na korake. Brzina zavisi od tipa jedinice, a formacija se
  kreće brzinom najsporije podjedinice.
- Teritorija se osvaja isključivo kretanjem: jedinica zauzima ćelije oko
  sebe. Odsječeni džep bez neprijateljskih jedinica i gradova pada
  automatski. Bitke ne mijenjaju teritoriju.
- Nema snabdijevanja. Za sada su sve jedinice vidljive svima, a magla rata
  dolazi kasnije.
- U miru se jedinice kreću samo po svojoj teritoriji i teritoriji država sa
  kojima postoji pravo prolaza ili savez.
- Grupa "Rezerva" nije na mapi i uvijek je u glavnom gradu. Jedinica u
  rezervnom sastavu stoji u gradu u kojem je prešla u rezervu, vidljivo je
  označena i ne može se pomjerati.
- Vojska ima bazni grad (podrazumijevano glavni grad), i nove jedinice
  nastaju tamo.
- Avijacija je u bazama: gradovima i izgrađenim vazduhoplovnim bazama,
  koji imaju isti radijus. U bitku ulazi samo na izričito naređenje
  generala ili GM-a.

**Bitke**

- Novi sistem bitaka zamjenjuje stari wizard. Postojeći obračun runde se
  zadržava: jedna runda po potezu i odobravanje kao danas. Bitka dobija
  automatsko ime koje se može promijeniti.
- Bitka počinje kada su neprijatelji na oko 30 km. Druge jedinice joj se
  pridružuju tako što dođu do nje.
- Kraj bitke: napadač odustaje na 40% početne snage, branilac na 25%.
- Poražena strana dobija prinudno povlačenje bar 50 km, samo preko svoje
  teritorije, i ono se ne može otkazati. Opkoljena jedinica se probija
  uz velike gubitke.
- Grad pada kada neprijateljska jedinica uđe u radijus oko njega.

**Ljudstvo i jedinice**

- Vojnici dolaze iz stanovništva: odmah i ravnomjerno iz gradova države,
  srazmjerno veličini grada. Regrutacija je bez troška, plaća se samo plata
  i nema gornje granice.
- Demobilisani se vraćaju u gradove kao nezaposleni. Svi gubici su
  poginuli. Nacionalnost vojnika se ne prati.
- Tipovi jedinica: pješadijska, motorizovana, mehanizovana, oklopna,
  artiljerijska, PVO, vazduhoplovna, helikopterska i specijalna. Tip
  formacije se izvodi iz podjedinica.
- Formacijska tablica na svakih 100 ljudi je maksimum naoružanja. Višak
  automatski ide u Rezervu.
- Puške su nova, sedma kategorija sa marketom i kompanijama. Vojnik bez
  puške se ne bori.
- Automatska popuna ide iz grupe "Rezerva" iste vojske. Oznake su u NATO
  APP-6 stilu.
- U postojećim simulacijama sve naoružanje ide u Rezervu, a sve jedinice
  i holdinzi se brišu.

**Imenovanje**

- Ispod vojske su najviše 4 nivoa. Brojevi podjedinica se spajaju
  (1 → 11 → 111), tip ulazi u naziv, a brojači na vrhu vojske su posebni po
  nivou.
- Ručni nazivi se ne diraj, a AI uvijek koristi šablon.

**Stare simulacije**

- Ne prave se posebni slučajevi za njih. Gdje je prelaz lak, on postoji. Gdje
  je težak, stara simulacija može prestati da radi.

---

## 1. Pregled paketa i zavisnosti

Svi paketi A–O su urađeni, pa tabela zavisnosti više nema redova.

Svaki paket se mogao uvesti zasebno. "Tvrda" zavisnost znači da paket bez
nje nema smisla. "Meka" znači da paket radi i bez nje, uz opisano
pojednostavljenje.

Kada paket radi bez meke zavisnosti, u kodu postoji podrazumijevano
ponašanje (npr. "tip = pješadijska") koje se ne mijenja kada zavisnost
kasnije stigne. Nema posebnih grana za stare simulacije.

---

## 2. Paket A: Zajednički okvir upravljanja (mandati v2) (Urađeno)

### 2.1 Danas

`shared/government/ministryDirectiveRegistry.js` poznaje tri mandata:
industrija, infrastruktura i obrazovanje. Svaki ima `policy` (normalize),
planer i kasu. Mandat radi samo ako ministarstvo ima ministra. Podešavanja
su u `simulation_ministry_directives`, izvještaji u
`simulation_ministry_reports`, a UI je kartica "Upravljanje" (Pregled,
Ciljevi, Novac, Gradovi).

### 2.2 Šta se mijenja

- **Registar funkcija.** Registar više nije samo za tri ministarstva. Svaka
  funkcija je ključ: `premier`, `defense`, `foreign`, `finance`,
  `interior`, `industry`, `infrastructure`, `education` i `general:<armyId>`.
- **Mandat = skup opcija.** Svaka opcija ima ključ, oznaku, prekidač,
  parametre (normalize sa podrazumijevanim vrijednostima), planer i
  izvršioca. Postojeća tri mandata postaju opcije svojih ministarstava
  (npr. `industry.invest`). Postojeći podaci se čitaju kao ta opcija, pa
  prelaz nije potreban.
- **Ko smije da mijenja.** Svaki mandat ministra ima zastavicu
  `premierMayTune`. GM uvijek može sve. Premijer (opcija
  `premier.tuneMinisters`) mijenja parametre i prekidače samo kod ministara
  kojima je GM tu zastavicu uključio. Svaka izmjena se bilježi u istoriji
  mandata (ko, kada, šta), kako bi GM vidio šta je premijer promijenio.
- **Vršilac dužnosti.** Ako funkcija nema nosioca, njen mandat svejedno
  radi preko "v.d." bez perka. Danas mandat bez ministra ne radi; to se
  mijenja.
- **Pregled i izvještaj.** Svaka opcija daje "šta bih uradio sledećeg
  poteza" (uživo, istim planerom kao potez) i "šta sam uradio prošlog
  poteza", kao danas.
- **Odluke koje čekaju potvrdu.** Neke opcije (objava rata) ne izvršavaju
  se odmah. Prave zapis "čeka potvrdu" koji vidi GM, odnosno vlasnik države
  u multiplayeru. Zapis ističe ako se ne potvrdi u roku od jednog poteza.

### 2.3 Podaci

- `simulation_mandates` (`state_id`, `post`, `army_id` null, `option_key`,
  `enabled`, `params_json`, `premier_may_tune`)
- `simulation_mandate_changes` (istorija izmjena)
- `simulation_mandate_reports` (zamjenjuje i proširuje
  `simulation_ministry_reports`)
- `simulation_pending_decisions` (`kind`, `payload_json`, `status`,
  `expires_turn`)

### 2.4 Ekrani

Kartica Vlada ostaje šema. Klik na bilo koju funkciju otvara panel sa
karticom "Upravljanje": lista opcija kao kartice (prekidač, kratko "šta
radi", parametri na klik), traka "sledeći potez" i oznaka "Premijer smije
mijenjati". Na vrhu kartice Vlada je traka "Odluke koje čekaju potvrdu".

### 2.5 Predlog high-level requirementa

> Svaka funkcija u vladi (premijer i svi ministri) i general svake vojske
> imaju mandat sastavljen od opcija. Svaka opcija se posebno uključuje i
> podešava. GM uvijek može mijenjati mandate, a premijer samo kod ministara
> kod kojih mu je GM to dozvolio. Mandat radi i kada funkcija nema nosioca,
> preko vršioca dužnosti bez perka. Kada su sve opcije uključene, država
> može funkcionisati bez intervencije GM-a.

### 2.6 Konačne odluke pri implementaciji

- Opcije sada: `premier.tuneMinisters`, `industry.invest`,
  `infrastructure.build` i `education.invest`. Ostale funkcije (i
  `general:<armyId>`) postoje u registru bez opcija; dobijaju ih paketi B–I.
- Zastavica "Premijer smije mijenjati" je po funkciji (tabela
  `simulation_mandate_posts`), a ne po opciji, i postoji samo kod ministara.
  Premijer ne mijenja svoj mandat ni mandate generala.
- Paket A daje samo provjeru i upis izmjene premijera
  (`applyPremierMandateChange`, akter "premijer" u istoriji); samu odluku
  premijera šta da mijenja donosi paket B.
- U multiplayeru mandat svoje države mijenja vlasnik (akter "igrač"); u
  istoriji se vidi ime igrača.
- Stare tabele mandata ministarstava se pri prvom pokretanju prepisuju u
  nove i brišu, pa nema dvostrukog čuvanja.
- Odluka na čekanju vidljiva u potezu T ističe u obračunu poteza T + 1.
  Izvršilac odluke radi u savepointu: ako odbije, odluka dobija status
  "nije izvršena" sa razlogom, a izmjene se poništavaju. Paket A ne donosi
  nijednu vrstu odluke; prva stiže sa paketom F (objava rata).
- Istorija čuva zadnjih 50 izmjena po funkciji, izvještaji zadnjih 20 po
  opciji.

### 2.7 Status

Urađeno: HL REQ-044 i SW REQ-SW-373..380 (In Review); izmijenjeni tekstovi
REQ-SW-312..314 (vršilac dužnosti). PUML dijagrami i README sekcija
"Mandati v2" su ažurirani. Čeka pregled čovjeka.

---

## 3. Paket B: Premijer i godišnji budžet (Urađeno)

### 3.1 Opcije premijera

| Opcija | Šta radi |
|---|---|
| `premier.budget` | Vodi budžetski ciklus i određuje konačne procente kasa |
| `premier.appoint` | Popunjava prazne funkcije i mijenja ministre boljim |
| `premier.tuneMinisters` | Mijenja mandate ministara kod kojih GM to dozvoli |
| `premier.strategy` | Mijenja strateški profil države prema situaciji |
| `premier.war` | Predlaže objavu rata (paket F) |
| `premier.peace` | Konačna odluka o traženju i prihvatanju mira (paket F) |

### 3.2 Imenovanje ministara

- Kandidati su inženjeri koji rade u državi (pravilo iz REQ-SW-308).
- Ocjena kandidata za funkciju je očekivani bonus koji bi dao na toj
  funkciji, isti broj koji danas prikazuje lista kandidata.
- Prazna funkcija se popunjava odmah kada postoji kandidat.
- Zamjena boljim je dozvoljena samo ako je novi bonus bar 25% veći i ako
  je postojeći ministar na funkciji bar 4 poteza. Time se izbjegava
  stalna rotacija, jer prvi potez na funkciji daje samo 50% bonusa.
- Premijera bira GM. Ako premijer ode (penzija), funkciju preuzima v.d., a
  GM ili sledeće popunjavanje bira novog. Ako GM uključi opciju
  `interior.successor` (paket C), premijera bira ministar unutrašnjih
  poslova po istom pravilu ocjene.

### 3.3 Strateški profil države

Profil postoji na državi i GM ga bira. Premijer ga mijenja samo sa opcijom
`premier.strategy`.

| Profil | Vojska | Obrazovanje | Industrija | Infrastruktura |
|---|---:|---:|---:|---:|
| Uravnotežen | 1.0 | 1.0 | 1.0 | 1.0 |
| Militaristički | 2.0 | 0.6 | 0.9 | 0.6 |
| Ekonomski | 0.7 | 0.8 | 1.8 | 1.0 |
| Razvojni | 0.6 | 1.6 | 1.0 | 1.5 |

Ovo su težine želja ministara. Kasa "Spoljne obaveze" uvijek dobija
obavezni dio, a želju samo ministra spoljnih poslova (grantovi, uplate UN).

Automatska promjena profila (sa `premier.strategy`):

- početak rata ili okupiran grad → Militaristički;
- dvije godine mira i nijedan susjed sa odnosom ispod -50 → povratak na
  profil koji je postavio GM.

### 3.4 Budžetski ciklus

Ciklus počinje u potezu kada je red (svaka N poteza, podrazumijevano 4) ili
kada se desi okidač: početak rata, kraj rata ili mir, kasa koja ne pokriva
obaveze sledećeg obračuna, gubitak glavnog grada, nove UN sankcije ili
obaveza i novi premijer.

1. **Prognoza.** Ministar finansija daje prognozu priliva za ciklus. Ako
   paket C nije uključen, koristi se postojeći `stateIncomeForecast`.
2. **Predlozi.** Svaki ministar sa kasom (odbrana: Vojska, prosvjeta:
   Obrazovanje, industrija, infrastruktura, spoljni i finansije: Spoljne
   obaveze) daje predlog:
   - **obavezno**: obaveze kase za ciklus (održavanje, plate, rate,
     univerziteti...), umanjene za stanje kase;
   - **željeno**: koliko bi potrošio na ciljeve svog mandata da ima novca
     (planer mandata pokrenut sa "neograničenom" kasom, ograničen na 3x
     obaveznog);
   - **obrazloženje**: tri najvažnije stavke.
3. **Odluka.** Premijer pokriva sva obavezna davanja. Ostatak dijeli
   srazmjerno `željeno × težina profila`. Rezultat se pretvara u cijele
   procente koji u zbiru daju 100, uz postojeći minimum
   (`stateBudgetMinimumPolicy`).
4. **Primjena.** Procenti se upisuju odmah, kao kada ih GM mijenja ručno.
5. **Izvještaj.** Vidi se na kartici Ekonomija → Budžeti, u bloku "Budžet
   vlade": predlozi, odluka, obrazloženje, okidač i dugme "Pregazi do
   sledećeg ciklusa".

**Ručno pregaženje.** Kada GM promijeni procente dok je `premier.budget`
uključen, ciklus se zaključava do sledećeg redovnog ciklusa. Vanredni
okidači tada samo prave predlog, a ne mijenjaju procente.

### 3.5 Podaci

- `simulation_states.strategy_profile`
- `simulation_states.strategy_profile_gm`
- `simulation_budget_cycles` (`turn`, `trigger`, `forecast_json`,
  `proposals_json`, `decision_json`, `override_until_turn`)

### 3.6 Predlog high-level requirementa

> Država ima strateški profil (Uravnotežen, Militaristički, Ekonomski,
> Razvojni). Premijer jednom u N poteza, i vanredno kada počne ili se
> završi rat, kasa ne pokriva obaveze, padne glavni grad, stignu UN
> sankcije ili dođe novi premijer, prikuplja predloge budžeta ministara i
> određuje procente kasa prema profilu. Odluka se primjenjuje odmah i ima
> izvještaj. GM je može pregaziti do sledećeg ciklusa. Premijer imenuje
> ministre iz inženjera države i mijenja ih znatno boljim. Sve ovo su
> opcije mandata premijera.

### 3.7 Konačne odluke pri implementaciji

- Opcije premijera su `premier.appoint`, `premier.strategy`,
  `premier.budget` i `premier.tuneMinisters`, sa parametrima kao kod
  ministra odbrane. Premijer radi posle COMMIT-a poteza, prije ministra
  odbrane (faza "before"). Bez nosioca funkcije radi kao v.d.
- Dužina ciklusa je parametar opcije `premier.budget` (`cycleTurns`,
  podrazumijevano 4), a ne podešavanje simulacije.
- Obavezno je jednako obavezama sledećeg obračuna × ciklus, umanjeno za
  stanje kase.
- Željeno računaju planeri ministara (kasa = gornja granica, bez rezerve)
  i zahtjevi vojski (popuna + rast). Najmanje je jednako tekućim obavezama
  ciklusa, a najviše 3 × max(obavezno, sadašnji priliv kase za ciklus).
- Kada ministar nema uključen mandat, željeno je sadašnji priliv kase.
- Spoljne obaveze traže samo obaveze, do ministra spoljnih poslova.
- Ručna izmjena procenata dok je `premier.budget` uključen, ili dugme
  "Pregazi", zaključava budžet do sledećeg redovnog ciklusa. Vanredni
  ciklusi tada samo prave predlog.
- Primjena budžeta odmah pokreće rebalans raspodjele vojski kod ministra
  odbrane, u istom potezu.
- `premier.tuneMinisters` uključuje opcije ministara koje ne traže
  potvrdu i podešava ih po tabeli profila:
  - stil ulaganja ministara industrije, infrastrukture i prosvjete;
  - kod ministra odbrane: baze i u miru, i najviše vojski.
- Imenovanje koristi isti tok kao ručno imenovanje, izdvojen u
  `governmentAppointment` (bez sopstvene transakcije).

### 3.8 Status

Urađeno: HL REQ-048 i SW REQ-SW-410..417 (In Review), dopunjen REQ-SW-405
(rebalans na novi budžet vlade), PUML dijagrami, README sekcija
"Premijer, godišnji budžet, rat i mir iz vlade". Čeka pregled čovjeka.

---

## 4. Paket C: Ministar finansija i ministar unutrašnjih poslova (Urađeno)

### 4.1 Ministar finansija

| Opcija | Šta radi |
|---|---|
| `finance.forecast` | Prognoza priliva za budžetski ciklus (po kasama, 4 poteza) |
| `finance.borrow` | Kada kasa neće pokriti obavezne rashode sledećeg obračuna, traži kredit (prvo država sa najboljim odnosom i kamatom, pa MMF) |
| `finance.lend` | Daje kredit drugoj državi kada Spoljne obaveze imaju višak iznad 4 poteza obaveza; samo državama sa odnosom ≥ 0 |
| `finance.transfers` | Hitni prenos između kasa: samo da kasa ne ode u minus, najviše X% kase davaoca, prema pravilima koja postavlja premijer (parametri) |
| `finance.repay` | Prijevremena otplata kredita kada je kasa Spoljne obaveze iznad 8 poteza obaveza |

- Zahtjev za kredit drugoj državi zahtijeva pristanak primaoca. Ako
  država primalac ima `foreign.consent` (paket E), odlučuje njen ministar;
  inače GM, odnosno igrač u multiplayeru.
- Prijevremena otplata ne postoji danas. Dodaje se kao akcija i za GM-a
  (dugme na kartici Krediti), pa je ministar samo koristi.

### 4.2 Ministar unutrašnjih poslova

| Opcija | Šta radi |
|---|---|
| `interior.uprising` | Vlada u egzilu pokreće ustanak kada je procijenjena šansa dobra (bar 2 grada iznad praga, procjena snage ustaničkih gradova prema okolnim vojskama države mete) |
| `interior.occupied` | Za okupirane gradove postavlja "Prvo ovdje / Normalno / Nikad" u mandatima ostalih ministara (ulaganje u grad koji će se vjerovatno vratiti ili izgubiti) |
| `interior.successor` | Bira novog premijera kada funkcija ostane prazna |

### 4.3 Predlog high-level requirementa

> Ministar finansija može da pravi prognozu priliva za budžet, uzima i
> daje kredite, hitno prebacuje novac između kasa i prijevremeno otplaćuje
> dugove. Ministar unutrašnjih poslova može da pokreće ustanak vlade u
> egzilu, određuje odnos prema okupiranim gradovima i bira premijera kada
> funkcija ostane prazna. Svaka od ovih radnji je posebna opcija mandata.

### 4.4 Konačne odluke pri implementaciji

- Prognoza (`finance.forecast`) je prosjek zadnjih N poteza redovnog priliva
  uz trend (težina u %). Kada je opcija uključena, koriste je budžet
  premijera i ministar odbrane; inače ostaje dosadašnja prognoza.
- Kredit od druge države je odluka na čekanju države zajmodavca
  (`credit_request`), a ponuda kredita odluka primaoca (`credit_offer`).
  Kamata zavisi od odnosa (3–25%). Bez zajmodavca, uz `useImf`, ministar
  predlaže MMF kredit; članica UN uz njega predlaže i rezoluciju.
- Prijevremena otplata plaća pun ostatak sa ugovorenom kamatom, bez popusta,
  iz kase Spoljne obaveze. Kredit države ide zajmodavcu, a MMF kredit u UN
  trezor. GM ima dugme "Prijevremena otplata" na kartici Krediti
  (`POST states/:id/debts/repay`).
- Okupirani gradovi: "Prvo ovdje" kada je udio naše nacionalnosti iznad
  praga, "Nikad" ispod donjeg praga ili kada smo u ratu sa zvaničnim
  vlasnikom, inače "Normalno". Upisuje se u mandate industrije,
  infrastrukture i obrazovanja.
- Nasljednik premijera je inženjer sa najvećom koordinacijom (ministar sa
  druge funkcije samo uz parametar).
- Redoslijed u potezu: nasljednik prije premijera, finansije između
  premijera i ministra odbrane, okupirani gradovi i ustanak posle premijera
  (faza "after").

### 4.5 Status

Urađeno: HL REQ-050 i SW REQ-SW-424..433 (In Review), PUML dijagrami, README
sekcija "Ministar finansija, unutrasnjih i spoljnih poslova". Čeka pregled čovjeka.

---

## 5. Paket D: Diplomatija (Urađeno)

### 5.1 Odnosi

- Svaki par država ima odnos od -100 do +100. Početak je 0, a susjedi na
  mapi počinju na -10.
- Događaji (početne vrijednosti):

  | Događaj | Promjena |
  |---|---:|
  | Grant | +5 do +15 (zavisno od udjela u budžetu primaoca) |
  | Vraćen kredit | +5 |
  | Kredit nije vraćen | -20 |
  | Isti glas u UN | +2 |
  | Sankcija protiv nas | -15 |
  | Objava rata | -60 |
  | Potpisan mir | +20 |
  | Pakt o nenapadanju (dok traje) | +1 po potezu |
  | Pravo prolaza / savez / trgovina (dok traje) | +1 / +2 / +1 po potezu |
  | Odbijen ultimatum | -25 |
  | Prihvaćen ultimatum | -10 |
  | Naš grad pod njihovom okupacijom | -2 po potezu |

- Odnos svaki potez opada 5% prema nuli.

### 5.2 Reputacija

Svaka država ima javnu reputaciju od 0 do 100, a početak je 70.

- Kršenje pakta o nenapadanju, prekida vatre, mirovne klauzule ili UN
  rezolucije: -10 do -25.
- Ispunjen ugovor (otplaćen kredit, istekao pakt bez kršenja): +2.
- Reputacija ulazi u ocjenu kupca kod kompanija (dodatak postojećoj
  ocjeni), u prihvatanje sporazuma kod ministra spoljnih poslova i u
  ratnu napetost (paket F).

### 5.3 Sporazumi

| Sporazum | Trajanje | Posljedica |
|---|---|---|
| Pakt o nenapadanju | 8–40 poteza | Objava rata ga krši (reputacija -25, odnos sa svima -5) |
| Pravo prolaza | 4–40 poteza | Vojska jedne strane smije da se kreće po teritoriji druge (paket N). Može biti jednostrano ili obostrano |
| Savez | Bez roka, otkazuje se uz najavu od 2 poteza | Kada je saveznik napadnut (protiv njega objavljen rat), savezniku stiže obaveza ulaska u rat. Odbijanje je dozvoljeno, ali daje odnos -40 i reputaciju -15. Nema budžeta ni vojske saveza. Savez daje i pravo prolaza |
| Trgovinski sporazum | 8–40 poteza | Popust 5% kod nabavke od kompanija druge strane i kod prodaje naoružanja između njih |
| Ultimatum | Rok 1–2 poteza | Zahtjev (ćelije duž granice, grad, novac, izlazak iz saveza). Ako se odbije, pošiljalac dobija "povod" za rat (paket F) |

- Svaki sporazum je ponuda koju druga strana prihvata ili odbija. Isti
  tok pristanka postoji u multiplayeru (REQ-036).
- Savez iz ovog paketa je pojednostavljen REQ-023 "Savez" (sada Draft).
  REQ-023 ostaje za kasnije: budžet i vojska saveza.

### 5.4 Ekrani

- Nova stranica "Diplomatija" u meniju simulacije: matrica odnosa, lista
  aktivnih sporazuma i ponuda.
- Na stranici države nova kartica "Odnosi": pet najboljih i pet najgorih
  odnosa, sporazumi, istorija događaja i dugmad "Ponudi sporazum" i
  "Ultimatum".
- Hronika dobija vijesti o sporazumima, ultimatumima i kršenjima.

### 5.5 Podaci

- `simulation_relations` (`state_a`, `state_b`, `value`)
- `simulation_relation_events`
- `simulation_reputation`
- `simulation_treaties` (`kind`, `parties_json`, `start_turn`,
  `end_turn`, `status`)
- `simulation_treaty_offers`

### 5.6 Predlog high-level requirementa

> Između svake dvije države postoji odnos od -100 do +100 koji mijenjaju
> događaji (krediti, grantovi, UN glasovi, sankcije, rat, mir, sporazumi)
> i koji vremenom blijedi. Svaka država ima javnu reputaciju koju smanjuje
> kršenje sporazuma. Države mogu sklapati pakt o nenapadanju, pravo
> prolaza vojske, savez (obaveza ulaska u rat kada je saveznik napadnut,
> bez zajedničkog budžeta i vojske) i trgovinski sporazum, i slati
> ultimatume. Postoji stranica Diplomatija i kartica Odnosi na stranici
> države.

### 5.7 Konačne odluke pri implementaciji

- Ponude šalje i na njih odgovara samo GM. U multiplayeru su sve POST rute
  diplomatije odbijene (samo pregled), a automatski događaji rade. Kada
  vlada dobije ministra spoljnih poslova (paket E), on preuzima ove radnje.
- Ultimatum podržava sva četiri zahtjeva i izvršava se odmah po
  prihvatanju. Za ćelije se zadaje broj graničnih ćelija (1–40; države
  moraju imati zajedničku granicu), a ne ručni izbor ćelija. Prijestonica
  ne može biti traženi grad.
- Savez: kada se objavi rat državi sa saveznicima, svaki saveznik dobija
  poziv sa rokom od 1 poteza. Prihvatanje ga uvodi u rat; odbijanje ili
  istek daje odnos -40 i reputaciju -15. Savez daje i pravo prolaza.
- Kredit "nije vraćen" znači da budžet dužnika ne pokriva ratu kada dospije;
  odnos -20 se primjenjuje jednom po kreditu, a rata se i dalje naplaćuje.
- Popust trgovinskog sporazuma važi samo za prodaju naoružanja između
  država, jer kompanije nemaju matičnu državu.
- Povod za rat je događaj odbijenog (ili isteklog) ultimatuma; vidi se u
  pregledu (zadnjih 12 poteza) i u hronici. Upotreba u paketu F ostaje za
  kasnije.
- Kršenje prekida vatre, mirovne klauzule ili UN rezolucije se ne kažnjava
  reputacijom, jer ih sistem već sprječava; kažnjava se objava rata uprkos
  paktu ili savezu (-25 reputacije, -5 odnosa sa svima).
- Ispunjen ugovor sa kompanijom daje +2 reputacije; reputacija ulazi u
  rizik kupca kod kompanija (do +20% kod reputacije 0).

### 5.8 Status

Urađeno: HL REQ-043 i SW REQ-SW-361..372 (In Review), PUML dijagrami, README
sekcija "Diplomatija". Čeka pregled čovjeka.

---

## 6. Paket E: Ministar spoljnih poslova (Urađeno)

| Opcija | Šta radi |
|---|---|
| `foreign.treaties` | Nudi i prihvata sporazume i ultimatume prema pravilima (odnos, reputacija, profil) |
| `foreign.un` | UN: zahtjev za članstvo, glasanje (po odnosu prema predlagaču i meti, po interesu države), predlaganje rezolucija iz kataloga (sankcije državi sa najgorim odnosom koja krši pravila), uplate UN-u |
| `foreign.peaceTerms` | Sastavlja i ocjenjuje mirovne sporazume po šablonima: prekid vatre N poteza, status quo, zadrži okupirano, reparacije po šablonu (% bruto prihoda K poteza) |
| `foreign.consent` | Odgovara na zahtjeve drugih: ulazak u rat na našoj strani, kredit od nas, prijem u konfederaciju |
| `foreign.grants` | Daje grantove radi odnosa (parametar: najviše X% kase po potezu) |
| `foreign.confederation` | Pristup ili izlazak iz konfederacije i procenti doprinosa |

- Pravila glasanja i prihvatanja su tabele pragova u parametrima opcije
  (npr. "prihvati pakt ako je odnos ≥ 10 i reputacija druge strane ≥ 40").
  Tako ih GM, ili premijer kada smije, može podešavati.
- Bez paketa D opcija `foreign.treaties` ne postoji. Ostale opcije koriste
  neutralan odnos 0.

**Predlog high-level requirementa.**

> Ministar spoljnih poslova može da vodi sporazume i ultimatume, UN
> politiku (članstvo, glasanje, rezolucije, uplate), sastavlja i ocjenjuje
> jednostavne mirovne sporazume, odgovara na zahtjeve drugih država, daje
> grantove i vodi odnos prema konfederaciji. Svaka radnja je posebna
> opcija mandata.

**Konačne odluke pri implementaciji.**

- Ultimatume ministar uvijek odgovara po pragovima (popušta jačem
  pošiljaocu). Slanje je iza posebnog parametra `sendUltimatums` i ide samo
  slabijem susjedu sa lošim odnosom (novac = % njegovog priliva ili ćelije).
- Uslovi mira su šabloni: 1 prekid vatre N poteza, 2 status quo, 3 zadrži
  okupirano, uz opcione reparacije (% bruto prihoda K poteza). Ponuda
  premijera (paket F) nosi šablon; pri prijemu ministar ocjenjuje uslove
  (povoljno / prihvatljivo / odbij), a konačnu odluku donosi premijer.
- `foreign.consent` odgovara na `credit_request`, `credit_offer`,
  `confederation_join` i poziv saveznika u rat. Bez opcije odlučuje GM
  (u multiplayeru vlasnik).
- Konfederacija: zahtjev za pristup je odluka konfederacije, izlazak kada
  odnos padne ispod praga, a ministar članice podešava procenat doprinosa.
- Grantovi i UN uplate idu samo iz viška spoljne kase iznad obaveza za
  zadati broj poteza.

**Status.** Urađeno: HL REQ-051 i SW REQ-SW-434..442 (In Review), PUML
dijagrami, README. Čeka pregled čovjeka.

---

## 7. Paket F: Rat i mir iz vlade (Urađeno)

### 7.1 Ratna napetost

Za svaki par (država, moguća meta) računa se napetost T od 0 do 100 svakog
poteza:

```
T = 0.35 × max(0, -odnos)                      // loš odnos
  + 15 × povod                                  // 0..2
  + 20 × min(1, max(0, (nadmoć - 1) / 1))       // lokalna nadmoć na granici
  + 10 × (profil Militaristički ? 1 : 0)
  - 25 × (pakt o nenapadanju ili prekid vatre)
  - 20 × (UN rezolucija zabranjuje ili ograničava)
  - 15 × (vojna kasa pokriva < 4 poteza rata)
```

- **Povod** (svaki dodaje 1, najviše 2): naša nacionalnost čini bar 50%
  nekog njihovog grada; teritorija koju smo izgubili u ratu pa je pripala
  njima; napad na saveznika; odbijen naš ultimatum; kršenje sporazuma
  prema nama.
- **Nadmoć**: zbir borbenih poena naših aktivnih jedinica u 100 km od
  zajedničke granice podijeljen sa njihovim. Bez paketa N uzima se zbir
  poena cijelih država.
- **Meta**: država sa kojom imamo granicu ili čiju granicu dijeli saveznik.

### 7.2 Odluka

- Svakog poteza, za metu sa najvećim T iznad 40, vjerovatnoća predloga je
  `p = ((T − 40) / 60)² × 0.25`. To je slučajni faktor "rat je
  neophodan", ponovljiv po simulaciji, potezu i paru država.
- Predlog postaje "odluka koja čeka potvrdu" (paket A). Potvrđuje je GM, a
  u multiplayeru vlasnik države. Potvrđen predlog pravi rat na početku
  sledećeg obračuna. Saveznici dobijaju obavezu ulaska.
- Kršenje pakta ili prekida vatre je dozvoljeno, ali ima cijenu iz paketa
  D.
- Kalibracija: "umjereno" znači da država sa lošim susjedom (odnos -60) i
  jednim povodom, bez nadmoći, ima T ≈ 36, pa ne ratuje. Sa nadmoći 1.5x
  ima T ≈ 46, što daje oko 0,25% šanse po potezu. To je namjerno rijetko.

### 7.3 Mir

- `premier.peace` traži mir kada je rat izgubljen: država gubi teritoriju
  više od 4 poteza zaredom, ili je izgubila više od 20% teritorije, ili je
  vojna kasa u minusu.
- Premijer prihvata mir kada je ponuda bolja od očekivanog ishoda
  nastavka. Ocjenu daje `foreign.peaceTerms`.
- Bez `foreign.peaceTerms` premijer nudi samo "status quo + prekid vatre 8
  poteza".

### 7.4 Predlog high-level requirementa

> Premijer može predložiti objavu rata državi sa kojom država ili njen
> saveznik graniči. Odluka zavisi od ratne napetosti (odnos, povod, vojna
> nadmoć na granici, profil, sporazumi, UN, novac) i slučajnog faktora.
> Objavu potvrđuje GM (u multiplayeru vlasnik države). Premijer ima
> konačnu odluku o traženju i prihvatanju mira, a ministar spoljnih
> poslova priprema uslove. Obje radnje su posebne opcije mandata.

### 7.5 Konačne odluke pri implementaciji

- `premier.war` i `premier.peace` rade posle generala (faza "after").
- Predlog rata je odluka `declare_war`. Potvrda odmah pravi rat (država je
  strana A, meta strana B), postojećim tokom i sa pozivima saveznicima.
  Država ima najviše jedan otvoren predlog.
- Meta ne može biti država sa kojom je država već u istom ratu, ni na
  istoj ni na suprotnoj strani.
- Ponuda mira ide državi protivnika kao odluka `peace_offer`:
  - ako protivnik ima `premier.peace` sa `answerOffers`, njegov premijer
    odgovara u istom potezu (druga faza, posle svih ponuda);
  - inače odgovara GM, a u multiplayeru vlasnik.
- Prekid vatre je "status quo": potpisnici su obje države, a trajanje je
  `ceasefireTurns` × 3 mjeseca (podrazumijevano 8 poteza).
- Rat sa važećim prekidom vatre ne daje neprijatelje kretanju (pa ni
  generalima ni ministru odbrane), kao što već ne pravi bitke.

### 7.6 Status

Urađeno: HL REQ-049 i SW REQ-SW-418..423 (In Review), PUML dijagrami,
README sekcija "Premijer, godišnji budžet, rat i mir iz vlade". Čeka
pregled čovjeka.

---

## 8. Paket G: Pod-kase vojski i plate (Urađeno)

### 8.1 Pravila

- Vojna kasa države dijeli se na pod-kase svojih vojski i na jedan
  "nerasporedjeni" dio ministarstva. Iz tog dijela se prave nove vojske i
  grade vazduhoplovne baze.
- Procenti po vojskama važe za svaki priliv u vojnu kasu, isto kao danas
  procenti kasa za priliv u budžet. Zbir je 100. Pod-kase se akumuliraju.
- Procente postavlja ministar odbrane (paket H) godišnje i pri rebalansu.
  Bez njega ih GM postavlja ručno. Nova vojska dobija 0%, dok je neko ne
  rasporedi.
- **Iz pod-kase vojske se plaćaju:**
  1. plate vojnika (paket J): aktivni vojnik 2 EUR po potezu, vojnik u
     rezervnom sastavu 20%, tj. 0,4 EUR;
  2. održavanje naoružanja (postojeća pravila 2,5% / 0,5% / 0,83%);
  3. rate ugovora o nabavci, kupovina, modernizacija.
- Plate i održavanje su obavezni i plaćaju se i kada pod-kasa ode u minus.
  Kupovina i modernizacija se odbijaju ako pod-kasa ne pokriva iznos plus
  obaveze sledećeg obračuna.
- Pod-kasa u minusu je okidač budžetskog rebalansa (paket B), a ministar
  odbrane tada prvo prebacuje iz nerasporedjenog dijela.
- Brisanje vojske vraća njen novac u nerasporedjeni dio. Prelaz vojske u
  drugu državu nosi i pod-kasu.
- UN vojske nemaju pod-kase. Troše iz UN trezora kao danas.

### 8.2 Postojeće simulacije

Pri prvom pokretanju sve vojske dobijaju jednake procente, a postojeća
vojna kasa ostaje u nerasporedjenom dijelu.

### 8.3 Ekrani

- Kartica Ekonomija → Budžeti: karta Vojska se otvara u "Vojske" (procenti
  po vojsci, stanje, obaveze po potezu, pokrivenost u potezima).
- Komandna traka vojske prikazuje "Budžet vojske" umjesto vojne kase
  države. Svuda gdje se troši novac vojske raspoloživo je pod-kasa te
  vojske.

### 8.4 Podaci

- `simulation_army_budget_pots` (`army_id`, `balance`)
- `simulation_army_budget_shares` (`state_id`, `army_id` null za
  nerasporedjeno, `percent`)
- Rashodi se i dalje knjiže u `simulation_state_turn_expenses`, uz
  `army_id`.

### 8.5 Predlog high-level requirementa

> Vojna kasa države dijeli se na budžete vojski i jedan nerasporedjeni dio
> ministarstva odbrane. Svaki priliv u vojnu kasu ide vojskama po
> procentima. Iz budžeta vojske plaćaju se plate vojnika (vojnik u rezervi
> 20% plate), održavanje naoružanja i nabavka, s tim da se kupuje samo
> ono što ostane posle plata i održavanja.

### 8.6 Konačne odluke pri implementaciji

- Kasa Vojska ostaje ukupan vojni novac; budžeti vojski su dio nje.
  Nerasporedjeni dio se ne čuva posebno, nego je kasa Vojska minus zbir
  budžeta vojski, pa ga sinhronizacija kasa i rashodi bez vojske prirodno
  mijenjaju. Prenos iz kase Vojska u drugu kasu smije uzeti samo pozitivan
  nerasporedjeni dio.
- Procenat nerasporedjenog dijela je 100 minus zbir procenata vojski (nema
  reda sa `army_id` null). Nova vojska nema red, tj. ima 0%.
- Rashodi vojske se knjiže u posebnu tabelu `simulation_army_turn_expenses`
  (vojska, potez, kategorija), a `simulation_state_turn_expenses` ostaje
  nepromijenjena.
- Obaveze vojske za provjeru kupovine: plate + održavanje (sa bonusom vlade)
  + rate njenih ugovora koje dospijevaju do sledećeg poteza. Ranija uplata
  rata ne broji rate koje upravo plaća kao obavezu.
- Rata ugovora se plaća iz budžeta vojske ugovora bez rezerve za obaveze;
  ako budžet vojske ne pokriva ratu, ugovor čeka kao do sada. Avans tendera
  ide iz budžeta vojske tendera.
- Vazduhoplovne baze (izgradnja i održavanje) i ugovori bez vojske plaćaju
  se iz nerasporedjenog dijela. Pravljenje vojske i dalje ništa ne košta.
- Prelaz vojske u drugu državu u sistemu još ne postoji; kada nastane, nosi
  budžet vojske.
- Okidač rebalansa (budžet vojske u minusu) ostaje za paket B; ministar
  odbrane (paket H) će procente postavljati umjesto GM-a.
- Pri prelazu postojećih simulacija vojske dobijaju jednake procente, a sav
  postojeći novac ostaje nerasporedjen. Zato vojske u prvom obračunu mogu
  otići u minus dok GM ne prebaci novac iz nerasporedjenog dijela.
- U multiplayeru budžete vojski vidi i mijenja samo vlasnik države (kao
  finansije).
- Budžeti vojski su na stranici države, kartica Vojska (ispod spiska
  vojski), a ne u Ekonomija → Budžeti; karta Vojska tamo ima samo vezu.

### 8.7 Status

Urađeno: HL REQ-045 i SW REQ-SW-381..388 (In Review), PUML dijagrami,
README sekcija "Budzeti vojski i plate". Čeka pregled čovjeka.

---

## 9. Paket H: Ministar odbrane (Urađeno)

| Opcija | Šta radi |
|---|---|
| `defense.armyBudgets` | Godišnje i pri rebalansu dijeli vojnu kasu na vojske po zahtjevima generala |
| `defense.createArmy` | Pravi vojsku kada država nema nijednu, i kada nastane front koji ne pokriva cilj nijedne vojske |
| `defense.generals` | Uključuje generala na vojskama bez njega i postavlja ciljeve iz profila i ratova |
| `defense.airBases` | Gradi vazduhoplovnu bazu gdje granica nije pokrivena radijusom (paket O) |

**Raspodjela.** Zahtjev vojske (od generala; bez generala ga računa
ministar) ima tri dijela:

1. **obavezno**: plate i održavanje za ciklus, plus rate ugovora;
2. **popuna**: cijena naoružanja koje fali do formacijske tablice (paket
   J), procijenjena tržišnom cijenom;
3. **rast**: želja iz ciljeva generala.

Ministar prvo pokriva obavezno, zatim popunu vojski u ratu, pa popunu
ostalih, pa rast srazmjerno prioritetu vojske. Vojska u ratu ima 3x, a
vojska sa ciljem napada 2x prioriteta. Nerasporedjeni dio dobija 5%, ili
više dok se gradi baza ili pravi nova vojska.

**Nova vojska** dobija ime "Vojska <država>". Ako to ime postoji, dobija
"<N>. vojska <država>". Dobija i bazni grad i 0 jedinica. Ako je uključen general, on regrutuje i formira jedinice.

**Predlog high-level requirementa.**

> Ministar odbrane može da raspoređuje vojnu kasu na budžete vojski prema
> zahtjevima, pravi vojsku kada država nema nijednu ili kada front nije
> pokriven, uključuje i usmjerava generale vojski i gradi vazduhoplovne
> baze. Svaka radnja je posebna opcija mandata.

### 9.1 Konačne odluke pri implementaciji

- Ministar je mandat sa funkcijom `defense` (okvir paketa A). Opcije imaju
  parametre i pregled sledećeg poteza u panelu Ministarstva odbrane. Bez
  nosioca funkcije ministar radi kao v.d.
- Ministar radi posle COMMIT-a poteza, posle sjednice kompanija i prije
  generala, redom: pravljenje vojske, generali, baze, budžeti.
- Do paketa B budžeti nemaju zajednički ciklus, pa raspodjela ima svoj
  parametar `cycleTurns` (podrazumijevano 4). Odmah se ponavlja (rebalans)
  kada se promijene ratovi ili spisak vojski ili kada vojska ne pokriva
  obaveze.
- Novac se uzima samo iz nerasporedjenog dijela, nikad od vojski. Mijenjaju
  se procenti priliva, a višak nerasporedjenog dijela se prenosi vojskama
  (deficit, popuna rata, popuna ostalih, rast).
- Nova vojska u prvom potezu dobija 0%, a rebalans u istom potezu joj
  dodjeljuje udio.
- Generali se uključuju samo na vojskama na kojima GM nikad nije dirao
  opcije generala.
- Ciljevi dolaze samo iz ratova (profil države stiže sa paketom B).
  Neprijatelja dobija vojska čija je baza najbliža njegovom gradu.
- Ciljevi ministra imaju `set_by = minister`. Svaka GM izmjena ciljeva
  vojske prebacuje sve njene ciljeve na GM-a i ministar ih više ne dira.
- Baza se gradi samo ako pokriva bar `minUncoveredCells` nepokrivenih
  graničnih ćelija i ako je bar 30 km od neprijateljskih ćelija.

### 9.2 Status

Urađeno: HL REQ-047 i SW REQ-SW-403..409 (In Review), PUML dijagrami, README
sekcija "Ministar odbrane". Čeka pregled čovjeka.

---

## 10. Paket I: General (AI upravljanje vojskom) (Urađeno)

### 10.1 Osnove

- Jedan general po vojsci, bez osobe (bez imena, nivoa i perka). Kasnije
  se može dodati osoba iz vojnih akademija (`planovi.md`, tema 4) bez
  promjene ovog paketa.
- Mandat generala ima opcije koje se uključuju i podešavaju posebno, kao
  kod ministara.

| Opcija | Šta radi | Treba paket |
|---|---|---|
| `general.moveFight` | Daje naređenja jedinicama na mapi i bira avijaciju za bitke | N, O |
| `general.refill` | Popunjava jedinice iz Rezerve do formacijske tablice | J |
| `general.buy` | Kupuje naoružanje iz budžeta vojske (market, tenderi, ugovori), samo od onoga što ostane posle obaveza | G |
| `general.reorganize` | Pravi, spaja i pretvara jedinice u holding po šablonu formacija | K (za nazive) |
| `general.recruit` | Dodaje i otpušta vojnike u jedinicama | J |
| `general.modernize` | Modernizuje naoružanje kada je odnos cijena/dobitak bolji od kupovine novog | — |
| `general.reserveMoves` | Šalje jedinice daleko od fronta u rezervni sastav i aktivira ih kada prijetnja raste | — |
| `general.retire` | Povlači zastarjelo naoružanje iz upotrebe (stanje ispod X%) | — |

### 10.2 Ciljevi

Ciljevi su lista po prioritetu, kao ciljevi ministara danas. Postavlja ih
GM, ministar odbrane (`defense.generals`) ili premijer kroz ministra.

| Cilj | Parametri |
|---|---|
| Odbrana cijele države | Udio snaga u rezervi (podrazumijevano 20%) |
| Odbrana granice prema državi X / zone na mapi | Država ili označene ćelije |
| Napad na državu X | Do N% njene teritorije, ili do linije na mapi |
| Zauzmi grad(ove) | Lista gradova |
| Pomoć savezniku | Saveznik, udio snaga |
| Strateška rezerva | Interveniše gdje je bitka izgubljena ili grad ugrožen |
| Oslobodi okupirano | Naši okupirani gradovi i ćelije |

### 10.3 Kako general odlučuje (`general.moveFight`)

Plan se pravi na kraju obračuna poteza, a izvršava se u sledećem
obračunu. Tako GM između poteza vidi naređenja na mapi i može ih
izmijeniti.

1. **Sektori.** Granica države (i fronta) se dijeli na sektore od oko
   100 km.
2. **Prijetnja sektora** = borbeni poeni neprijateljskih jedinica u 100 km.
3. **Potreba sektora** = prijetnja × 1.2 za odbranu; za napad lokalna
   nadmoć 1.5x (parametar).
4. **Dodjela.** Jedinice se dodjeljuju sektorima pohlepno, od najbliže.
   Formacije se drže zajedno. Udio za rezervu ostaje u baznom gradu.
5. **Napad** se pokreće samo kada sektor ima traženu nadmoć. Inače
   jedinice drže poziciju.
6. **Bitka u toku.** General šalje pojačanja kada je odnos snage strane
   ispod 1.0, a avijaciju iz dometa kada je ispod 1.2.
7. **Povlačenje.** General dobrovoljno povlači jedinicu kada procjena kaže
   da će izgubiti, a pojačanje ne stiže za 1 potez.

### 10.4 Zahtjev za budžet

General daje zahtjev ministru odbrane (paket H): obavezno, popuna i rast.
Rast zavisi od ciljeva, npr. napad traži bar 1.5x snage mete na granici.

### 10.5 Ekrani

- Na stranici vojske nova kartica "General": prekidači opcija, ciljevi sa
  strelicama prioriteta, "šta bih uradio sledećeg poteza" i "prošli potez".
- Na mapi: putanje naređenja generala crtane isprekidano, sa oznakom "AI".

### 10.6 Predlog high-level requirementa

> Svaka vojska može imati generala, AI upravljanje sa posebnim opcijama:
> kretanje i borba, popuna iz rezerve, kupovina iz budžeta vojske,
> reorganizacija, regrutacija, modernizacija, rezervni sastav i povlačenje
> zastarjelog naoružanja. Generalu se zadaju ciljevi (odbrana države ili
> granice, napad, zauzimanje gradova, pomoć savezniku, strateška rezerva,
> oslobađanje), koje on pokušava ispuniti. General traži budžet od
> ministra odbrane.

### 10.7 Konačne odluke pri implementaciji

- General radi posle obračuna poteza (posle COMMIT-a, posle sjednice
  kompanija, prije hronike), pa njegova naređenja izvršava sledeći potez.
  Greška jedne opcije ili vojske ne ruši potez.
- General je mandat sa funkcijom `general:<armyId>` (okvir paketa A). Opcije
  rade bez nosioca; izvještaj se piše bez nosioca. UN vojske nemaju generala.
- Naređenje generala nosi `issuedBy: general`. General dira samo jedinice bez
  naređenja, sa svojim naređenjem ili sa završenim "drži" (`completedFrom`).
  Ručna i prinudna naređenja nikad ne dira, a isto naređenje ne ponavlja.
- Zona odbrane se zadaje kao grad + poluprečnik (20–300 km), bez crtanja
  linija ili ćelija na mapi.
- Napad na državu bez zajedničke granice napada najbliži grad mete (uz
  napomenu). Granica "do X% teritorije" se mjeri prema broju ćelija mete
  zapamćenom pri zadavanju cilja.
- Rezerva: blok jedinica ulazi u rezervu samo ako stane u zadati udio, pa
  jedini blok ne odlazi u rezervu.
- Kupovina ide kroz pregovor i potpis ugovora sa kompanijom (najjeftinija
  varijanta čija prva uplata staje u budžet) i isporučuje u Rezervu vojske;
  popuna zatim raspoređuje iz Rezerve.
- Regrutacija otpušta nenaoružane vojnike samo kada puške ne mogu stići
  (kupovina isključena, Rezerva i neisporučeni ugovori bez pušaka).
- Zahtjev za budžet se samo prikazuje na kartici General (obavezno, popuna,
  rast); popuna ne računa ono što je već u Rezervi ili naručeno. Ministar
  odbrane (paket H) će ga koristiti.
- Na mapi su putanje generala narandžaste, gušće isprekidane i sa oznakom
  "AI"; NATO oznaka jedinice dobija AI stanje.

### 10.8 Status

Urađeno: HL REQ-046 i SW REQ-SW-389..402 (In Review), PUML dijagrami, README
sekcija "General - AI upravljanje vojskom". Čeka pregled čovjeka.

---

## 11. Paket J: Ljudstvo, tipovi jedinica, formacijska tablica i puške (Urađeno)

> **Status: Urađeno.** High-level requirement REQ-037 i softverski
> REQ-SW-317..325 su u statusu "In Review". Konačne odluke iz
> implementacije su u 11.8.

### 11.1 Tip i broj ljudi

- Svaka jedinica (list stabla) ima tip i broj ljudi. Holding nema svoje
  ljude: ima zbir svojih podjedinica.
- **Tipovi:** pješadijska, motorizovana, mehanizovana, oklopna,
  artiljerijska, PVO, vazduhoplovna, helikopterska i specijalna.
- **Tip formacije** se izvodi: ako više od 50% ljudi pripada jednom tipu,
  to je taj tip (npr. "oklopna brigada"), inače je formacija "mješovita".
- Broj ljudi u jedinici je 50 do 1.500. Podrazumijevane veličine pri
  pravljenju:

| Tip | Podrazumijevano ljudi |
|---|---:|
| Pješadijska | 600 |
| Motorizovana | 600 |
| Mehanizovana | 550 |
| Oklopna | 450 |
| Artiljerijska | 400 |
| PVO | 300 |
| Vazduhoplovna | 300 |
| Helikopterska | 300 |
| Specijalna | 200 |

### 11.2 Formacijska tablica (maksimum na 100 ljudi)

Brojevi su izvedeni iz stvarnih formacija bataljona: oklopni bataljon
~450 ljudi i ~40 tenkova, mehanizovani ~550 ljudi i ~40 borbenih vozila,
artiljerijski divizion ~400 ljudi i 18–24 oruđa, eskadrila 12–18 letjelica
na nekoliko stotina ljudi.

| Tip | Puške | Oklopna vozila | Tenkovi | Artiljerija | PVO | Helikopteri | Avioni |
|---|---:|---:|---:|---:|---:|---:|---:|
| Pješadijska | 100 | 2 | 0 | 1 | 0.5 | 0 | 0 |
| Motorizovana | 100 | 5 | 0 | 1 | 0.5 | 0 | 0 |
| Mehanizovana | 100 | 8 | 2 | 1 | 1 | 0 | 0 |
| Oklopna | 100 | 3 | 10 | 0.5 | 0.5 | 0 | 0 |
| Artiljerijska | 100 | 2 | 0 | 6 | 1 | 0 | 0 |
| PVO | 100 | 1 | 0 | 0 | 5 | 0 | 0 |
| Vazduhoplovna | 100 | 0 | 0 | 0 | 1 | 0 | 5 |
| Helikopterska | 100 | 0 | 0 | 0 | 1 | 5 | 0 |
| Specijalna | 100 | 3 | 0 | 0.5 | 1 | 1 | 0 |

- Maksimum po kategoriji je `floor(ljudi / 100 × tablica)`. Primjer:
  oklopni bataljon od 450 ljudi smije 450 pušaka, 13 oklopnih vozila, 45
  tenkova, 2 artiljerijska oruđa i 2 PVO.
- Preko maksimuma se naoružanje ne može staviti (kupovina, isporuka,
  premještanje, prebacivanje između vojski). Isporuka nabavke koja ne
  staje ide u Rezervu.
- Tablica je u `shared/weapons/` i koriste je i backend i frontend.
  Rezerva nema ograničenje.
- **Višak** (npr. posle pogibije ljudi ili smanjenja broja ljudi) odmah
  ide u Rezervu vojske, uz postojeće trajanje prelaza u rezervu.

### 11.3 Vojnici iz stanovništva

- Dodavanje ljudi jedinici odmah uzima vojnike iz zvaničnih, neokupiranih
  gradova države, srazmjerno broju stanovnika grada. Prvo se uzimaju
  nezaposleni, pa zaposleni. Nema troška regrutacije ni gornje granice.
- Vojnici se ne broje u stanovnike grada. Država u pokazateljima ima "U
  vojsci", a stanovništvo države se prikazuje kao gradovi + vojska.
- Sastav nacionalnosti grada se umanjuje srazmjerno, a vraćeni vojnici
  dobijaju nacionalnost države. Nacionalnost vojnika se ne prati.
- Smanjenje broja ljudi (demobilizacija) vraća vojnike u gradove srazmjerno
  veličini, kao nezaposlene.
- Poginuli u bici trajno nestaju. Ranjenih nema.
- Brisanje jedinice traži 0 ljudi, ili se ljudi automatski demobilišu.
- Plata se plaća iz pod-kase vojske (paket G). Bez paketa G plata se
  plaća iz vojne kase države.

### 11.4 Puške: sedma kategorija

- Nova kategorija `small_arms` ("Pješadijsko naoružanje").
- Granice parametara po komadu: ATK 0.3–1.5, DEF 0.2–1.0, HELTH 0.5–2.0.
- Faktor cijene 0.6, pa puška srednjih parametara košta oko 100 EUR. Za
  poređenje, srednji tenk košta oko 21.000 EUR.
- Market bot dobija familije pušaka (M48, M59/66, M70, AK-47, AKM, M16,
  G3, FAL, M21, HK416, AK-74...). Kompanije mogu proizvoditi kategoriju
  (`technologyPolicy` dobija srodnost sa oklopnim vozilima i
  artiljerijom). Sve postojeće liste, filteri, UN ograničenja po
  kategorijama i statistike dobijaju sedmu kolonu.
- **Borba:**
  - borbena snaga pušaka jedinice računa se samo za `min(puške, ljudi)`;
  - vojnik bez puške ne doprinosi;
  - teško naoružanje ne traži posebnu posadu u prvoj fazi, jer je tablica
    već veže uz ljude.
- **Matrica dejstva** (dopuna REQ-029 kroz softverske requirements):
  - puške gađaju puške (efikasnost 1.0) i oklopna vozila (0.3);
  - puške gađaju artiljerija, tenkovi, oklopna vozila i helikopteri
    (1.0), i avioni (0.5);
  - PVO ne gađa puške.
- **Gubici u ljudima:**
  - svaki izgubljen komad puške je jedan poginuli vojnik;
  - svaki izgubljen komad teškog naoružanja ubija posadu: tenk 3, oklopno
    vozilo 2, artiljerija 2, PVO 2, helikopter 2, avion 1;
  - ako jedinica nema dovoljno ljudi, gubi koliko ima.
- **Održavanje pušaka** je isto kao za ostale kategorije (2,5% cijene po
  potezu).

### 11.5 Automatska popuna

- Dugme "Popuni" na jedinici i holdingu (za holding popunjava sve
  jedinice ispod).
- Popuna uzima iz grupe "Rezerva" iste vojske, najbolje naoružanje prvo,
  do maksimuma tablice. Prelaz iz rezerve traje kao danas (2 poteza).
- Prekidač "Automatska popuna" na jedinici radi to na kraju svakog
  poteza. General (`general.refill`) ga koristi uvijek.
- Pregled jedinice ima traku po kategoriji: ima / maksimum / fali.

### 11.6 Prelaz postojećih simulacija

- Pri uvođenju paketa sve naoružanje svih jedinica i holdinga prelazi u
  grupu "Rezerva" svoje vojske (odmah, bez prelaznog roka). Sve ostale
  grupe se brišu.
- Aktivne bitke se zatvaraju. Teritorija koju je front zauzeo ostaje
  okupirana kao da je bitka završena.
- Prije prelaza se pravi backup baze, kao kod pravljenja mape.

### 11.7 Predlog high-level requirementa

> Svaka jedinica ima tip (pješadijska, motorizovana, mehanizovana,
> oklopna, artiljerijska, PVO, vazduhoplovna, helikopterska, specijalna) i
> broj ljudi. Na osnovu tipa i broja ljudi formacijska tablica određuje
> najveću količinu naoružanja po kategoriji. Preko toga se naoružanje ne
> može staviti, a višak ide u Rezervu. Vojnici se odmah uzimaju iz
> gradova države srazmjerno veličini, primaju platu, a demobilisani se
> vraćaju u gradove. Uvodi se nova kategorija naoružanja, puške, i vojnik
> bez puške ne doprinosi borbi. Jedinica se može automatski popuniti
> naoružanjem iz Rezerve svoje vojske.

### 11.8 Konačne odluke pri implementaciji

- **Borba bez matrice dejstva:** puške ulaze u postojeći kopneni fond
  napada i u kopneni cilj (kao oklopna vozila i tenkovi) i mogu zauzimati
  teritoriju. Posebna matrica iz 11.4 nije uvedena. Granica
  `min(puške, ljudi)` se drži kroz tablicu (100 pušaka na 100 ljudi), a
  višak posle pogibije ide u Rezervu.
- **Izvor vojnika:** država uzima iz svojih neokupiranih gradova,
  konfederacija iz gradova članica, UN iz gradova država članica (članice
  konfederacije se razvijaju). Država bez gradova regrutuje iz dijaspore.
- **Ograničenje tablicom po toku:** premještanje, prebacivanje između
  vojski, kupovina od države i podjela jedinice u holding odbijaju višak
  (greška 409). Isporuke ugovora i pretvaranje holdinga u jedinicu stavljaju
  višak u Rezervu. Modernizacija preskače provjeru. Rezerva nema ljude ni
  ograničenje.
- **Pretvaranje:** jedinica -> holding dijeli ljude novim jedinicama (zbir
  isti); holding -> jedinica dobija zbir ljudi podjedinica.
  Prebacivanje grupe u drugu vojsku nosi ljude sa sobom.
- **Puške na tržištu:** kategorija ima decimalne parametre (2 decimale),
  faktor cijene 0.6, standardni modul proizvodnje 1.200 i faktor rada 1
  (proizvodnja zaokružuje rad po komadu na najmanje 1). Puške su jeftine i
  slabe po komadu; potreban je rebalans posle prvih igara.
- **Potražnja kompanija:** manjak u formacijskim tablicama vojski (minus
  ono što već čeka u Rezervi) dodaje se nezadovoljenoj potražnji
  kategorije, pa kompanije vide nestašicu i ulaze u proizvodnju.
- **Plata:** 2 EUR po vojniku po potezu, rezervni sastav 20%. Rashod
  `soldier_salary` ("Plate vojnika") ide iz vojne kase države.
- **Prelaz:** jednokratna migracija `army-personnel-v1` sa backupom
  `backups/armiskop-before-army-personnel-v1-*.sqlite`; aktivne bitke se
  zatvaraju razlogom `army_reform`.

---

## 12. Paket K: Šabloni imenovanja jedinica (Urađeno)

> **Status: Urađeno.** High-level requirement REQ-038 i softverski
> REQ-SW-326..330 su u statusu "In Review". Konačne odluke iz
> implementacije su u 12.6.

### 12.1 Nivo po visini

Ispod vojske su najviše 4 nivoa. Naziv zavisi od toga koliko nivoa ima
ispod jedinice. Kod mješovitih formacija uzima se najdublja grana.

| Nivoa ispod | Naziv |
|---:|---|
| 0 (list) | bataljon |
| 1 | brigada |
| 2 | divizija |
| 3 | armija |

- Pravljenje petog nivoa se odbija (`409 army_depth_exceeded`).
- Grupa "Rezerva" je izuzeta iz šablona i iz brojanja.

### 12.2 Brojevi

- **Vrh vojske.** Formacije direktno ispod vojske imaju poseban brojač po
  nivou: mogu istovremeno postojati 1. armija, 1. brigada i 1. bataljon.
  Nova formacija dobija prvi slobodan broj svog nivoa.
- **Podjedinice.** Broj podjedinice je broj nadređene sa dopisanim rednim
  brojem podjedinice:
  - 1. brigada → 11., 12., 13. bataljon;
  - 1. divizija → 11. brigada → 111. bataljon;
  - deseta podjedinica 1. brigade je 110. bataljon (dvosmislenost je
    prihvaćena).
- **Sudar.** Ako bi broj bio zauzet u istoj vojsci na istom nivou (npr.
  1 + 11 = 111 i 11 + 1 = 111), uzima se sledeći slobodan redni broj.
- **Tip u nazivu:**

  | Tip | Bataljon | Brigada / divizija / armija |
  |---|---|---|
  | Pješadijska | pješadijski | pješadijska |
  | Motorizovana | motorizovani | motorizovana |
  | Mehanizovana | mehanizovani | mehanizovana |
  | Oklopna | oklopni | oklopna |
  | Artiljerijska | artiljerijski | artiljerijska |
  | PVO | bataljon PVO | brigada PVO |
  | Vazduhoplovna | vazduhoplovni | vazduhoplovna |
  | Helikopterska | helikopterski | helikopterska |
  | Specijalna | specijalni | specijalna |
  | Mješovita | — | mješovita |

  Bez paketa J tip se izostavlja.

### 12.3 Promjena strukture

- **Pretvaranje u holding:** "1. oklopni bataljon" postaje "1. oklopna
  brigada", a nove jedinice su "11. oklopni bataljon" i "12. oklopni
  bataljon".
- **Novi nivo ispod postojećeg:** kada "11. bataljon" dobije podjedinice,
  postaje "11. brigada", njegove nove podjedinice su "111. bataljon",
  "112. bataljon", a "1. brigada" iznad postaje "1. divizija". Promjena se
  penje do vrha.
- **Uklanjanje nivoa** (holding pretvoren u jedinicu, brisanje
  podjedinica) vraća nazive naniže po istom pravilu.
- **Premještanje** pod drugu formaciju daje novi broj iz nove nadređene.
- **Promjena tipa** (paket J) mijenja pridjev u nazivu.

### 12.4 Ručni nazivi

- Svaki čvor ima `name_is_auto`. Šablon mijenja samo automatske nazive.
- Ručno izmijenjen naziv se ne dira. UI pored njega prikazuje predlog
  ("Šablon: 12. oklopni bataljon") i dugme "Vrati na šablon".
- Polje za naziv pri pravljenju je unaprijed popunjeno predlogom (kao kod
  fabrika), a izmjena ga pretvara u ručni.
- AI (general i ministar odbrane) uvijek koristi šablon i nikad ne mijenja
  ručne nazive.
- Postojeći nazivi u starim simulacijama nestaju sa prelazom iz paketa J.
  Ako se K uvodi bez J, postojeći nazivi se označavaju kao ručni.

### 12.5 Predlog high-level requirementa

> Jedinice u vojsci dobijaju podrazumijevane nazive po šablonu. Naziv
> zavisi od toga koliko nivoa ima ispod jedinice (bataljon, brigada,
> divizija, armija; najviše 4 nivoa ispod vojske), a broj podjedinice
> nastaje dopisivanjem rednog broja na broj nadređene (1. brigada →
> 11. bataljon). Kada se doda ili ukloni nivo, automatski nazivi se mijenjaju
> naviše i naniže. Predloženi naziv se može izmijeniti, a izmijenjeni
> naziv šablon više ne dira.

### 12.6 Konačne odluke pri implementaciji

- **Holding je uvijek bar jedan nivo:** prazna holding grupa se zove
  brigada, ne bataljon, jer je namijenjena podjedinicama. Zato holding ne
  može biti na četvrtom nivou ispod vojske.
- **Provjera dubine** odbija samo nova prekoračenja (409
  `army_depth_exceeded`), pa postojeće dublje strukture ostaju izmjenjive.
- **Redni broj** se čuva u koloni `name_ordinal`; plići čvorovi imaju
  prednost pri sudaru, a sudar daje sledeći slobodan redni broj.
- **Tip holdinga** u nazivu je tip sa više od 50% ljudi podstabla. Naziv se
  preračunava pri promjenama strukture i ljudstva kroz editor, a ne posle
  gubitaka u bici, pa naziv ne skače tokom borbe.
- **Pretvaranje u holding:** nove jedinice dobijaju nazive po šablonu prije
  nego što preuzmu angažman u bici, pa snimak bitke ima novi naziv.
- **Postojeće grupe** pri uvođenju kolone `name_is_auto` ostaju ručne.
  Posle prelaza iz paketa J vojske imaju samo Rezervu, pa sve nove grupe
  dobijaju šablon.

---

## 13. Paket L: NATO oznake jedinica (Urađeno)

> **Status: Urađeno.** High-level requirement REQ-039 i softverski
> REQ-SW-331..334 su u statusu "In Review". Konačne odluke iz
> implementacije su na kraju poglavlja.

- **Okvir:** pravougaonik u boji države, sa tankom ivicom tamnije nijanse.
- **Simbol tipa** (APP-6):

  | Tip | Simbol |
  |---|---|
  | Pješadijska | X preko okvira |
  | Motorizovana | X + vertikalna linija |
  | Mehanizovana | X + elipsa |
  | Oklopna | Elipsa |
  | Artiljerijska | Puna tačka |
  | PVO | Luk (kupola) + tačka |
  | Vazduhoplovna | Propeler (osmica) |
  | Helikopterska | Rotor (leptir) |
  | Specijalna | Natpis "SF" |
  | Mješovita | Kombinacija dva dominantna |

- **Oznaka veličine** iznad okvira: II bataljon, X brigada, XX divizija,
  XXX armija.
- **Stanja:**
  - rezervni sastav: isprekidan okvir, 50% providnosti, ikonica katanca;
  - u bici: ukršteni mačevi u uglu;
  - povlačenje: strelica unazad;
  - AI upravlja: mala oznaka "AI".
- **Ispod okvira:** broj (npr. "112") i, pri većem zumu, traka popunjenosti
  (ljudi i naoružanje prema tablici).
- **Komponenta** `UnitSymbol` crta i na mapi (Canvas) i u pregledu vojske
  (SVG): ista funkcija geometrije u `shared/map/unitSymbols.js`.
- **Upotreba:** org šema vojske, bočni detalj, izbor snaga, bitke i
  Hronika.

**Predlog high-level requirementa.**

> Jedinice se na mapi i u pregledima prikazuju NATO oznakama u boji
> države: simbol tipa jedinice, oznaka veličine (bataljon, brigada,
> divizija, armija) i stanje (rezerva, bitka, povlačenje, AI).

**Konačne odluke pri implementaciji.**

- Simbol tipa je crn ili bijel, šta je čitljivije na boji države; ikone van
  okvira (oznaka veličine, broj, katanac) koriste boju teksta stranice.
- Oznaka veličine dolazi iz nivoa šablona naziva (paket K); Rezerva je nema.
- "U bici" važi i za holding čija je neka jedinica angažovana.
- Traka popunjenosti je zbir min(ima, maksimum) kroz zbir maksimuma tablice
  svih jedinica čvora. Puške u tablici prate broj ljudi, pa traka pokriva i
  ljude i naoružanje. Prikazuje se u zaglavlju izabranog čvora (veća oznaka).
- Povlačenje i AI su polja oznake (`isRetreating`, `isAiControlled`) koja
  popunjavaju paketi N i I; do tada se ne prikazuju.
- Hronika trenutno nema stavke o jedinicama, pa oznaka tamo nije dodata.

---

## 14. Paket M: Nova mapa (renderer, detalji, nivoi zuma) (Urađeno)

> **Status: Urađeno.** High-level requirement REQ-040 i softverski
> REQ-SW-335..341 su u statusu "In Review". Konačne odluke iz
> implementacije su u 14.5.

### 14.1 Tehnologija

- Mapa prelazi sa SVG-a na **Canvas 2D**, sa slojevima keširanim u
  offscreen canvas po nivou zuma.
- Interakcija ide preko proračuna ćelije iz koordinata miša (hex grid je
  već u `shared/map/hexGrid.js`).
- Kriterijum kvaliteta: glatko pomjeranje i zum (≥ 50 fps) na mapi od
  20.000 ćelija sa 500 jedinica, na prosječnom laptopu.
- Ako Canvas 2D ne ispuni kriterijum, prelazi se na WebGL biblioteku
  (PixiJS) bez promjene ostalih paketa: renderer je iza interfejsa
  `MapRenderer` (slojevi, kamera, pick).
- Mali uredjivači (raspored država pri kreiranju, mirovne mape) mogu
  ostati na SVG-u dok se ne prebace. Dijele isti engine i stil.

### 14.2 Kozmetički detalji

Svi detalji se generišu deterministički iz `seed`-a mape u `shared/map/`.
Stare simulacije sa mapom ih dobijaju automatski. Teren ne utiče na igru.

- **Rijeke:** izviru u unutrašnjosti, teku ka obali najkraćim putem kroz
  "visine" (šum iz seed-a) i usput se spajaju. Šire su ka ušću. Ima 1
  rijeka na oko 150 ćelija.
- **Jezera:** mala jezera na kraju nekih rijeka u unutrašnjosti. Ćelija
  ostaje teritorija; jezero je samo crtež.
- **More i obala:** traka mora oko kontinenta sa plićakom i talasima, samo
  izgled. Ova stavka nije birana, ali je potrebna da se rijeke "uliju" u
  nešto. Ako je ne želiš, rijeke se završavaju na ivici.
- **Šume:** grupe šumskih ćelija iz šuma, oko 25% kopna, a manje oko
  gradova.
- **Putevi i pruge:**
  - putevi spajaju gradove (minimalno razapinjuće stablo + dodatne veze do
    najbližih susjeda);
  - glavni grad je čvor magistrala;
  - pruge spajaju gradove sa više od 100.000 stanovnika;
  - put prelazi rijeku mostom;
  - novi grad (mir, ustanak) se uključuje pri sledećem crtanju.
- **Gradovi koji rastu:** naselje je grupa "blokova" čiji broj i
  poluprečnik rastu sa brojem stanovnika (5 veličina). Glavni grad ima
  zlatni prsten kao danas.

### 14.3 Nivoi zuma

| Nivo | Šta se vidi |
|---|---|
| Kontinent | Države i boje, granice, imena država, glavni gradovi, oznake armija i divizija (XXX/XX), bitke kao ikone |
| Region | Gradovi i imena, putevi, rijeke, pruge, oznake brigada, putanje naređenja |
| Detalj | Šume, naselja u punoj veličini, imena rijeka, bataljoni pojedinačno, radijusi (bitka, baze, zauzimanje grada) |

- Prelaz između nivoa je postepen: sloj se pojavljuje kroz providnost u
  rasponu zuma, a ne naglo.
- **Grupisanje jedinica:** na nivou gdje formacija nije prikazana
  pojedinačno, njene podjedinice se crtaju kao jedan znak formacije u
  njihovom težištu, sa brojem podjedinica. Jedinice koje su se odvojile
  (dalje od 30 km od težišta) crtaju se posebno.

### 14.4 Predlog high-level requirementa

> Mapa se prikazuje sa više detalja: rijeke i jezera, šume, putevi i
> pruge između gradova i naselja čija veličina prati broj stanovnika.
> Detalji su kozmetički i ne utiču na igru. Mapa ima tri nivoa detalja
> (kontinent, region, detalj) koji se smjenjuju pri zumiranju. Mapa mora
> ostati glatka i sa velikim brojem jedinica.

### 14.5 Konačne odluke pri implementaciji

- Canvas renderer je samo za glavnu mapu (`SimulationMapView`); mali
  uređivači ostaju na SVG-u.
- Bitmapa se kešira samo za statični sloj (more, kopno, države, šrafura,
  granice, obala), po stepenu zuma ×2 i najviše 4096 px po strani. Detalji su
  Path2D sa providnošću nivoa, pa prelaz ostaje postepen.
- Pragovi nivoa: Kontinent < 2,2×, Region < 5×, Detalj od 5× (zum do 14×).
- More i obala su uključeni (plićak i talasi), pa se rijeke ulivaju u more.
- Jezero dobija svaka peta pogodna rijeka (izvor bar 6 ćelija od mora).
- Putevi su blagi lukovi između gradova, a ne putanje kroz ćelije; veza
  preko mora se izostavlja.
- Veličine naselja su prilagođene stvarnim gradovima (5.000–135.000):
  do 20.000, 50.000, 100.000, 250.000 i više.
- Grupisanje jedinica (`groupUnitsForDisplay`) i sloj jedinica postoje, ali
  su prazni dok paket N ne postavi jedinice na mapu.

---

## 15. Paket N: Jedinice na mapi i kretanje (Urađeno)

> **Status: Urađeno.** High-level requirement REQ-041 i softverski
> REQ-SW-346..352 su u statusu "In Review". Konačne odluke su u 15.9.

### 15.1 Pozicija

- Svaka jedinica (list) ima ćeliju (`cell_index`) i položaj unutar
  ćelije za crtanje. Holding nema poziciju: računa se kao težište.
- Grupa "Rezerva" nema poziciju. Uvijek je u glavnom gradu države i ne
  crta se kao jedinica (prikaz u bočnom panelu grada).
- Vojska ima **bazni grad** (podrazumijevano glavni grad; mijenja se u
  zaglavlju vojske). Nova jedinica nastaje u njemu.
- Jedinica koja izlazi iz Rezerve pojavljuje se u glavnom gradu, posle
  postojećeg prelaznog roka.
- Jedinica u **rezervnom sastavu** stoji u gradu u kojem je ušla u
  rezervni sastav i ne može se pomjerati. Prelaz u rezervni sastav je
  dozvoljen samo jedinici u radijusu grada (paket O, 10 km).
- **Avijacija** (vazduhoplovne i helikopterske jedinice) stoji u bazi:
  grad ili vazduhoplovna baza. Naređenje "Premjesti u bazu" traje 1
  potez.

### 15.2 Naređenja

| Naređenje | Cilj | Ponašanje |
|---|---|---|
| Kreni | Ćelija | Ide putanjom; posle dolaska "Drži poziciju" |
| Napadni | Jedinica, grad ili zona | Ide ka cilju; stigne → bitka ili zauzimanje |
| Drži poziciju | Trenutna ćelija ili zona | Ne kreće se; u zoni presreće neprijatelja do 30 km |
| Pridruži se bici | Bitka | Ide do radijusa bitke i ulazi u nju |
| Povlačenje | Ćelija | Napušta bitku (dobrovoljno) i ide do tačke |
| Garnizon | Grad | Ide do grada i ostaje u njegovom radijusu; bonus odbrane grada (paket O) |
| Patrola | Dvije tačke | Ide naizmjenično između tačaka; reaguje kao "Drži poziciju" |

- Naređenje formaciji dobijaju sve podjedinice. Kreću se zajedno brzinom
  najsporije, i zadržavaju međusobni raspored koliko teren dozvoljava.
- Jedinica kojoj se da posebno naređenje izlazi iz zajedničkog kretanja
  ("odvojena"), a formacija nastavlja bez nje. Novo naređenje formaciji
  ponovo uključuje sve.
- Naređenje traje kroz više poteza dok se ne izvrši ili ne otkaže. GM
  mijenja naređenja između poteza. U multiplayeru igrač mijenja samo
  svoje.

### 15.3 Brzina (ćelija po potezu)

| Tip | Brzina |
|---|---:|
| Pješadijska | 6 |
| Motorizovana | 12 |
| Mehanizovana | 10 |
| Oklopna | 10 |
| Artiljerijska | 8 |
| PVO | 8 |
| Specijalna | 8 |

Ovo je oko 60–120 km po potezu. Brzine su namjerno male da bi bitke i
manevar bili vidljivi kroz poteze; podešavaju se po simulaciji.

### 15.4 Gdje se smije kretati

- U miru: svoja teritorija (koju država drži) i teritorija država sa
  kojima postoji pravo prolaza ili savez (paket D). Bez paketa D samo
  svoja teritorija.
- U ratu: dodatno teritorija država sa kojima je država u ratu.
- Putanja je najkraći put po dozvoljenim ćelijama (A* na hex mreži).
  Teren ne utiče na putanju.
- U jednoj ćeliji smije biti više jedinica.

### 15.5 Koraci unutar poteza

- Potez ima 12 koraka (sedmica).
- U svakom koraku svaka jedinica napreduje `brzina / 12` ćelija (ostatak
  se pamti). Sve jedinice se pomjeraju istovremeno.
- Posle svakog koraka provjeravaju se: kontakt (paket O), zauzimanje
  teritorije i pad grada.
- Jedinica u bici se ne kreće, osim ako ima naređenje "Povlačenje".

### 15.6 Zauzimanje teritorije (samo kretanjem)

- **Zona kontrole.** Posle svakog koraka, ćelije države sa kojom smo u
  ratu u radijusu 1 ćelije oko jedinice prelaze nama kao okupirane
  (nepriznate, srafirane), ako u njima nema neprijateljske jedinice i
  nisu ćelije grada.
- **Gradovi** padaju samo po pravilu grada (paket O).
- **Džep.** Posle poteza, svaka povezana grupa ćelija koje drži država X,
  a koja nije povezana sa njenim glavnim gradom (ili najvećim gradom ako
  glavnog nema) i u kojoj nema njenih jedinica ni gradova, prelazi državi
  u ratu sa X koja drži najduži dio granice džepa.
- Bitke ne mijenjaju teritoriju. Mijenja je samo kretanje.
- Okupirana teritorija postaje zvanična mirom ili krajem rata, kao danas
  (REQ-032). Postojeća pravila okupacije gradova (kazna 70%, iseljavanje)
  ostaju.

### 15.7 Ekrani

- Mapa dobija sloj jedinica i panel izabrane jedinice ili formacije:
  oznaka, naziv, tip, ljudi, popunjenost, naređenje, putanja sa oznakom
  poteza dolaska, dugmad naređenja.
- Izbor: klik na znak, okvir povlačenjem za više jedinica.
- Desni klik daje "Kreni ovdje", odnosno "Napadni" na neprijatelju ili
  gradu.
- Stranica vojske dobija kolonu "Lokacija" (najbliži grad) i dugme
  "Prikaži na mapi".

### 15.8 Predlog high-level requirementa

> Svaka vojna jedinica ima položaj na mapi i vidljiva je na mapi. Jedinica
> dobija naređenje (kreni, napadni, drži poziciju, pridruži se bici,
> povlačenje, garnizon, patrola) i izvršava ga kroz poteze brzinom koja
> zavisi od tipa. Naređenje formaciji važi za sve njene podjedinice. U
> miru se jedinice kreću samo po svojoj i teritoriji sa pravom prolaza ili
> savezom, a u ratu i po neprijateljskoj. Teritorija u ratu mijenja
> vlasnika isključivo kretanjem jedinica: ćelije oko jedinice bez
> neprijatelja padaju, a odsječeni dio neprijateljske teritorije bez
> jedinica i gradova pada automatski. Grupa Rezerva je u glavnom gradu i
> nije na mapi, a jedinice u rezervnom sastavu stoje u gradu i ne kreću
> se.

### 15.9 Konačne odluke pri implementaciji

- Bez paketa O: jedinice se mimoilaze bez bitke, "Napadni" samo vodi do
  cilja (prati jedinicu), grad ne pada kretanjem, a garnizon i "Drži
  poziciju" nemaju bonus ni presretanje. Stare bitke (wizard) i dalje
  mijenjaju teritoriju dok ih paket O ne zamijeni.
- Bez paketa D: u ratu se smije i po teritoriji država na istoj strani rata
  (umjesto saveza); u miru samo svoja teritorija.
- Konfederacija se kreće po teritoriji članica i zauzima za članicu sa
  najviše ćelija; UN se kreće po teritoriji članica UN-a i ne zauzima.
- "Povlačenje" angažovane jedinice odmah koristi postojeće dobrovoljno
  povlačenje iz bitke; "Pridruži se bici" po dolasku do bitke koristi
  postojeće pojačanje.
- Jedinica izašla iz Rezerve nastaje u baznom gradu (podrazumijevano
  glavni), ne posebno u glavnom gradu.
- Izbor okvirom je Shift + prevlačenje (obično prevlačenje pomjera mapu).


---

## 16. Paket O: Nove bitke (susret jedinica) i vazduhoplovne baze (Urađeno)

> **Status: Urađeno.** High-level requirement REQ-042 i softverski
> REQ-SW-353..360 su u statusu "In Review". Konačne odluke su u 16.9.

### 16.1 Početak bitke

- Posle svakog koraka kretanja: ako su jedinice dvije države u ratu na 30
  km ili manje (3 ćelije), nastaje bitka. Rastojanje se podešava po
  simulaciji.
- Centar bitke je ćelija između najbližeg para. Radijus bitke je 30 km.
- Sve neprijateljske jedinice u radijusu u tom trenutku su učesnici.
  Zaustavljaju se i čekaju obračun.
- Jedinica koja kasnije uđe u radijus aktivne bitke, a u ratu je sa nekom
  stranom bitke, pridružuje joj se. Tako se pridružuje i jedinica sa
  naređenjem "Pridruži se bici".
- **Avijacija** ne ulazi sama. Ulazi samo naređenjem "Uključi u bitku"
  (GM ili general), ako je bitka u radijusu njene baze.
- **Branilac** je strana koja drži ćeliju centra bitke, a **napadač**
  druga strana.
- **Ime** se daje automatski: "Bitka kod <najbliži grad>", uz rimski broj
  ako se ponavlja ("Bitka kod Lipice II"). Ime se može izmijeniti.
- Hladjenje od 3 poteza i rezervacija granice iz REQ-027/028 više ne
  postoje.

### 16.2 Obračun

- Jedna runda po potezu, istim obračunom kao danas: kategorije, matrica
  dejstva, sreća ±15%, raspodjela gubitaka po jedinicama. Dodaju se puške
  i gubici u ljudima iz paketa J.
- Predlog runde i odobravanje (modal) ostaju kao danas. U multiplayeru
  ostaje podrazumijevani predlog bez pitanja.
- Bitka nastala u potezu N ima prvu rundu u obračunu poteza N+1.
- **Garnizon u gradu** (jedinica u radijusu grada sa naređenjem Garnizon)
  ima +20% DEF.

### 16.3 Kraj bitke

- Referentna snaga strane je zbir borbenih poena pri ulasku u bitku, uz
  dodatu snagu svakog pojačanja u trenutku ulaska.
- Posle runde:
  - **napadač** gubi ako mu je snaga ≤ 40% referentne;
  - **branilac** gubi ako mu je snaga ≤ 25% referentne;
  - ako oba praga padnu istovremeno, gubi strana sa manjim odnosom.
- Bitka se završava i kada jedna strana više nema jedinica u radijusu
  (povukle se ili uništene).
- Pragovi se podešavaju po simulaciji.

### 16.4 Prinudno povlačenje

- Sve jedinice poražene strane dobijaju naređenje "Povlačenje" koje se ne
  može otkazati ni promijeniti dok se ne izvrši.
- Cilj je najbliža ćelija koju drži ta država ili njen saveznik, udaljena
  bar 50 km od centra bitke. Do nje se ide samo preko te teritorije.
- Jedinica u povlačenju ne zauzima teritoriju i ne pokreće niti ulazi u
  bitke dok ne stigne.
- **Opkoljena jedinica** (nema puta preko svoje teritorije) probija se do
  najbliže svoje teritorije najkraćim putem i gubi 30% ljudi i naoružanja
  (svaka kategorija). Ako ni to ne postoji (država bez teritorije), gubi
  sve.
- Pobjednička strana ostaje na mjestu i nastavlja svoja naređenja od
  sledećeg koraka.

### 16.5 Grad

- Grad pada (postaje okupiran) kada je neprijateljska jedinica u radijusu
  10 km (1 ćelija) od grada, a u istom radijusu nema jedinica branioca.
- Ako ima branilaca, bitka je već nastala po pravilu od 30 km.
- Ostala pravila okupacije su ista kao danas (REQ-SW-130).

### 16.6 Vazduhoplovne baze

- Svaki grad je baza. Država može graditi vazduhoplovnu bazu na svojoj
  ćeliji van grada:
  - izgradnja 120.000 EUR iz nerasporedjenog dijela vojne kase, ili iz
    vojne kase bez paketa G;
  - održavanje 3.000 EUR po potezu.
- Grad i baza imaju isti radijus: 150 km (oko 14 ćelija), podesivo po
  simulaciji. Na mapi Magnum gradovi tako pokrivaju skoro cijelu mapu.
- Baza na okupiranoj ćeliji prelazi okupatoru.
- Na mapi se radijusi prikazuju na nivou Detalj, ili kada je izabrana
  vazduhoplovna jedinica.

### 16.7 Prelaz

- Wizard bitke, izbor dijela granice, rezervacija granice i "km² u
  bitci" uklanjaju se iz UI-a i API-ja.
- Postojeće aktivne bitke se zatvaraju pri uvođenju (vidi paket J; ako se
  O uvodi bez J, isto važi).
- Stranice Ratovi i Bitka ostaju: bitka prikazuje mapu okoline, učesnike
  sa oznakama, runde i gubitke.

### 16.8 Predlog high-level requirementa

> Bitka nastaje automatski kada se jedinice država u ratu nađu na oko 30
> km jedna od druge i dobija automatsko ime koje se može mijenjati.
> Druge jedinice joj se pridružuju kada dođu u njen radijus, a avijacija
> samo na izričito naređenje, ako je bitka u dometu njene baze (grad ili
> izgrađena vazduhoplovna baza). Bitka se obračunava jednom rundom po
> potezu postojećim pravilima i ne mijenja teritoriju. Bitka se završava
> kada napadač padne na 40% ili branilac na 25% snage, a poražena strana
> se prinudno povlači bar 50 km preko svoje teritorije. Opkoljene jedinice
> se probijaju uz velike gubitke. Grad pada kada neprijatelj uđe u njegov
> radijus, a u njemu nema branilaca.

### 16.9 Konačne odluke pri implementaciji

- Bitku pokreću i u nju ulaze samo aktivne kopnene jedinice sa
  naoružanjem; ratovi pod primirjem ne pokreću nove bitke. Strane rata
  uključuju članice konfederacija.
- "Uključi u bitku" u panelu avijacije šalje isto naređenje kao "Pridruži
  se bici" (`join_battle`): avijacija ulazi odmah (bez kretanja) ako je
  centar bitke u dometu njene baze. Za kopnenu jedinicu to naređenje je
  kretanje do bitke.
- Bitka susreta nema ručni završetak sa prenosom teritorije (409
  `contact_battle_conclusion`); završava se pragovima ili povlačenjem.
- Dobrovoljno povlačenje iz bitke susreta daje cilj bar 50 km od centra,
  ali se opkoljenoj jedinici odbija (proboj postoji samo posle poraza).
- Opkoljena je jedinica čija se ostala svoja teritorija ne može dostići
  preko svoje teritorije; ako je sva teritorija države u dometu bitke,
  jedinica ide na najdalju dostupnu svoju ćeliju bez gubitaka.
- Pravila (rastojanja, radijusi, pragovi, dubina povlačenja, gubici
  proboja, bonus garnizona) su u `simulations.battle_rules`; u
  multiplayeru se ne mijenjaju.
- Izgradnja baze ide iz vojne kase (pravilo pod-kasa kao za ostale vojne
  rashode); održavanje se plaća u obračunu poteza i budžet može otići u
  minus.
- Wizard je uklonjen iz UI-a i HTTP API-ja; interni model stare bitke
  ostaje za mir, istoriju i testne tokove.

---

## 17. Redoslijed u obračunu poteza

Novi koraci se uklapaju u postojeći `executeSimulationNextTurn` (tenderi i
sjednica uprave kompanija ostaju posle obračuna).

1. **Odluke koje čekaju potvrdu.** Potvrđene objave rata stupaju na
   snagu; istekle se brišu.
2. **Runde aktivnih bitaka** (odobrene), kao danas. Provjeravaju se
   krajevi bitaka i dodjeljuju prinudna povlačenja.
3. **Kretanje u 12 koraka.** Posle svakog koraka: kontakti i nove bitke,
   pridruživanja, zona kontrole i pad gradova.
4. **Džepovi**, a zatim usklađivanje gradova i okupacije (postojeća
   funkcija).
5. **Diplomatija:** isticanje sporazuma, rokovi ultimatuma, slabljenje
   odnosa i događaji poteza.
6. **Budžetski ciklus** (paket B), ako je red ili je bio okidač u
   prethodnom potezu.
7. **Postojeći budžetski tokovi** (prilivi u kase, pa raspodjela vojne kase
   na pod-kase vojski), zatim obavezni rashodi: plate, održavanje, rate.
8. **Ministri, ovim redom:**
   1. finansije: krediti i hitni prenosi;
   2. industrija, infrastruktura, obrazovanje (kao danas);
   3. odbrana: nova vojska, baze;
   4. unutrašnji poslovi;
   5. spoljni poslovi: sporazumi, UN, grantovi.
9. **Postojeći ostatak poteza:** ekonomija, obrazovanje, migracije,
   statistika.
10. **Planiranje za sledeći potez** (vidljivo GM-u prije klika):
    1. generali daju naređenja, popunjavaju, regrutuju i kupuju;
    2. premijer predlaže rat ili mir;
    3. ministar spoljnih poslova odgovara na ponude.
11. **Hronika** (nove vijesti: bitke sa imenima, padovi gradova, džepovi,
    sporazumi, ultimatumi, budžet vlade, nove vojske).

---

## 18. Multiplayer i pripreme za buduće modove

- Igrač uključuje mandate za svoje države. Za države bez igrača to radi
  GM.
- Pristanci koje danas traži drugi igrač (kredit, mir, ulazak u rat) i
  novi (sporazumi, ultimatumi, savez) idu ka ministru spoljnih poslova te
  države ako ima `foreign.consent` ili `foreign.treaties`. Inače idu
  igraču.
- Objavu rata potvrđuje vlasnik države. Bitke koriste podrazumijevani
  predlog runde kao danas.
- Za sada svi vide sve jedinice. Priprema za maglu rata:
  - payload mape se gradi kroz jednu funkciju
    `buildVisibleMapPayload(viewer)` koja sada vraća sve;
  - kasnije filtrira po vidokrugu (npr. 50 km od svojih jedinica i
    teritorije).
- Priprema za budući mod "jedan igrač protiv vlada": kada su sve opcije
  uključene, država ne traži ništa od GM-a, osim potvrde rata, a i ta
  potvrda je podešavanje.

---

## 19. Kalibracija i rizici

**Kalibracija** (posle uvođenja, kroz probne simulacije kao
`Docs/reports/battle_balance_*`):

- plata 2 EUR i cijena pušaka prema porezu od 2 EUR po zaposlenom;
- brzine i 12 koraka po potezu;
- radijusi: bitka 30 km, povlačenje 50 km, grad 10 km, baze 150 km;
- pragovi kraja bitke 40% / 25%;
- formacijska tablica;
- težine profila i ratne napetosti.

**Rizici:**

- **Performanse kretanja:**
  - 12 koraka × stotine jedinica × A* na hiljadama ćelija;
  - putanje se računaju jednom po naređenju i ponovo samo kada se
    dozvoljene ćelije promijene;
  - kontakti se traže kroz prostornu mrežu, ne parovima svih jedinica.
- **Determinizam.** Isti seed i isti ulaz moraju dati isti potez (sreća,
  ratni faktor, kozmetika mape). Sve slučajnosti idu kroz postojeći
  ponovljivi generator.
- **Ping-pong bitaka.** Jedinica u povlačenju ne smije odmah ponovo
  ući u bitku. Pravilo iz 16.4 to rješava, ali ga treba testirati.
- **Džep i saveznici.** Džep koji drže saveznici (konfederacija) računa se
  po strani rata, ne po državi. Mora se provjeriti sa REQ-SW-133.
- **Prazne funkcije.** Bez univerziteta nema inženjera, pa vlada radi
  samo preko v.d. To je namjerno, jer v.d. nema perk.
- **Veličina koda.** Svaki paket uvodi nove module. Pravilo od 200 linija
  po fajlu važi od početka. Planeri idu u `shared/` (kao danas za
  ministre), tako da pregled u UI-u i potez koriste isti kod.
