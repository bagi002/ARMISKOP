# Analiza problema i plan refaktorisanja: kompaktni HUD i uklanjanje duplih horizontalnih traka („Chrome tax“)

- **Povezani Issue:** [#860](https://github.com/bagi002/ARMISKOP/issues/860)
- **Bazna grana:** `dev` (`97504e2`)
- **Grana rada:** `issue-860-kompaktni-hud-i-trake`
- **Status dokumenta:** Predlog za pregled i nastavak implementacije (bez izmjena produkcionog koda u ovom PR-u)
- **Povezani ugovori:** `REQ-002`, `REQ-SW-1284`, `REQ-SW-1285`, `REQ-SW-1292`, `REQ-SW-1295`, `REQ-SW-1296`, `REQ-SW-1342`

---

## 1. Sažetak problema

Na standardnoj laptop rezoluciji **1366 × 768** (i užim prozorima do `1180 px`), aplikacija troši nesrazmjerno mnogo vertikalne visine na gornje trake, sekundarne trake, dupliranu navigaciju i uokvirena zaglavlja prije nego što igrač uopšte vidi glavni radni sadržaj (tabelu, listu odluka, predmete nabavke ili odnose).

### Izmjerena visina po ekranima (prije refaktorisanja)

| Ekran | Red 1 (HUD) | Red 2 (`DeskDestinations`) | Red 3 (`StateDeskBar` / zaglavlje modula) | Red 4 (pod-tabovi / filteri) | Red 5 (blok sažetka) | Ukupno prije sadržaja |
| --- | --- | --- | --- | --- | --- | --- |
| **Država → Ekonomija** (1366 × 768) | `64 px` | `46 px` (`--gs-hud-height: 110px`) | `46 px` (`.ks-strip`) | `~46–52 px` (`.ks-economy-nav`) + `12 px` gap | `~140–170 px` (`.ks-economy-heading`) | **~310–350 px (~45% ekrana)** |
| **Država → Odnosi** (1366 × 768) | `64 px` | `46 px` | `46 px` (`.ks-strip` + **cijeli `StateSectionNav`**) | `~48 px` (`.ks-relations-nav`) + zaglavlje `~44 px` | `~38 px` filteri | **~290 px (~38% ekrana)** |
| **Vojska → Nabavka** (1366 × 768) | `64 px` | `46 px` | `~44 px` (`.market-head`) | `~38 px` (`.dossier-tabs`) | `~34 px` kategorije + `~42 px` filteri | **~270 px (~35% ekrana)** |
| **Širi ekran (1920 × 1080)** | `64 px` (`zoom: 1.12` → `72 px`) | `46 px` (`--gs-hud-height: 123.2px`) | isto, skalirano `1.12×` | isto, skalirano `1.12×` | isto | **~350–390 px efektivno** |
| **Uži prozor (≤ 1180 px)** | `54 px` + `46 px` meni | `46 px` (`--gs-hud-height: 146px`) | `46 px` | `~46 px` | — | **sam okvir uzima 146–192 px** |

---

## 2. Konkretni uzroci u kodu

### 2.1. Dva stalna reda globalnog okvira u SP/MP
- `frontend/src/styles/ks-destinations.css:2` postavlja `--gs-hud-height: 110px` za svaki SP/MP ekran koji ima odredišta (`Država`, `Vojska`, `Svijet`).
- `frontend/src/styles/ks-destinations.css:54` povećava na `123.2px` na `1700 × 940+`.
- `frontend/src/styles/ks-destinations.css:62` povećava na **`146px`** na `max-width: 1180px` jer se `ks-nav` prebacuje u drugi red, a `DeskDestinations` ostaje treći red.
- `frontend/src/styles/ks-destinations.css:87-95` već na `max-width: 1450px` (obuhvata **1366 × 768** i **1440 × 900**) vizuelno sakriva tekstualne labele na dugmadima **`Depeše`** i **`Pauza`**, pa ostaju samo ikonice.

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
1. **Kad je `compactDesk === true`** (`overview`, `people`, `cities`, `factories`, `economy`, `defense`, `government`): iscrtava se cijeli red `.ks-strip` od **`46 px`** (`frontend/src/styles/ks-state-page.css:2`) koji za državu koja nije u egzilu sadrži **samo** swatch boje + ime države (popover za puno zaglavlje) i opciono dugme „Nazad“.
2. **Kad je `compactDesk === false`** (`relations` — **Država → Odnosi**!): `StateDeskBar` prima `stateDesk={false}`, pa iscrtava **kompletnu `StateSectionNav` listu** (`Pregled`, `Ekonomija`, `Vlada`, `Gradovi`, `Fabrike`, `MO`, `Odnosi`) **odmah ispod `DeskDestinations`** (`Pregled`, `Narod`, `Ekonomija`, `Vlada`, `Odnosi`, `Teritorija`). Igrač vidi dvije skoro iste navigacione trake jednu ispod druge.

### 2.3. Četvrti red: uokvirene pod-navigacije modula
- `Ekonomija`: `.ks-economy-nav` (`frontend/src/styles/ks-economy.css:8-18`) stoji kao zaseban boks iznad `.ks-economy-heading`.
- `Odnosi`: `.ks-relations-nav` (`frontend/src/styles/ks-state-page.css:77-92`) stoji kao zaseban uokvireni red iznad ploča.
- `Nabavka`: `.dossier-tabs` (`frontend/src/styles/ks-market.css:40-42`) je zaseban red ispod `.market-head`, a ispod njega su odmah `.ks-market-categories` i `.ks-market-filters`.
- `Odbrana`: `.ks-defense-head` + `.ks-defense-nav` (`frontend/src/styles/ks-defense.css:8-28`) zauzimaju dva puna reda iznad radne površine.

### 2.4. Krhko upravljanje visinom `--gs-hud-height`
Promjenljiva `--gs-hud-height` je trenutno ručno pregažena na **5 različitih mjesta**:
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

Svaka promjena visine jedne trake zahtijeva ručno usklađivanje svih `@media` pravila da `Depeše` fioka, mapa i sticky zaglavlja ne ostanu pomjereni ili odsječeni.

---

## 3. Ciljana arhitektura („Prije vs. Poslije“)

### Prije (Ekonomija na 1366 × 768 — ~330 px potrošeno)
```text
┌────────────────────────────────────────────────────────────────────────────┐ 64px
│ Balkan 1950 | Srbija | Središte Mapa Država Vojska Svijet | Potez | Depeše │
├────────────────────────────────────────────────────────────────────────────┤ 46px (110px)
│ Pregled  Narod  [Ekonomija]  Vlada  Odnosi  Teritorija                     │
├────────────────────────────────────────────────────────────────────────────┤ 46px (156px)
│ ■ Republika Srbija (popover)                       [← Nazad ako postoji]   │
├────────────────────────────────────────────────────────────────────────────┤ ~52px (208px)
│ [Raspodjela]  Budžeti  Knjiga  Dugovi  Obaveze                             │
├────────────────────────────────────────────────────────────────────────────┤ ~140px (348px)
│ Kasi Vojska nedostaje 124.189 EUR                                          │
│ [Riznica] + [Prilivi] - [Plaćanja] = [Poslije] | [Saldo]                   │
└────────────────────────────────────────────────────────────────────────────┘
  ↓ tek ovdje počinje stvarni sadržaj (~420 px preostalo na 768 px visine)
```

### Poslije (cilj: ≤ 140–150 px do sadržaja → **+120 do +180 px** prostora!)
```text
┌────────────────────────────────────────────────────────────────────────────┐ 56px
│ Balkan 1950 · Središte Mapa [Država] Vojska Svijet │ Potez 210 · U kasama │ [Depeše 2] [Pauza] [Završi potez]
├────────────────────────────────────────────────────────────────────────────┤ 38px (94px)
│ ■ Srbija ▾ │ Pregled  Narod  [Ekonomija]  Vlada  Odnosi  Teritorija │ ← Nazad   (ili pod-tab desno)
├────────────────────────────────────────────────────────────────────────────┤ ~42px (136px)
│ [Raspodjela] Budžeti Knjiga Dugovi │ Kasi Vojska fali 124.189 EUR  [Riznica + Prilivi − Obaveze = Poslije]
└────────────────────────────────────────────────────────────────────────────┘
  ↓ radni sadržaj počinje već oko ~145 px (ostaje ~620 px na 768 px visine!)
```

Ključni principi ciljanog rješenja:
1. **Dva jasna reda maksimum u okviru (`94–100 px` ukupno)** umjesto 3–4 trake.
2. **Bez dupliranja navigacije** — ako su sekcije države već u `DeskDestinations`, `StateSectionNav` se u SP/MP ne iscrtava uopšte (čuva se samo specijalan link `Ustanak` kad je država u egzilu).
3. **Ime države + popover + dugme „Nazad“ žive u drugom redu (`DeskDestinations`)** umjesto u zasebnom trećem redu `.ks-strip` od `46 px`.
4. **Pod-tabovi modula i sažetak idu u zaglavlje same ploče** (kompaktan horizontalni red umjesto zasebne kutije iznad kutije).
5. **Jedna dinamička istina za `--gs-hud-height`** putem `ResizeObserver`-a u `GameShell.jsx` / `useHudHeight` hook-u (uz postojeći CSS kao inicijalni fallback prije hidratacije).

---

## 4. Detaljan plan refaktorisanja po fazama

### Faza 1 — Brza pobjeda: ukloniti duplu navigaciju i suvišnu traku (nizak rizik)
**Cilj:** odmah osloboditi **~46 px** svuda i popraviti bug na `Država → Odnosi`.

- **`frontend/src/pages/SimulationStatePage.jsx`**
  - Uključiti `relationsModule && deskKey === 'relations'` u uslov za `compactDesk` (linija 132), odnosno uvesti eksplicitan `hideSectionNav={play && desk}` flag kad `DeskDestinations` već nosi sekcije države.
  - Ne mijenjati ponašanje za **GM** (`navProfile !== 'play'`) ni za **tuđu državu** (`DiplomaticStateView`).
- **`frontend/src/components/state/StateDeskBar.jsx`**
  - Kad je `stateDesk` aktivan i nema stavki u `localGroups` (npr. nema `uprising`), ne iscrtavati prazan prostor preko cijele širine; vratiti samo kontekstualni slot za premještanje u `DeskDestinations` (ili kompaktni badge + `Nazad` u gornjoj ivici prve ploče).
  - Sačuvati `h1.visually-hidden` za pristupačnost ekranskog čitača i `StateCommandHeader` unutar popovera (`data-tour` i sve akcije: `Uredi`, `Konfederacija`, pokazatelji, vlasnik).
- **Sačuvati:** `Alt+1..9` i `[` / `]` prečice iz `useStateSectionKeys` (`SimulationStatePage.jsx:105`) i sve `data-tour` atribute.

### Faza 2 — Centralizovano mjerenje `--gs-hud-height` (eliminacija CSS konflikata)
**Cilj:** ukloniti 5 paralelnih, neusklađenih `@media` blokova koji ručno pogađaju visinu HUD-a.

- **Novi mali hook `frontend/src/hooks/useHudHeight.js`** (< 40 linija):
  - Prati `<header class="gs-hud">` preko `ResizeObserver`-a.
  - Upisuje `Math.round(entry.contentRect.height)` (tj. `offsetHeight` sa borderom) u `document.documentElement.style.setProperty('--gs-hud-height', `${height}px`)` samo kad se vrijednost promijeni.
  - Pri unmount-u čisti varijablu da ekrani van partije ne naslijede staru visinu.
- **`frontend/src/components/shell/GameHud.jsx` i `GameShell.jsx`**:
  - Proslediti `ref` na `<header>` i aktivirati `useHudHeight`.
- **CSS čišćenje:**
  - Zadržati osnovni fallback (`--gs-hud-height: 64px` / `96px`) u `game-shell.css` i ukloniti suvišne override-e (`110px`, `123.2px`, `146px`, `72px`) iz `ks-destinations.css`, `ks-shell.css` i `ks-fullscreen.css`.
  - Provjeriti sve potrošače: `game-shell-dispatch.css:8`, `ks-layout.css:6`, `simulation-map-view.css:4`, `dossier.css:34`, `relations-directory.css:47,49`, `state-shell.css:31`.

### Faza 3 — Spajanje `StateDeskBar` u `DeskDestinations` i sabijanje HUD-a
**Cilj:** spustiti okvir na **~90–96 px** ukupno u SP/MP i vratiti vidljive natpise `Depeše` i `Pauza` na **1366 × 768**.

- **`frontend/src/styles/ks-shell.css` i `frontend/src/styles/ks-destinations.css`**
  - Smanjiti prvi red sa `64px` → **`56px`** i drugi red sa `46px` → **`38px`** (ukupno **`94px`** umjesto `110px`!).
  - Na `max-width: 1180px` držati kompaktniji padding/font umjesto da `ks-nav` odmah skače u treći red (`146px`), i omogućiti kontrolisan horizontalni scroll ili overflow meni „Više“ za `ks-destinations` samo ako ne stane.
  - Pomjeriti prag za skrivanje teksta `Depeše` / `Pauza` sa `max-width: 1450px` (`ks-destinations.css:87`) na `max-width: 1200px` tako da **1366 × 768** i **1440 × 900** zadrže čitljive labele.
- **`frontend/src/components/shell/DeskDestinations.jsx` i `GameHud.jsx`**
  - Dodati opcionalan lijevi/desni kontekstualni slot (`context` / `back`) u `DeskDestinations` (npr. swatch + ime države sa popoverom na lijevoj strani, `Nazad na mapu` / `Ustanak` na desnoj strani) koristeći postojeći `HudPopover`.
  - Paziti da `playDeskNav` ostane čist (`frontend/src/utils/playDeskNav.js`) i da testovi koji provjeravaju `aria-current="page"` i `data-tour` nastave da prolaze.

### Faza 4 — Kompaktno zaglavlje unutar modula (`Ekonomija`, `Odnosi`, `Odbrana`, `Nabavka`)
**Cilj:** ukinuti četvrti uokvireni red i svesti „header tax“ na minimum.

- **`Ekonomija` (`StateEconomyTab.jsx`, `StateSettlementSheet.jsx`, `ks-economy.css`)**
  - Spojiti `.ks-economy-nav` u gornju traku prve ploče (inline tab bar bez spoljnog bordera i inset sjenke).
  - Na `max-height: 820px` (obuhvata **1366 × 768**!), prebaciti `.ks-economy-finding` + `.ks-economy-equation` u **kompaktan jednoredni strip** (`~72–84 px` umjesto `140–170 px`).
- **`Odnosi` (`ks-state-page.css`)**
  - Ukloniti spoljni okvir oko `.ks-relations-nav` i ugraditi tabove u vrh lijeve ploče (`ks-talk-list` / registar) kad je moguće.
- **`Nabavka` (`ks-market.css`)**
  - Spojiti `.market-head` i `.dossier-tabs` ili premjestiti kategorije + pretragu u jednu horizontalnu alatnu traku (`flex-wrap: nowrap` na desktopu sa fleksibilnom širinom polja pretrage), štedeći **~38–46 px**.
- **`Odbrana` (`ks-defense.css`)**
  - Prebaciti `Nosilac` / `Kasa Vojska` / `Premijer mijenja smjernice` u kompaktan inline red pored naslova (umjesto 3 visoke uokvirene `<dl>` kartice).

---

## 5. Rizici i mjere opreza

| Rizik | Ublažavanje |
| --- | --- |
| Gubitak `StateCommandHeader` informacija i akcija (`Uredi`, `Konfederacija`, pokazatelji) | Popover sa punim `StateCommandHeader`-om ostaje netaknut; samo se seli sa zasebne trake od `46 px` u kontekstualni slot `DeskDestinations` (ili header ploče). |
| Pogrešan `top` za `Depeše` fioku ili odsječena visina mape | Centralizovani `useHudHeight` (`ResizeObserver`) eliminiše ručno računanje. |
| Pad postojećih DOM testova koji traže `.ks-strip` ili specifičan redoslijed linkova | Prije promjene provjeriti `backend/test/playDeskNavUi.test.js` i `backend/test/stateDeskUi.test.js`; sačuvati iste `aria-label`, `aria-current`, `aria-keyshortcuts` i `data-tour` vrijednosti. |
| Regresija na `1366 × 768` sa `zoom: 125% / 150%` | Testirati usku širinu (`~900–1090 px`) i nisku visinu (`max-height: 600–690px`) bez gubitka funkcija i bez skrola cijele stranice. |
| Usklađivanje sa `REQ-*` i PUML dokumentacijom (`AGENTS.md`) | Tokom implementacije dopuniti `REQ-SW-1292` (i po potrebi `REQ-SW-1295`, `REQ-SW-1296`, `REQ-SW-1342`) te `Docs/architecture/*.puml` ako se mijenja odgovornost komponenti (`GameShell` / `StateDeskBar` / `DeskDestinations`). |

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
- *(novo)* `frontend/src/hooks/useHudHeight.js`

**Stilovi:**
- `frontend/src/styles/ks-destinations.css`
- `frontend/src/styles/ks-shell.css`
- `frontend/src/styles/ks-fullscreen.css`
- `frontend/src/styles/ks-state-page.css`
- `frontend/src/styles/ks-state-work.css`
- `frontend/src/styles/ks-economy.css`
- `frontend/src/styles/ks-defense.css`
- `frontend/src/styles/ks-market.css`

**Postojeći testovi koji direktno dodiruju ove oblasti:**
- `backend/test/playDeskNavUi.test.js`
- `backend/test/stateDeskUi.test.js`

---

## 7. Plan verifikacije (kada implementacija krene)

1. Automatski UI harness testovi: `playDeskNavUi.test.js`, `stateDeskUi.test.js` i povezani testovi za `Ekonomiju`, `Odnose`, `Odbranu` i `Nabavku`.
2. Ručna vizuelna provjera u pregledaču na rezolucijama:
   - **1366 × 768** (cilj: ≤ `150 px` do radnog sadržaja, vidljivi natpisi `Depeše` i `Pauza`, bez duple trake na `Odnosi`)
   - **1440 × 900**
   - **1920 × 1080**
   - **≤ 1180 px** (i provjera pri uvećanju pregledača 125% / 150%)
3. Provjera `Depeše` fioke, mape (`/simulations/:id/map`), `StateCommandHeader` popovera, dugmeta „Nazad“, tastaturnih prečica (`Alt+1..9`, `[` / `]`, `Esc`) i tutorijal markera (`data-tour`).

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
  - **Preporuka:** U prvom koraku sabiti `.ks-strip` (`46 px → 28–32 px`, bez viška razmaka), ili pri potpunom spajanju u `DeskDestinations` istovremeno ažurirati aserciju u `stateDeskUi.test.js` i provjeriti pristupačnost (`h1.visually-hidden`).
- `backend/test/playDeskNavUi.test.js:78-80,116-120,129`:
  - Provjerava `.ks-hud[data-ui-style="komanda"]`, `.gs-hud-state button`, prebacivanje države uz očuvanje `?from=` i tekst `.ks-destinations` (`/Nemaš državu/`) za posmatrača.
  - Sve te selektore i `aria-current="page"` / `aria-current="location"` atribute treba zadržati netaknutim.

### 8.3. `ResizeObserver` ne postoji u Node DOM test harness-u
- Pri uvođenju `useHudHeight` (`ResizeObserver`), obavezno provjeriti `typeof globalThis.ResizeObserver === 'function'` i imati bezbjedan cleanup (`root.style.removeProperty('--gs-hud-height')`) pri unmount-u da ekrani van partije (Glavni meni, Nova igra, Editor mapa) ne naslijede staru visinu.
- **Dodatni detalj za 1920 × 1080:** `ks-fullscreen.css:11` koristi `zoom: var(--ks-fullscreen-scale, 1.12)`. Zbog toga `getBoundingClientRect().height` vraća skaliranu visinu u vizuelnim pikselima; prilikom implementacije provjeriti uživo u Chrome-u i Firefox-u kako `--gs-hud-height` u kombinaciji sa `zoom: 1.12` utiče na `top` za `.gs-dispatch-drawer` (`game-shell-dispatch.css:8`) i `height` za `.gs-content:has(> .ks-screen)` (`ks-layout.css:6`). Najčistije dugoročno rješenje je zamijeniti `zoom: 1.12` fluidnom skalom (`clamp()` / `rem`).

### 8.4. Već postojeći override za niske ekrane u `ks-state-work.css`
- `frontend/src/styles/ks-state-work.css:156` već ima:
  ```css
  @media (max-height: 600px) {
    .ks-state-desk .ks-strip { height: 38px; }
  }
  ```
- Prilikom smanjivanja desktop visine `.ks-strip` sa `46 px` na `32 px` (ili uklanjanja), obavezno ažurirati i ovo pravilo da niski ekrani ne dobiju **veću** traku od standardnih!

### 8.5. Usklađivanje sa zahtjevima (`AGENTS.md`) pri implementaciji
- Na grani `dev` (`97504e2`), posljednji upisani ID u `Docs/requirements/software_requirements.yaml` je `REQ-SW-1347` — prvi slobodan ID je **`REQ-SW-1348`** (ponovo provjeriti prije pisanja ako u međuvremenu uđu novi PR-ovi).
- Ako se `StateDeskBar` spaja sa `DeskDestinations`, ažurirati i `Docs/architecture/` PUML dijagrame (block/class/runtime) te `REQ-SW-1292` (uz `status: In Review` i `refines: REQ-002`).
- Sve izmijenjene `.js` / `.jsx` / `.css` fajlove držati modularnim (**< 200 linija**). Posebno paziti na `frontend/src/styles/ks-economy.css` (trenutno **178 linija**) i `frontend/src/pages/SimulationStatePage.jsx` (trenutno **192 linije**), da ne pređu limit pri dodavanju novih pravila.
- **Testovi koje treba pokrenuti u CI / lokalno pri implementaciji:** `backend/test/playDeskNavUi.test.js`, `backend/test/stateDeskUi.test.js`, `backend/test/stateEconomyDesk.test.js`, `backend/test/stateDefenseDeskUi.test.js`, `backend/test/marketDeskWorkflow.test.js`, `backend/test/modularityLimits.test.js`.

### 8.6. Preporučeni redoslijed PR-ova (ako se radi u koracima)
1. **PR 1 (brza pobjeda, minimalan rizik):** uklanjanje duple navigacije na `Država → Odnosi` (`compactDesk` + `stateDeskSwitchPath`) i vraćanje natpisa `Depeše` / `Pauza` na **1366 × 768** / **1440 × 900**.
2. **PR 2 (arhitektura visine):** `useHudHeight` + čišćenje rasutih `--gs-hud-height` override-a + sabijanje HUD-a na `54 px + 36 px`.
3. **PR 3 (unutrašnje trake modula):** spajanje/sabijanje `.ks-strip`, `.ks-economy-nav`, `.ks-economy-heading`, `.ks-relations-nav`, `.ks-defense-head` i `.market-head`.
