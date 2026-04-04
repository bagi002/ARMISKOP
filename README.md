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
  - dinamicno dodavanje drzava
  - unos budzeta po drzavi u EUR
  - unos teritorije po drzavi u km^2 (1 km^2 = 1 jedinica)
- Automatsko preusmeravanje posle kreiranja na pocetnu stranicu nove simulacije
- Stranica pregleda sacuvanih simulacija sa otvaranjem konkretne simulacije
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
  - vecim i vizuelno istaknutim dugmetom "Sledeci potez" desno uz naziv simulacije (jos nije implementirano)
  - prikazom teritorije kao km² (superscript)
  - poenima drzava trenutno prikazanim kao 0 dok logika izracuna nije implementirana
- Stranica "Drzave u simulaciji" (`/simulations/:simulationId/states`) sa:
  - dugmetom "Kreiraj drzavu" i iskacucim prozorom
  - izborom tipa drzave (obicna drzava ili konfederacija)
  - tabelarnim prikazom svih drzava i konfederacija
  - sortiranjem po svim kolonama tabele
  - kolonama za kategorije naoruzanja (oklopna vozila, artiljerija, tenkovi, PVO, helikopteri, avioni)
  - vizuelnim isticanjem konfederacija i drzava clanica konfederacije
  - klikom na red za uredjivanje podataka drzave kroz modal
  - uredjivanjem naziva svake drzave
  - za konfederacije: dodavanje/uklanjanje clanica i procenat budzeta po potezu za svaku clanicu
  - pravilom da jedna drzava ne moze biti clanica dve konfederacije
- Stranica "Vojske" (`/simulations/:simulationId/armies`) sa:
  - tabelarnim prikazom svih vojski u simulaciji
  - kolonama: naziv vojske, drzava, poeni i broj naoruzanja po kategorijama
  - sortiranjem po svim kolonama (podrazumevano po poenima opadajuce)
  - dugmetom "Kreiraj vojsku" koje otvara modal
  - modalnim unosom nove vojske (naziv + izbor drzave kojoj vojska pripada)
  - klikom na red vojske za prelazak na stranicu konkretne vojske
- Stranica konkretne vojske (`/simulations/:simulationId/armies/:armyId`) - podloga za REQ-013:
  - prikaz osnovnih podataka vojske
  - prikaz broja naoruzanja po kategorijama
  - pocetni prikaz strukture grupa
  - automatsko kreiranje default grupe "Rezerva" pri kreiranju svake vojske
- Stranica "Vojni market" (`/simulations/:simulationId/market`) sa:
  - katalogom naoruzanja u tabelarnom prikazu
  - pretragom po nazivu i kategoriji
  - dodatnim filterom po kategoriji
  - sortiranjem po svim kolonama (naziv, kategorija, ATK, DEF, HELTH, CENA, broj prodatih primeraka i datum postavljanja)
  - dugmetom "Kreiraj naoruzanje" koje otvara iskacuci prozor
  - refaktorisanim modalom sa sekcijama forme i klizacima za ATK/DEF/HELTH/CENA
  - modalnim unosom novog naoruzanja (naziv, kategorija, ATK, DEF, HELTH, CENA)
  - backend validacijom opsega parametara po kategoriji iz REQ-016
  - cuvanjem i prikazom datuma postavljanja i broja prodatih primeraka svake stavke na market (broj prodatih primeraka se vodi automatski kroz kupovinu)
- Prosiren sadrzajni kontejner (manji levi/desni prazni prostor u odnosu na prethodno stanje)
- Zaglavlje aplikacije sa samo imenom igre (blago redizajnirano)
- API endpoint za cuvanje simulacije i drzava u SQLite bazu
- API endpoint za detalje simulacije po ID-u
- API endpoint za dodavanje drzave ili konfederacije u postojecu simulaciju
- API endpoint za izmenu naziva drzave i clanica konfederacije
- API endpoint za dodavanje vojske u postojecu simulaciju
- API endpoint za detalje konkretne vojske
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

## API (inicijalni)
- `GET /api/health` - provera statusa backend-a
- `GET /api/simulations` - lista simulacija
- `GET /api/simulations/:simulationId` - detalji simulacije (drzave, vojske i market)
- `POST /api/simulations` - kreiranje simulacije
- `POST /api/simulations/:simulationId/states` - dodavanje nove drzave (obicna ili konfederacija)
- `PATCH /api/simulations/:simulationId/states/:stateId` - izmena postojece drzave
- `POST /api/simulations/:simulationId/armies` - dodavanje nove vojske
- `GET /api/simulations/:simulationId/armies/:armyId` - detalji konkretne vojske i grupa
- `POST /api/simulations/:simulationId/market-weapons` - dodavanje novog naoruzanja na vojni market simulacije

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

Primer payload-a za `POST /api/simulations/:simulationId/armies`:

```json
{
  "name": "1. Kopnena brigada",
  "stateId": 4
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

## Napomena
- Status relevantnih requirements je azuriran na `In Review`.
- Potreban je ljudski pregled high-level i softverskih requirements implementacije.
