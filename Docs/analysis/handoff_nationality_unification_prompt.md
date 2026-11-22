# Handoff prompt: nacionalnosti + udio rođenih + ujedinjenje država

Kopiraj cijeli ovaj dokument (od sekcije „PROMPT ZA AGENTA“ naniže) drugom agentu / osobi. Autor zahtjeva: vlasnik projekta ARMISKOP. Implementacija treba pratiti `AGENTS.md` (requirements → PUML → kod → README → status In Review). **Ne pokretati build/run aplikacije** — to radi čovjek.

---

## PROMPT ZA AGENTA

### Cilj

Implementiraj u projektu ARMISKOP (repo root) kompletnu funkcionalnost:

1. **Nacionalnost kao zaseban entitet** (nije više ID države).
2. **Titularna nacionalnost svake države** (tačno jedna).
3. **Udio rođenih po nacionalnosti po gradu** (novi „bar“ / raspodjela) + ulaganje države da poveća udio svoje nacije.
4. **Validacija scenarija**: bez definisanih nacionalnosti scenarij se **ne smije** pokrenuti.
5. **Realan Balkan 1960** (i ostali scenariji sredi rukom u istom PR-u; Balkan maksimalno realno).
6. **Ujedinjenje država** (nova diplomatska mehanika).
7. **GUI** što treba (editor mape, wizard, grad, statistika, diplomatija).

Ne radi samo backend; GUI je u opsegu. Prati postojeći stil koda, modularnost (<200 linija po fajlu gdje je moguće), i workflow iz `AGENTS.md`.

---

### Kontekst: šta danas postoji (mora se zamijeniti / proširiti)

- High-level: `REQ-033` (Nacionalnost stanovništva), `REQ-034` (selidba), `REQ-035` (egzil/ustanak), `REQ-043` (diplomatija).
- Softverski: `REQ-SW-209` i povezani — sastav grada je `simulation_city_nationalities` sa **`nationality_state_id` = id države**.
- Shared: `shared/economy/nationalityPolicy.js` — `Map(nationalityStateId → broj)`.
- Rođenja / okupacija / egzil / ustanak pretpostavljaju „nacionalnost = država“.
- Scenario mape: `shared/game/mapScenario.js` + JSON u `backend/src/presets/maps/` (npr. `balkan-1960.json`).
- Konfederacija već postoji (više država) — **to nije ujedinjenje**.

---

### A. Model nacionalnosti

1. Nacionalnost ima:
   - **naziv** (obavezno),
   - **boja** (opciono, za mapu / grafikone / legende).
   - Nema zastave, opisa ni drugih polja osim ako su tehnički potrebni (id/ključ).

2. Katalog nacionalnosti živi u **scenariju mape** i pri kreiranju partije **slika se u simulaciju** (tabela tipa `simulation_nationalities`).

3. Svaka država ima tačno **jednu titularnu** nacionalnost (`state.nationalityId` → zapis iz kataloga simulacije).

4. **Nacionalnost se ne može stvoriti tokom igre.** Smiju nastajati nove države, ali nacionalnost se **bira isključivo iz postojećeg kataloga** simulacije.

5. Ko bira nacionalnost nove države:
   - **Igrač** — uvijek eksplicitno bira postojeću.
   - **AI / konfederacija / automatsko stvaranje države** — takođe bira **postojeću** (nikad ne inventiše novu). Pravilo izbora za AI dokumentuj (npr. titularna većinske članice, ili najčešća u teritoriji, ili fiksno iz scenarija).

6. Konfederacija (holding država) **ima svoju** titularnu nacionalnost — bira jednu od postojećih u katalogu.
   - Primjer Balkan 1960: FNR Jugoslavija ima nacionalnost **„Jugosloveni“** (ili „Jugoslovenska“), čak i ako **nijedan grad nema većinu** te nacionalnosti; eventualno mali udio u bar-u rođenih (~1%) negdje je OK, ali titularna KF i dalje postoji.

7. Scenario **bez** definisanog kataloga nacionalnosti + mapiranja država → **ne može se pokrenuti** (validacija šablona / kreiranja partije → 400 + jasna poruka). Nema tihog fallback-a na `stateId`.

---

### B. Stanovništvo grada vs udio rođenih

Razlikuj **dva** pojma po gradu:

| Pojam | Značenje |
|--------|----------|
| **Sastav stanovništva** | Koliko ljudi koje nacionalnosti **živi** u gradu (postojeći sastav, migracije, itd.). |
| **Udio / shema rođenih** | Novi bar: od **novo rođenih** u gradu, koji % ide kojoj nacionalnosti. |

Pravila rođenja:

- Raspodjela novorođenih = shema grada (npr. 70% Srbi, 20% Hrvati, 10% Muslimani → tako se dijele novi stanovnici).
- **Nije** automatski „svi rođeni = titularna vlasnika“.
- Pri kreiranju **praznog** scenarija u editoru: default shema može biti 100% titularna vlasnika grada.
- U **postojećim** scenarijima (posebno Balkan) shemu podesi **realno**, ne na 100% vlasnika.

Ulaganje u asimilaciju / udio rođenih:

- Država može u **svakom gradu** (koji drži? — vidi otvorena pitanja ispod ako nije eksplicitno; pretpostavka: gradove koje **zvanično ili okupacijom drži**, uskladi sa postojećim pravilima ulaganja u infrastrukturu) ulagati novac da **poveća udio svoje titularne nacionalnosti** u shemi rođenih.
- Udio raste dok ne dostigne **100%**.
- Novac za sada ide iz **budžeta / kase infrastrukture** (isti izvor kao ulaganje u infrastrukturu grada, ili jasno vezan na tu kasu).
- UI: bar / kontrola na gradu koja pokazuje udio rođenih po nacionalnosti + akcija ulaganja.

Ostalo (selidba, okupacija, egzil, ustanak, kazna okupacije >50% „svoje“ nacije):

- Zadrži postojeću mehaniku, ali zamijeni `nationality_state_id` → `nationality_id` (katalog).
- Nacionalnost stanovnika se i dalje **ne mijenja** osvajanjem / mirom / selidbom (REQ-033 duh ostaje).
- „Svoja“ nacija države = **titularna** nacionalnost te države.

---

### C. Scenario / mapa / Balkan

U JSON scenariju (i validaciji) dodaj otprilike:

```json
"nationalities": [
  { "id": "serb", "name": "Srbi", "color": "#...." },
  { "id": "croat", "name": "Hrvati", "color": "#...." },
  { "id": "yugoslav", "name": "Jugosloveni", "color": "#...." }
],
"stateNationalities": {
  "FNR Jugoslavija": "yugoslav",
  "NR Srbija": "serb",
  "NR Hrvatska": "croat"
},
"cities": {
  "...cityKey ili name...": {
    "birthNationalities": { "serb": 70, "croat": 20, "muslim": 10 }
  }
}
```

(Prilagodi tačan oblik postojećem formatu šablona mape — ključevi gradova, boje, itd. — ali semantika mora biti ista.)

Obavezno:

- Validacija: zbir `birthNationalities` = 100 (ili normalizuj uz strogu validaciju).
- Svaka država u šablonu mora imati `stateNationalities` unos.
- Svaki ključ u `birthNationalities` / `stateNationalities` mora postojati u `nationalities`.
- Scenario bez ovoga → ne može start partije.

**Balkan 1960** (`balkan-1960.json`): uradi maksimalno realno (Srbi, Hrvati, Slovenci, Muslimani/Bošnjaci, Makedonci, Crnogorci, Albanci, Bugari, Rumuni, Grci, Jugosloveni za KF, manjine gdje ima smisla). Gradovi: realniji sastav **živih** i **rođenih** (ne svi 100% titularni). Ostale preset mape takođe sredi da prođu validaciju; Balkan je prioritet kvaliteta.

---

### D. Ujedinjenje država (nova mehanika)

Nova akcija u **odnosima / diplomatiji** (pored sporazuma).

**Uslovi (svi):**

1. Obje države imaju **istu titularnu** nacionalnost (npr. Srbija i RS → Srbi).
2. Odnos A↔B dovoljno dobar — predloži prag **+60** (ako u kodu već postoji konvencija za „dobre odnose“, uskladi; dokumentuj u SW req).
3. Nisu u ratu jedna protiv druge.
4. Ostala ograničenja (KF, MP sjedišta) riješi konzistentno i dokumentuj:
   - Ako je jedna članica KF: ili mora prvo izaći, ili se ujedinjenje zabranjuje dok je članica — **izaberi jedno, napiši u req, implementiraj**.
   - Multiplayer: ako igrač vodi jednu a AI/drugi igrač drugu — predlagač / veća država / vlasnik domaćina dobija kontrolu; dokumentuj pravilo.

**Ishod (tvrdo spajanje u jednu državu):**

- Domaćin = predlagač (ili izbor u ponudi — dokumentuj).
- Teritorija, gradovi, vojske, relevantni budžeti/ugovori prelaze na domaćina.
- Apsorbovana država prestaje biti igriva država (nije konfederacija, nije savez).
- Sastav stanovništva i sheme rođenih **ostaju** (nacionalnosti se ne „pretvaraju“).
- Hronika / poruka o ujedinjenju.
- AI: može prihvatiti/odbiti po pravilu (ista nacija + odnos + snaga).

**Nije ujedinjenje:** konfederacija, savez, aneksija mirom/ratom.

---

### E. GUI (u opsegu ovog zadatka)

- Editor mape / scenario: katalog nacionalnosti; titularna po državi; shema rođenih po gradu.
- Wizard / kreiranje države u igri: izbor postojeće nacionalnosti (obavezno).
- Stranica grada: sastav stanovništva + **bar udjela rođenih** + ulaganje (infrastruktura kasa).
- Statistika / legende: ime i boja **nacionalnosti**, ne države-kao-nacije.
- Diplomatija / Odnosi: akcija „Ponudi ujedinjenje“ + uslovi / razlog zabrane.
- Play navigacija i ownership: uskladi sa MP pravilima posle ujedinjenja.

---

### F. Requirements i arhitektura (obavezno po AGENTS.md)

1. Pročitaj `Docs/requirements/high_level_requirements.yaml` — ažuriraj/proširi high-level samo ako čovjek već ima HL; AI piše **softverske** req sa `refines` (npr. novi REQ-SW za katalog nacionalnosti, birth mix + invest, validaciju scenarija, ujedinjenje). Ažuriraj `REQ-033` / SW nasljednike tako da više ne kažu „nacionalnost = država“.
2. Ažuriraj `Docs/architecture/{runtime,class,block}_diagram.puml`.
3. Status implementiranih / izmijenjenih SW (+ povezani HL status ako si dirao SW) → **In Review**.
4. Ažuriraj `README.md` (pokretanje/korišćenje relevantnih dijelova).
5. Testovi (backend) za: validaciju scenarija, rođenja po shemi, ulaganje udjela, ujedinjenje uslova i ishoda, migraciju starog modela ako treba.

Migracija postojećih partija u bazi: ili jednokratna migracija (`nationality_state_id` → katalog + titularna), ili jasno „samo nove partije“ — dokumentuj. Preferiraj migraciju koja ne lomi čitanje ako je jeftina; inače zahtijevaj nove partije posle mape.

---

### G. Redoslijed implementacije (preporuka)

1. Shared model + scenario schema + validacija (blokada starta).
2. DB schema simulacije + seed iz scenarija.
3. Zamjena `nationality_state_id` → `nationality_id` u economy / occupation / exile / uprising / stats.
4. Birth-mix na gradu + trošak ulaganja iz infrastrukture.
5. Balkan 1960 realni podaci + ostali preset-i da prođu validaciju.
6. GUI katalog / država / grad.
7. Ujedinjenje (backend + diplomatija UI).
8. README + PUML + req status In Review.

---

### H. Šta NIJE u ovom zadatku / napomene

- Ne pokretati build/run (čovjek).
- Ne commitovati osim ako korisnik eksplicitno traži.
- Ne mijenjati „Finished“ status na HL/SW — samo Draft/In Review.
- Drugi prompt ranije je već razjasnio da magla rata ne skriva market; to nije dio ovog zadatka.

---

### I. Definition of done

- [ ] Scenario bez nacionalnosti ne može startovati partiju.
- [ ] Svaka država (uključujući KF) ima titularnu nacionalnost iz kataloga.
- [ ] Nove države biraju samo postojeću nacionalnost; katalog se ne širi u igri.
- [ ] Grad ima shemu rođenih; rođenja je prate; ulaganje povećava udio titularne nacije države do 100% iz infra kase.
- [ ] Balkan 1960 realan; ostali scenariji validni.
- [ ] UI pokazuje nacionalnosti i birth bar; editor/scenarij omogućava unos.
- [ ] Ujedinjenje radi po uslovima (ista titularna nacija + dobri odnosi + …) i spaja države.
- [ ] Requirements + PUML + README + testovi; status In Review.

---

### J. Odgovori vlasnika (izvor istine za sporne tačke)

Iz razgovora (2026-11-22):

1. Nacionalnost: **samo naziv** (+ boja ako treba prikaz na mapi).
2. Katalog u **scenariju**, slika se u **simulaciju**.
3. Svaka država: **jedna** nacionalnost.
4. Igrač uvijek bira; AI/KF biraju **postojeću**; države mogu nastajati, **nacionalnosti ne**.
5. Grad: bar udjela **rođenih**; država ulaže da poveća udio **svoje** nacije do 100%; novac iz **infrastrukture**.
6. KF ima svoju naciju (Balkan: Jugoslavija / Jugosloveni čak bez većine u gradovima).
7. Scenariji se srede u istom radu; Balkan maksimalno realno; bez nacionalnosti → ne može start.
8. Default 100% titularni samo za prazan novi scenario u editoru; postojeći (Balkan) realno.
9. Rođenja = shema grada.
10. Selidba/okupacija/egzil: zamjena ID modela, ista pravila.
11. GUI da.
12. Ujedinjenje: da, u istom zadatku.

Kraj prompta.
