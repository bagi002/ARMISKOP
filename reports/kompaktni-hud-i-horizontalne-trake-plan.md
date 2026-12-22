# Analiza problema i plan refaktorisanja: kompaktni HUD i uklanjanje duplih horizontalnih traka („Chrome tax“)

- **Povezani Issue:** [#860](https://github.com/bagi002/ARMISKOP/issues/860)
- **Ciljni prikaz (obavezno ograničenje):** **isključivo `1920 × 1080` preko cijelog ekrana (fullscreen)** — nikada manje.
- **Bazna grana:** `dev` (`97504e2`)
- **Grana rada:** `issue-860-kompaktni-hud-i-trake`
- **Status dokumenta:** Sprovedeno u ovom PR-u (REQ-SW-1348). Izmjereni rezultat je u odjeljku 0, a analiza ispod opisuje stanje prije izmjene.
- **Povezani ugovori:** `REQ-002`, `REQ-SW-1283`, `REQ-SW-1284`, `REQ-SW-1285`, `REQ-SW-1292`, `REQ-SW-1295`, `REQ-SW-1296`, `REQ-SW-1342`

> **Važna promjena opsega:** Korisnik je potvrdio da će se aplikacija **uvijek i isključivo** koristiti na **`1920 × 1080` fullscreen**. Zbog toga `1366 × 768`, `1440 × 900`, `≤ 1180 px` i uvećanja 125% / 150% **nisu ciljni zahtjevi** u ovom planu. Postojeća `@media` / `@container` pravila za manje ekrane pominju se samo kao **naslijeđe za uklanjanje** kako bi kod postao čistiji i lakši za održavanje.

---

## 0. Izmjereni rezultat (1920 × 1080, preko cijelog ekrana)

Početak radnog sadržaja od vrha ekrana, u stvarnim pikselima, ista partija prije i poslije:

| Ekran | Prije | Poslije | Razlika |
| --- | --- | --- | --- |
| Država → Ekonomija (Obračun) | 475 px | 166 px | −309 px |
| Ekonomija → Knjiga | 240 px | 166 px | −74 px |
| Ekonomija → Raspodjela | 240 px | 166 px | −74 px |
| Država → Odnosi | 248 px | 150 px | −98 px |
| Država → Vlada | 278 px | 150 px | −128 px |
| Vojska → Odbrana | 404 px | 150 px | −254 px |
| Vojska → Nabavka | 238 px | 150 px | −88 px |
| Dosije vojske | 293 px | 150 px | −143 px |
| Dosije grada | 320 px | 150 px | −170 px |
| Ratovi i bitke | 217 px | 150 px | −67 px |
| Vojske | 242 px | 150 px | −92 px |
| UN | 316 px | 200 px | −116 px |
| Statistika | 301 px | 150 px | −151 px |
| Svijet → Odnosi i sporazumi | 255 px | 150 px | −105 px |
| Registri Svijeta | 236 px | 150 px | −86 px |
| Hronika | 203 px | 112 px | −91 px |
| Država → Narod | 288 px | 209 px | −80 px |
| Država → Pregled | 175 px | 102 px | −73 px |
| Država → Teritorija | 175 px | 102 px | −73 px |
| Tuđa država | 123 px | 102 px | −21 px |
| Središte | 87 px | 74 px | −13 px |
| Mapa | 72 px | 60 px | −12 px |

- Okvir: 72 + 51 px prije, 60 + 42 px poslije. `zoom: 1.12` ne postoji; veličine su pisane za 1920 × 1080.
- Nijedan ekran Komandnog stola nema skrol stranice, a najmanje slovo na izmjerenim ekranima je 13 px (prije je na 12 ekrana bilo ispod 13 px, najmanje 9 px).
- `--gs-hud-height` je izmjerena visina gornje trake (`useHudHeight`).
- Mrtva pravila za uske i niske ekrane su uklonjena iz `ks-*.css`, osim ulaznih ekrana.

Šta je urađeno preko plana: ista traka modula na svim ekranima, a ne samo na četiri iz plana; dosijei grada, vojske, rata
i bitke; radni prikaz tuđe države; mapa fronta uz odnos snaga u bitci; zajednički izgled kartica starijih pregleda; raspuštanje
konfederacije jednom umjesto dva puta; obrazac odluke u Vladi koji je izlazio iz kartice; zamijenjena zaglavlja kolona
u tabeli gradova na Narodu.

| | |
| --- | --- |
| Ekonomija | ![Ekonomija](kompaktni-hud/drz-eko.webp) |
| Odnosi | ![Odnosi](kompaktni-hud/drz-odnosi.webp) |
| Nabavka | ![Nabavka](kompaktni-hud/nabavka.webp) |
| Odbrana | ![Odbrana](kompaktni-hud/odbrana.webp) |
| Dosije vojske | ![Dosije vojske](kompaktni-hud/vojska.webp) |
| UN | ![UN](kompaktni-hud/un.webp) |
| Bitka (poslije) | ![Bitka](kompaktni-hud/bitka.webp) |

---

## 1. Sažetak problema

Iako aplikacija radi isključivo na velikom **1920 × 1080 fullscreen** ekranu, i dalje troši nesrazmjerno mnogo vertikalne visine (**28–40% ekrana!**) na gornje trake, sekundarne trake, dupliranu navigaciju i uokvirena zaglavlja prije nego što igrač uopšte vidi glavni radni sadržaj (tabelu, listu odluka, predmete nabavke ili odnose).

Ključni razlog je dvostruk:
1. Naslagane horizontalne trake (HUD → `DeskDestinations` → `StateDeskBar` → pod-tabovi modula → uokvireno zaglavlje/jednačina).
2. **`ks-fullscreen.css:3-15`** aktivira **`zoom: 1.12`** na `@media (min-width: 1700px) and (min-height: 940px)` (dakle **uvijek** na `1920 × 1080` fullscreen!), zato što su mjere stila istorijski crtane za `1366 × 768`. Time svaka traka automatski postaje **12% viša** i zauzima još više dragocjenog vertikalnog prostora.

### Izmjerena efektivna visina na `1920 × 1080` fullscreen (sa aktivnim `zoom: 1.12`)

| Ekran | Red 1 (HUD) | Red 2 (`DeskDestinations`) | Red 3 (`StateDeskBar` / zaglavlje modula) | Red 4 (pod-tabovi / filteri) | Red 5 (blok sažetka) | Ukupno prije sadržaja | Preostaje od `1080 px` |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **Država → Ekonomija** | `64 × 1.12` = **`~72 px`** | `46 × 1.12` = **`~51.5 px`** (`--gs-hud-height: 123.2px`) | `46 × 1.12` = **`~51.5 px`** (`.ks-strip`) | `~58 × 1.12` = **`~65 px`** (`.ks-economy-nav` + `gap`) | `~140–170 × 1.12` = **`~157–190 px`** (`.ks-economy-heading`) | **`~397–430 px` (~37–40%)** | **`~650–683 px`** |
| **Država → Odnosi** | **`~72 px`** | **`~51.5 px`** | **`~51.5 px`** (`.ks-strip` + **cijeli `StateSectionNav`**) | `~48 × 1.12` = **`~54 px`** (`.ks-relations-nav`) | `~82 × 1.12` = **`~92 px`** (zaglavlje + filteri) | **`~321 px` (~30%)** | **`~759 px`** |
| **Vojska → Nabavka** | **`~72 px`** | **`~51.5 px`** | `~44 × 1.12` = **`~49 px`** (`.market-head`) | `~38 × 1.12` = **`~43 px`** (`.dossier-tabs`) | `~76 × 1.12` = **`~85 px`** (kategorije + filteri) | **`~300 px` (~28%)** | **`~780 px`** |

> **Zašto je ovo važno i na `1920 × 1080`:** Umjesto da iskoristi punu `1080p` visinu za više redova tabela, pregledniju kartu i manje skrolovanja unutar panela, aplikacija baca skoro **400 px** na ponavljanje navigacije i kutija, uz dodatno skaliranje `zoom: 1.12` koje može blago zamutiti tekst i SVG linije.

---

## 2. Konkretni uzroci u kodu

### 2.1. Dva stalna reda globalnog okvira + `zoom: 1.12` uvećanje
- `frontend/src/styles/ks-destinations.css:2` postavlja `--gs-hud-height: 110px` (osnova `64 px + 46 px`).
- `frontend/src/styles/ks-fullscreen.css:3-15` na `@media (min-width: 1700px) and (min-height: 940px)` (uvijek aktivno na `1920 × 1080` fullscreen) uključuje `--ks-fullscreen-scale: 1.12` i primjenjuje `zoom: var(--ks-fullscreen-scale, 1.12)` na `.ks-hud.gs-hud`, `.gs-content > .ks-screen`, `.gs-pause-panel`, `.gs-turn-transition-card`, `.gs-dispatch-drawer > *` i `.ui-modal`.
- `frontend/src/styles/ks-destinations.css:54` zato ručno podiže `--gs-hud-height` na **`123.2px`** (`110 × 1.12`).
- **Korekcija za `Depeše` / `Pauza` natpise (`ks-destinations.css:87-95`):** Na nativnih `1920 × 1080` fullscreen (`1920 px > 1450 px`), pravilo `@media (max-width: 1450px)` se **ne aktivira**, pa su tekstualne labele na dugmadima `Depeše` i `Pauza` vidljive. Taj blok, kao i ostali breakpointi za male ekrane (`max-width: 1240px`, `1180px`, `1020px`, te `max-height: 600–690px`), predstavljaju **mrtav kod / višak za čišćenje** u režimu koji je isključivo `1920 × 1080` fullscreen.

### 2.2. Suvišna treća traka i **bug duple navigacije** na `Država → Odnosi`
U `frontend/src/pages/SimulationStatePage.jsx:84-94,132,146`:
```js
const stateDesk = stateModule && ownPlayState && STATE_DESK_TABS.includes(deskKey);
const economyDesk = economyModule && isPlay && (isMine || isMemberViewer) && deskKey === 'economy';
const canOpenDefense = defenseModule && (isMine || multiplayer.canUseGmTools) && !record?.state?.isUnEntity;
const defenseDesk = canOpenDefense && requested === 'defense';
const governmentDesk = governmentModule && (isMine || multiplayer.canUseGmTools) && deskKey === 'government';
const desk = stateDesk || economyDesk || defenseDesk || governmentDesk || (relationsModule && deskKey === 'relations');
...
const compactDesk = stateDesk || economyDesk || defenseDesk || governmentDesk;
...
{desk ? <StateDeskBar header={header} stateDesk={compactDesk} ... /> : <StateCommandHeader {...header} />}
```
A u `frontend/src/components/state/StateDeskBar.jsx:16-18`:
```js
const localGroups = stateDesk
  ? groups.map((group) => ({ ...group, items: group.items.filter(({ key }) => key === 'uprising') })).filter(({ items }) => items.length)
  : groups;
```
Posljedice:
1. **Kad je `compactDesk === true`** (`overview`, `people`, `cities`, `factories`, `economy`, `defense`, `government`): iscrtava se cijeli red `.ks-strip` od **`46 px` (`~51.5 px` efektivno uz `zoom: 1.12`)** (`frontend/src/styles/ks-state-page.css:2`) koji za državu koja nije u egzilu sadrži **samo** swatch boje + ime države (popover za puno zaglavlje) i opciono dugme „Nazad“.
2. **Kad je `compactDesk === false`** (`relations` — **Država → Odnosi**!): `StateDeskBar` prima `stateDesk={false}`, pa iscrtava **kompletnu `StateSectionNav` listu** (`Pregled`, `Ekonomija`, `Vlada`, `Gradovi`, `Fabrike`, `MO`, `Odnosi`) **odmah ispod `DeskDestinations`** (`Pregled`, `Narod`, `Ekonomija`, `Vlada`, `Odnosi`, `Teritorija`). Igrač na `1920 × 1080` vidi dvije skoro iste navigacione trake jednu ispod druge.

### 2.3. Četvrti red: uokvirene pod-navigacije modula
- `Ekonomija`: `.ks-economy-nav` (`frontend/src/styles/ks-economy.css:8-18`) stoji kao zaseban boks iznad `.ks-economy-heading`. Sa punih `1920 px` širine, pod-tabovi i sažeti obračun lako staju u jedan čist horizontalni red.
- `Odnosi`: `.ks-relations-nav` (`frontend/src/styles/ks-state-page.css:77-92`) stoji kao zaseban uokvireni red iznad ploča.
- `Nabavka`: `.dossier-tabs` (`frontend/src/styles/ks-market.css:40-42`) je zaseban red ispod `.market-head`, a ispod njega su odmah `.ks-market-categories` i `.ks-market-filters`.
- `Odbrana`: `.ks-defense-head` + `.ks-defense-nav` (`frontend/src/styles/ks-defense.css:8-28`) zauzimaju dva puna reda iznad radne površine.

### 2.4. Krhko upravljanje visinom `--gs-hud-height`
Promjenljiva `--gs-hud-height` je trenutno ručno pregažena na **5 različitih mjesta**:
- `frontend/src/styles/game-shell.css:6` (`64px`)
- `frontend/src/styles/game-shell-hud.css:104` (`100px`)
- `frontend/src/styles/ks-shell.css:105` (`64px`), `:115` (`100px`)
- `frontend/src/styles/ks-destinations.css:2` (`110px`), `:54` (`123.2px`), `:62` (`146px`), `:68` (`100px`)
- `frontend/src/styles/ks-fullscreen.css:4` (`72px`)

A od nje direktno zavise:
- `frontend/src/styles/game-shell-rail.css:7,10`
- `frontend/src/styles/game-shell-dispatch.css:8`
- `frontend/src/styles/dossier.css:34`
- `frontend/src/styles/relations-directory.css:47,49`
- `frontend/src/styles/ks-layout.css:6`
- `frontend/src/styles/simulation-map-view.css:4`
- `frontend/src/styles/state-shell.css:31`

### 2.5. Usklađivanje dokumentacije i ugovora za 1366 × 768
Na grani `dev` (`97504e2`), sljedeća mjesta i dalje traže podršku za `1366 × 768` ili `zoom: 1.12`:
- `Docs/stil/komandni-sto.md:15` (*„Veličine ispod su crtane za 1366 × 768, a na punom ekranu `ks-fullscreen.css` povećava okvir, ekran i dijaloge zajedno 1,12 puta. Ekran mora stati i na 1366 × 768.“*)
- `Docs/requirements/software_requirements.yaml`: `REQ-SW-1283`, `REQ-SW-1284` (`zoom 1.12` + `1366 × 768` / 125% / 150%), `REQ-SW-1295`, `REQ-SW-1337`.
- Prilikom implementacije treba prvo ažurirati ova pravila na novi standard: **isključivo `1920 × 1080` fullscreen, nativna skala `1:1`**.

---

## 3. Ciljana arhitektura na `1920 × 1080` fullscreen („Prije vs. Poslije“)

### Prije (`Država → Ekonomija` na `1920 × 1080` uz `zoom: 1.12` — **~397–430 px** potrošeno)
```text
┌──────────────────────────────────────────────────────────────────────────────────────────────────────────┐ ~72px (64×1.12)
│ Balkan 1950 │ Srbija │ Središte Mapa Država Vojska Svijet │ Potez 210 · Kase │ [Depeše] [Pauza] [Kraj]   │
├──────────────────────────────────────────────────────────────────────────────────────────────────────────┤ ~51.5px (46×1.12)
│ Pregled  Narod  [Ekonomija]  Vlada  Odnosi  Teritorija                                                   │
├──────────────────────────────────────────────────────────────────────────────────────────────────────────┤ ~51.5px (46×1.12)
│ ■ Republika Srbija (popover)                                                        [← Nazad ako postoji]│
├──────────────────────────────────────────────────────────────────────────────────────────────────────────┤ ~65px (58×1.12)
│ [Raspodjela]  Budžeti  Knjiga  Dugovi  Obaveze                                                           │
├──────────────────────────────────────────────────────────────────────────────────────────────────────────┤ ~157–190px (140–170×1.12)
│ Kasi Vojska nedostaje 124.189 EUR                                                                        │
│ [Riznica] + [Prilivi] − [Plaćanja] = [Poslije] | [Saldo]                                                 │
└──────────────────────────────────────────────────────────────────────────────────────────────────────────┘
  ↓ tek ovdje počinje stvarni radni sadržaj (~650–683 px preostalo od 1080 px)
```

### Poslije (nativno `1:1`, bez `zoom: 1.12` — cilj: **≤ 150–166 px** do sadržaja → **+144 do +264 px** prostora!)
```text
┌──────────────────────────────────────────────────────────────────────────────────────────────────────────┐ 60px
│ Balkan 1950 · Središte Mapa [Država] Vojska Svijet │ Potez 210 · U kasama │ [Depeše 2] [Pauza] [Završi]  │
├──────────────────────────────────────────────────────────────────────────────────────────────────────────┤ 42px (102px)
│ ■ Srbija ▾ │ Pregled  Narod  [Ekonomija]  Vlada  Odnosi  Teritorija                 │ ← Nazad / Ustanak  │
├──────────────────────────────────────────────────────────────────────────────────────────────────────────┤ 48–64px (150–166px)
│ [Raspodjela] Budžeti Knjiga Dugovi │ Kasi Vojska fali 124.189 EUR  [Riznica + Prilivi − Obaveze = Poslije]│
└──────────────────────────────────────────────────────────────────────────────────────────────────────────┘
  ↓ radni sadržaj počinje već oko 150–166 px (ostaje 914–930 px od 1080 px!)
```

### Ciljne brojke po ekranima (`1920 × 1080` fullscreen)

| Ekran | Sada (`zoom: 1.12`) | Cilj (nativno `1:1`) | Dobitak | Preostaje za sadržaj |
| --- | --- | --- | --- | --- |
| **Država → Ekonomija** | `~397–430 px` (`~37–40%`) | **`166 px`** (`60 + 42 + 64`, `15%`) | **`+231 do +264 px`** | **`914 px`** |
| **Država → Odnosi** | `~321 px` (`~30%`) | **`150 px`** (`60 + 42 + 48`, `14%`) | **`+171 px`** | **`930 px`** |
| **Vojska → Nabavka** | `~300 px` (`~28%`) | **`156 px`** (`60 + 42 + 54`, `14%`) | **`+144 px`** | **`924 px`** |

Ključni principi ciljanog rješenja:
1. **Dva jasna reda maksimum u okviru (`102 px` ukupno, `1:1` bez `zoom: 1.12`)** umjesto 3–4 trake.
2. **Bez dupliranja navigacije** — ako su sekcije države već u `DeskDestinations`, `StateSectionNav` se u SP/MP ne iscrtava uopšte (čuva se samo specijalan link `Ustanak` kad je država u egzilu).
3. **Ime države + popover + dugme „Nazad“ žive u drugom redu (`DeskDestinations`)** umjesto u zasebnom trećem redu `.ks-strip`.
4. **Pod-tabovi modula i sažetak idu u jedan horizontalni red** unutar zaglavlja same ploče — na punoj širini od `1920 px` nema potrebe za slaganjem u dva/tri reda.
5. **Jedna dinamička istina za `--gs-hud-height`** putem `ResizeObserver`-a u `GameShell.jsx` / `useHudHeight` hook-u (uz jednostavan CSS fallback bez 5 konkurentskih `@media` blokova).

---

## 4. Detaljan plan refaktorisanja po fazama

### Faza 1 — Brza pobjeda: ukloniti duplu navigaciju na `Država → Odnosi` (nizak rizik)
**Cilj:** odmah osloboditi **~51.5 px** na `Odnosi` i riješiti bug duple trake.

- **`frontend/src/pages/SimulationStatePage.jsx`**
  - Uključiti `relationsModule && deskKey === 'relations'` u uslov za `compactDesk` (linija 132), odnosno uvesti eksplicitan `hideSectionNav={play && desk}` flag kad `DeskDestinations` već nosi sekcije države.
  - Ne mijenjati ponašanje za **GM** (`navProfile !== 'play'`) ni za **tuđu državu** (`DiplomaticStateView`).
- **`frontend/src/utils/stateDeskUi.js`**
  - Dodati `'relations'` u `stateDeskSwitchPath` (vidi zamku 8.1 ispod!).
- **`frontend/src/components/state/StateDeskBar.jsx`**
  - Kad je `stateDesk` aktivan i nema stavki u `localGroups` (npr. nema `uprising`), ne iscrtavati prazan prostor preko cijele širine; pripremiti kontekstualni slot za premještanje u `DeskDestinations`.
  - Sačuvati `h1.visually-hidden` za pristupačnost i `StateCommandHeader` unutar popovera (`data-tour` i sve akcije: `Uredi`, `Konfederacija`, pokazatelji, vlasnik).
- **Sačuvati:** `Alt+1..9` i `[` / `]` prečice iz `useStateSectionKeys` (`SimulationStatePage.jsx:105`) i sve `data-tour` atribute.

### Faza 2 — Uklanjanje `zoom: 1.12` i centralizovano mjerenje `--gs-hud-height`
**Cilj:** nativni oštar `1920 × 1080` (`1:1`) prikaz i jedna jedina istina za visinu HUD-a.

- **`frontend/src/styles/ks-fullscreen.css`**
  - Ukloniti `zoom: var(--ks-fullscreen-scale, 1.12)` i sve povezane `calc(... / 1.12)` kompenzacije za modale i `gs-dispatch-drawer`.
  - Umjesto uvećavanja 768p dizajna, tipografiju i prorede definisati direktno za `1920 × 1080` u `ks-tokens.css` (ili zadržati čiste `px` vrijednosti iz ovog plana: `60 px + 42 px`).
- **Novi mali hook `frontend/src/hooks/useHudHeight.js`** (< 40 linija):
  - Prati `<header class="gs-hud">` preko `ResizeObserver`-a (uz guard `typeof globalThis.ResizeObserver === 'function'`).
  - Upisuje stvarnu visinu (`Math.round(entry.borderBoxSize?.[0]?.blockSize ?? el.offsetHeight)`) u `--gs-hud-height` samo kad se vrijednost promijeni.
  - Pri unmount-u čisti varijablu da ekrani van partije ne naslijede staru visinu.
- **`frontend/src/components/shell/GameHud.jsx` i `GameShell.jsx`**:
  - Proslediti `ref` na `<header>` i aktivirati `useHudHeight`.
- **CSS čišćenje:**
  - Zadržati osnovni fallback (`--gs-hud-height: 60px` / `102px`) u `game-shell.css` i ukloniti suvišne override-e (`110px`, `123.2px`, `146px`, `72px`) iz `ks-destinations.css`, `ks-shell.css` i `ks-fullscreen.css`.
  - Provjeriti sve potrošače: `game-shell-dispatch.css:8`, `game-shell-rail.css:7,10`, `ks-layout.css:6`, `simulation-map-view.css:4`, `dossier.css:34`, `relations-directory.css:47,49`, `state-shell.css:31`.

### Faza 3 — Spajanje `StateDeskBar` u `DeskDestinations` i čišćenje mrtvih breakpointa
**Cilj:** tačno **2 reda okvira (`60 px + 42 px = 102 px`)** na `1920 × 1080` fullscreen.

- **`frontend/src/components/shell/DeskDestinations.jsx` i `GameHud.jsx`**
  - Dodati opcionalan lijevi/desni kontekstualni slot (`context` / `back`) u `DeskDestinations` (swatch + ime države sa popoverom lijevo, `Nazad na mapu` / `Ustanak` desno) koristeći postojeći `HudPopover`.
  - Paziti da `playDeskNav` ostane čist (`frontend/src/utils/playDeskNav.js`) i da testovi koji provjeravaju `aria-current="page"` i `data-tour` nastave da prolaze.
- **`frontend/src/styles/ks-shell.css` i `frontend/src/styles/ks-destinations.css`**
  - Postaviti prvi red na **`60 px`** i drugi red na **`42 px`** (ukupno **`102 px`** na `1920 × 1080`).
  - Kao opciono čišćenje, ukloniti mrtva pravila za male ekrane koja se na `1920 × 1080` fullscreen nikad ne aktiviraju:
    - `ks-destinations.css:56-95` (`max-width: 1240px`, `1180px`, `1181–1450px`, `1450px` skrivanje labela `Depeše`/`Pauza`)
    - `ks-shell.css:103-117` (`max-width: 1240px`, `1020px`)
    - `ks-state-work.css:154-175` (`max-height: 600px`) i slične `max-height: 600–700px` blokove ako se potvrdi da nijedan test ne simulira mali viewport.

### Faza 4 — Kompaktno jednoredno zaglavlje unutar modula (`Ekonomija`, `Odnosi`, `Odbrana`, `Nabavka`)
**Cilj:** iskoristiti punu širinu od **`1920 px`** za horizontalni raspored umjesto gomilanja 2–3 reda iznad tabela.

- **`Ekonomija` (`StateEconomyTab.jsx`, `StateSettlementSheet.jsx`, `ks-economy.css`)**
  - Spojiti `.ks-economy-nav` u gornju traku prve ploče (inline tab bar bez spoljnog bordera i inset sjenke).
  - Prebaciti `.ks-economy-finding` + `.ks-economy-equation` u **kompaktan jednoredni strip (`~64 px` ukupno)** umjesto `157–190 px` bloka na 1080p.
- **`Odnosi` (`ks-state-page.css`)**
  - Ukloniti spoljni okvir oko `.ks-relations-nav` i ugraditi tabove + filtere u vrh lijeve ploče (`~48 px` ukupno).
- **`Nabavka` (`ks-market.css`)**
  - Spojiti `.market-head`, `.dossier-tabs`, kategorije i pretragu u jednu horizontalnu alatnu traku (`~54 px` ukupno na širini `1920 px`).
- **`Odbrana` (`ks-defense.css`)**
  - Prebaciti `Nosilac` / `Kasa Vojska` / `Premijer mijenja smjernice` u kompaktan inline red pored naslova (umjesto 3 visoke uokvirene `<dl>` kartice).

---

## 5. Rizici i mjere opreza

| Rizik | Ublažavanje |
| --- | --- |
| Gubitak `StateCommandHeader` informacija i akcija (`Uredi`, `Konfederacija`, pokazatelji) | Popover sa punim `StateCommandHeader`-om ostaje netaknut; samo se seli sa zasebne trake u kontekstualni slot `DeskDestinations`. |
| Pogrešan `top` za `Depeše` fioku ili odsječena visina mape | Uklanjanje `zoom: 1.12` + centralizovani `useHudHeight` (`ResizeObserver`) eliminišu ručno računanje i vizuelna odstupanja. |
| Pad postojećih DOM testova koji traže `.ks-strip` ili specifičan redoslijed linkova | Provjeriti `backend/test/playDeskNavUi.test.js` i `backend/test/stateDeskUi.test.js`; sačuvati iste `aria-label`, `aria-current`, `aria-keyshortcuts` i `data-tour` vrijednosti (detalji u 8.2). |
| Vizuelno smanjenje teksta kad se ukloni `zoom: 1.12` | Pri uklanjanju `zoom: 1.12` svjesno uskladiti osnovne token veličine u `ks-tokens.css` (tj. `14–16 px` body, `21–28 px` naslovi) i potvrditi čitljivost na stvarnom `1920 × 1080` monitoru. |
| Usklađivanje sa `REQ-*` i PUML dokumentacijom (`AGENTS.md`) | Tokom implementacije dopuniti `REQ-SW-1283`, `REQ-SW-1284`, `REQ-SW-1292` (i `REQ-SW-1295`, `REQ-SW-1337`), `Docs/stil/komandni-sto.md:15` te `Docs/architecture/*.puml` ako se mijenja odgovornost komponenti (`GameShell` / `StateDeskBar` / `DeskDestinations`). |

---

## 6. Pogođeni fajlovi i testovi (lista za nastavak rada)

**Komponente i hook-ovi:**
- `frontend/src/components/shell/GameShell.jsx`
- `frontend/src/components/shell/GameHud.jsx`
- `frontend/src/components/shell/DeskDestinations.jsx`
- `frontend/src/components/state/StateDeskBar.jsx`
- `frontend/src/components/state/StateEconomyTab.jsx`
- `frontend/src/components/state/economy/StateSettlementSheet.jsx`
- `frontend/src/pages/SimulationStatePage.jsx`
- `frontend/src/utils/stateDeskUi.js`
- *(novo)* `frontend/src/hooks/useHudHeight.js`

**Stilovi:**
- `frontend/src/styles/ks-fullscreen.css`
- `frontend/src/styles/ks-destinations.css`
- `frontend/src/styles/ks-shell.css`
- `frontend/src/styles/ks-state-page.css`
- `frontend/src/styles/ks-state-work.css`
- `frontend/src/styles/ks-economy.css`
- `frontend/src/styles/ks-defense.css`
- `frontend/src/styles/ks-market.css`

**Dokumentacija i testovi koji direktno dodiruju ove oblasti:**
- `Docs/stil/komandni-sto.md` (linija 15 — ukloniti zahtjev za `1366 × 768` i `zoom: 1.12`)
- `Docs/requirements/software_requirements.yaml` (`REQ-SW-1283`, `REQ-SW-1284`, `REQ-SW-1292`, `REQ-SW-1295`, `REQ-SW-1337`)
- `backend/test/playDeskNavUi.test.js`
- `backend/test/stateDeskUi.test.js`

---

## 7. Plan verifikacije (kada implementacija krene)

1. Automatski UI harness testovi: `playDeskNavUi.test.js`, `stateDeskUi.test.js`, `stateEconomyDesk.test.js`, `stateDefenseDeskUi.test.js`, `marketDeskWorkflow.test.js`, `modularityLimits.test.js`.
2. Ručna vizuelna provjera u pregledaču **isključivo na `1920 × 1080` fullscreen (zoom 100%)**:
   - **Država → Ekonomija:** ≤ `166 px` do radnog sadržaja (`≥ 914 px` slobodno), bez skrola stranice.
   - **Država → Odnosi:** ≤ `150 px` (`≥ 930 px` slobodno), bez duple navigacije ispod `DeskDestinations`.
   - **Vojska → Nabavka:** ≤ `156 px` (`≥ 924 px` slobodno), jedna čista alatna traka.
   - **Provjera oštrine i čitljivosti** nakon uklanjanja `zoom: 1.12` (tekst, SVG linije, ikonice, `Depeše` i `Pauza` labele).
3. Provjera `Depeše` fioke, mape (`/simulations/:id/map`), `StateCommandHeader` popovera, dugmeta „Nazad“, prebacivanja između dvije države na tabu `Odnosi`, tastaturnih prečica (`Alt+1..9`, `[` / `]`, `Esc`) i tutorijal markera (`data-tour`).

---

## 8. Dubinska provjera zamki, testnih ugovora i rubnih slučajeva

Dodatna provjera koda na grani `dev` (`97504e2`) otkrila je nekoliko važnih detalja koje budući implementator mora uzeti u obzir da ne bi izazvao regresije:

### 8.1. `stateDeskSwitchPath` ne uključuje `'relations'`
- Fajl: `frontend/src/utils/stateDeskUi.js:4-7`
- Trenutno:
  ```js
  return (['economy', 'government', 'defense'].includes(tab) || STATE_DESK_TABS.includes(tab)) && tab !== 'overview' ? `${path}?tab=${tab}` : path;
  ```
- **Posljedica:** Ako se `relations` doda u `compactDesk` (`SimulationStatePage.jsx:132`) bez dopune `stateDeskSwitchPath`, igrač koji vodi **dvije ili više država** i prebaci se na drugu državu dok je na tabu `Odnosi` tiho će biti vraćen na `?tab=overview` umjesto da ostane na `?tab=relations`.
- **Rješenje:** Dodati `'relations'` u listu dozvoljenih tabova u `stateDeskSwitchPath`.

### 8.2. Postojeći DOM testovi direktno provjeravaju `.ks-strip` i `.ks-destinations`
- `backend/test/stateDeskUi.test.js:104-106`:
  ```js
  assert.match(container.querySelector('.ks-strip').textContent, /Republika Primorje/);
  assert.doesNotMatch(container.querySelector('.ks-strip').textContent, /Narod/);
  assert.ok(link(container.querySelector('.ks-destinations'), 'Narod'));
  ```
  - **Posljedica:** Ako se `.ks-strip` potpuno obriše iz DOM-a bez ažuriranja testa (ili bez očuvanja klase `.ks-strip` na kompaktnom elementu), `stateDeskUi.test.js` pada.
  - **Preporuka:** Pri potpunom spajanju u `DeskDestinations` istovremeno ažurirati aserciju u `stateDeskUi.test.js` i provjeriti pristupačnost (`h1.visually-hidden`).
- `backend/test/playDeskNavUi.test.js:78-80,116-120,129`:
  - Provjerava `.ks-hud[data-ui-style="komanda"]`, `.gs-hud-state button`, prebacivanje države uz očuvanje `?from=` i tekst `.ks-destinations` (`/Nemaš državu/`) za posmatrača.
  - Sve te selektore i `aria-current="page"` / `aria-current="location"` atribute treba zadržati netaknutim.

### 8.3. `ResizeObserver` guard i interakcija sa `zoom: 1.12`
- `ResizeObserver` ne postoji u Node DOM test harness-u — obavezno provjeriti `typeof globalThis.ResizeObserver === 'function'` i imati bezbjedan cleanup (`root.style.removeProperty('--gs-hud-height')`) pri unmount-u.
- Dok `zoom: 1.12` postoji u `ks-fullscreen.css:11`, `getBoundingClientRect().height` vraća skaliranu visinu u vizuelnim pikselima (različito od ne-skaliranih CSS piksela u `offsetHeight`). Najčistije rješenje je **potpuno ukloniti `zoom: 1.12`** u Fazi 2 jer ciljni ekran više nikad nije manji od `1920 × 1080` fullscreen.

### 8.4. Mrtvo pravilo za niske ekrane u `ks-state-work.css`
- `frontend/src/styles/ks-state-work.css:154-156` ima:
  ```css
  @media (max-height: 600px) {
    .ks-state-desk .ks-strip { height: 38px; }
  }
  ```
- Pošto se ekran više nikad ne prikazuje ispod `1920 × 1080` fullscreen, ovo pravilo (kao i `@media (max-height: 600–700px)` i `@media (max-width: 1020–1450px)` u ostalim `ks-*.css` fajlovima) može biti uklonjeno u okviru čišćenja da ne unosi zabunu.

### 8.5. Usklađivanje sa zahtjevima (`AGENTS.md`) i limitom linija
- Na grani `dev` (`97504e2`), posljednji upisani ID u `Docs/requirements/software_requirements.yaml` je `REQ-SW-1347` — prvi slobodan ID je **`REQ-SW-1348`** (ponovo provjeriti prije pisanja ako u međuvremenu uđu novi PR-ovi).
- Ako se `StateDeskBar` spaja sa `DeskDestinations`, ažurirati i `Docs/architecture/` PUML dijagrame (block/class/runtime), `Docs/stil/komandni-sto.md:15` te `REQ-SW-1284` / `REQ-SW-1292` (uz `status: In Review` i `refines: REQ-002`).
- Sve izmijenjene `.js` / `.jsx` / `.css` fajlove držati modularnim (**< 200 linija**). Posebno paziti na `frontend/src/styles/ks-economy.css` (trenutno **178 linija**) i `frontend/src/pages/SimulationStatePage.jsx` (trenutno **192 linije**).

### 8.6. Preporučeni redoslijed PR-ova (ako se radi u koracima)
1. **PR 1 (brza pobjeda, minimalan rizik):** uklanjanje duple navigacije na `Država → Odnosi` (`compactDesk` + `stateDeskSwitchPath`).
2. **PR 2 (nativni `1920 × 1080` i arhitektura visine):** uklanjanje `zoom: 1.12` iz `ks-fullscreen.css`, uvođenje `useHudHeight`, čišćenje rasutih `--gs-hud-height` override-a i mrtvih `≤ 1450 px` / `max-height` pravila, sabijanje okvira na **`60 px + 42 px` (`102 px`)** + usklađivanje `Docs/stil/komandni-sto.md`.
3. **PR 3 (unutrašnje trake modula):** spajanje/sabijanje `.ks-strip`, `.ks-economy-nav`, `.ks-economy-heading`, `.ks-relations-nav`, `.ks-defense-head` i `.market-head` u jednoredna zaglavlja za punu širinu od `1920 px`.
