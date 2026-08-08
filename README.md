# ARMISKOP

ARMISKOP je web aplikacija za simulaciju virtuelnog vojno-politickog sveta.
U ovoj fazi implementiran je osnovni kostur sistema sa:
- React frontend aplikacijom
- Node.js + Express backend API-jem
- SQLite skladistenjem podataka za simulacije

## Trenutno implementirano
- Pocetna stranica sa naslovom, opisom i akcijama
- Aktivno dugme za pregled postojecih simulacija
- Stranica za kreiranje simulacije
  - naziv simulacije
  - pocetna godina
  - automatsko dodavanje narednog polja za drzavu cim je prethodna drzava popunjena
  - unos obicne drzave sa budzetom u EUR i teritorijom u km^2 (1 km^2 = 1 jedinica)
  - unos konfederacije vec pri kreiranju simulacije, sa novokreiranim clanicama, njihovim budzetima, teritorijama i procentom budzeta ka konfederaciji
- Automatsko preusmeravanje posle kreiranja na pocetnu stranicu nove simulacije
- Stranica pregleda sacuvanih simulacija sa otvaranjem i brisanjem konkretne simulacije uz potvrdu
- Pocetna stranica simulacije sa:
  - nazivom simulacije
  - trenutnim mesecom i godinom u igri
  - brojem drzava
  - brojem vojski
  - tri top tabele (budzet, teritorija, poeni) prikazane jednu pored druge
  - levim side menijem koji je kontekstualan:
    - van simulacije: globalna navigacija
    - u simulaciji: meni modula + akcija "Napusti simulaciju"
  - jednolinijskim prikazom teksta stavki menija (bez prelamanja)
  - vizuelno istaknute stavke modula koje su jos uvek "Uskoro"
  - vecim i vizuelno istaknutim dugmetom "Sledeci potez" desno uz naziv simulacije
  - prikazom teritorije kao km² (superscript)
  - poenima drzava izracunatim kao zbir poena svih njihovih vojski
  - klikom na "Sledeci potez" koji:
    - uvecava budzet svake drzave za 2 * broj teritorija
    - primenjuje doprinos clanica ka konfederaciji prema procentu (na budzet dobijen u tom potezu)
    - naplacuje po jednu aktivnu kreditnu ratu (duznik -> poverilac) za svaki otvoren kredit
    - naplacuje UN procenat budzeta clanicama prema usvojenim UN rezolucijama i uvecava UN trezor
    - naplacuje po jednu aktivnu MMF ratu clanicama koje imaju otvoren MMF kredit i vraca sredstva u UN trezor
    - degradira kupljeno naoruzanje u vojskama po potezu (ATK/DEF/HELTH):
      - starost do 10 godina: -5%
      - starost preko 10 do 20 godina: -10%
      - starost preko 20 godina: -25%
    - degradira naoruzanje na marketu po potezu:
      - starost do 10 godina: -2.5% (performanse + cena)
      - starost preko 10 do 20 godina: -5% (performanse + cena)
      - starost preko 20 godina: -10% (performanse + cena)
    - kada je AI market bot ukljucen, dodaje nova izdanja, balansira broj
      aktivnih stavki po kategoriji i povlaci samo neprodavane i nekonkurentne stavke
    - pomera datum simulacije za 3 meseca unapred
- Racunanje poena (REQ-018):
  - poeni jedinice naoruzanja: `(ATK + DEF + HELTH) / 3`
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
  - kolonama za kategorije naoruzanja (oklopna vozila, artiljerija, tenkovi, PVO, helikopteri, avioni)
  - vizuelnim tagovima konfederacija i drzava clanica konfederacije
  - kod konfederacije, tag prikazuje tekst "Konfederacija"
  - kod clanica, tag prikazuje naziv konfederacije kojoj drzava pripada
  - svaka konfederacija ima svoju boju taga, a istu boju koriste i tagovi svih njenih clanica
  - istim stilom bojenja redova za obicne drzave, konfederacije i clanice
  - modalom za transfer budzeta izmedju drzava (bespovratno ili kredit)
  - kreditnim transferima sa kamatom i brojem rata koji se automatski vracaju kroz naredne poteze
  - panelom za pregled aktivnih i zatvorenih transfera/kredita
  - klikom na red za uredjivanje podataka drzave kroz modal
  - uredjivanjem naziva svake drzave
  - opcijom "Obrisi drzavu" u edit modalu
  - brisanjem dozvoljenim samo ako drzava nema vojske i nema teritorije
  - za konfederacije: dodavanje/uklanjanje clanica i procenat budzeta po potezu za svaku clanicu
  - pretvaranjem postojece obicne drzave u konfederaciju kroz podelu njene teritorije na novokreirane clanice
  - pravilom da jedna drzava ne moze biti clanica dve konfederacije
- Stranica "Vojske" (`/simulations/:simulationId/armies`) sa:
  - tabelarnim prikazom svih vojski u simulaciji
  - kolonama: naziv vojske, drzava, poeni i broj naoruzanja po kategorijama
  - kolonom poena sa prikazom zaokruzenim na ceo broj
  - sortiranjem po svim kolonama (podrazumevano po poenima opadajuce)
  - dugmetom "Kreiraj vojsku" koje otvara modal
  - modalnim unosom nove vojske (naziv + izbor drzave kojoj vojska pripada)
  - klikom na red vojske za prelazak na stranicu konkretne vojske
- Stranica konkretne vojske (`/simulations/:simulationId/armies/:armyId`) - REQ-013:
  - refaktorisan komandni centar: kompaktna komandna traka, org-chart cele vojske i naoruzanje izabranog cvora ispod dijagrama (sve preko cele sirine)
  - komandna traka prikazuje naziv vojske, drzavu vlasnika i metrike (poeni, ukupno naoruzanja, holding grupe, jedinice, default grupa) uz akcije vojske
  - org-chart dijagram prikazuje celu organizaciju: koren "cela vojska" i kartice grupa/jedinica povezane linijama hijerarhije
  - kartica cvora prikazuje naziv, tip, ukupnu i direktnu kolicinu naoruzanja i poene, a kolicine po 6 kategorija se prikazuju na hover kartice
  - dijagram je u povrsini fiksne visine i pomera se prevlacenjem misa (drzi levi klik i vuci levo/desno/gore/dole)
  - svaka kartica sazima ili siri svoje podredjene cvorove, uz akcije "Rasiri sve" i "Skupi sve"
  - pretraga strukture oznacava pogodjene cvorove i automatski siri njihove nadredjene cvorove
  - kreiranje novih grupa/jedinica, izmena naziva i promjena holding grupe kojoj pripadaju
  - brisanje grupe/jedinice uz pravila validacije (holding bez podgrupa, jedinica bez naoruzanja); dugme je onemoguceno uz objasnjenje razloga
  - panel naoruzanja izabranog cvora prikazuje breadcrumb putanju, statistiku cvora (ukupno, direktno, poeni, broj direktnih podcvorova) i akcije nad cvorom
  - naoruzanje je grupisano po kategorijama koje se mogu sazeti, sa zbirnom kolicinom, poenima i brojem tipova po kategoriji
  - tabela tipova naoruzanja ima sortiranje po kolonama, sticky zaglavlje, desno poravnate brojeve, indikator udela kolicine i brze filtere po kategoriji
  - u jednom trenutku je prikazano naoruzanje samo jednog cvora (izbor cvora u dijagramu)
  - red naoruzanja prikazuje kolicinu, ATK/DEF/HELTH, poene po jedinici i ukupne poene po tipu u posmatranom cvoru (poeni su zaokruzeni na ceo broj)
  - u svakom redu prikazuje se i godina kupovine (ako nije dostupna: "N/A") i nivo modernizacije (MOD 0-3)
  - za holding i korenski cvor, isti tip naoruzanja iz vise jedinica prikazuje se kao jedan objedinjeni red sa zbirnom kolicinom
  - i u cvoru tipa jedinica stackovi sa identicnim nazivom, karakteristikama, godinom kupovine i nivoom modernizacije prikazuju se kao jedan objedinjeni red
  - akcije Prebaci/Modernizuj/Povuci su dostupne i na tim objedinjenim redovima (primenjuju se na sve izvorne stackove)
  - svaki cvor ima akciju za promenu tipa: jedinica se moze pretvoriti u holding grupu, a holding grupa u jedinicu
  - pri pretvaranju jedinice u holding grupu otvara se modal u kome se definisu nove jedinice ispod tog cvora i rasporedjuje celokupno naoruzanje izvorne jedinice u njih (uz akciju "Ravnomerno rasporedi" i prikaz nerasporedjene kolicine)
  - pri pretvaranju holding grupe u jedinicu, celo naoruzanje iz podstabla se upija u tu jedinicu, a svi podcvorovi se brisu (modal prikazuje posledice pre potvrde)
  - kupovina naoruzanja iskljucivo sa vojnog marketa (bez rucnog unosa)
  - kupovina se podrazumevano cilja na trenutno izabrani cvor ("Kupi u: {cvor}"), a na nivou cele vojske na default grupu "Rezerva"
  - budzet za kupovinu naoruzanja je budzet drzave kojoj vojska pripada
  - pri kupovini backend automatski skida cenu kupovine sa budzeta te drzave
  - modal kupovine prikazuje raspoloziv budzet drzave, ukupnu cenu i preostali novac
  - ako je cilj kupovine holding grupa, podrazumevana raspodela je ravnomerna, ali se kolicina moze rucno podesavati po svakoj jedinici
  - godina kupovine se postavlja automatski na backend-u
  - prebacivanje naoruzanja izmedju grupa iste vojske (za holding cilj podrazumevano ide ravnomerna raspodela uz mogucnost rucne korekcije po jedinicama)
  - klik na akciju "Prebaci" u redu konkretnog naoruzanja otvara modal za prebacivanje u drugu grupu iste vojske
  - klik na akciju "Modernizuj" u redu konkretnog naoruzanja otvara modal za modernizaciju stack-a
  - u modalu modernizacije korisnik bira naziv modernizovanog naoruzanja iz padajuce liste vec koriscenih modernizacija istog naoruzanja (npr. T-44 -> T-44 M) ili bira opciju "Novi naziv (rucni unos)"
  - polje naziva je default popunjeno poslednje koriscenom modernizacijom za taj naziv i nivo, a ako je nema onda starim nazivom; naziv se uvek moze rucno izmeniti
  - predlozi se pamte po simulaciji nakon svake modernizacije, a dodatno se izvode iz vec postojecih stackova (isto market naoruzanje na nivou modernizacije +1), pa rade i za modernizacije uradjene ranije
  - modernizacija je moguca do 3 nivoa po stack-u, svaki nivo daje +20% ATK/DEF/HELTH
  - modernizacija naplacuje 30% originalne cene stack-a po jedinici i skida se sa budzeta drzave vlasnika vojske
  - podrzana je delimicna modernizacija kolicine iz stack-a (stack se po potrebi razdvaja)
  - modernizovana kolicina se uvek spaja sa postojecim stackom identicnih karakteristika u istoj grupi, pa se ne stvaraju dupli redovi istog naoruzanja
  - u komandnoj traci postoji rezervisan slot "Prebaci u drugu vojsku (Uskoro)" kao podloga za REQ-014
  - povlacenje naoruzanja iz upotrebe (delimicno ili potpuno)
  - automatsko kreiranje default grupe "Rezerva" tipa jedinica pri kreiranju svake vojske
  - backend model stackova podrzava REQ-014, REQ-017 i REQ-018
- Stranica "Vojni market" (`/simulations/:simulationId/market`) sa:
  - per-simulation AI market bot panelom za ukljucivanje/iskljucivanje i pregled
    poslednjeg izvrsavanja, broja dodatih/povucenih stavki i broja modela
    naucenih iz rucnih korisnickih unosa
  - AI botom koji je podrazumevano iskljucen i, kada je ukljucen, radi pri
    svakom sledecem potezu
  - retkim povlacenjem zasnovanim na trzisnom ucinku: bot nikada ne povlaci rucno
    dodate stavke, a bot stavka je zasticena ako je prodata bar jednom ili ako je
    konkurentna (odnos poena i cene najmanje 95% najboljeg u kategoriji)
  - automatskim povlacenjem zbog starosti samo za bot stavke strogo starije od
    30 in-game godina koje nikada nisu prodate i vise nisu konkurentne; po
    kategoriji se u jednom potezu povlaci najvise jedna takva, najslabije ocenjena stavka
  - minimumom od 3 aktivne stavke cim kategorija ima najmanje 3 vremenski
    dostupne porodice (pre toga se koriste samo raspolozive porodice), ciljem od
    6, mekom granicom od 8 i tvrdom granicom od 10; ako su sve stavke zasticene,
    katalog raste najvise do 10 i novo izdanje se odgada
  - redovnim izdanjem u svakom potezu (na svaka 3 in-game meseca), sa do 2 nova
    izdanja u jednom izvrsavanju dok postoji kategorija ispod ciljanog broja stavki
  - naslednikom iste porodice najranije nakon 24 in-game meseca i naprednijim
    parametrima; prethodna aktivna verzija moze biti zamenjena samo ako nije zasticena
  - trajnim ucenjem iz svakog rucno dodatog naoruzanja u okviru konkretne
    simulacije; ponovljeni naziv osvezava nauceni model, a bot nakon najmanje
    24 in-game meseca moze objaviti njegovog verzionisanog i unapredjenog
    naslednika uz zadrzan odnos cena/poen
  - modularnim katalogom od 94 realno inspirisane porodice i 380
    verzija za svih sest kategorija (F-16, MiG, Fantom, Abrams, Leopard,
    Patriot, Apac i druge), sa srpskim transkripcijama i prevodima prikaznih
    naziva gde god postoji prirodan oblik (npr. BM-13 Kacusa)
  - izborom samo porodica dostupnih u trenutnoj in-game godini, bez fallback-a
    na buduce modele; prvo pojavljivanje porodice uvek koristi verziju indeksa 0,
    a kao sledeca se razmatra iskljucivo naredna vremenski dostupna verzija
  - prioritetom najmanje zastupljenih kategorija
  - trajnim source/family/version metapodacima bez dodatne oznake uz prikazni naziv
  - katalogom naoruzanja u tabelarnom prikazu
  - pretragom po nazivu i kategoriji
  - dodatnim filterom po kategoriji
  - sortiranjem po svim kolonama (naziv, kategorija, ATK, DEF, HELTH, CENA, broj prodatih primeraka i datum postavljanja)
  - dugmetom "Kreiraj naoruzanje" koje otvara iskacuci prozor
  - refaktorisanim modalom sa sekcijama forme i klizacima za ATK/DEF/HELTH/CENA
  - automatskim izracunavanjem cene u realnom vremenu iz poena `(ATK + DEF + HELTH) / 3`
  - mogucnoscu rucne korekcije cene preko auto-izracunate vrednosti
  - modalnim unosom novog naoruzanja (naziv, kategorija, ATK, DEF, HELTH, CENA)
  - backend validacijom opsega parametara po kategoriji iz REQ-016 i validacijom odnosa `CENA/poeni`
  - cuvanjem i prikazom datuma postavljanja i broja prodatih primeraka svake stavke na market (broj prodatih primeraka se vodi automatski kroz kupovinu)
  - kalibrisanim skalama po kategorijama (REQ-SW-030) tako da je cena po poenu ujednacena kroz sve kategorije (cilj ~95 EUR/poen, dozvoljeno 85-105 EUR/poen)

Kalibrisane skale kategorija naoruzanja:

| Kategorija | ATK | DEF | HELTH | CENA (EUR) |
| --- | --- | --- | --- | --- |
| Oklopna vozila | 10-40 | 12-50 | 16-62 | 1200-4800 |
| Artiljerija | 25-95 | 7-30 | 25-80 | 1800-6500 |
| Tenkovi | 35-110 | 45-120 | 62-180 | 4500-13000 |
| PVO | 20-85 | 35-115 | 34-84 | 2800-9000 |
| Helikopteri | 40-125 | 20-72 | 50-150 | 3500-11000 |
| Avioni | 65-210 | 30-98 | 126-261 | 7000-18000 |
- Stranica "UN" (`/simulations/:simulationId/un`) sa:
  - potpuno refaktorisanim "UN Situation Room" izgledom sa jasnim operativnim tokom
  - header metrikama (clanice, prag vecine, aktivni zahtevi, aktivne rezolucije i trezor)
  - levim "Assembly Hall" panelom (kompaktni floor delegacija + roster + metrike clanstva)
  - desnim "Operations Board" panelom sa tabovima:
    - Clanstvo
    - Rezolucije
    - Operacije
  - jasnim oznakama tipa clanice (drzava ili konfederacija) u skupstini, listama i izborima
  - podnosenjem zahteva za prijem u UN za drzave i konfederacije
  - pravilom da se prijem automatski odobrava dok UN ima najvise 2 clanice
  - glasanjem clanica o prijemu novih kandidata kada UN ima vise od 2 clanice (50% + 1 glas)
  - progress prikazom toka glasanja za svaki aktivni zahtev i rezoluciju
  - kreiranjem UN rezolucija sa automatskim brojem rezolucije (od 1000, +1 po novoj rezoluciji)
  - fokusiranim unosom rezolucije sa pravilima, uslovima i preview sekcijom pre slanja
  - glasanjem o rezolucijama (pending/adopted/rejected) sa pravilom 50% + 1 glas
  - rezolucijama koje podrzavaju:
    - osnovna ogranicenja (uvek aktivna): zabrana kupovine na marketu, zabrane kategorija, procenat budzeta ka UN
    - opcioni uslov (poeni vojske, kolicina po kategoriji, teritorija)
    - dodatna ogranicenja koja se aktiviraju kada je uslov ispunjen
  - sprovedbom usvojenih rezolucija pri kupovini naoruzanja (blokada kupovine globalno ili po kategoriji)
  - UN trezorom, rucnim transferima clanica ka UN i istorijom transfera
  - MMF mehanizmom u okviru UN operacija:
    - odobravanje kredita samo clanici u krizi (budzet <= 0 ili aktivna zaduzenja)
    - obavezna usvojena ciljana rezolucija za odobrenje MMF kredita
    - isplata glavnice direktno iz UN trezora
    - automatska otplata rata po potezu nazad ka UN trezoru
  - kreiranjem UN vojski, prikazom aktivnih UN vojski i brzim linkom ka detalju svake vojske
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

## Struktura repozitorijuma
- `frontend/` - React SPA (Vite)
- `backend/` - Express API + SQLite sloj
- `Docs/requirements/` - high-level i softverski requirements
- `Docs/architecture/` - block, runtime i class dijagrami (PUML)
- `Automation/` - alati za dokumentaciju (AI ne menja)

## Setup
1. Pokreni setup skriptu iz root foldera:
   `./setup.sh`
2. Skripta instalira dependencies za `frontend/` i `backend/`.

## Pokretanje
1. Pokreni aplikaciju iz root foldera:
   `./start.sh`
2. `start.sh` startuje backend na `http://localhost:3001` i frontend na `http://localhost:5173`.

## Direktno pokretanje po komponenti
- Backend:
  - `cd backend`
  - `npm run dev`
- Frontend:
  - `cd frontend`
  - `npm run dev`

## Ciljane backend provere
- Pravila AI market bota: `cd backend && npm test`

## API (inicijalni)
- `GET /api/health` - provera statusa backend-a
- `GET /api/simulations` - lista simulacija
- `GET /api/simulations/:simulationId` - detalji simulacije (drzave, vojske i market)
- `POST /api/simulations/:simulationId/next-turn` - izvrsavanje sledeceg poteza (budzet, degradacija i datum)
- `POST /api/simulations` - kreiranje simulacije
- `DELETE /api/simulations/:simulationId` - brisanje simulacije i povezanih podataka
- `POST /api/simulations/:simulationId/states` - dodavanje nove drzave (obicna ili konfederacija)
- `PATCH /api/simulations/:simulationId/states/:stateId` - izmena postojece drzave ili konverzija obicne drzave u konfederaciju
- `DELETE /api/simulations/:simulationId/states/:stateId` - brisanje drzave (samo bez vojski i bez teritorije)
- `POST /api/simulations/:simulationId/state-budget-transfers` - transfer budzeta izmedju drzava (grant ili kredit)
- `POST /api/simulations/:simulationId/armies` - dodavanje nove vojske
- `GET /api/simulations/:simulationId/armies/:armyId` - detalji konkretne vojske, grupa i stackova
- `POST /api/simulations/:simulationId/armies/:armyId/groups` - kreiranje grupe/jedinice u vojsci
- `PATCH /api/simulations/:simulationId/armies/:armyId/groups/:groupId` - izmena grupe (naziv + parent holding grupa)
- `DELETE /api/simulations/:simulationId/armies/:armyId/groups/:groupId` - brisanje grupe/jedinice uz pravila validacije
- `POST /api/simulations/:simulationId/armies/:armyId/groups/:groupId/convert` - promena tipa cvora (jedinica <-> holding grupa) uz raspodelu ili upijanje naoruzanja
- `POST /api/simulations/:simulationId/armies/:armyId/weapon-stacks` - kupovina naoruzanja sa marketa u vojsku (uz skidanje novca sa budzeta drzave vojske)
- `POST /api/simulations/:simulationId/armies/:armyId/weapon-stacks/:stackId/transfer` - prebacivanje stacka u drugu grupu
- `POST /api/simulations/:simulationId/armies/:armyId/weapon-stacks/:stackId/modernize` - modernizacija stacka (+20% performanse, novo ime, max nivo 3, cena 30% originalne cene po jedinici)
- `POST /api/simulations/:simulationId/armies/:armyId/weapon-stacks/:stackId/retire` - povlacenje stacka iz upotrebe
- `GET /api/simulations/:simulationId/weapon-modernization-presets` - zapamcene i izvedene veze "izvorno naoruzanje -> modernizovano naoruzanje" za simulaciju (opcioni filteri `sourceName` i `modernizationLevel`)
- `POST /api/simulations/:simulationId/market-weapons` - dodavanje novog naoruzanja na vojni market simulacije
- `PATCH /api/simulations/:simulationId/market-weapons/:marketWeaponId/withdraw` - rucno povlacenje stavke sa marketa
- `PATCH /api/simulations/:simulationId/market-bot` - ukljucivanje ili iskljucivanje AI market bota za simulaciju
- `POST /api/simulations/:simulationId/un/membership-requests` - zahtev drzave ili konfederacije za prijem u UN
- `POST /api/simulations/:simulationId/un/membership-requests/:requestId/votes` - glas clanice o prijemu kandidata
- `POST /api/simulations/:simulationId/un/resolutions` - kreiranje nove UN rezolucije
- `POST /api/simulations/:simulationId/un/resolutions/:resolutionId/votes` - glas clanice o UN rezoluciji
- `POST /api/simulations/:simulationId/un/transfers` - transfer budzeta clanice ka UN trezoru
- `POST /api/simulations/:simulationId/un/armies` - kreiranje UN vojske
- `POST /api/simulations/:simulationId/un/imf-loans` - odobravanje MMF kredita iz UN trezora (uz usvojenu ciljanu rezoluciju)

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

Primer payload-a za `POST /api/simulations/:simulationId/armies/:armyId/weapon-stacks` (kupovina sa marketa):

```json
{
  "groupId": 12,
  "marketWeaponId": 31,
  "quantity": 8,
  "holdingDistribution": [
    { "groupId": 21, "quantity": 3 },
    { "groupId": 22, "quantity": 5 }
  ]
}
```

Napomena: `purchaseYear` i izvor kupovine se ne unose rucno, vec se postavljaju automatski.
Napomena: kupovina ce biti odbijena ako drzava nema dovoljno budzeta.
Napomena: `holdingDistribution` je opciono i koristi se samo kada je ciljna grupa tipa `holding`; bez njega backend koristi podrazumevanu ravnomernu raspodelu.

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

Primer payload-a za `POST /api/simulations/:simulationId/armies/:armyId/weapon-stacks/:stackId/modernize`:

```json
{
  "name": "M-84A1 (MOD)",
  "quantity": 2
}
```

Primer payload-a za `POST /api/simulations/:simulationId/market-weapons`:

```json
{
  "name": "M-84A",
  "category": "tanks",
  "attack": 72,
  "defense": 68,
  "health": 118,
  "price": 9800
}
```

Primer payload-a za `PATCH /api/simulations/:simulationId/market-bot`:

```json
{
  "isEnabled": true
}
```

Primer payload-a za `POST /api/simulations/:simulationId/un/membership-requests`:

```json
{
  "stateId": 4
}
```

Primer payload-a za `POST /api/simulations/:simulationId/un/resolutions`:

```json
{
  "title": "Kontrola nabavke teskog naoruzanja",
  "description": "Uvesti ogranicenja kupovine na marketu i UN procenat budzeta.",
  "proposerStateId": 4,
  "targetScope": "global",
  "targetStateId": null,
  "baseRestrictions": {
    "marketPurchaseBan": false,
    "blockedCategories": ["tanks"],
    "unTaxPercent": 6
  },
  "condition": {
    "type": "army_points_max",
    "category": null,
    "threshold": 5000
  },
  "conditionalRestrictions": {
    "marketPurchaseBan": true,
    "blockedCategories": ["aircraft", "helicopters"],
    "unTaxPercent": 10
  }
}
```

Primer payload-a za `POST /api/simulations/:simulationId/un/imf-loans`:

```json
{
  "toStateId": 4,
  "resolutionId": 1012,
  "principalAmount": 50000,
  "interestPercent": 3,
  "installmentCount": 8
}
```

## Napomena
- Izvrsen je staticki review requirements implementacije bez pokretanja build-a ili aplikacije.
- Korekcije za `REQ-SW-033` i `REQ-SW-034` ostaju u statusu `In Review` dok ih covek ne pregleda i postavi na `Finished`.
- `REQ-SW-027` ostaje `In Review` zbog nepotpune semantike UN uslova za konfederacije.
