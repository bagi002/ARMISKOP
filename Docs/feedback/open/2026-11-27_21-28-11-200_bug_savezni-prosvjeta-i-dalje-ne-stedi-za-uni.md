# [Bug] Savezni ministar prosvjete i dalje ne stedi za novi univerzitet

- Datum: 2026-11-27T21:28:11.200Z
- Tip: bug
- Stranica: /simulations/253/states/1155?tab=government
- Simulacija: 253
- Povezani tiket: [closed/2026-11-27_20-02-42-362_bug_savezni-ministar-prosvjete-nikad-ne-skupi-novac-.md](../closed/2026-11-27_20-02-42-362_bug_savezni-ministar-prosvjete-nikad-ne-skupi-novac-.md)

## Problem

Na BALKANIKA (253), `education.invest` za SFR Jugoslavija (1155), potezi 30–36:
- raspolozivo ~114k EUR, potroseno ~114k EUR svaki potez;
- skip: "Nema dovoljno novca za univerzitet u gradu Sarajevo" — ponavlja se;
- ostatak kasira `keep_level` + faza viska (`invest_surplus` djelimicni XP na Beograd/Zagreb).

Posledica na potezu 44: univerziteti postoje samo u Beogradu i Zagrebu. Ljubljana, Sarajevo, Titograd i Skopje nemaju univerzitet. Kad je Sarajevo palo ispod praga 30k stanovnika, skip je postao "Nema neokupiranog grada od 30000…" — savezni ministar vise ni ne pokusava, a kasa i dalje ide na cuvanje/visak postojecih.

## Zasto prvi fix nije drzao

Closed tiket opisuje rezervaciju kase i skip "Stedi za univerzitet… imamo A od B EUR" (navodni REQ-SW-717 + `educationUniversitySave.test.js`). U checkoutu:
- nema rezervacije u `educationMinisterGoals.js` / `educationMinisterSurplus.js` / `educationMinisterPlanner.js`;
- skip tekst je i dalje "Nema dovoljno novca…";
- `educationUniversitySave.test.js` ne postoji;
- REQ-SW-717 u requirements je UN taksa, ne stednja za univerzitet.

## Predlog resenja

- Kad je cilj "Novi univerzitet" blokiran samo novcem: ne trosi fazu viska; rezervisati kasu (samo `keep_level` smije trositi); skip sa progresom stednje.
- Za saveznu drzavu: ciljati i gradove clanica ispod 30k ako republika nema nijedan univerzitet (ili sniziti prag / uskladiti sa surplus pragom 10k).
