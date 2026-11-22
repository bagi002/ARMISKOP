# [Bug] nakon klika na sacuvaj

- Datum: 2026-11-21T19:46:44.884Z
- Tip: bug
- Stranica: /simulations/237/states/1008?tab=economy&view=confederation
- Simulacija: 237

## Problem

Nakon klika na sacuvajk predugo beskonacno traje gui obavjestenje cuvanje dugme nije uupotrebljivo

## Predlog resenja

(nema)

## Sta je uradjeno

- Uzrok: PUT confederation-contributions u SP/MP: multiplayerGate drzi katanac, pa runExclusive unutra ceka zauvijek → UI "Cuvanje...".
- Fix: writeMutex reentrantan u request ALS scope-u (`runWithRequestWriteLock`); cuvanje doprinosa zavrsava.
- Datum: 2026-11-21
