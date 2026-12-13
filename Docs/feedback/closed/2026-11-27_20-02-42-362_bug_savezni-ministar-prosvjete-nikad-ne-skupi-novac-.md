# [Bug] Savezni ministar prosvjete nikad ne skupi novac za univerzitet u Sarajevu

- Datum: 2026-11-27T20:02:42.362Z
- Tip: bug
- Stranica: /simulations/253/states/1155?tab=government
- Simulacija: 253

## Problem

Analiza AI (BALKANIKA 253), education.invest za SFR Jugoslavija, potezi 34 i 35:
- svakog poteza raspolozivo oko 114.000 EUR i potroseno 114.000 EUR (cuvanje nivoa Beograda + djelimicni XP iz viska),
- a skip: "Nema dovoljno novca za univerzitet u gradu Sarajevo" - ponavlja se.
- Uzrok: planer trosi cijelu kasu u istom potezu (keep_level + faza viska), pa se novac za novi univerzitet nikad ne nakupi. Premijer (REQ-SW-715 savingDesire) trazi novac "stedi za", ali ministar ga potrosi na druge ciljeve.
- Posledica: SR BiH, SR Slovenija, SR Crna Gora i SR Makedonija nemaju univerzitet (Ljubljana, Skopje i Sarajevo su ga istorijski imali 1967).

## Predlog resenja

- Kada je cilj "Novi univerzitet" blokiran samo novcem, ministar ne ulaze visak (faza viska) i cuva kasu dok ne skupi cijenu (rezervacija), osim cuvanja nivoa.
- U izvjestaju: "Stedi za univerzitet u gradu X: imamo A od B EUR".

## Sta je uradjeno

- Trazeno: savezni ministar prosvjete da skupi novac za univerzitet (npr. Sarajevo) umjesto da svaki potez potrosi kasu.
- Uzrok: planer (REQ-SW-314/506) je posle keep_level trošio ostatak u fazi viska (djelimicni XP), pa skip "Nema dovoljno novca za univerzitet…" ostajao zauvijek.
- Fix (REQ-SW-727): kada cilj Novi univerzitet fali samo novac, rezervise se kasa (samo cuvanje nivoa smije trositi); faza viska i ostali ciljevi ne diraju rezervu; skip "Stedi za univerzitet u gradu X: imamo A od B EUR".
- Provjera: backend/test/educationUniversitySave.test.js.
- Datum: 2026-11-27
