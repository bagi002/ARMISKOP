# Rebalans obračuna bitke i pregled stranice

Implementirano 26.09.2026. prema REQ-SW-097/098 i povezanim zahtjevima.

## Obračun

- Fond štete je `A² / (A + 4D)`, odnosno nula kada nema ATK-a. DEF više nema
  plato na 20% napada. Koeficijent 4 daje 20% štete pri jednakim ATK/DEF bez
  utvrđenja, uz postepenu promjenu za ostale odnose.
- PVO ATK koristi samo protivvazdušni fond. AIR može uništiti avion ili
  helikopter, nikada tenk ili PVO. GROUND može uništiti PVO, ali ne avion.
- Ako protivnik ima avione/helikoptere, avionski ATK se dijeli pola AIR,
  pola GROUND; inače ide cijeli u GROUND. Nema dupliranja avionskog ATK-a.
- Helikopterski DEF ulazi i u vazdušni obračun, PVO DEF i u kopneni.
- Utvrđenje 1.15 važi samo za kopneni DEF strane na sopstvenoj teritoriji:
  odbrana pri frontu >= 0, napadač pri frontu < 0.
- AIR i GROUND zajednički troše limit prema ostvarivom pritisku, bez
  bezuslovnog prvenstva AIR-a. Jedan primjerak ne može se izgubiti dva puta.
- Nominalni limit ostaje `max(35% ukupnog HELTH-a, najmanji HELTH sredstva)`.
  Ako limit blokira sve legalne ciljeve, i još nema gubitaka, fond smije
  uništiti jedan cilj koji može platiti. Taj izuzetak završava dodjelu gubitaka
  i posebno se bilježi, zajedno sa nominalnim i efektivnim limitom.
- Slabiji kvalitet ima prednost za gubitke na nivou cijele strane. Među
  jednakim modelima gubici se raspoređuju prema količini. Pregrupisavanje
  iste opreme u druge organizacione jedinice ne mijenja zbir gubitaka po modelu.
- Preživjeli tenkovi i oklopna vozila daju manevarsku snagu M (zbir njihovih
  poena). Prodor je `min(GROUND, M)`. Pri prednosti od najmanje 5%, pomjeranje
  je `round(M/100 × abs(prednost))` km² za tromjesečni krug. Veći cilj sam po
  sebi ne ubrzava prodor; ciljevi i zaleđe ostaju granice. Artiljerija sama
  više ne može zauzimati teritoriju.
- Potpuno uništena ili potpuno povučena strana ne zadržava teritorijalni
  dobitak. Njen dobitak vraća se na nulu; eventualni gubitak ostaje.
  Eksplicitna GM korekcija fronta pri odobravanju kruga može promijeniti
  automatski predlog i trajno se evidentira.

**Tačka 8 nije implementirana.** Prenos ostaje na strani bitke po AIR/GROUND
fondovima, sa postojećim ograničenjem prema najtežem preostalom legalnom
cilju. Nema trajnog oštećenja pojedinačnog sredstva, resetovanja niti
migracije postojećeg prenosa. Skup legalnih ciljeva prati nova pravila domena.

Nova pravila su označena `battle-v2` u tokenu predloga i snapshot-u kruga.
Stari predlog ne može se odobriti nakon promjene verzije računice. Istorijski
krugovi ostaju neizmijenjeni i prikazuju se prema svojoj verziji.

## UI/UX

- Kartice **Pregled, Jedinice, Krugovi, Gubici** razdvajaju sažetak od detalja.
- Pregled okuplja front, datum simulacije, preostala sredstva, gubitke,
  aktivne jedinice i odnos snaga. Svaka strana ima svoje akcije.
- Detaljne kategorijske tabele i angažovanja nalaze se u Jedinicama.
- Završetak bitke je izdvojen sklopivi blok sa uslovima i potvrdom.
- Kartice podržavaju strelice, Home/End i pristupačno povezane panele.
- Uži ekrani slažu strane vertikalno; tabele imaju sopstveni horizontalni
  skrol. Boje strana dopunjene su tekstualnim oznakama.
- Opisi fondova i prodora odgovaraju novim pravilima. Krugovi prikazuju
  verziju obračuna i eventualni izuzetak limita.

## Provjere i primjena

**156/156 testova prolazi** iz `backend/` komandom `node --test`.
Obuhvaćeni su novi regresioni primjeri neuništivosti, PVO ciljeva, zajedničkog
limita, organizacionog grupisanja, fronta i neizmijenjenog principa prenosa.
Integration testovi potvrđuju poravnanje poraza i GM izuzetak kroz stvarni
potez na privremenoj test bazi. Prikaz i predlog koriste isti resolver.

UI je izolovano renderovan u memoriji sa stvarnim API modelom: provjerene
su sve četiri kartice, aktivna/završena bitka, akcije i povezani paneli.
Provjereni su JSX/CSS sintaksa, YAML reference i struktura PUML fajlova.
Vizuelna provjera u pregledaču nije rađena jer aplikacija nije pokretana.
Nisu pokretani build ni server i nije mijenjana korisnikova baza.

README i runtime/class/block dijagrami su ažurirani. Root sh skripte ne
zahtijevaju izmjenu. REQ-028/029 i povezani softverski zahtjevi su **In Review**.
Sadržaj HLR-a nije mijenjan; čovjek treba pregledati nova pravila, posebno
odnos nove glatke krive prema približnom obrascu ATK−DEF iz REQ-029.

Promjene računice važe pri narednom obračunu nakon učitavanja novog backend
koda; postojeće završene bitke ne rekalkulišu se. Koeficijent 4 je
početna kalibracija uz regresione provjere, a ne tvrdnja da su svi mogući
sastavi vojski optimalno izbalansirani.

## Korekcija tempa prodora (`battle-v3`)

Tempo `M/100 × prednost` bio je prespor za razmjere simulacije (13–14 km²
po kvartalu za ciljeve od 29.000 i 50.000 km²). Nova formula:

`pomjeranje = round(min(0,5 × M × min(1, |prednost| / 0,5), 0,25 × dubina))`

- 0,5 km² po poenu preživjele manevarske snage pri punom tempu.
- Pun tempo pri prednosti u prodoru 2:1; slabija prednost linearno umanjuje tempo.
- Veličina bitke utiče kroz veličinu preživjelih manevarskih snaga i kroz
  dubinu operacije (cilj za napadača, zaleđe za odbranu). Dubina samo
  ograničava pomjeranje na četvrtinu po krugu: veći cilj ne ubrzava iste
  snage, a mala operacija ne završava se u jednom krugu.

Predlog na kopiji aktivne baze (baza nije mijenjana):

| Bitka | Prednost | M pobjednika | Staro | Novo |
|---|---|---|---|---|
| Bitka za Lokniju | 39% za odbranu | 3.573 | −14 km² | −1.395 km² |
| Operacija Mirovnjak | 11,8% za napad | 10.746 | +13 km² | +1.270 km² |

Mirovnjak bi pri sličnom odnosu snaga došao do praga završetka (25.000 km²)
za oko četiri kruga (godinu dana); odbrana Loknije bi vratila zauzetih
13.826 km² za oko deset krugova. Stari predlozi (`battle-v2`) ne mogu se
odobriti nakon promjene; odigrani `battle-v2` krugovi ostaju prikazani kao
rebalansirani obračun uz oznaku starog tempa.
