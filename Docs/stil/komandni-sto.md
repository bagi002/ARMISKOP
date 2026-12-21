# Komandni sto: pravila izgleda igre

Vlasnik je ovaj stil usvojio 19.12.2026. (#624). Svaki novi ili preuređeni ekran Samostalne i Mrežne igre radi se po ovom dokumentu. Zahtjevi su REQ-002, REQ-SW-1283, REQ-SW-1284 i REQ-SW-1285, a plan prelaska je #623.

**Jedan stil.** Igra nema više tema. Igrač bira samo paletu boja: Standardne ili Roza. Izbor kretanja ne postoji; prelazi se gase samo sistemskim `prefers-reduced-motion`.

**Živi primjer:** otvori [probne ekrane](../../reports/vizuelni-pravac/index.html) u pregledaču. Taj prikaz je donja granica izgleda: ekran u igri mora imati istu punoću i dubinu ili bolju.

**U igri (izvor vrijednosti):** boje i slojevi su u [ks-tokens.css](../../frontend/src/styles/ks-tokens.css), ostali stilovi u `frontend/src/styles/ks-*.css`, komponente u [components/komanda](../../frontend/src/components/komanda/index.js), simboli u [komandaSymbols.js](../../frontend/src/utils/komandaSymbols.js). U kodu svaki token ima prefiks `--ks-` (`--dno` je `--ks-dno`). Sva stanja komponenti su na `/dev/ui`.

Ekrani koji još nisu prešli zadržavaju varijante Atlas i Štab iz REQ-SW-951. Na jednom ekranu se stari i novi stil ne miješaju.

## Osnovna pravila

1. **Mjera je 1920 × 1080 preko cijelog ekrana.** Tako se igra igra. Veličine ispod su crtane za 1366 × 768, a na punom ekranu `ks-fullscreen.css` povećava okvir, ekran i dijaloge zajedno 1,12 puta. Ekran mora stati i na 1366 × 768. Stranica nema svoj skrol. Pomjera se samo lista kojoj podaci ne staju, a zaglavlje i glavna radnja ostaju vidljivi.
2. **Ništa ne nestaje.** Svaki podatak i svaka radnja starog ekrana postoje i u novom. Mogu preći u dosije, meni „Još“ ili arhivu. Test poredi oba prikaza nad istim podacima (primjer: `uiModulesUi.test.js`).
3. **Prvo predmet koji traži odluku.** Rok, posljedica i glavna radnja su u prvom prikazu. Završeni poslovi idu u arhivu.
4. **Svaki ekran ima raspored prema svom poslu.** Ne slažu se iste kartice jedna ispod druge.
5. **Dubina ima značenje.** Udubljeno se čita, ploča drži cjelinu, izdignuto se pritiska ili je izabrano.
6. **Izgled nije vezan za jednu mapu ili scenario.** Postojeće mape se ne preuređuju.
7. **Isto za Samostalnu i Mrežnu igru.** Razlikuju se samo stanje igrača i dugme „Završi potez“ odnosno „Spreman za potez“.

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

Ploče su razmaknute 14 px, a od ivice ekrana 16 px. Ugao je zaobljen 3 px. Ploča se ne stavlja u ploču.

## Slova

- **Barlow Condensed** 600 i 700: naslovi, glavni meni, „Završi potez“ i iznosi koji nose odluku.
- **Source Sans 3**: sve ostalo, sa ciframa iste širine (`tabular-nums`).
- Oba fonta idu uz igru i rade bez interneta. Licenca je SIL OFL 1.1.

| Upotreba | Veličina |
| --- | --- |
| Nalaz u naslovu Ekonomije | 38 px |
| Ime države u dosijeu | 36 px |
| Naslov ekrana | 32–33 px |
| Naslov ploče | 25–28 px |
| Iznos koji nosi odluku | 23 px |
| Glavni meni, kraj poteza | 21 px |
| Tekst i redovi tabele | 15–16 px |
| Zaglavlje tabele, oznaka uz broj | 13–14 px, ne manje |

Dugmad i natpisi nisu ispisani velikim slovima.

## Dijelovi

- **Okvir prati ekran:** gornja traka, Depeše, pauza, obračun poteza i dijalozi koriste isti stil kao otvoreni ekran.
- **Gornja traka (64 px):** partija, ulazi Središte, Mapa, Država, Vojska i Svijet, stanje kasa sa promjenom po potezu, Depeše, Pauza i kraj poteza. Druga traka (46 px) nosi odredišta izabranog ulaza. U Državi su Pregled, Narod, Ekonomija, Vlada, Odnosi i Teritorija ravnopravne kartice.
- **Glavno dugme:** narandžasto, donji desni ugao zasječen 12 px, visina najmanje 42 px. Ugao se crta na `::before`, da obris fokusa ostane cijel.
- **Sporedno dugme:** `--uzdignuto` sa ivicom, bez zasječenog ugla. Opasna radnja mora u natpisu reći šta radi.
- **Tabela:** udubljena, zaglavlje na ploči, brojevi desno. Red je 32 px u dugom registru i oko 44 px u obračunu. Klik na red otvara detalj pored njega.
- **Izabrani red:** izdignut i označen kroz `aria-current`. U listi smjernica ima i narandžastu traku lijevo.
- **Simbol:** okvir kao žeton jedinice na mapi, jednostavna linija, bez ispune. Koristi se za kase, smjernice, sporazume i vrste odluka. Uvijek stoji uz naziv.
- **Dosije:** zaglavlje u boji države i velika ocjena desno. Ispod je predmet sa rokom, pa „Ako prihvatiš“ i „Ako odbiješ“ jedno pored drugog, pa radnje.
- **Izmjena:** kolone „Važi sada“ i „Nacrt“ u istom redu. Izmijenjeno polje ima narandžast ton. Čuvanje ostaje vidljivo na dnu ploče.
- **Potvrda:** pojavljuje se na mjestu radnje i nudi sljedeći korak ili povratak u Središte.
- **Prazno stanje:** kaže da ništa ne čeka, koji je sljedeći rok i gdje se ide dalje. Ploča se skupi na svoj sadržaj.

## Raspored usvojenih ekrana

| Ekran | Raspored |
| --- | --- |
| Središte | kadar izabrane države sa vidljivim susjedstvom, rijekama i čitljivim oznakama naselja; desno odluke po roku; ispod mape glavna vijest i kraći naslovi sa ulazom u izdanje Hronike |
| Država → Pregled | mapa države i prečice do gradova i stanovništva, ispod trendovi, desno odluke s karticama za obračun te ratove i odnose |
| Država → Narod | četiri pokazatelja sa trendom i znakom rizika iznad ploča; lijevo zaposlenost, 2×2 činjenice, nacionalnosti i sortabilna tabela gradova; desno rizik odliva, izbor grada sa brojem univerziteta i pročišćeni izvještaj obrazovanja sa dijagnostikom i istorijom |
| Grad | stalno zaglavlje sa identitetom, nezaposlenošću i kasom kartice; pregled stanovništva lijevo, gradske radnje desno; u registrima se lista i detalj pomjeraju odvojeno |
| Država → Teritorija | registar gradova ili fabrika lijevo, pokazatelji i dostupne odluke desno; povratak iz dosijea zadržava registar, filter, sortiranje i fokus na stavci |
| Odnosi | stalna traka odredišta, registar država lijevo i dosije desno |
| Pregovori | primljeni, poslati i završeni predmeti lijevo, uslovi i posljedice izabranog predmeta desno |
| Sunarodnici | rad po zadatku, uključujući registar vlada i njihovo finansiranje te grad i obračun ulaganja prije potvrde |
| Odnosi → Članice | registar prvo prikazuje članice čiji zahtjevi čekaju odgovor; dosije poredi važeće i tražene uslove pa nudi radnje |
| Ekonomija → Konfederacija | doprinosi i procjena priliva, pravila republika i budžetske preporuke na posebnim karticama |
| Ambasade i arhiva | vlastite i strane ambasade na odvojenim pločama, odnosno hronologija i završeni predmeti |
| Svijet → Odnosi i sporazumi | karta javnih odnosa svih država sa skalom crvenih i zelenih nijansi i spiskom tačnih vrijednosti; zasebna kartica važećih sporazuma |
| Ekonomija | nalaz u naslovu, traka podjele priliva, obračun po kasama; desno uzrok i sljedeći korak |
| Odbrana | nosilac i kasa gore, smjernice lijevo, pravila „Važi sada / Nacrt“ desno |

Kartice su vidljive dok se mijenja sadržaj, a aktivna kartica ima akcentnu ivicu i tastaturni fokus. Registar zadržava URL, izbor i filter pri povratku.

Za novi ekran prvo odredi odluku koju igrač tu donosi, pa izaberi raspored koji je najbliži tom poslu.

## Tekst u igri

Piši kratko i konkretno, na ijekavici sa č, ć, š, ž i đ. Naslov kaže nalaz („Kasi Vojska nedostaje 124.189 EUR“), a dugme radnju („Prihvati pakt“). Ista stvar svuda ima isto ime.

## Šta je vlasnik odbio

- sumorne, jednolične zelene podloge
- ravan izgled bez nijansi, kontrasta i dubine
- reljef Balkana i svaku ilustraciju, scenu ili crtanu marku
- duge, jednolične stranice koje traže skrol
- preuređenje postojećih mapa

## Provjera prije PR-a

Za parcijalno izdanje upotrijebi [postupak provjere i povratka](provjere-izdanja.md). On određuje zajedničke testove, način mjerenja i zapis rezultata na tiketu.

- [ ] 1920 × 1080 (glavna mjera) i 1366 × 768: nema skrola stranice, glavna radnja je vidljiva, i sa dugim imenima.
- [ ] Uvećanje 125% i 150%: nema vodoravnog pomjeranja.
- [ ] Popunjeno, prazno, učitavanje, greška i samo čitanje.
- [ ] Samostalna i Mrežna igra.
- [ ] Obje palete boja.
- [ ] Svaki podatak i radnja starog ekrana postoje u novom.
- [ ] Kontrast teksta najmanje 4,5:1, velikih naslova i ivica najmanje 3:1. Računa se nad najsvjetlijim dijelom ploče.
- [ ] Tastatura: fokus je vidljiv, Esc zatvara meni i vraća fokus.
- [ ] `prefers-reduced-motion` gasi prelaze.
- [ ] Slike prije i poslije su u PR-u.

### Ekonomija

Nalaz za sljedeći obračun stoji iznad računice: riznica + očekivani prilivi − dospjela plaćanja = stanje poslije
obračuna. Saldo priliva i plaćanja je zasebno označen. Ime države i period određuju opseg cijelog prikaza. Uz stanje
uvijek stoji tekst koji razlikuje procjenu, nedostupnu procjenu i potvrđeni zatvoreni potez. Traka raspodjele priliva
koristi boje namjenskih kasa i ima legendu sa procentima. Lijeva ploča daje stavke priliva i plaćanja, desna detalj
izabrane stavke s dostupnim odredištem. Ploče se pomjeraju unutar ekrana. Knjiga je stalna kartica Ekonomije.

Na Raspodjeli su važeće stanje i nacrt u susjednim kolonama. Sačuvaj i Prenesi postaju dostupni nakon validacije.
Izdvojena kasa objašnjava ograničenje i pokazuje stanje poslije obračuna. Knjiga ima stalni izbor vrste i perioda,
registar stavki i desnu ploču s iznosom i povezanim podacima. Iz povezanog prikaza igrač se vraća na istu stavku.

### Ministarstvo odbrane

Nosilac, status mandata i kasa Vojska ostaju u zaglavlju iznad odredišta. Pregled počinje otvorenom odlukom i
zadnjim izvještajem. Izvještaj ima izbor smjernice i odvojene ploče za potvrđenu radnju i plan sljedećeg poteza.
Prazan resor prikazuje v.d. kada su smjernice uključene. I Vojska i Vlada vode u isti prikaz uz povratak.
Spisak smjernica se pomjera zasebno od uređenja. Poređenje važećeg pravila i nacrta stoji uz granice parametara i
procjenu po važećoj smjernici. Primarna komanda ostaje u dnu ploče, a potvrda navodi konkretne izmjene.

### Vlada

Registar resora stoji uz dosije izabranog resora. Najranija otvorena odluka ima prednost, zatim skora penzija
i slobodno mjesto. Iz redova se čitaju nosilac i trenutno stanje. Radnje i uporedni izbor kandidata koriste
iste komponente i pravila kao rekonstrukcija. Smjernice, izvještaj i istorija pripadaju izabranom resoru.

### Radna mapa

Glavna karta koristi cijelo radno platno. Sloj i Prikaz su u sažetoj gornjoj traci. Legenda se otvara odvojeno
uz lijevu ivicu, a zum i dubina odabira su stalne komande. Desni inspektor ima jedan predmet i glavnu radnju.
Pri otvaranju i zatvaranju platno zadržava istu kameru i dimenzije. Iz dosijea se vraća isti vidljivi predmet.

### Vojske

Registar vojski ima stalni opseg, pretragu i panel izabranog reda s pravom pristupa. U detalju vojske
pripadnost i stanje su uz ime. Nad rasporedom i inventarom stoji putanja do izabrane jedinice.
Dijagram i detalj imaju vlastito pomjeranje. Prošireni dijagram privremeno oslobađa prostor sa strane.
U niskom prozoru raspored zadržava radnu visinu, a pomjera se unutar sadržaja kartice.

### Ratovi i bitke

U registru su aktivni ratovi, pregovori i arhiva odvojeni. Izabrani predmet ima strane, stanje i direktnu radnju.
Odluke bitke i uslovi tekuće ponude su iznad toka rundi. Završeni dokumenti se otvaraju iz arhive.
Povratak iz bitke koristi kameru mape ili prikaz vojske iz kojeg je bitka otvorena.

### Nabavka

Kupac i kasa su iznad registra. U istom redu ponude stoje dostupnost, karakteristike po jedinici (napad, odbrana,
zdravlje, borbeni poeni), jedinična cijena i rok. Kategorije su prekidači registra koji se prelamaju, bez vodoravnog
skrola, a svaka kolona se sortira klikom na zaglavlje.
Slika u redu služi prepoznavanju kategorije, a veća slika pripada izabranom detalju.
Tender, pregovor i ugovor prikazuju stanje, rok i iznos uz naziv. Radnja ostaje uz predmet kojem pripada.
Ciljna vojska je uz kupca i kasu. Nacrt zahtjeva prikazuje količinu i uslove uz sažetak za kompaniju i
orijentacioni iznos. Iz ponude se može otvoriti tender za istu kategoriju ili registar iste kompanije.

### Registri Svijeta

Pretraga i opseg stoje iznad liste. Izabrani red je označen i sažetak se prikazuje na susjednoj ploči.
Povratak u registar koristi sačuvani filter i postavlja izabrani red u vidljivo područje.
Samo dozvoljeni zapisi imaju radnju otvaranja privatnog dosijea.

### UN

Pregled UN-a drži prečice iznad odvojenih ploča za odluke i stanje organizacije. Naslovi i kartice ostaju vidljivi pri pomjeranju sadržaja.

Na ulazu su glasanja, sa predmetima koji čekaju glas ispred već predatih glasova.
Rezolucije na snazi i arhiva imaju zasebne registre. Dosije uz rezultat pokazuje uslov zaključivanja i kome je glas dostupan.
Depeša otvara odgovarajuću rezoluciju i ima povratak u isti prikaz iz kojeg je otvorena.

### Statistika

Pokazatelj, jedinica i period stoje uz grafikon i tabelu. Legenda čita vrijednosti iz označenog poteza,
a klik ili Enter na seriji naglašava je i kad se linije preklapaju. Grafikon prekida liniju na nedostupnoj
vrijednosti. Tabela razlikuje nulu, nedostupan podatak i praznu seriju.

### Hronika

Arhiva na lijevoj ploči nosi pretragu, filtere, broj rezultata i otvoreno izdanje.
Desno su komande prelaza između izdanja i novinski papir koji se pomjera nezavisno od arhive.
Novinski list ima lijevo poravnato zaglavlje i zaseban datum izdanja. Zaglavlje, naslovi i članci koriste lokalni Newsreader. Traka pokazatelja
i rubrike koriste Source Sans 3. Naslovna vijest ima najveći slog i prostor za bitne činjenice. Ostale vijesti
su ispod nje, a kratke vijesti se otvaraju u bočnoj koloni. Na užem papiru kolone se slažu jedna ispod druge.
Topli ton i blago potamnjeli rubovi daju papiru izgled starog izdanja. Mastilo zadržava kontrast u obje palete. Tastatura prelazi direktno u čitač i nazad u arhivu.

### Ulaz u igru

Početni meni koristi kartu scenarija kao glavni vizuelni kadar. Brifing nastavka prikazuje partiju i poznatu ulogu.
U Biblioteci je karta glavni kadar izabrane partije. Naslov i nastavak ostaju iznad karte i podataka.
Zastor učitavanja prikazuje stvarnu fazu bez procjene trajanja. Greška nudi ponovni pokušaj i Biblioteku.
U Mrežnoj igri adresa i komanda za kopiranje nalaze se zajedno. Čarobnjak nudi vezu do Biblioteke, a izbor
igrača i čekaonica direktnu vezu do partije.

### Obrada poteza

Pješčani sat stoji bez okolnog okvira na otvorenoj podlozi Komandnog stola. Prigušeni preleti aviona prolaze iza
sata i teksta. Brojevi prikazuju prelaz između poteza, a radne faze prate potvrđeno stanje servera.
Pijesak, okret i preleti miruju uz smanjeno kretanje.
U čekaonici lijevo stoji stanje prisustva, desno adresa i način dolaska
drugog igrača. Spremnost za potez pokazuje se u samoj partiji.

### Pauza i tutorijal

Pauza drži Nastavi iznad ostalih radnji, a izlaz iz partije ispod odvojene linije.
Podrška prikazuje stranicu s koje je otvorena i čuva nacrt dok je meni otvoren.
Tutorijal ističe kontrolu koja postoji na trenutnom ekranu. Kad kontrola nije dostupna, ostavlja korak s objašnjenjem
i komandama za nastavak obilaska.

## Kako ekran prelazi na Komandni sto

1. Dodaj modul u `UI_MODULES` ([uiModules.js](../../frontend/src/utils/uiModules.js)).
2. Na ekranu pozovi `useUiModule(ključ)`, sadržaj stavi u `StyleScope`, a okvir uključi sa `usePublishDeskShell`.
3. Iskoristi postojeće učitavanje podataka i radnje. Mijenja se prikaz, ne pravila.
4. Napiši test koji poredi stari i novi prikaz. Na `/dev/ui` ekran možeš vratiti na stari prikaz i uporediti ih.

### Dosije vojske (REQ-SW-1302)

Pregled staje na ekran bez skrola stranice. Zajednička traka pokazatelja je iznad dvije kolone. Lijevo su tabela
„Naoružanje i manjak“ (ima, fali, iz Rezerve, naručeno, stvarno fali) i tabela svih jedinica, desno potrebna
pažnja, spremnost, troškovi i nabavke. Red tabele otvara inventar kategorije ili jedinice. U Naoružanju stablo jedinica zadržava izbor, traka kategorija pokazuje količinu,
manjak, naručeno i stvarni manjak, a pretraga i preklopnik tehničkih podataka ostaju uz tabelu. Formacija i ljudstvo se otvaraju
iz zaglavlja izabranog čvora.
