# [Bug] Math.floor zaposlenosti pravi laznu nezaposlenost pri punom kapacitetu

- Datum: 2026-11-27T20:30:41.567Z
- Tip: bug
- Stranica: /simulations/253/statistics?tab=states
- Simulacija: 253

## Problem

`resolveCityEmployment` (`shared/economy/employmentPolicy.js`) dijeli radnike po fabrici sa `Math.floor(capacity * ratio)`. Kad ima dovoljno stanovnika za sva radna mjesta, floor po fabrici gubi frakcije → ostaje nekoliko "nezaposlenih".

Primjer: 7× fabrika nivo 1, 10 000 stanovnika, kapacitet 10 500 → zaposleno 9996, nezaposleno 4 (0.04%) iako bi trebalo 0% nezaposlenih. Signal `laborZeroUnemployment` / REQ-SW-553 (0% → obrazovanje Razvoj, industrija Cuvar) skoro nikad ne pali; UI i dalje pokazuje bezposlene.

## Predlog resenja

Raspodjelu radnika uraditi largest-remainder (ili dodati ostatak) tako da pri demand ≥ residents bude unemployed=0 i employed+unemployed===residents. Test: pun kapacitet → unemploymentPercent === 0.
