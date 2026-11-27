# [Bug] Vlada u egzilu broji se kao samostalna kin-drzava za izlazak

- Datum: 2026-11-27T21:30:05.500Z
- Tip: bug
- Stranica: /simulations/253/states?tab=relations&panel=confederation
- Simulacija: 253

## Problem

`listKinStandaloneStates` (`foreignKinStates.js`) uzima svaku ne-članicu, ne-KF, ne-UN državu iste titularne nacionalnosti — **uključujući vlade u egzilu** (0 teritorije) koje nastanu preko `form_state` / kin pokreta.

`planConfederation` (`foreignConsentPolicy.js`) onda može `declare_independence` preko `leaveForKinState` kad:

- `powerBias <= 0`
- `independenceDesire > LOYAL_DESIRE_MAX` (15)
- postoji bar jedna „kin“ država

**bez** provjere odnosa sa KF i bez provjere da kin država uopšte drži teritoriju.

REQ-SW-645 namjera: postoji prava samostalna kin-država za ujedinjenje. Exile puppet to nije.

## Predlog resenja

- Isključiti exile / države bez holder teritorije iz `listKinStandaloneStates` (reuse exile jurisdikcija / holders).
- Test: nakon form_state koji osnuje samo egzil, članica sa powerBias ≤ 0 ne bira declare_independence samo zbog te lutke.
