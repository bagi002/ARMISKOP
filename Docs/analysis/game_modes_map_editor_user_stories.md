# User stories: modovi igre, editor mapa, početna stranica

Cilj: uvesti **četiri moda igre**, **odvojiti editor mapa** od kreiranja partije, dati **nekoliko predefinisanih mapa** i **preurediti početnu stranicu**. Posao je namjerno razbijen na mali broj story-ja koji se mogu raditi **redom, story po story**.

## Trenutno stanje (kratko)

- Kreiranje simulacije je jedan wizard: države + inline generator/editor mape + gradovi + dekor.
- Režimi su uglavnom `single` (pun GM) i `multiplayer` (bez GM alata).
- Početna stranica (`/`) je jednostavan hero sa „Kreiraj“ i „Pregled“.

## Ciljni modovi


| Mod                | Šta igrač radi                        | GM alati         | Igrači |
| ------------------ | ------------------------------------- | ---------------- | ------ |
| **GM**             | Postojeći „single“ sandbox            | Da               | 1 (GM) |
| **GM multiplayer** | Više igrača + GM ovlašćenja (host/GM) | Da (za GM ulogu) | 2+     |
| **Single player**  | Igra jednu državu; ostalo AI          | Ne               | 1      |
| **Multiplayer**    | Postojeći mrežni mode                 | Ne               | 2+     |


> Semantiku GM uloge u „GM multiplayer“ (jedan host-GM vs svi imaju alate) precizirati u US-04 pri implementaciji; story pretpostavlja **jednog GM-a (host)** i igrače-države.



## Redosled rada

```
US-01 → US-02 → US-03 → US-04 → US-05 → US-06 → US-07 → US-08
```

Zavisnosti: **US-02** (model moda) prije pravila i UI kreiranja; **US-05/US-06** (mape) prije **US-07** (kreiranje bira mapu); **US-01** može ići prvi kao ulaz, ali CTA-ovi se dopunjuju kako modovi i editor stignu.

---



## US-01 — Preurediti početnu stranicu

**Kao** igrač,  
**želim** jasnu početnu stranicu sa ulazima u igru, mape i postojeće partije,  
**da** odmah biram šta radim umjesto starog „Kreiraj / Pregled“ para.

### Opseg

- Nova kompozicija `/` (hero + glavni CTA-ovi).
- Ulazi (makar kao stub linkovi dok ostali story-ji nisu gotovi):
  - Nova igra
  - Editor mapa
  - Moje / postojeće simulacije
- Kratki opisi četiri moda (tekstualno), bez pune logike moda.



### Van opsega

- Pun wizard kreiranja, editor mapa, backend moda.



### Acceptance

- [ ] Početna nije više stari „Sta dobijas odmah / Sledece faze“ panel.
- [ ] Vidljivi su CTA za novu igru, editor mapa i listu simulacija.
- [ ] Četiri moda su imenovana i ukratko objašnjena na početnoj.

---



## US-02 — Model četiri moda simulacije

**Kao** sistem,  
**želim** jedinstveno polje moda sa četiri vrijednosti,  
**da** kreiranje, autorizacija i UI znaju koji je režim partije.

### Opseg

- Proširiti `simulations.mode` (ili ekvivalent) na: `gm` | `gm_multiplayer` | `single` | `multiplayer`.
- Migracija postojećih zapisa: današnji `single` → `gm`, današnji `multiplayer` → `multiplayer`.
- API kreiranja / čitanja vraća i prihvata nova imena; lista simulacija prikazuje mod.
- Matrica pravila (dokument + kod stub): ko smije GM alate, ko bira državu, kako ide „sledeći potez“.



### Van opsega

- Potpuna promjena svih GM ekrana; detaljna single-player AI petlja.



### Acceptance

- [ ] Četiri moda su validna u bazi i API-ju.
- [ ] Stare simulacije se ispravno mapiraju.
- [ ] Postoji jedna tabela pravila (GM alati da/ne, multiplayer ready da/ne, izbor države).

---



## US-03 — Single player bez GM alata

**Kao** igrač u **Single player** modu,  
**želim** da igram jednu državu bez GM alata,  
**da** partija bude „igra“ a ne sandbox.

### Opseg

- Pri kreiranju: izbor moda Single player + izbor **jedne** igračke države (ostale AI).
- U partiji: ista ograničenja pristupa kao multiplayer vlasnik države (nema GM mutacija tuđeg).
- „Sledeći potez“ kao u današnjem single toku (jedan igrač pokreće potez); AI i dalje radi u fazama poteza.



### Van opsega

- Novi AI balans; lobby; editor mapa.



### Acceptance

- [ ] Nova single-player partija nema GM alate za igrača.
- [ ] Igrač upravlja samo svojom državom / vojskom / gradovima (kao vlasnik).
- [ ] Ostale države ostaju pod AI mandatom / postojećim AI tokom.

---



## US-04 — GM i GM multiplayer

**Kao** GM,  
**želim** zadržati pun sandbox (**GM**) i imati mrežni sandbox (**GM multiplayer**),  
**da** mogu testirati i moderirati partije.

### Opseg

- **GM**: ponašanje = današnji `single` (svi GM alati, jedan korisnik).
- **GM multiplayer**: više igrača + države kao u multiplayeru; **host (ili označeni GM)** zadržava GM alate; obični igrači kao u multiplayeru.
- „Sledeći potez“: uskladiti (npr. GM može forsirati potez **ili** čeka ready svih — odluka u implementaciji, dokumentovati u REQ).
- UI kreiranja: izbor moda GM / GM multiplayer + (za GM MP) igrači i dodjela država.



### Van opsega

- Single player; katalog mapa.



### Acceptance

- [ ] GM partija = funkcionalni ekvivalent današnjeg single sandboxa.
- [ ] GM multiplayer: ≥2 igrača, dodjela država, GM alati dostupni GM ulozi, ne običnim igračima.
- [ ] Postojeći multiplayer (bez GM) i dalje radi kao poseban mod.

---



## US-05 — Katalog predefinisanih mapa

**Kao** igrač,  
**želim** nekoliko gotovih mapa pri kreiranju igre,  
**da** ne moram svaki put generisati svijet.

### Opseg

- Entitet / paket **map template** (ime, opis, seed/layout JSON, preporučeni broj država, thumbnail ako je jeftino).
- **Najmanje 3** ugrađene mape (npr. mali arhipelag, srednji kontinent, veliki svijet) — mogu koristiti postojeće seedove / ALFA-like layout.
- API: lista template-a (read-only za igru).



### Van opsega

- Pun vizuelni editor; custom upload od korisnika.



### Acceptance

- [ ] ≥3 predefinisane mape dostupne preko API-ja.
- [ ] Svaka ima stabilan ID, ime, opis i podatke dovoljne za start partije.
- [ ] Template se može učitati bez prolaska kroz stari inline generator.

---



## US-06 — Editor mapa kao odvojena sekcija

**Kao** autor mapa,  
**želim** editor mapa van „Nova igra“,  
**da** pravim/čuvam mape nezavisno od partije.

### Opseg

- Ruta tipa `/maps` / `/maps/editor` (i eventualno lista sačuvanih).
- Premjestiti postojeći `MapLayoutEditor` + dekor tok iz create-wizard-a u editor.
- Čuvanje custom mape u katalog (baza ili fajlovi) — bar „sačuvaj kao template“.
- Sa početne (US-01) link vodi ovdje.



### Van opsega

- Balans država/vojski; online share store.



### Acceptance

- [ ] Mapa se može napraviti/sačuvati **bez** kreiranja simulacije.
- [ ] Create-wizard više nije primarno mjesto za crtanje mape od nule.
- [ ] Sačuvana mapa se pojavi u katalogu (US-05).

---



## US-07 — Kreiranje igre: izbor mape umjesto generisanja

**Kao** igrač,  
**želim** pri „Nova igra“ da izaberem mod + mapu + države/igrače,  
**da** start bude brz i jasan.

### Opseg

- Novi create tok:
  1. Izbor **moda** (4)
  2. Izbor **mape** (predefinisane + eventualno custom iz editora)
  3. Države / dodjela (zavisno od moda; na mapi države već mogu biti ugrađene ili se mapiraju)
  4. Potvrda → kreiraj simulaciju
- Ukloniti (ili sakriti) korake inline generisanja mape / teškog layout editora iz create toka.
- Backend `createSimulation` prima `mode` + `mapTemplateId` (ili ekvivalent).



### Van opsega

- Sam editor (US-06); duboki AI setup.



### Acceptance

- [ ] Nova igra **zahtijeva** izbor mape iz kataloga.
- [ ] Nijedan obavezan korak create toka ne otvara stari „generiši kontinent“ editor.
- [ ] Za sva 4 moda create tok poštuje pravila iz US-02–US-04.

---



## US-08 — Multiplayer (postojeći) usklađen sa novim ulazom

**Kao** igrač u **Multiplayer** modu,  
**želim** isti mrežni doživljaj kao danas, ali preko novog create/home toka,  
**da** ništa ne regressuje.

### Opseg

- Provjera: ready / potez, vlasništvo entiteta, bez GM alata.
- Ulaz sa početne i create wizarda u mod `multiplayer`.
- Lista partija: badge moda; join / izbor igrača kao danas.



### Van opsega

- Novi matchmaking; voice; account server.



### Acceptance

- [ ] Scenario „2+ igrača, bez GM, svi ready → potez“ prolazi kao prije.
- [ ] GM alati ostaju isključeni u ovom modu.
- [ ] Partije kreirane starim `multiplayer` i dalje se otvaraju.

---



## Predloženi sprint redosled (epic mape + modovi)

| # | Story | Ishod |
|---|--------|--------|
| 1 | US-01 | Nova početna (ulaz) |
| 2 | US-02 | 4 moda u modelu |
| 3 | US-05 | 3+ gotove mape |
| 4 | US-06 | Editor odvojen |
| 5 | US-07 | Create = mod + mapa |
| 6 | US-03 | Single player |
| 7 | US-04 | GM + GM multiplayer |
| 8 | US-08 | Multiplayer regresija / polish |

US-05 prije US-06 ako prvo hardkodujemo 3 mape. Gornji redosled favorizuje **brz create sa gotovim mapama**.

**Korekcije SP/MP (US-09…)** rade se **upareno** sa US-02/US-03/US-08 (ne čekati kraj mape): vidi ažurirani redosled na dnu dokumenta.

---

# Duboka analiza: Single vs Multiplayer (UI/UX + mehanike)

Analiza današnjeg koda i REQ-SW-227…232, fokus: šta se lomi ili osjeća krivo kad se igra **kao država** (ciljni Single player / Multiplayer) umjesto **kao GM**.

## 1. Matrica danas

| Dimenzija | Današnji `single` (= budući GM) | Današnji `multiplayer` |
|-----------|----------------------------------|-------------------------|
| Identitet | Nema sjedišta; `ownsState` → uvijek true | Seat u `localStorage` + `X-Player-Id` |
| GM alati | Sve otvoreno | Backend `gmDisabled` / deny tabela |
| Potez | Jedan klik `POST /next-turn` + odobrenje bitaka | Ready svih → auto obracun bitaka |
| Diplomatija UI | GM šalje/odgovara | **Potpuno read-only** (`canAct = !isMultiplayer`) |
| Predlozi (kredit/mir/saveznik) | N/A (odmah) | Inbox u MultiplayerBar |
| Osvežavanje | Lokalni state | Poll 4s + **full `location.reload`** na novi potez |
| AI kompanije | GM može edit | Zabranjeno |
| Pending odluke | Modal na home za **sve** otvorene | Isti endpoint `allowAny` — nema filtera po vlasniku |

Ključni fajlovi: `multiplayerGate.js`, `authorizationRules.js`, `MultiplayerContext.jsx`, `SimulationHomePage.jsx`, `MultiplayerBar.jsx`, `StateRelationsTab.jsx`, `usePendingDecisionQueue.js`.

## 2. Šta radi dobro

- Deklarativna auth tabela na backendu (mutacije bez pravila = deny).
- Vlasništvo država/vojski/gradova u UI (tabele bez linka, OwnedEntityRoute).
- Ready / povuci ready; bitke bez modal odobrenja u MP.
- Predlozi za kredit / mir / ulazak saveznika (HTTP 202).
- UN glasovi/predlozi ograničeni na svoje države.
- Mapa: `canCommand: ownsState` za naredbe i vazdušne baze.

## 3. Kritični problemi (P0)

### P0-A — Nema pravog „igraj jednu državu“ u single
Današnji single je **GM sandbox**. `MultiplayerContext` za non-MP vraća `ownsState: () => true`.  
Ciljni **Single player** mora dijeliti **isti ownership model** kao MP (jedan „seat“ / playerStateId), inače GM alati i tuđi ekrani curе.

### P0-B — Diplomatija mrtva u multiplayeru
UI forsira `canAct = !isMultiplayer` na stranici Diplomatija i kartici Odnosi, uz poruku „dok nema ministra“. Backend i dalje `denyWith(DIPLOMACY_GM_ONLY)` za `POST /diplomacy/*`.  
U praksi: **igrač-država ne može diplomirati ni kad ima ministra / pending odluke** — rupa u odnosu na rat/mir koji idu drugim putevima (premijer, predlozi).

### P0-C — Pending odluke nisu scoped po igraču
`GET /pending-decisions/open` = `allowAny`; home modal puni **sve** otvorene odluke simulacije. U MP (i budućem SP) igrač može vidjeti / pokušati riješiti tuđe odluke; ili AI odluke svih država smetaju „igri kao jedna država“.

### P0-D — Seat bez zaključavanja
Dva klijenta mogu izabrati **isti** seat (`localStorage`, bez server lock / claim). Nema PIN/auth (namjerno LAN), ali treba bar **upozorenje + soft claim** ili „seat zauzet“.

### P0-E — Full page reload na potez
`MultiplayerBar` radi `location.reload()` — gubi scroll, otvorene panele, loš UX; treba soft refresh (context reload + event), kao single `onAdvanced`.

## 4. Važni UX/mehanika gapovi (P1)

| ID | Problem | Zašto boli |
|----|---------|------------|
| P1-1 | Početna zastarjela („Sledece faze projekta“) | Ne vodi u modove / mapu / partije |
| P1-2 | Create wizard = države + generator mape + dekor | Predug za „samo zaigraj“; miješa authoring i play |
| P1-3 | Lista partija: badge samo za `multiplayer` | GM/SP/GM-MP neće biti čitljivi |
| P1-4 | Ready dugme i na home i u baru | Duplikat CTA; zbunjuje |
| P1-5 | Nema lobby / „čekam igrače“ prije starta | Partija odmah „u toku“; kasni join = usred rata |
| P1-6 | Spectator / gledaj bez seat-a | Samo picker; nema read-only gledanja |
| P1-7 | Hronika „Moje države“ OK, ali home top-statovi globalni | Igrač ne vidi „moji“ KPI na home |
| P1-8 | Bitke: SP bira obracun, MP auto | OK mehanički; UI ne objašnjava zašto nema modal u MP |
| P1-9 | AI generali mogu gaziti osjećaj kontrole | Treba jasan issuedBy=player lock (već djelimično) + UI badge „AI / ti“ |
| P1-10 | Konfederacija / UN / okupacija | Složena pravila vlasništva; UX rijetko objašnjava zašto grad nije klikabilan |

## 5. Mehanike koje **moraju** razlikovati 4 moda

| Mehanika | GM | GM-MP | Single player | Multiplayer |
|----------|----|-------|---------------|-------------|
| Izmjena tuđe države / mape / battle rules | Da | Samo GM uloga | Ne | Ne |
| Ownership filter UI | Ne | Da (igrači); GM bypass | Da (moja država) | Da |
| Potez | Direktno + battle modal | Ready **ili** GM force | Direktno (+ modal?) | Ready, auto battle |
| Diplomatija igrača | GM radi sve | Igrač svoje; GM override? | Igrač svoje | Igrač svoje (treba otključati) |
| Predlozi pristanka | Ne | Da (+ GM resolve?) | Ne (samo AI / instant) | Da |
| Pending odluke | Sve / GM | Samo svoje (+ GM vidi sve?) | Samo svoje | Samo svoje |
| AI ostale države | Opciono (mandati) | Da za AI države | Obavezno | Da za AI države |
| Kompanije edit | Da | GM only | Ne | Ne |

## 6. Preporučene korekcije (sažeto)

1. Uvesti **play-as-state** sloj zajednički za SP i MP (ownership + hide GM), odvojeno od GM moda.
2. Otključati diplomatiju vlasniku države (UI + auth), uskladiti sa ministrom / pending.
3. Filtrirati pending odluke i home queue po `ownsState`.
4. Soft refresh umjesto `location.reload`; jedan jasan Ready CTA.
5. Seat claim + upozorenje na sudar; opciono spectator.
6. Lista + home: badge moda, „nastavi kao …“, KPI moje države.
7. Create: odvojiti map authoring; play path = mod + mapa + država/igrači.
8. Tekstualni coaching u MP (zašto nema battle modal, šta znači ready, šta je predlog).

## 7. Rizici ako se „samo skine GM“ za Single player

- Igrač i dalje vidi State editor / kreiranje država / battle rules ako UI ostane na `!isMultiplayer`.
- Pending i diplomatija ostaju GM-centrične.
- AI mandate off na igračkoj državi mora biti eksplicitno pri create (već seed pattern).
- Bez seat/ownership, svaki `ownsState() => true` vrati sandbox.

---

# User stories: korekcije UI/UX i mehanika (SP / MP)

Ovi story-ji dopunjuju US-01…08. Prioritet: **P0 prvo**, uz US-02/US-03.

---

## US-09 — Zajednički „play-as-state“ sloj (SP + MP)

**Kao** igrač u Single player ili Multiplayer,  
**želim** da UI i API tretiraju da upravljam samo svojom državom,  
**da** se ne ponašam kao GM.

### Opseg
- Ownership kontekst i za `single` (playerStateIds / virtual seat), ne samo `mode === 'multiplayer'`.
- GM alati (`StateEditor`, battle rules edit, map POST, company edit, …) vezani za **mod GM / GM-MP ulogu**, ne za `!isMultiplayer`.
- Frontend: zamijeniti gola `!isMultiplayer` sa `canUseGmTools` / `ownsState`.

### Acceptance
- [ ] U SP i MP, `ownsState` je false za tuđe države.
- [ ] GM dugmad nestaju u SP/MP; ostaju u GM.
- [ ] Postojeći MP auth i dalje prolazi.

---

## US-10 — Diplomatija za vlasnika države

**Kao** igrač-država,  
**želim** da šaljem/odgovaram na diplomatske ponude za svoju državu,  
**da** MP/SP nisu read-only diplomacija.

### Opseg
- Skinuti `canAct = !isMultiplayer`; koristiti `ownsState(stateId)`.
- Backend: zamijeniti blanket `DIPLOMACY_GM_ONLY` pravilima vlasništva (kao rat/UN).
- Uskladiti sa pending odlukama ministra / premijera (jedan izvor istine).

### Acceptance
- [ ] Vlasnik može ponuditi sporazum / odgovoriti na ponudu svoje države.
- [ ] Tuđi igrac ne može.
- [ ] GM u GM modu i dalje može sve.

---

## US-11 — Pending odluke samo za moje države

**Kao** igrač,  
**želim** da red odluka na home / state pokazuje samo moje države,  
**da** ne rješavam AI/tuđe.

### Opseg
- Filter `listOpenPendingDecisions` (query by player / stateIds) + UI filter.
- Answer endpoint već treba `paramState` — potvrditi; zabraniti tuđe.
- SP: isto pravilo.

### Acceptance
- [ ] Home modal ne nudi tuđe/AI-only odluke van ownership-a.
- [ ] 403 na answer za tuđu državu u MP/SP.

---

## US-12 — Soft refresh poslije multiplayer poteza

**Kao** MP igrač,  
**želim** da se podaci osvježe bez reload cijele stranice,  
**da** ne gubim kontekst.

### Opseg
- Zamijeniti `location.reload` u `MultiplayerBar` eventom / context reload (ownership, status, announceTurnAdvanced).
- Zadržati banner „Novi potez“.

### Acceptance
- [ ] Novi potez ne radi full reload.
- [ ] Datum/potez i mape se ažuriraju kod svih klijenata.

---

## US-13 — Seat claim i sudar identiteta

**Kao** LAN igrač,  
**želim** jasno ko sjedi na kom mjestu i upozorenje ako je mjesto zauzeto,  
**da** dva klijenta ne dijele isti seat neznajući.

### Opseg
- Server-side `claimed_by` / heartbeat ili „last seen“ po playerId.
- UI: „zauzeto“ / potvrda „ipak sjedi“.
- Opciono kasnije: spectator bez claim-a (US-16).

### Acceptance
- [ ] Drugi klijent vidi da je seat već aktivan.
- [ ] I dalje bez pravog account servera (LAN OK).

---

## US-14 — Home i lista partija orijentisani na igru

**Kao** igrač,  
**želim** na listi i home partije da vidim mod, moju državu i jasan „Nastavi“,  
**da** brzo uđem u igru.

### Opseg
- Badge sva 4 moda na `SimulationsListPage`.
- Na Simulation home (SP/MP): KPI / kartice **mojih** država; Ready samo jednom (bar ili hero, ne oba zbunjujuće).
- Kratki hint: „Potez kad svi spremni“ / „Odobri bitke pa potez“.

### Acceptance
- [ ] Lista razlikuje GM / SP / MP / GM-MP.
- [ ] Home SP/MP nije GM dashboard tuđih top-statova bez konteksta „moje“.

---

## US-15 — Objašnjenje poteza i bitaka po modu

**Kao** igrač,  
**želim** da znam zašto nema / ima odobravanje bitaka i šta Ready radi,  
**da** ne mislim da je bug.

### Opseg
- Inline help / jedan panel na home i uz Ready.
- Tekst za SP (modal bitaka) vs MP (auto predlog).

### Acceptance
- [ ] Vidljiv copy prije prvog poteza u MP i SP.
- [ ] Nema promjene mehanike, samo UX.

---

## US-16 — Spectator i kasni ulazak (P2)

**Kao** posmatrač ili kasni igrač,  
**želim** ući read-only ili zauzeti slobodan seat,  
**da** LAN partija ne bude zatvorena.

### Opseg
- Read-only bez `X-Player-Id` mutacija (već djelimično).
- UI „Samo gledaj“ na seat pickeru.
- Kasni join: seat slobodan → claim; nema retrospektivnog „nadoknadi poteze“.

### Acceptance
- [ ] Spectator vidi mape/tabele, ne može Ready/mutacije.
- [ ] Slobodan seat se može uzeti usred partije.

---

## US-17 — Lobby / start partije (P2)

**Kao** host,  
**želim** fazu „čekamo igrače“ prije prvog poteza,  
**da** svi krenu zajedno.

### Opseg
- Status `lobby` | `running` na simulaciji.
- Start dugme (host/GM) ili „svi claimovali seat“.
- Do starta: bez Ready-poteza / ograničene mutacije.

### Acceptance
- [ ] MP partija ne obrađuje prvi potez dok nije startovana.
- [ ] UI pokazuje ko još nije ušao.

---

## US-18 — AI vs igrač jasno na mapi i vojski

**Kao** igrač,  
**želim** da vidim koje jedinice/naredbe su moje a koje AI,  
**da** znam šta smijem dirati.

### Opseg
- Badge / filter „Moje naredbe“ vs „AI general“.
- Poštovati `issuedBy=player` lock; SP ista pravila na igračkoj vojsci.

### Acceptance
- [ ] Igrač ne gubi ručne naredbe tiho zbog AI overwrite.
- [ ] UI pokazuje izvor naredbe.

---

## Ažurirani redosled (mape + korekcije)

| Faza | Story-ji | Fokus |
|------|----------|--------|
| A Ulaz | US-01, US-14 | Početna + lista |
| B Model | US-02, US-09 | 4 moda + play-as-state |
| C Play rules | US-10, US-11, US-12, US-13 | Diplomatija, pending, refresh, seat |
| D Mape | US-05, US-06, US-07 | Katalog, editor, create |
| E Modovi play | US-03, US-04, US-08 | SP, GM/GM-MP, MP regresija |
| F UX polish | US-15, US-18 | Copy + AI badge |
| G Kasnije | US-16, US-17 | Spectator, lobby |

---

## Napomene za REQ / implementaciju

- High-level: proširiti REQ-004, REQ-005, REQ-036; novi HL za modove, editor mapa i play-as-state.
- Softverski REQ + PUML **po story-ju** pri implementaciji.
- Ne pokretati build/run u agent toku; testovi uz svaki story.

---

## Otvorena pitanja

1. U GM multiplayer: da li samo host ima GM alate, ili se bira „GM igrač“?
2. Da li predefinisane mape već nose države/boje/gradove, ili create puni slotove?
3. Da li custom mape iz editora smiju u multiplayer odmah?
4. Single player battle modal: zadržati GM-like odobravanje ili auto kao MP?
5. Diplomatija: samo uz uključen mandat ministra, ili uvijek vlasnik države (kao rat)?

