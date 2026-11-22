# Analiza: šta još treba poslije prvog kruga (4 moda + UI)

Jedan krug refaktora je uveo 4 moda, glavni meni, katalog/editor mapa, game shell i play-as-state osnovu. Ovo je **stanje danas** i **smjer sljedećeg refaktora** — koncizno, po prioritetu. Ne zamjenjuje starije story dokumente; nadograđuje ih na osnovu koda + zapažanja.

---

## 1. Šta je već urađeno (kratko)

| Oblast | Stanje |
|--------|--------|
| Modovi | `gm` / `gm_multiplayer` / `single_player` / `multiplayer` + `resolveModeCapabilities` |
| Ulaz | Full-screen meni: Nova igra, Učitaj, Mape, Podešavanja |
| Mape | Preset katalog + custom editor + create bira template |
| Shell | CommandRail, HUD, Ready/potez, Stab (HQ) sa „Moja država“ |
| Ownership | Seat, `ownsState`, `canUseGmTools`, AI države bez igrača |
| Diplomatija / predlozi | Djelimično otključano vlasniku; AI odgovara u obracunu |

**Važno semantički:** u kodu `gm_multiplayer` = svi seatovi, **bez** GM alata, bez AI država (sve države imaju igrača). To nije „GM sandbox na mreži“. Ako proizvod želi host-GM alate, to je **nova** sposobnost — danas je nema.

---

## 2. Glavni jaz (produkt)

U SP/MP igrač **vodi jednu (ili nekoliko) država**, ali UI i dalje nudi **isti GM-katalog ekrana** (fabrike, inženjeri, kompanije-detalj, sve države, …). Stab postoji, ali meni i dubina stranica nisu „igrački“. Mapa/template nose geografiju i države, ali **ne** dovoljno početnih vojnih/konfederacijskih uslova ni imena vojski. Mir i konfederacija još nisu pravi pregovarački sistemi za ljudskog igrača.

---

## 3. Prioriteti refaktora

### P0 — Mora (igra kao država)

#### P0.1 Meni SP/MP ≠ meni GM
**Danas:** `SIMULATION_NAV_GROUPS` isti za sve mode (`simulationNavigation.js` → `CommandRail`).  
**Smjer:** dva (ili tri) profila navigacije:
- **GM / GM-MP:** pun meni (danas).
- **SP / MP:** sužen — Stab (ili novo ime), Mapa, **Moja država**, Moje vojske, Ratovi, Diplomatija/UN, Hronika, Market (ograničen), Statistika (opciono). Bez „svjetske“ administracije (sve države, sve fabrike, svi univerziteti kao primarni fokus).
- Direktan link u railu na **moju državu** i **moje vojske**.

#### P0.2 Stab → preimenovanje + layout
**Danas:** „Stab“ kao HQ.  
**Smjer:** ime tipa **Komanda / Štab / Glavni štab** (produkt odluka); vizuelno jači fokus na *moju* državu, otvorene odluke, ratove, Ready — manje „globalni top-3 svih država“ kao GM dashboard.

#### P0.3 Tab „Moja država“ = stranica države koju igram
**Danas (privremeno):** poseban hub `/my-state` + dugme „Dossier“ ka `/states/:id` (task 6).  
**Smjer (odluka):** meni „Moja država“ otvara **postojeću stranicu države** (`/states/:id`) malo prilagođenu igraču — ne novi ekran i ne riječ „dossier“. Ispravka: next_round task **18**. Tuđe države = diplomatski pregled (task **20**).

#### P0.4 Kompanije u SP/MP = samo pregled
**Danas:** edit sklonjen bez GM alata, ali detalj/overview kartice i dalje „otvaraju kompaniju“ kao radni prostor.  
**Smjer:** u SP/MP lista + read-only kartica (status, cijene, kapacitet); **bez** deep workspace / agent editora. GM zadržava puni tool.

#### P0.5 Mir = pravi pregovor (SP/MP)
**Danas:** predlog mira + accept/reject (i AI odgovor); nema jasnog **kontra-predloga** kao lanca ponuda.  
**Smjer:** tok: strana A predlaže → B prihvata / odbija / **šalje kontra** (izmijenjeni uslovi) → A odgovara … dok se ne zatvori. UI korak-po-korak; AI koristi isti protokol.

#### P0.6 Skinuti AI „flagove“ iz SP/MP UI
**Danas:** `StateOwnerChip` tone `ai`, legenda „AI države“, oznake u tabelama/mapi.  
**Smjer:** u play modovima **ne isticati** AI cipovima/legendom (svijet izgleda „živ“). Interno vlasništvo ostaje; opciono samo u GM ili debug. Chip „Ti“ za vlastitu državu može ostati diskretno.

---

### P1 — Jak uticaj na doživljaj

#### P1.1 Katalog mapa: odmah „Igraj / Nova igra“
**Danas:** pločica → Uredi / Dupliraj / Obriši (`MapTileActions`); Enter otvara editor.  
**Smjer:** primarna akcija **Nova igra s ovom mapom** (wizard sa već izabranim `mapTemplateId`); Uredi sekundarno.

#### P1.2 Template = geografija + početni uslovi partije
**Danas:** mapa nosi države/gradove/budžete; vojske i konfederacijski detalji često generički / naknadni.  
**Smjer:** uz template vezati **scenario pack**:
- početne vojske (ili „bez vojski republika“ npr. SFRJ),
- zastave konfederacije (ko smije UN, ko smije vojsku, limity),
- imena vojski po državi (ne generički „1. armija“),
- ostali start uslovi (godina, odnosi, ratovi — po potrebi).  
Create samo bira mod + mapu (+ seat), ne „dogeneriše“ kontradiktorne default vojske.

#### P1.3 Konfederacija: kontrola + pravila republika + pregovor budžeta
**Danas:** contribution % admin; nema per-republika politika UN/vojska niti periodičnog AI zahtjeva.  
**Smjer (mehanika):**
1. Igrač može voditi **konfederaciju** (članice AI) **ili** jednu **članicu** (konfederacija + ostale AI).
2. Konfederacija definiše po republici: smije li UN, koliki udio budžeta, smije li vojsku + limit.
3. AI republika svake **2 godine** šalje zahtjev (budžet / prava); odlučuje premijer konfederacije (igrač ili AI).

#### P1.4 Stranica Države — tuđe vs moja
**Urađeno (task 18 + 20, REQ-SW-613 / REQ-SW-615):** moja = `/states/:id` + PlayerStateBar; tuđa u SP/MP = DiplomaticStateView (odnosi, ugovori, snaga); GM = pun admin alat.

#### P1.5 Mapa — vizuelni stil + mehanizmi prikaza
**Danas:** funkcionalna hex mapa, legenda vlasnika, naredbe.  
**Smjer:** jači visual pass (terain/atmosphere, čitljivost jedinica, manje šuma u overlayu); mehanizmi: filter „samo moje“, jasniji front/okupacija, manje AI oznaka (vezano za P0.6).

#### P1.6 Vojni market — look & flow
**Danas:** radi, izgled „alat“.  
**Smjer:** čišći kupovni tok za igrača-državu (katalog → ponuda → status); manje GM šuma.

#### P1.7 Ratovi i bitke — stranica
**Danas:** lista + detalj + mir modal.  
**Smjer:** jasniji ratni hub (aktivni / mir / istorija), bitke kao kartice sa statusom runde; u SP/MP naglasak na *mojim* ratovima; mir UI uskladiti sa P0.5.

#### P1.8 Rail linkovi: moja država / moje vojske
Uz P0.1: deep-link na prvu vlasničku državu i filtriranu listu vojski (`?mine=1` ili dedicated ruta).

---

### P2 — Kasnije / polish

| Tema | Smjer |
|------|--------|
| Spectator / lobby | Još nije; LAN soft-claim seat ostaje tehnički dug |
| Soft refresh MP | Urađeno (task 26 / REQ-SW-619): nema hard reload; meki refetch potvrđen testovima |
| gm_multiplayer + GM alati | Samo ako produkt eksplicitno traži host-GM |
| Coaching copy | Ready vs battle modal po modu |
| Hronika / statistika | Suženi default tabovi za SP |

---

## 4. Matrica: tvoja zapažanja → smjer

| # | Zapažanje | Prioritet | Smjer |
|---|-----------|-----------|--------|
| 1 | U editor/katalog mapa odmah izabrati mapu za igru | P1.1 | CTA „Nova igra“ na pločici |
| 2 | SP/MP ne treba isti skup menija kao GM | P0.1 | Mode-aware nav profili |
| 3 | Stab — ime + izgled | P0.2 | Rename + HQ layout |
| 4 | Opšti UI/UX prostor | P0–P1 | Kit konsolidacija + play fokus |
| 5 | Tab Moja država | P0.3 | Hub ekran |
| 6 | Mapa vizuelno + mehanizmi | P1.5 | Visual + filter pass |
| 7 | Konfederacija: igrač KF ili jedna članica; ostalo AI | P1.3 | Create/control + runtime |
| 8 | KF pravila UN/budžet/vojska + AI zahtjev / 2 god | P1.3 | Nova mehanika + AI ciklus |
| 9 | Stranica Države refaktor | P1.4 | Play vs GM layout |
| 10 | Imena vojski po državi uz template | P1.2 | Scenario pack u mapi |
| 11 | SP/MP kompanije samo pregled | P0.4 | Read-only surface |
| 12 | Meni: link moja država / moje vojske | P1.8 / P0.1 | Rail deep links |
| 13 | Skloniti AI flagove u SP/MP | P0.6 | Sakriti chip/legendu |
| 14 | Početni uslovi uz mapu (npr. SFRJ bez vojski republika) | P1.2 | Template scenario |
| 15 | Dorada vojnog marketa | P1.6 | UI pass |
| 16 | Dorada ratovi/bitke | P1.7 | Hub + kartice |
| 17 | Mir: predlog → prihvati/odbij/**kontra** | P0.5 | Pregovarački lanac |

---

## 5. Predloženi redosled rada (sljedeći krug)

```
A  P0.1 + P0.2 + P0.3 + P1.8   Navigacija i hub „Moja država“ / Stab
B  P0.4 + P0.6                 Kompanije read-only + bez AI flagova
C  P1.1 + P1.2                 Mapa → Nova igra + scenario pack (vojska/imena/KF start)
D  P0.5 + P1.7                 Mir kontra-predlog + stranica ratova
E  P1.3                       Konfederacija politike + AI zahtjevi
F  P1.4 + P1.5 + P1.6         Države / mapa visual / market
```

Svaka tačka = zaseban implementacioni story (+ REQ/PUML u tom PR-u), ne monolit.

---

## 6. Otvorene produkt odluke (kratko)

1. Novo ime za „Stab“?
2. Da li `gm_multiplayer` ikad dobija host GM alate, ili ostaje „svi igrači, bez AI“?
3. Konfederacija u SP: default „igraš KF“ ili „igraš jednu republiku“ — bira se na create?
4. Imena vojski: samo string lista u JSON templateu, ili pun army seed objekat?
5. AI flagovi: potpuno nestaju u SP/MP, ili ostaju u Pause/debug?

---

## 7. Reference u kodu (za implementaciju)

- Modovi: `shared/game/gameModes.js`
- Nav: `frontend/src/utils/simulationNavigation.js`, `components/shell/CommandRail.jsx`
- HQ: `components/headquarters/*`, label „Stab“
- Mape UI: `components/home/MapsScreen.jsx`, `MapTileActions.jsx`
- AI chip: `components/StateOwnerChip.jsx`, `utils/multiplayerOwnershipUi.js`
- Kompanije: `components/companies/CompaniesView.jsx`, `CompanyDetailView.jsx`
- Preset mape: `backend/src/presets/maps/*.json`
- Mir: `PeaceAgreementModal.jsx` + multiplayer proposals / AI peace answer
- Konfederacija: `backend/src/services/confederation/*`, contribution admin

---

*Dokument: analiza jaza poslije prvog kruga 4 moda. Implementacija ide story-po-story po §5.*
