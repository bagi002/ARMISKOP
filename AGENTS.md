# Uputstva za AI Agente u Projektu

## Koraci za Obradu Zahteva
Za svaki dobijeni prompt zahtjev, AI agent mora izvršiti sledeće korake u navedenom redosledu:

1. **Pročitati i razumeti napomene**: Prvo pročitati i razumeti sve bitne napomene na kraju ovog dokumenta.
2. **Razumeti zahtjev korisnika**: Pročitati i potpuno razumeti zahtjev koji je korisnik postavio.
3. **Proveriti high-level requirements**: Pregledati high-level requirements definisane u fajlu `Docs/requirements/high_level_requirements.yaml` i identifikovati koje od njih pokriva dobijeni zahtjev.
4. **Proveriti softverske requirements**: 
   - Proveriti da li u folderu `Docs/` postoje definisani softverski requirements koji nasleđuju relevantne high-level requirements (polje `refines`).
   - Ako postoje, pročitati i razumeti te softverske requirements.
   - Napisati nove softverske requirements ako su potrebni ili ako uopšte ne postoje, kako bi se pokrio dobijeni zahtjev.
5.1. **Provjeriti i razumjeti trenutnu arhitekturu i dizajn sistema**: Pregledati postojeće PUML dijagrame (runtime, class, block) i razumeti kako su trenutno implementirane funkcionalnosti koje su povezane sa dobijenim zahtjevom.
5.2. **Napisati arhitekturu i dizajn sistema**:
   - Na osnovu softverskih requirements, napisati ili ažurirati arhitekturu i dizajn sistema.
   - Implementacija treba da bude prikazana kroz PUML fajlove.
6. **Implementirati funkcionalnosti u relevantnim komponentama**
7. **Opisi pokretanja i načini korišćenja kao i osnovne informacije o projektu u README.md fajlu u root folderu projekta se uvek moraju nalaziti**
8. **Azurirati sh skripte u root folderu projekta**: Ako je potrebno, ažurirati sh skripte koje se nalaze u root folderu projekta kako bi se osiguralo da su sve funkcionalnosti pravilno pokrenute i integrisane.
9. **Svaki fajl sa kodom koji je veci od 200 linija treba podjeliti u vise manjih fajlova ako je moguce**: Održavati modularnost koda i izbjegavati velike fajlove koji su teški za održavanje.
10. **Azuriraj status svih relevantnih requirements**: Nakon implementacije, ažurirati status svih relevantnih requirements na "In Review" i obavestiti čoveka da pregleda implementaciju High-Level i Softverskih Requirements.

## Očekivana Folder Struktura Projekta
- `.vscode/`: Podešavanja za VS Code.
- `Automation/`: Skripte za automatizaciju (uključuje `docs_builder.py`). Ai ne dira
- Komponente projekta (npr. `backend/`, `frontend/`, `firmware/`, ...). U njima je kod, AI implementira funkcionalnosti.
- `Docs/`:
  - `requirements/`: high-level i softverski requirements.
  - `architecture/`: PUML dijagrami (runtime, class, block).

## Struktura Requirements
```yaml
- id: REQ-XXX
  name: Naziv funkcionalnosti
  status: [Status]
  refines: REQ-YYY   # Obavezno za softverske requirements
  description: >
    Opis requirements.
```

## Statusi Requirements
- **Draft**: Novo napisano, nije implementirano.
- **In Progress**: Implementacija u toku.
- **In Review**: Implementacija završena, čeka pregled.
- **Finished**: Završeno, postavlja samo čovek.

## Bitne Napomene
- Ti nikada ne pokreci build ili run aplikacije, to je zadatak čoveka.
- Svaki implementirani requirement mora biti u statusu "In Review".
- AI sme da postavlja samo "Draft" ili "In Review"; "Finished" postavlja čovek.
- Svaki softverski requirement mora imati važeći `refines` ka high-level requirementu; bez toga je nevažeći.
- Uvek ažurirati runtime, class i block dijagram kada se menja requirement.
- Svaki izmenjeni requirement se vraća na status "In Review".
- AI piše samo softverske requirements i arhitekturu/dizajn; čovek može pisati i high-level.
- AI sme da promeni status high-level requirementa u "In Review" ako je menjao povezane softverske requirements, ali ne sme da menja sadržaj.
- Ne treba da psotoje veliki fajlovi u sistemu treba odrzavati mkodularni kod
- **Odmah komituj:** cim se zavrsi jedna izmjena (fix, requirement, tiket), AI agent je odmah komituje u git (testovi za tu oblast moraju proci). Nekomitovane izmjene se gube kada drugi agent radi `checkout`, `reset --hard` ili `stash` u istom radnom direktorijumu.
- **Nikad ne brisi tudje nekomitovane izmjene:** bez `git reset --hard`, `git checkout -- .`, `git stash drop` ili prebacivanja grana dok `git status` pokazuje izmjene koje nisu tvoje; prvo ih komituj ili pitaj coveka.

## Korisnicke prijave (Docs/feedback, REQ-SW-636 / REQ-SW-639)
- **HTML board:** `http://localhost:3001/feedback-board/` (ispisuje `start.sh`) — stanje iz MD, opis tiketa, za in-progress napomena + potvrda rješenja bez AI asistencije.
- **Centralna tabla (MD):** `Docs/feedback/README.md` (tabele Open / In progress / Closed). Pri premještanju tiketa osvježi tablu (`refreshFeedbackBoard`).
- **Folderi:** `open/` (nove prijave, default API upis), `in-progress/` (rad / odobrenje / razjašnjenje), `closed/` (gotovo + "Sta je uradjeno").
- **Bug:** ako nije jasno šta se traži → premjesti u `in-progress/` i u MD dodaj kratko **Potrebna razjasnjenja** (1–3 rečenice). Ne pogađaj implementaciju u magli.
- **Suggestion:** nikad ne radi “instant”. Iz `open/` → `in-progress/` uz **Analiza**; čeka odobrenje čoveka.
- **Improvement:** ako nije sigurno da treba odmah → isto `in-progress/` + **Analiza**.
- **Regresija / ponovljeni bug:** u novom MD **Povezani tiket** (link na stari u `closed/`) i **Zasto prvi fix nije drzao**.
- Detaljan WoW: `Docs/feedback/README.md`.