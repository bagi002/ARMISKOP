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
- Zaglavlje aplikacije sa samo imenom igre (blago redizajnirano)
- Prosiren glavni sadrzajni kontejner radi manjeg praznog prostora levo/desno
- API endpoint za cuvanje simulacije i drzava u SQLite bazu
- API endpoint za detalje simulacije po ID-u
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
- `GET /api/simulations/:simulationId` - detalji simulacije i drzava
- `POST /api/simulations` - kreiranje simulacije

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

## Napomena
- Status relevantnih requirements je azuriran na `In Review`.
- Potreban je ljudski pregled high-level i softverskih requirements implementacije.
