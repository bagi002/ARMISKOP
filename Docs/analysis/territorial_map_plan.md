# Mapa svijeta — mehanika (za review)

Status: prijedlog. Opisuje samo pravila i logiku.

---

## 1. Principi

1. **Mapa je vizualizacija teritorija.** Nijedna postojeća mehanika se ne
   mijenja: prihod, UN, rangiranja, bitke, gubici, front i mirovni sporazumi
   rade isto kao sada.
2. **Mapa prikazuje km² koje igra već vodi.** Teritorija države ostaje broj
   km², a mapa pokazuje gdje se ta teritorija nalazi.
3. **Mapa je uvijek potpuno popunjena.** Nema neutralne ni ničije zemlje.
   Svaki dio kopna pripada nekoj državi.
4. **Sve je na jednom kontinentu.**
5. **UI/UX mape mora biti prioritet**: jasan, pregledan i prijatan za rad.

---

## 2. Kako je mapa građena

- Kopno se sastoji od **sitnih heksagonalnih ćelija fiksne veličine**:
  **100 km² po ćeliji**, isto u svakoj simulaciji.
- Ćelije se ne vide pojedinačno. Vide se samo zaobljene, prirodne granice
  država.
- Svaka ćelija pripada tačno jednoj državi. Država zauzima onoliko ćelija
  koliko ima km² (npr. 120.000 km² = 1.200 ćelija).
- **Veličina kontinenta = zbir teritorija svih država.** Nema predefinisanih
  veličina mape.
- Teritorija se u igri samo prenosi između država, nikad ne nastaje niti
  nestaje. Zato kontinent ostaje iste veličine tokom cijele simulacije.
- Brojevi km² u igri ostaju tačni kao i do sada. Mapa ih prikazuje
  zaokružene na cijele ćelije, pa se promjena manja od 50 km² ne vidi na mapi
  dok se ne sabere sa drugim promjenama.
- Oko kontinenta je more, samo kao okvir.

> Zašto fiksna ćelija: mapa izgleda isto detaljno u svakoj simulaciji, a
> 100 km² je dovoljno sitno za prirodne granice i vidljive promjene fronta. I
> velike simulacije ostaju pregledne: 3 miliona km² znači 30.000 ćelija.

---

## 3. Kreiranje simulacije: korak „Raspored država na mapi“

Kreiranje dobija novi korak **nakon unosa država** (imena, budžeti,
teritorije, konfederacije). U njemu korisnik uređuje gdje se koja država
nalazi.

### 3.1 Početno stanje

- Generiše se kontinent tačne veličine sa automatskim predlogom rasporeda.
- Države su kompaktne, povezane zemlje tačne veličine, a članice
  konfederacije su jedna uz drugu.
- **„Novi oblik kontinenta“** generiše drugačiji obris i zadržava raspored
  država što je više moguće.

### 3.2 Uređivanje rasporeda

- **Prevlačenje države**: svaka država ima oznaku (ime i boja) koja se hvata
  mišem i prevlači na drugo mjesto. Granice se preračunavaju odmah dok se
  vuče, a veličina države ostaje tačna.
- **Zamjena mjesta**: prevlačenje jedne države na drugu zamjenjuje im
  položaje.
- **Susjedi**: u bočnom panelu uz svaku državu mogu se označiti države sa
  kojima mora graničiti. Raspored to poštuje. Ako nešto nije moguće, jasno se
  prikaže šta nije ispunjeno i zašto.
- **Zaključavanje**: država koja je već dobro postavljena može se zaključati
  da se ne pomjera dok se uređuju ostale.
- **Poništi / ponovi** svaku promjenu, i **„Automatski raspored“** za
  vraćanje na predlog.

### 3.3 Pregled i jasnoća

- Bočni panel sadrži listu država sa bojom, km², oznakom konfederacije,
  statusom zaključavanja i traženim susjedima. Klik na državu u listi ističe
  je na mapi i obrnuto.
- Prelazak mišem preko države prikazuje ime i km².
- Zum, pomjeranje i „prikaži sve“.
- Veliki potvrdni korak prikazuje konačnu mapu prije kreiranja simulacije.
- Mapa je velika i dominantna na ekranu, a kontrole su diskretne, u tamnoj
  vojnoj temi aplikacije.

### 3.4 Boje

- Svaka država automatski dobija boju koja se jasno razlikuje od susjeda i
  uklapa se u tamnu temu.
- Boja se može promijeniti u ovom koraku (paleta) i kasnije u izmjeni države.
- Članice konfederacije dobijaju nijanse boje konfederacije.

---

## 4. Bitke i mapa

Mehanika bitke ostaje ista. Mijenja se samo sljedeće:

### 4.1 Izbor dijela granice

- Pri kreiranju bitke korisnik na mapi bira **dio granice** između dvije
  države na kojem se bitka vodi.
- Nakon unosa cilja i zaleđa u km², mapa **označi područje koje se napada**
  (zemlja odbrane iza izabranog dijela granice) i područje zaleđa napadača.
- Korisnik može **korigovati označeno područje**: pomjeriti ga duž granice,
  suziti ga ili proširiti. Km² cilja i zaleđa se pri tome ne mijenjaju.
- Bitku je moguće kreirati samo između država koje imaju zajedničku granicu
  na mapi.

### 4.2 Prikaz tokom rata

- Promjene teritorije nastale u ratu vide se na mapi **šrafirano**: zemlja
  je u boji države koja je drži, sa šrafurom boje države kojoj je pripadala.
  Tako je jasno da granica nije zvanično priznata i da je rat u toku.
- Šrafirano se prikazuje:
  - trenutni napredak aktivne bitke;
  - km² koje su bitke tog rata već prenijele pri završetku.
- Kada rat završi, šrafura nestaje i mapa prikazuje konačne granice,
  uključujući korekcije iz mirovnog sporazuma.
- Bitke se na mapi ne prikazuju ni na jedan drugi način.

### 4.3 Gdje se teritorija pomjera

- Kada napadač dobije km², oni se uzimaju iz **označenog područja napada**,
  od granice prema unutrašnjosti.
- Kada odbrana dobije km², oni se uzimaju iz **područja zaleđa napadača**,
  od granice prema unutrašnjosti.
- Iznosi km² se računaju kao i sada. Mapa samo određuje gdje se promjena
  crta.

---

## 5. Mirovni sporazum i mapa

- Prenos teritorije iz sporazuma radi kao i sada, sa istim km².
- Na mapi se prenos crta duž zajedničke granice dvije države. Korisnik može
  izabrati dio granice; ako ne izabere, koristi se cijela granica.
- Vraćanje teritorija na stanje prije rata na mapi vraća baš onu zemlju koja
  je u ratu promijenila državu.

---

## 6. Države i konfederacije

- **Pretvaranje države u konfederaciju**: korisnik unosi km² članica kao i
  sada, a zatim na mapi raspoređuje članice unutar teritorije države, istim
  alatom kao na kreiranju (predlog, prevlačenje, zaključavanje).
- **Konfederacija** na mapi zauzima zemlju svojih članica. Prekidač
  „države / konfederacije“ prikazuje članice u boji konfederacije.
- **Izlazak iz konfederacije**: članica zadržava svoju zemlju.
- **Nova država** tokom simulacije ima 0 km² i nije na mapi dok ne dobije
  teritoriju. Kad je dobije (npr. mirovnim sporazumom), korisnik bira dio
  granice države od koje je dobija.
- **UN** nema teritoriju na mapi.

---

## 7. Kartica „Mapa“

- Politička mapa sa bojama i imenima država.
- Šrafirane ratne promjene (poglavlje 4.2).
- Prekidač „države / konfederacije“.
- Legenda sa državama, bojom i km². Prelazak mišem ističe državu na mapi.
- Zum, pomjeranje i „prikaži sve“.

---

## 8. Postojeće simulacije

- Rade kao i do sada.
- U kartici Mapa postoji **„Napravi mapu“**, sa istim korakom rasporeda kao
  na kreiranju. Veličina kontinenta je zbir trenutnih teritorija država.
  Prije toga se pravi rezervna kopija baze.
- Za aktivne bitke korisnik bira dio granice. Već ostvaren napredak i već
  prenesene km² iz rata odmah se prikazuju šrafirano.

---

## 9. Primjer

1. Države A (120.000 km²), B (80.000 km²) i C (96.000 km²): kontinent ima
   296.000 km², tj. 2.960 ćelija.
2. U koraku rasporeda korisnik prevuče A na zapad, B u centar i C na istok,
   označi da A i B moraju graničiti i zaključa C.
3. A napada B. Na mapi bira istočni dio granice A–B, cilj 30.000 km², i malo
   pomjeri označeno područje ka jugu.
4. Front napreduje 9.000 km². Na mapi je taj dio B u boji A sa šrafurom B.
5. Bitka se završava. Teritorije se mijenjaju kao i sada (A 129.000, B
   71.000), a na mapi ostaju šrafirane dok rat traje.
6. Mirovni sporazum vraća 3.000 km² državi B. Šrafura nestaje i granica se
   iscrtava konačno: A 126.000, B 74.000.
