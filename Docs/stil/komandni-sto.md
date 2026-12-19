# Komandni sto: pravila izgleda igre

Vlasnik je ovaj stil usvojio 19.12.2026. (#624). Svaki novi ili preuređeni ekran Samostalne i Mrežne igre radi se po ovom dokumentu. Zahtjevi su REQ-002 i REQ-SW-1283, a plan prelaska je #623.

**Živi primjer:** otvori [probne ekrane](../../reports/vizuelni-pravac/index.html) u pregledaču. Boje i slova su u [komanda.css](../../reports/vizuelni-pravac/stil/komanda.css), slojevi i sjenke u [dubina.css](../../reports/vizuelni-pravac/stil/dubina.css), simboli u [simboli.js](../../reports/vizuelni-pravac/skripte/simboli.js). Kad #625 prenese stil u `frontend/`, izvor vrijednosti postaje igra i ovdje treba promijeniti ove putanje.

Ekrani koji još nisu prešli zadržavaju varijante Atlas i Štab iz REQ-SW-951. Na jednom ekranu se stari i novi stil ne miješaju.

## Osnovna pravila

1. **Ekran staje na 1366 × 768.** Stranica nema svoj skrol. Pomjera se samo lista kojoj podaci ne staju, a zaglavlje i glavna radnja ostaju vidljivi.
2. **Prvo predmet koji traži odluku.** Rok, posljedica i glavna radnja su u prvom prikazu. Završeni poslovi idu u arhivu.
3. **Svaki ekran ima raspored prema svom poslu.** Ne slažu se iste kartice jedna ispod druge.
4. **Dubina ima značenje.** Udubljeno se čita, ploča drži cjelinu, izdignuto se pritiska ili je izabrano.
5. **Izgled nije vezan za jednu mapu ili scenario.** Postojeće mape se ne preuređuju.
6. **Isto za Samostalnu i Mrežnu igru.** Razlikuju se samo stanje igrača i dugme „Završi potez“ odnosno „Spreman za potez“.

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

- Narandžasta ima jednu glavnu radnju po ploči. Nije ukras.
- `--los` ne stoji na `--uzdignuto` (kontrast je 3,53:1). U izabranom redu iznos u minusu dobija podlogu `--udubljeno`.
- Boja države dolazi iz scenarija. Pojavljuje se kao kvadratić uz ime i u zaglavlju dosijea, gdje je pomiješana sa `--udubljeno` najviše 40%.
- Boja nikad nije jedini znak. Uz nju stoji riječ, znak ili broj.

## Slojevi

Svjetlo pada odozgo. Zato svaka izdignuta površina ima svijetlu gornju ivicu od 1 px (`--sjaj-ivice`).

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

- **Gornja traka (64 px):** partija, ulazi Središte, Mapa, Država, Vojska i Svijet, stanje kasa sa promjenom po potezu, Depeše, Pauza i kraj poteza. Druga traka (46 px) nosi odredišta izabranog ulaza.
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
| Središte | mapa preko cijelog ekrana, desno ploča od 428 px sa odlukama po roku, dolje vijesti od prošlog poteza |
| Odnosi | registar svih država lijevo, dosije izabrane desno |
| Ekonomija | nalaz u naslovu, traka podjele priliva, obračun po kasama; desno uzrok i sljedeći korak |
| Odbrana | nosilac i kasa gore, smjernice lijevo, pravila „Važi sada / Nacrt“ desno |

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

- [ ] 1366 × 768: nema skrola stranice, glavna radnja je vidljiva, i sa dugim imenima.
- [ ] 1920 × 1080 i uvećanje 125%: nema vodoravnog pomjeranja.
- [ ] Popunjeno, prazno, učitavanje, greška i samo čitanje.
- [ ] Samostalna i Mrežna igra.
- [ ] Kontrast teksta najmanje 4,5:1, velikih naslova i ivica najmanje 3:1. Računa se nad najsvjetlijim dijelom ploče.
- [ ] Tastatura: fokus je vidljiv, Esc zatvara meni i vraća fokus.
- [ ] `prefers-reduced-motion` gasi prelaze.
- [ ] Slike prije i poslije su u PR-u.

## Još nije riješeno

- Roza tema ostaje u igri, ali njene vrijednosti za ovaj stil još nisu određene (#625).
- Na uvećanju 150% stranica se pomjera vodoravno 179 px (#625).
