# Komandni sto: pravila izgleda igre

Vlasnik je ovaj stil usvojio 19.12.2026. (#624). Svaki novi ili preuređeni ekran Samostalne i Mrežne igre radi se po ovom dokumentu. Zahtjevi su REQ-002, REQ-SW-1283, REQ-SW-1284, REQ-SW-1285 i REQ-SW-1348, a plan prelaska je #623.

**Jedan stil.** Igra nema više tema. Igrač bira samo paletu boja: Standardne ili Roza. Izbor kretanja ne postoji; prelazi se gase samo sistemskim `prefers-reduced-motion`.

**Živi primjer:** otvori [probne ekrane](../../reports/vizuelni-pravac/index.html) u pregledaču. Taj prikaz je donja granica izgleda: ekran u igri mora imati istu punoću i dubinu ili bolju.

**U igri (izvor vrijednosti):** boje i slojevi su u [ks-tokens.css](../../frontend/src/styles/ks-tokens.css), ostali stilovi u `frontend/src/styles/ks-*.css`, komponente u [components/komanda](../../frontend/src/components/komanda/index.js), simboli u [komandaSymbols.js](../../frontend/src/utils/komandaSymbols.js). U kodu svaki token ima prefiks `--ks-` (`--dno` je `--ks-dno`). Sva stanja komponenti su na `/dev/ui`.

Svi ekrani su na Komandnom stolu (REQ-SW-1471, REQ-SW-1472). Drugog stila i izbora prikaza nema, ni za razvoj.

## Osnovna pravila

1. **Mjera je 1920 × 1080 preko cijelog ekrana.** Tako se igra igra i za taj ekran se pišu sve veličine; `zoom` se ne koristi, a posebna pravila za manje ekrane se ne dodaju. Stranica nema svoj skrol. Pomjera se samo lista kojoj podaci ne staju, a zaglavlje i glavna radnja ostaju vidljivi.
2. **Ništa ne nestaje.** Svaki podatak i svaka radnja starog ekrana postoje i u novom. Mogu preći u dosije, meni „Još“ ili arhivu. Test poredi oba prikaza nad istim podacima (primjer: `uiModulesUi.test.js`).
3. **Prvo predmet koji traži odluku.** Rok, posljedica i glavna radnja su u prvom prikazu. Završeni poslovi idu u arhivu.
4. **Svaki ekran ima raspored prema svom poslu.** Ne slažu se iste kartice jedna ispod druge.
5. **Dubina ima značenje.** Udubljeno se čita, ploča drži cjelinu, izdignuto se pritiska ili je izabrano.
6. **Izgled nije vezan za jednu mapu ili scenario.** Postojeće mape se ne preuređuju.
7. **Visina pripada poslu, ne trakama.** Iznad radnog sadržaja su dvije trake okvira i najviše jedna traka modula. Sadržaj počinje oko 150 px od vrha, najkasnije na 166 px.
8. **Isto za Samostalnu i Mrežnu igru.** Razlikuju se samo stanje igrača i dugme „Završi potez“ odnosno „Spreman za potez“.

## Boje

| Token | Vrijednost | Uloga |
| --- | --- | --- |
| `--dno`, `--dno-svjetlo` | `#0f100d`, `#3d3c2e` | sto ispod ploča, svjetlo gore lijevo |
| `--udubljeno` | `#151612` | redovi tabela, polja, liste |
| `--okvir` | `#191a16` | donji kraj gornje trake, podloga simbola |
| `--plocha`, `--plocha-vrh` | `#2a2b25`, `#3c3d33` | ploča, i njen osvijetljeni vrh |
| `--uzdignuto` | `#4d4e41` | izabrani red, sporedno dugme, meni |
| `--tekst`, `--tih` | `#f8f2e0`, `#c6c2ae` | glavni i prateći tekst |
| `--linija`, `--ivica` | `#44453a`, `#8f8c76` | linija između redova, ivica polja i dugmeta |
| `--akcija`, `--akcija-jaca`, `--akcija-dno` | `#f09a35`, `#ffbd68`, `#c97315` | glavna radnja i izbor |
| `--na-akciji` | `#1c1105` | tekst na narandžastom |
| `--los` | `#ff8468` | manjak, gubitak, rat, greška |
| `--paznja` | `#ffcb5c` | rok, „Čeka tebe“, nesačuvan nacrt |
| `--dobar` | `#86d4c0` | uključeno, sklopljeno, porast |
| `--fokus` | `#a9e6f5` | samo tastaturni fokus |

Kase uvijek nose istu boju: Vojska `#e5623f`, Obrazovanje `#e7b94b`, Industrija `#58ab92`, Infrastruktura `#7f9fcb`, Spoljne obaveze `#c08db5`.

### Paleta Roza

Uloge, kase, `--paznja`, `--dobar` i `--fokus` su isti. Mijenja se ovo:

| Token | Vrijednost |
| --- | --- |
| `--dno`, `--dno-svjetlo` | `#120d10`, `#42303a` |
| `--udubljeno`, `--okvir` | `#181115`, `#1d151a` |
| `--plocha`, `--plocha-vrh`, `--uzdignuto` | `#2f242a`, `#42333c`, `#54434d` |
| `--tekst`, `--tih` | `#faedf0`, `#d2bec6` |
| `--linija`, `--ivica` | `#4b3c45`, `#9b858f` |
| `--akcija`, `--akcija-jaca`, `--akcija-dno`, `--na-akciji` | `#f293b4`, `#ffbdd2`, `#cd668c`, `#220a14` |
| `--los` | `#ff8a5c` |

### Pravila

- Narandžasta ima jednu glavnu radnju po ploči. Nije ukras.
- `--los` ne stoji na `--uzdignuto` (kontrast je 3,53:1). U izabranom redu iznos u minusu dobija podlogu `--udubljeno`.
- Boja države dolazi iz scenarija. Pojavljuje se kao kvadratić uz ime i u zaglavlju dosijea, gdje je pomiješana sa `--udubljeno` najviše 40%.
- Boja nikad nije jedini znak. Uz nju stoji riječ, znak ili broj.

## Slojevi

Svjetlo pada odozgo. Zato svaka izdignuta površina ima svijetlu gornju ivicu od 1 px (`--sjaj-ivice`). Dvije sjenke odvajaju ploču od stola, unutrašnja sjenka razlikuje udubljene redove i polja, a izabrani red ima i vidljivu akcentnu ivicu. Vrijednosti su zajedničke i važe u obje palete.

| Sloj | Gdje | Kako |
| --- | --- | --- |
| Sto | iza ploča | `--dno`, svjetlo gore lijevo i mreža karte 48 px, jedva vidljiva |
| Ploča | cjelina ekrana | preliv `--plocha-vrh` u `--plocha` na prvih 130 px, crna ivica, dvije sjenke |
| Udubljeno | tabela, polje, traka odnosa | `--udubljeno`, unutrašnja sjenka, svijetla linija ispod |
| Izdignuto | izabrani red, dugme, meni | preliv `--uzdignuto`, sjenka ispod |

Ploče su razmaknute 10–14 px, a od ivice ekrana 14 px (`--ks-rub`). Ugao je zaobljen 3 px. Ploča se ne stavlja u ploču.

### Kratki prelazi (REQ-SW-1400, #902)

- Tri trajanja u `ks-tokens.css`: `--ks-prelaz-dugme` (`120ms`), `--ks-prelaz-kartica` (`160ms`) i `--ks-prelaz-panel` (`200ms`); izlaz traje kraće (`--ks-prelaz-izlaz: 120ms`).
- Dugme i red mijenjaju samo boju, ivicu i `opacity`, ne veličinu ni položaj.
- Panel i dijalog ulaze pomakom od `8 px` uz pojavljivanje (`opacity`, `transform`). Nijedna radnja ne čeka kraj animacije.
- Sistemski `prefers-reduced-motion` gasi sve prelaze i animacije; nova opcija u Podešavanjima se ne dodaje.

### Kartice i izlaz prozora (REQ-SW-1415, #1003)

- `GameTabs`, `GameTabPanels` i `GameModal` imaju svoj pokret; ekran ga ne dodaje. Linija izabrane kartice je `::after`, ne sjena, da bi mogla da klizi.
- Nov prozor koji nije `GameModal` dobija izlaz kroz `<ExitMotion target={ref} />` u svom korijenu.
- Pokret iz JavaScripta ide samo kroz `utils/motion.js`, koji pita za smanjeno kretanje i drži ista trajanja kao tokeni.

### Promjena podataka (REQ-SW-1414, #903)

- Broj koji treba da se odbroji ide kroz `CountingNumber`, sa `subject` za ono čiji je broj. Ekran ne pravi svoje odbrojavanje.
- `DataTable` sama osvijetli red sa promijenjenim brojem. Tabela zato mora imati `label`, a brojčane kolone `numeric`.
- `FillBar` i `RelationMeter` klize sami; `motionKey` im dodaj kad traka treba da klizi i poslije poteza.
- Pokret prati samo radnju ili potez, nikad filter ili nacrt, i čeka dok ekran poteza pokriva igru.

### Zvuk (REQ-SW-1413, #900)

- Zvuk pušta samo `playSound(name)` iz `utils/gameSound.js`, a okidači su na jednom mjestu, u `utils/gameSoundTriggers.js`. Ekran ne pravi svoj zvuk.
- Klik se čuje samo na glavnoj (narandžastoj) radnji. Potpis i objava rata čekaju potvrdu servera.
- Zvuk uvijek prati nešto što već piše na ekranu. Karakter je isti: papir, pečat, telegraf, sat, bubanj.
- Muziku (REQ-SW-1429) pušta samo `utils/gameMusic.js`; uvijek je tiša od zvukova. Ekran je ne pokreće i ne zaustavlja. Svaka numera ima zapisanu licencu.

## Slova

- **Barlow Condensed** 600 i 700: naslovi, glavni meni, „Završi potez“ i iznosi koji nose odluku.
- **Source Sans 3**: sve ostalo, sa ciframa iste širine (`tabular-nums`).
- Oba fonta idu uz igru i rade bez interneta. Licenca je SIL OFL 1.1.

| Upotreba | Veličina |
| --- | --- |
| Ime države u dosijeu | 39 px |
| Naslov registra | 34 px |
| Naslov ploče | 25–32 px |
| Nalaz u traci Ekonomije, pokazatelj na ploči | 27 px |
| Naslov u traci modula | 25 px |
| Glavni meni, kraj poteza, iznos u računici | 22 px |
| Odredište u drugoj traci, tekst i redovi tabele | 16–17 px |
| Zaglavlje tabele, oznaka uz broj | 14–15 px |
| Najmanje slovo | 13 px |

Svaka veličina slova u pikselima piše se kao `calc(15px * var(--ks-slovo))`, da prati izbor „Veličina teksta“ iz Podešavanja (REQ-SW-1456). Uz veća slova (1,1) ekran i dalje mora stati bez skrola stranice i bez odsječenog sadržaja. Traka koja je već puna do ruba štedi razmake u `text-size.css`.

Dugmad i natpisi nisu ispisani velikim slovima.

## Dijelovi

- **Okvir prati ekran:** gornja traka, Depeše, pauza, obračun poteza i dijalozi koriste isti stil kao otvoreni ekran.
- **Gornja traka (60 px):** partija, ulazi Središte, Mapa, Država, Vojska i Svijet, stanje kasa sa promjenom po potezu, Depeše, Pauza i kraj poteza. Druga traka (42 px) nosi lijevo odredišta izabranog ulaza, a desno kontekst otvorenog ekrana: ime države, povratak ili putanju dosijea (`DeskContext`). U Državi su Pregled, Narod, Ekonomija, Vlada, Odnosi i Teritorija ravnopravne kartice.
- **Traka modula (40 px):** `ModuleBar` je jedini red između okvira i sadržaja: naslov, kartice, sažetak, pa radnje desno. Ekonomija ima 56 px, jer nosi računicu. Rat i bitka imaju dva reda. Naslov koji ponavlja izabrano odredište se ne ispisuje, ostaje samo za čitač ekrana. Isti spisak odredišta se na ekranu nikad ne pojavljuje dva puta.
- **Visina okvira:** `useHudHeight` mjeri gornju traku i upisuje `--gs-hud-height`. Ekran, Depeše, mapa i ljepljivi dijelovi koriste taj token; visina se nigdje ne upisuje ručno.
- **Glavno dugme:** narandžasto, donji desni ugao zasječen 12 px, visina najmanje 42 px. Ugao se crta na `::before`, da obris fokusa ostane cijel.
- **Sporedno dugme:** `--uzdignuto` sa ivicom, bez zasječenog ugla. Opasna radnja mora u natpisu reći šta radi.
- **Tabela:** udubljena, zaglavlje na ploči, brojevi desno. Red je 34 px u dugom registru i oko 40 px u obračunu. Klik na red otvara detalj pored njega.
- **Izabrani red:** izdignut i označen kroz `aria-current`. U listi smjernica ima i narandžastu traku lijevo.
- **Simbol:** okvir kao žeton jedinice na mapi, jednostavna linija, bez ispune. Koristi se za kase, smjernice, sporazume i vrste odluka. Uvijek stoji uz naziv.
- **Dosije:** zaglavlje u boji države i velika ocjena desno. Ispod je predmet sa rokom, pa „Ako prihvatiš“ i „Ako odbiješ“ jedno pored drugog, pa radnje.
- **Odjeljci dosijea:** kad predmet ima više cjelina, kartice (`nav`) stoje odmah ispod zaglavlja i ostaju vidljive dok se sadržaj pomjera. Broj uz karticu kaže koliko zapisa ima. Izabrani odjeljak je u adresi.
- **Izmjena:** kolone „Važi sada“ i „Nacrt“ u istom redu. Izmijenjeno polje ima narandžast ton. Čuvanje ostaje vidljivo na dnu ploče.
- **Potvrda:** pojavljuje se na mjestu radnje i nudi sljedeći korak ili povratak u Središte.
- **Prazno stanje:** kaže da ništa ne čeka, koji je sljedeći rok i gdje se ide dalje. Ploča se skupi na svoj sadržaj.
- **Visina ploče (REQ-SW-1443):** `.ks-plate` je visoka koliko i sadržaj, najviše koliko i red. Samo mapa, grafikon i strana novina dobijaju `is-fill`. Ekran ne upisuje svoju visinu ploče.

- **Zajednička odluka:** isti zahtjevi više strana su jedna depeša i jedna tabela. Red nosi posljedicu oba odgovora i sam odgovor, a zbir i jedno slanje stoje na dnu (REQ-SW-1410).
- **Trajno pravilo:** pravi se iz same odluke, popunjeno izabranim odgovorom, i nikad se ne uključuje samo. Šta je pravilo uradilo piše u izvještaju poteza (REQ-SW-1444).

## Raspored usvojenih ekrana

| Ekran | Raspored |
| --- | --- |
| Središte | kadar izabrane države sa vidljivim susjedstvom, rijekama i čitljivim oznakama naselja; desno spisak „Za ovaj potez“ u grupama „Ističe sada“, „Čeka odluku“ i „Može bolje“ (REQ-SW-1401), po jedno dugme u redu; ispod mape „Šta se promijenilo kod mene“: četiri broja sa razlikom i do dva domaća događaja; bez događaja je to jedan red (REQ-SW-1423); ispod spiska „Stanje države“ sa četiri pokazatelja, a sa više od četiri zadatka u jednom redu (REQ-SW-1445) |
| Država → Pregled | grafikon „Razvoj države“ sa događajima na liniji i ličnom kartom uz njega; pokazatelj ispod, uključujući infrastrukturu, bira šta grafikon crta; kad natpisi nemaju mjesta, rat i mir imaju prednost, a karta teritorije se ne ponavlja jer je na Središtu; desno odluke s karticama za obračun te ratove i odnose |
| Država → Narod | četiri pokazatelja sa trendom i znakom rizika iznad ploča; lijevo zaposlenost, 2×2 činjenice, nacionalnosti i sortabilna tabela gradova; desno rizik odliva, izbor grada sa brojem univerziteta i pročišćeni izvještaj obrazovanja sa dijagnostikom i istorijom; „Usmjeri univerzitete“ mijenja sve ili izabrane univerzitete odjednom |
| Grad | stalno zaglavlje sa identitetom, nezaposlenošću i kasom kartice; kartice Pregled, Privreda, Nauka i Stanovništvo (REQ-SW-1580). Pregled: šta donosi, šta traži pažnju i šta se može, pa stanovništvo. Privreda i Nauka: uzak spisak (samo za dvije i više stavki) i široki detalj istog oblika, sa ulaganjem lijevo i stanjem desno. Stanovništvo: sastav, kretanje i udio rođenih, infrastruktura (REQ-SW-1581, REQ-SW-1583) |
| Država → Teritorija | registar gradova ili fabrika lijevo, pokazatelji i dostupne odluke desno; povratak iz dosijea zadržava registar, filter, sortiranje i fokus na stavci |
| Odnosi | kartice Države, Konfederacija (samo konfederacija i njene članice), Pregovori i Arhiva; registar država lijevo (republike su jedan red koji se otvara), desno dosije sa skalom odnosa (REQ-SW-1450) i odjeljcima Odnos, Sporazumi, Ambasada, Sunarodnici i Istorija |
| Vojska → Pregled | tri ploče: koga imam (jedinice po vrsti, ljudi po sastavu), šta mi fali (ima, treba, stvarno fali i jedno dugme, a u dnu traka pohabane i zastarjele opreme po kategoriji), koliko vrijedi (poeni po vidu i po vrsti naoružanja) i košta |
| Vojska → Raspored | zaglavlje sa prikazom i vidom vojske, desno jedna ploča posla od 400 px, sa brzim radnjama prema prikazu (REQ-SW-1469). Stablo: organizacija lijevo, jednim klikom preko cijelog ekrana. Karta: preko cijele površine, a zaglavlje, ploča i alatke su na njoj. Spisak: jedinice po formacijama, pa mala karta |
| Bitka | odnos snaga i odluke lijevo, mapa fronta desno; ispod tok bitke i gubici |
| Tuđa država | odnos, radnja prema odnosu, grafikon i ambasada lijevo (za republiku iz konfederacije njeni uslovi); desno „Mi i oni“ i nacionalnosti; javni podaci u traci |
| Pregovori | primljeni, poslati i završeni predmeti lijevo, uslovi i posljedice izabranog predmeta desno |
| Odnosi → Sunarodnici | odjeljak dosijea: položaj nacije u toj državi, pa vlada u egzilu, ustanak, rast nacije ili zahtjevi, uz obračun prije potvrde |
| Odnosi → Konfederacija | stalna kartica; lijevo isti registar kao na kartici Države, sa filterom i sortiranjem, a članice čiji zahtjevi čekaju odgovor su prve; dosije poredi važeće i tražene uslove pa nudi radnje |
| Ekonomija → Konfederacija | doprinosi i procjena priliva, pravila republika i budžet republika na posebnim karticama; budžet ima isti uređivač procenata za jednu i za sve republike, a razlog zašto se ne može poslati stoji iznad njega |
| Odnosi → Arhiva | hronologija i završeni predmeti svih država na odvojenim pločama |
| Svijet → Odnosi i sporazumi | karta javnih odnosa svih država sa skalom crvenih i zelenih nijansi i spiskom tačnih vrijednosti; zasebna kartica važećih sporazuma |
| Ekonomija | kartice, nalaz i računica u jednoj traci; ispod tok novca i kase kao kartice; desno uzrok, kasa kroz 12 poteza i do tri izračunata predloga (REQ-SW-1449) |
| Odbrana → Pregled | kasa sa trakom troškova i manjak opreme lijevo, glavna radnja „Naruči“ na dnu; ministar, mandat i posljednje odluke desno, a na njihovom mjestu otvoreni detalj (REQ-SW-1411) |
| Odbrana → Mandat | nosilac i kasa u traci sa karticama, smjernice lijevo, pravila „Važi sada / Nacrt“ desno |

Kartice su vidljive dok se mijenja sadržaj, a aktivna kartica ima akcentnu ivicu i tastaturni fokus. Registar zadržava URL, izbor i filter pri povratku.

Za novi ekran prvo odredi odluku koju igrač tu donosi, pa izaberi raspored koji je najbliži tom poslu.

## Tekst u igri

Piši kratko i konkretno, na ijekavici sa č, ć, š, ž i đ. Naslov kaže nalaz („Kasi Vojska nedostaje 124.189 EUR“), a dugme radnju („Prihvati pakt“). Ista stvar svuda ima isto ime.

## Šta je vlasnik odbio

- sumorne, jednolične zelene podloge
- ravan izgled bez nijansi, kontrasta i dubine
- reljef Balkana i svaku ilustraciju, scenu ili crtanu marku (izuzetak su novine: vlasnik je u #880 tražio fotografije, karte i
  grafikone u Hronici)
- duge, jednolične stranice koje traže skrol
- preuređenje postojećih mapa

## Provjera prije PR-a

Za parcijalno izdanje upotrijebi [postupak provjere i povratka](provjere-izdanja.md). On određuje zajedničke testove, način mjerenja i zapis rezultata na tiketu.

- [ ] 1920 × 1080: nema skrola stranice, glavna radnja je vidljiva, i sa dugim imenima.
- [ ] Radni sadržaj počinje oko 150 px od vrha (najkasnije na 166 px), a nijedna navigacija se ne ponavlja.
- [ ] Popunjeno, prazno, učitavanje, greška i samo čitanje.
- [ ] Učitavanje: `LoadingState` u okviru ekrana (vidi se tek poslije 400 ms), podaci iz `screenRecords.js`, pa povratak na ekran ne prikazuje poruku (REQ-SW-1420).
- [ ] Samostalna i Mrežna igra.
- [ ] Obje palete boja.
- [ ] Svaki podatak i radnja starog ekrana postoje u novom.
- [ ] Tekst ima kvačice i ijekavicu; pretraga koristi `matchesSearch` iz `utils/searchText.js`, pa radi i bez kvačica (REQ-SW-1437).
- [ ] Kontrast teksta najmanje 4,5:1, velikih naslova i ivica najmanje 3:1. Računa se nad najsvjetlijim dijelom ploče.
- [ ] Tastatura: fokus je vidljiv, Esc zatvara meni i vraća fokus.
- [ ] `prefers-reduced-motion` gasi prelaze.
- [ ] Slike prije i poslije su u PR-u.

### Ekonomija

Nalaz za sljedeći obračun stoji u traci modula, uz kartice i računicu: riznica + očekivani prilivi − dospjela plaćanja = stanje poslije
obračuna. Saldo priliva i plaćanja je zasebno označen. Ime države i period određuju opseg cijelog prikaza. Uz stanje
uvijek stoji tekst koji razlikuje procjenu, nedostupnu procjenu i potvrđeni zatvoreni potez. Kartice su Novac, Obaveze i
Knjiga, a konfederacija ima i svoju (REQ-SW-1387). Ploče se pomjeraju unutar ekrana.

**Novac** počinje slikom toka (REQ-SW-1425): prilivi lijevo, kase u sredini, plaćanja desno, a debljina trake je iznos. Boja
trake je stalna boja kase. Procjena ima riječ „procjena“ i isprekidanu, bljeđu traku. Ispod su kase kao kartice: stanje, promjena,
poslije obračuna, dokle staje za obaveze i udio kao klizač, broj i brava (`ShareSlider`, REQ-SW-1419); ostale kase se same poravnaju.
Kasa kojoj ne staje ima crveni okvir, „!“ i iznos koji nedostaje. Važeći udio i minimum su u detalju desno. Nacrt preživi
promjenu kartice i ima oznaku na kartici Novac, a red za čuvanje je uvijek na dnu ploče, zajedno sa dugmetom „Prebaci novac između kasa“ (REQ-SW-1481).

**Obaveze** su registar sa filterom vrste: svaki dug i potraživanje, rate ugovora, održavanje, plate i UN. Spisak ima dijelove
(REQ-SW-1427): sljedeći obračun, kasnije, nama stiže i završeno. Dio tabele ima naslov na ploči i zbir desno; zbir prvog
dijela je isti kao „Dospjela plaćanja“ u traci modula. Desno je izabrana stavka kao službeni dokument. Filter i izabrana stavka stoje u adresi.

**Papir van Hronike (REQ-SW-1428):** samo za službeni dokument koji se čita, npr. obavezu. Koristi klasu `paper` i boje `--paper-*`, pa
je isti u obje palete. Red je: država i ministarstvo, broj i datum, predmet, tekst, podaci, zbir, potpis. Bez nosioca funkcije potpisuje
„Vršilac dužnosti“. Na papiru nema dugmadi ni filtera: radnje su na ploči ispod njega, a široka tabela se otvara u prozoru.

**Knjiga** ima stalni izbor vrste i perioda, registar stavki i desnu ploču s iznosom i povezanim podacima. Iz povezanog
prikaza igrač se vraća na istu stavku. Stare vrijednosti `view=` vode na karticu koja je preuzela sadržaj.

### Ministarstvo odbrane

Nosilac, status mandata i kasa Vojska ostaju u traci modula, uz kartice. Pregled počinje otvorenom odlukom i
zadnjim izvještajem. Izvještaj ima izbor smjernice i odvojene ploče za potvrđenu radnju i plan sljedećeg poteza.
Prazan resor prikazuje v.d. kada su smjernice uključene. I Vojska i Vlada vode u isti prikaz uz povratak.
Spisak smjernica se pomjera zasebno od uređenja. Poređenje važećeg pravila i nacrta stoji uz granice parametara i
procjenu po važećoj smjernici. Primarna komanda ostaje u dnu ploče, a potvrda navodi konkretne izmjene.

### Vlada

Vlada je jedan ekran: okrugli sto nacrtan pločama i bojama, bez slike (REQ-SW-1421). Premijer je na čelu, ministri idu u smjeru
kazaljke na satu, a Tab i strelice istim redom. Mjesto nosi jednu oznaku stanja, onu koja prvo traži igrača, a broj odluka je na
inicijalima. Sredina stola pripada odlukama, a dok traje zamjena ministara, uputstvu. Ispod stola su doprinosi i zamjena.
Resor se otvara kao veliki prozor (REQ-SW-1422): glava, odluke, spisak smjernica uz izabranu smjernicu, sklopljena istorija. Prozor
nema svoj skrol; pomjeraju se samo spisak i izabrana smjernica, a komande čuvanja ostaju vidljive. Nesačuvan nacrt se označava
riječju u spisku i ne gubi se bez pitanja.

### Radna mapa

Glavna karta koristi cijelo radno platno. Sloj i Prikaz su u sažetoj gornjoj traci. Legenda se otvara odvojeno
uz lijevu ivicu, a zum i dubina odabira su stalne komande. Desni inspektor ima jedan predmet i glavnu radnju.
Pri otvaranju i zatvaranju platno zadržava istu kameru i dimenzije. Iz dosijea se vraća isti vidljivi predmet.
Uz „Jedinice“ je izbor vida Sve / KoV / RV i PVO (REQ-SW-1418): ono što se ne vidi ne može biti izabrano ni dobiti naređenje.

### Vojske

Registar vojski ima stalni opseg, pretragu i panel izabranog reda s pravom pristupa. U detalju vojske
pripadnost i stanje su uz ime. Nad rasporedom i inventarom stoji putanja do izabrane jedinice.
Raspored prvo otvara Stablo (REQ-SW-1370); Spisak je druga slika iste organizacije (REQ-SW-1361). Izbor je isti u oba i na
karti, a radnje važe za sve izabrane jedinice. Karta (REQ-SW-1375) je zaseban prikaz: formacija ima istu boju na karti i u
spisku, uz boju uvijek stoji naziv, a prijedlog reorganizacije se vidi kao „Sada“ i „Poslije“ prije potvrde.
Karta vojske (REQ-SW-1432) pokazuje teritorije, a ne oznake: boja i naziv su prostor koji formacija stvarno drži. Pripadnost se ne
crta linijama ni trakama ispod jedinica. Oznake jedinica dolaze tek uz izbor, pogotke filtera i prijedlog, ili na „Jedinice“.
Linija na karti uvijek znači kretanje. Isprekidan obris je prostor koji je igrač zadao (REQ-SW-1377), a tokom provjere puna boja
unutar njega je dio koji dobija svaka brigada. Izbor nivoa (`.ks-formation-levels`) stoji gore lijevo, ispod zaglavlja.
Ono što se mišem može pomjeriti na karti (REQ-SW-1434) pokaže se tek uz pokazivač: svijetla linija na tamnoj podlozi, okrugla
ručka sa strelicama u smjeru kretanja i najviše nekoliko riječi uz nju. Nema posebnog dugmeta ni načina rada, a običan klik radi
kao i inače. Dok traje izmjena, puna je boja samo onoga što se mijenja, a ploča desno ima ishod u brojevima, „Poništi“ i jednu potvrdu.
Napomena koja ništa ne zabranjuje (REQ-SW-1433, `.ks-field-units`) je jedna rečenica sa brojem, podebljan početak u boji
upozorenja i obično dugme koje to rješava. Narandžasto dugme ostaje glavnoj radnji ploče.

Tri vrste izbora imaju tri izgleda (REQ-SW-1417): prikaz su velike kartice sa simbolom (`.ks-formation-layouts`), vid vojske je
prekidač uz naslov (`.ks-formation-branch`), a pretraga i filteri (`.ks-formation-search`) stoje iznad spiska na koji se odnose.
Desno je tačno jedna ploča (`.ks-task`) sa jednim poslom. Nova radnja nad izborom dobija svoj posao u `components/army/task/`
ili stavku u „Još“, a ne odjeljak ispod postojećih. Ploča uvijek ima isti okvir: povratak sa nazivom onoga na šta vraća, naziv
posla, sadržaj i potvrdu na dnu. Tri glavne radnje su pločice sa simbolom; zabranjena ostaje vidljiva sa razlogom.
Na Karti ploča raste sa sadržajem, a u Stablu i Spisku ima stalnu visinu, pa se ništa ne pomjera kada se izbor promijeni.

Kartica u stablu odgovara na dva pitanja: šta je ovo i da li nešto traži pažnju. Zato nosi simbol, naziv, popunu i
najviše jednu oznaku. Novi broj ne ide na karticu, nego u okvir uz pokazivač ili u ploču izbora. Pripadnost se mijenja
prevlačenjem, a mjesta koja ne mogu primiti izbor se ne ističu.

Prikaz preko cijelog ekrana (`.ks-formation-desk.is-full`) je iznad trake igre, a ispod prozora i obavještenja. Otvara se i zatvara istim dugmetom,
Esc ga zatvara prije menija pauze (`useEscapeLayer`), a radnje za izbor su u jednom redu na dnu.
Pripadnost, bazni grad i povratak su u drugoj traci, a rjeđi pokazatelji pod „Pokazatelji vojske“.

### Ratovi i bitke

U registru su aktivni ratovi, pregovori i arhiva odvojeni. Izabrani predmet ima strane, stanje i direktnu radnju.
U miru se ekran otvara na „Prijetnjama“ (REQ-SW-1441): lijevo susjedi po opasnosti, sa riječju, oznakom i razlogom, desno prijedlog sa jednom
glavnom radnjom, saveznici i ugovori koji ističu. Ploče su visoke koliko i sadržaj.
Pregled rata (REQ-SW-1451) počinje tokom po bitkama, a ispod je jedna tabela: strana lijevo, kategorija u sredini, strana desno.
Odluke bitke, odnos snaga i mapa fronta su u prvom prikazu, iznad toka rundi. Mapa fronta se otvara na radijusu bitke (REQ-SW-1452). Završeni dokumenti se otvaraju iz arhive.
Povratak iz bitke koristi kameru mape ili prikaz vojske iz kojeg je bitka otvorena.
Objava rata (REQ-SW-1392) ima dva koraka u istom prozoru. Procjena ima odnos snaga lijevo, a posljedice i povod za rat desno.
Potvrda ponavlja posljedice, nudi naziv i jedina ima opasnu radnju „Objavi rat“. Igrač nikad ne vidi „Strana A/B“, nego
„Objavili rat“ i „Napadnuti“. Zabranjena objava je zaključana radnja sa razlogom servera.

### Nabavka

Kupac, vojska i kasa su u istoj traci sa karticama. U istom redu ponude stoje dostupnost, karakteristike po jedinici (napad, odbrana,
zdravlje, borbeni poeni), jedinična cijena i rok. Kategorije su prekidači registra koji se prelamaju, bez vodoravnog
skrola, a svaka kolona se sortira klikom na zaglavlje.
Slika u redu služi prepoznavanju kategorije, a veća slika pripada izabranom detalju. Siluete (REQ-SW-1464) imaju zagasit ton svoje
kategorije sa prelivom na trupu; ikonica gubi sitne linije i sjenku. Boje su samo iz tokena.
Tender, pregovor i ugovor prikazuju stanje, rok i iznos uz naziv. Radnja ostaje uz predmet kojem pripada.
Obrazac tendera (REQ-SW-1487) uslove modela drži otvorene: tabela granica stoji iznad polja, najviša moguća vrijednost je prvi red i jedina
je obojena, svako polje ponavlja svoj maksimum, a poruka ispod polja kaže šta uneseni uslov znači prije slanja.
Ciljna vojska je uz kupca i kasu. Zahtjev za ponudu (REQ-SW-1463) prvo traži količinu, sa prečicama „Sve sa stanja“ i „Najviše“, i
vojsku; dodatni uslovi su sklopljeni, a orijentacioni iznos stoji desno. Iz ponude se može otvoriti tender za istu kategoriju ili registar iste kompanije.
Pregovor (REQ-SW-1386, REQ-SW-1463) ima dvije strane u istom prozoru: lijevo varijante kompanije, desno moja kontraponuda sa razlikom
odmah ispod polja. U zaglavlju su artikal sa siluetom, rok i iskorišteni krugovi. Varijanta je kartica sa cijenom, količinom i
posljednjom isporukom, pa se varijante porede bez otvaranja; serije i raspored plaćanja su sklopljeni. Uslov kontraponude se bira
jednim klikom, a razlika pokazuje samo ono što se mijenja, dok „Svi uslovi“ otvara cijelu tabelu. „Potpiši“ je jedina narandžasta
radnja; „Potpiši“ i „Pošalji kontraponudu“ stoje na dnu svoje strane i ne traže pomjeranje. Rok se piše kao „za 2 poteza (april 1952)“, a procijenjen iznos nosi znak ≈.

### Registri Svijeta

Pretraga i opseg stoje iznad liste. Izabrani red je označen i sažetak se prikazuje na susjednoj ploči.
Povratak u registar koristi sačuvani filter i postavlja izabrani red u vidljivo područje.
Registar država (REQ-SW-1442) ima šest kolona. Članice stoje uvučene pod svojom konfederacijom, brojevi su desno, a nula je prigušena crtica.
Samo dozvoljeni zapisi imaju radnju otvaranja privatnog dosijea.
Fabrike (REQ-SW-1388) počinju od igračevih, zbir prikazanih je u traci modula, a pravo pristupa piše samo u dosijeu, ne u svakom redu.
Kompanije (REQ-SW-1389) imaju registar sa signalima tržišta ispod njega i dosije sa karticama odjeljaka. Jedinica iznosa piše jednom,
iznad tabele, pa svih osam kolona staje i na 1366 px. GM kartice Statistika i Pravila tržišta stoje u traci modula.

### UN

UN se otvara na Pregledu (REQ-SW-1412). Lijevo je šta se glasa, prvo ono što čeka moj glas; desno pravila koja važe za moju
državu, pa stanje organizacije. Svaka strana se pomjera za sebe, a glasa se na kartici.
Posljedica rezolucije je račun servera „sada → poslije usvajanja“, nikad tekst predlagača: crveno je novi teret, zeleno olakšanje.
Kad se ništa ne glasa, narandžasta radnja je „Predloži rezoluciju“; nečlanica ima „Podnesi zahtjev za prijem“.

Rezolucije na snazi i arhiva imaju zasebne registre. Dosije uz rezultat pokazuje uslov zaključivanja i kome je glas dostupan.
Depeša otvara odgovarajuću rezoluciju i ima povratak u isti prikaz iz kojeg je otvorena.

### Statistika

Pokazatelj, jedinica i period stoje uz grafikon i tabelu. Legenda čita vrijednosti iz označenog poteza,
a klik ili Enter na seriji naglašava je i kad se linije preklapaju. Grafikon prekida liniju na nedostupnoj
vrijednosti. Tabela razlikuje nulu, nedostupan podatak i praznu seriju.

### Hronika

Arhiva na lijevoj ploči nosi pretragu, filtere, broj rezultata i otvoreno izdanje.
Desno su komande prelaza između izdanja i novine. „Preko cijelog ekrana“ otvara isti čitač u punoj veličini.

**Novine se listaju, ne skroluju (REQ-SW-1379).** Strana zauzima visinu ekrana. Na širokom ekranu su dvije strane jedna do druge, sa
hrptom između njih i vidljivim rubovima ostalih listova; naslovna je sama desno. List se okreće oko hrpta 720 ms, a uz smanjeno
kretanje strana se samo zamijeni. Komande su iznad papira: kartice rubrika lijevo, „Nazad“, broj strane i „Listaj dalje“ desno.

- **Slog:** zaglavlje, naslovi i članci koriste lokalni Newsreader, a rubrike, potpisi i brojke Source Sans 3. Glavna vijest ima najveći
  naslov. Kolone su od 2 do 4, prema širini strane, sa tankom linijom između njih.
- **Papir i mastilo:** topli papir i crno mastilo, uz jednu crvenu za glavnu rubriku i promjenu na karti. Papir i mastilo su isti u obje palete.
- **Slike (REQ-SW-1380, REQ-SW-1381):** karta za rat i granice, grafikon za brojke, inače fotografija ili ilustracija prema periodu izdanja
  (1945–1969, 1970–1994, 1995–2019, 2020–2050). Stariji periodi su crno-bijeli; od 1970-ih/1980-ih nadalje mogu biti i u boji. Potpis uvijek kaže
  šta je na slici i razlikuje „Arhivska fotografija“ (uz autora i licencu) od „Ilustracija“ (napravljena slika, bez lažnog arhivskog potpisa).
- **Konfederacija na karti (REQ-SW-1426):** spoljna granica 3 px i jedan natpis, a granice članica tanke i isprekidane. Natpise članica
  ima samo karta uz vijest o njima.
- **Praznina:** strana se popunjava jačim vijestima i slikama, nikad razmakom. Članak koji ne staje nastavlja se na navedenoj strani.
- **Nova slika u biblioteci:** slobodna licenca (CC BY 2.0 ili slobodnija, npr. CC BY 3.0/4.0, CC0 ili javno vlasništvo) ili napravljena ilustracija
  (npr. Gemini), WebP širine do 760 px, red u `photosState.js` ili `photosLand.js` i red u
  `frontend/public/novine/izvori.html`. Test provjerava da su sve tri strane usklađene.

Tastatura prelazi direktno u čitač i nazad u arhivu, a u čitaču strelice, Page Up, Page Down, Home i End listaju.

### Ulaz u igru

**Nova igra (REQ-SW-1438, #884):** kartice načina igre popunjavaju ekran. Država se bira na karti preko lijevog dijela, a dugmad
ispod karte nose isti izbor za tastaturu. Desni dosije ima redom: ime, težinu sa razlozima, činjenice, susjede, prvi cilj i radnje.
Težina ima riječ, broj crtica i znak uz svaki razlog, pa ne zavisi od boje.

Početni meni koristi kartu scenarija kao glavni vizuelni kadar. Brifing nastavka prikazuje partiju i poznatu ulogu.
U Biblioteci je karta glavni kadar izabrane partije. Naslov i nastavak ostaju iznad karte i podataka.
Zastor učitavanja prikazuje stvarnu fazu bez procjene trajanja. Greška nudi ponovni pokušaj i Biblioteku.
U Mrežnoj igri adresa i komanda za kopiranje nalaze se zajedno. Čarobnjak nudi vezu do Biblioteke, a izbor
igrača i čekaonica direktnu vezu do partije.

### Obrada poteza

Pješčani sat stoji bez okolnog okvira na otvorenoj podlozi Komandnog stola. Prigušeni preleti aviona prolaze iza
sata i teksta. Brojevi prikazuju prelaz između poteza, a radne faze prate potvrđeno stanje servera.
Pijesak, okret i preleti miruju uz smanjeno kretanje.

Poslije sata se redom otvaraju prikaz poteza, Hronika i izvještaj. Nikad nisu otvorena dva prozora odjednom.

**Prikaz poteza (REQ-SW-1378)** ide prije novina: mapa preko cijelog ekrana, naslov sa brojevima poteza i na
dnu ploča sa spiskom promjena. Pokret na mapi uvijek prati i tekst. „Nastavi“ je jedina glavna radnja, a igra nikad ne čeka
kraj animacije.

**Veliki trenutak (REQ-SW-1439, #890)** je traka preko cijele igre, poslije prikaza na mapi i prije Hronike. Na krajevima su boje strana sa
imenima ispod, a u sredini vrsta i datum, naslov od 68 px, jedna rečenica posljedice, „Nastavi“ i najviše jedna radnja. Bez ilustracija.
Boje ulaze sa ivica, pa naslov, ukupno do 400 ms; uz smanjeno kretanje nema ulaska. Novi trenuci koriste isti ekran, najviše jedan po potezu.

**Brza pretraga (REQ-SW-1440, #891)** je prozor od 860 px pri vrhu ekrana: polje, red sa brojem rezultata, pa grupe po najviše pet redova
(lijevo naziv, desno opis). Izabrani red ima crtu lijevo i udubljenu podlogu. Novi ekran se u nju dodaje preko glavnog menija, a radnja koja
nešto troši ili završava potez samo vodi na svoje dugme.

**Izvještaj poteza (REQ-SW-1383)** slijedi kada igrač zatvori Hroniku i ostaje dok ga ne zatvori. Lijevo je kasa: stvarno i najavljeno stanje
jedno pored drugog, pa tabela sa oba iznosa po stavci i zbirom na dnu. U sredini je šta je propalo i šta traži odgovor, a desno
pokazatelji države, vijesti kod nas i jedna iz svijeta. Na dnu su „Riješi zahtjeve“, „Otvori hroniku“ i „Na Središte“; glavna je ona
koja vodi na posao koji čeka. Visina prozora prati sadržaj, a duga ploča se pomjera unutar sebe.

U čekaonici lijevo stoji stanje prisustva, desno adresa i način dolaska
drugog igrača. Spremnost za potez pokazuje se u samoj partiji.

### Pauza i tutorijal

Pauza drži Nastavi iznad ostalih radnji, a izlaz iz partije ispod odvojene linije.
Podrška prikazuje stranicu s koje je otvorena i čuva nacrt dok je meni otvoren.
Tutorijal ističe kontrolu koja postoji na trenutnom ekranu. Kad kontrola nije dostupna, ostavlja korak s objašnjenjem
i komandama za nastavak obilaska.

Znak „?“ stoji uz naziv ekrana, u istom redu, i objašnjava samo taj ekran (REQ-SW-1446). Ekran bez objašnjenja nema znak. Ponuda
obilaska prikazuje se jednom po partiji.

### Editor mapa (REQ-SW-1461)

Editor je preko cijelog ekrana, bez okvira partije. Ima jednu gornju traku (54 px) sa imenom mape, statusom i čuvanjem. Lijevo su
koraci i svojstva mape, jer važe za sve korake. Desna ploča uvijek nosi alate ili izabrani predmet otvorenog koraka, a karta između
njih popunjava ostatak ekrana. Korak koji ima podatke po državi nema dugu stranicu: spisak stoji lijevo, a uređuje se samo izabrana
država, i taj izbor važi u svim koracima. Novi korak ili alat upisuje se i u popis
[16-editor-mapa.md](../analysis/ui-ux-2.18/16-editor-mapa.md).

## Kako se dodaje novi ekran

1. Sadržaj stavi u `StyleScope` ([components/komanda](../../frontend/src/components/komanda/index.js)). Stil je na `<body>`, pa ga prozori, ladice i poruke imaju sami.
2. Naslov, kartice i radnje idu u `ModuleBar`, a kontekst (povratak, putanja) u `DeskContext`.
3. Iskoristi postojeće učitavanje podataka i radnje. Boje i veličine uzmi iz `--ks-*` tokena.
4. Ne dodaji granu za drugi izgled. `jediniStil1106.test.js` pada ako se u kodu pojavi izbor prikaza ili ime stare varijante.

### Dosije vojske (REQ-SW-1302)

Pregled (REQ-SW-1431) odgovara na tri pitanja, svako na svojoj ploči: „Koga imam“, „Šta mi fali“ i „Koliko vrijedi i košta“.
Novi podatak se ne dodaje na Pregled ako ne odgovara na jedno od njih; mjesto mu je na Rasporedu, u Naoružanju ili Nabavkama.
Glavni broj ploče je 54 px. Manjak ima jedno dugme po kategoriji. Traka popune ima istu skalu u svim redovima i crtu za
potrebno: crveno lijevo od crte je manjak, a svijetlo desno od nje višak sa brojem (REQ-SW-1509). Razrada troška se
otvara klikom na iznos. Ploče su visoke koliko sadržaj i ne pomjeraju jedna drugu. U Naoružanju (REQ-SW-1435) iznad tabela
stoji nalaz: jedna rečenica o tome šta fali ili šta može bolje i jedna glavna radnja koja to rješava. Boja uz lijevu ivicu nalaza prati
rečenicu, nikad je ne zamjenjuje. Tabela kategorija ima ima / treba, poene, manjak, najslabije i najjače, Rezervu i sljedeći korak, a naziv
kategorije je filter. Kolona „Za obnovu“ je takođe filter: klik ostavlja u spisku samo pohabano i zastarjelo (REQ-SW-1503). Broj na dugmetu su komadi za koje sada ima mjesta, a ne ukupan manjak. Radnja koja mijenja naoružanje za jače prvo
na mjestu nalaza pokaže šta izlazi, šta ulazi i koliko poena donosi. Pretraga i preklopnik tehničkih podataka ostaju uz tabelu.
Naoružanje nema sklopljene odjeljke: popuna je u redu činjenica ispod naziva, a ljudstvo i elitnost se mijenjaju u Rasporedu. Putanja do čvora je naslov ploče, a stablo ima kolone Popuna i Komada
(REQ-SW-1371), odnosno Popuna i Fali kad je poredak „Najslabije prve“.

Nabavke (REQ-SW-1372): registar ugovora lijevo, desno naredni potezi; izabrani ugovor zauzima mjesto pregleda, bez nove
stranice. General (REQ-SW-1373): stilovi su prvi red, a pojedinačne opcije ispod njih. Stil se ne primjenjuje dok se ne
vidi šta mijenja. Popuna sa manjkom se nigdje ne prikazuje kao 100%.
