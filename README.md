# ARMISKOP

ARMISKOP je web aplikacija za simulaciju virtuelnog vojno-politickog sveta.
U ovoj fazi implementiran je osnovni kostur sistema sa:
- React frontend aplikacijom
- Node.js + Express backend API-jem
- SQLite skladistenjem podataka za simulacije

## Trenutno implementirano
- Pocetna stranica sa naslovom, opisom i akcijama
- Stranica za kreiranje simulacije
  - naziv simulacije
  - pocetna godina
  - dinamicno dodavanje drzava
  - unos budzeta po drzavi u EUR
  - unos teritorije po drzavi u km^2 (1 km^2 = 1 jedinica)
- API endpoint za cuvanje simulacije i drzava u SQLite bazu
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
