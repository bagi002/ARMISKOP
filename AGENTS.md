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
- **Izgled igre:** svaki novi ili preuređeni ekran prati `Docs/stil/komandni-sto.md` (REQ-002, REQ-SW-1283). Pročitaj ga prije rada na frontendu.
- Ne treba da psotoje veliki fajlovi u sistemu treba odrzavati mkodularni kod
- **Odmah komituj:** cim se zavrsi jedna izmjena (fix, requirement, Issue), AI agent je odmah komituje (jedan commit po Issue-u).
- **Nikad ne brisi tudji rad:** bez `git reset --hard`, force-push koji prepisuje historiju, `checkout --` / `clean` / `stash drop` nad tudjim izmjenama. Grane sa `dev`, PR u `dev`. Vidi `CONTRIBUTING.md`.
- **Ime grane:** smisleno, po temi/Issue-u (npr. `fix-kf-war-call`). **Ne** `cursor/...` / `claude/...` i ne stavljati koji je agent radio u ime grane — to smije samo u opisu PR-a.
- **PR i izdanje:** agent otvara i spaja PR u okviru zadatog posla, ažurira i zatvara riješene tikete i objavljuje izdanje kad je dio zadatka. Dodatno odobrenje vlasnika za te korake nije potrebno.
- **Jezik:** naslovi/tijela Issue-a i PR-a, commit poruke i PR review komentari — **isključivo na srpskom**. Kod/putanje/`Fixes #N` ostaju tehnički.

## Tiketi = GitHub Issues (ne MD; REQ-SW-636 / REQ-SW-724)
- **Izvor istine:** [GitHub Issues](https://github.com/bagi002/ARMISKOP/issues). `REQ-*` nisu tiketi.
- **Obavezno na svakom Issue-u:** GitHub **type** = `Task` | `Bug` | `Feature`, i **priority** label = `Urgent` | `High` | `Medium` | `Small`; tekst Issue-a na srpskom.
- **Mapiranje Podrska:** bug→Bug, improvement→Feature, suggestion→Task; prioritet sa forme (default Medium).
- **Rad:** smislena grana sa `dev` → jedan **commit po Issue-u** (poruka na srpskom) → agent otvara PR u `dev` (naslov/opis na srpskom) sa obaveznim `Fixes #N` / `Closes #N` → provjeri rezultate i spoji PR. Zatvori riješeni Issue uz vezu do spojenog PR-a ako ga GitHub već nije zatvorio.
- **PR review:** Ostavi komentar na srpskom sa ocjenom i nalazima. Po potrebi ažuriraj type/priority i statusne bilješke na povezanim Issue-ima.
  - **`Pregled: potrebna ispravka`** (crvena): pregled je utvrdio ispravku potrebnu prije spajanja. Navedi šta treba ispraviti.
  - **`Pregled: spremno za spajanje`** (zelena): pregled trenutnog commita je završen, obavezne CI provjere su prošle i PR je spreman za spajanje.
  - **`Pregled: ponovni pregled`** (žuta): ispravke po pregledu su dodate; PR čeka ponovni pregled. Poslije ispravki ova oznaka zamjenjuje prethodnu oznaku ishoda; poslije pregleda novog commita pregledač je zamjenjuje odgovarajućom oznakom ishoda (`Pregled: spremno za spajanje` ili `Pregled: potrebna ispravka`).
  - Na PR-u smije biti najviše jedna od ove tri oznake. Poslije ponovnog pregleda ažuriraj oznaku prema novom ishodu. Ako pri provjeri vidiš da zelena oznaka važi za raniji commit ili da obavezni CI još nije prošao, ukloni je dok se ponovo ne ispune uslovi.
- **Zabranjeno:** `git reset --hard`, force-push koji prepisuje historiju, discard tudjeg necommitovanog rada. Detalji: `CONTRIBUTING.md`.
- **In-game Podrska:** Esc → Podrska → `POST /api/feedback` kreira **GitHub Issue** sa type+priority (token ili `gh auth`). MD u `Docs/feedback/` je legacy/arhiva.
- **Testovi:** novi test ide u `backend/test/unit`, `integration` ili `qa` prema onome što koristi (REQ-SW-1465); pogrešan nivo obara statičku analizu. Prije PR-a: `npm --prefix backend run test:izmjene` i `node ci/staticka.mjs`.
- **CI i izdanje:** zabilježi rezultate provjera. Ako CI poslovi nisu pokrenuti zbog problema sa servisom, zabilježi uzrok i rezultate dostupnih lokalnih provjera i nastavi. Izdanje ide kroz workflow `Izdanje` (REQ-SW-1468): ručno pokretanje ili PR iz `dev` u `main` sa novim `VERSION`; tag i GitHub Release pravi workflow, ne agent. `start.sh` uvijek ispisuje verziju sa **`main`** (`VERSION`).
- **Suggestion / nejasan bug / nesiguran improvement:** ostavi Issue otvoren, pitaj čoveka u Issue komentaru — ne implementiraj u magli.
- **Regresija:** novi Issue sa linkom na stari (`Fixes`/`Related`) i kratkim „zašto prvi fix nije držao“.
- Full guide: `CONTRIBUTING.md`. Legacy board: `http://localhost:3001/feedback-board/`.