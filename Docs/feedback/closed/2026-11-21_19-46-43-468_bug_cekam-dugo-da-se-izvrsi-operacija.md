# [Bug] cekam dugo da se izvrsi operacija

- Datum: 2026-11-21T19:46:43.468Z
- Tip: bug
- Stranica: /simulations/237/cities/520?from=%2Fsimulations%2F237%2Fstates%2F1013%3Ftab%3Dcities&tab=infrastructure
- Simulacija: 237

## Problem

cekam dugo da se izvrsi operacija, npr kod ulaganja u infrastrukturu grada

## Predlog resenja

(nema)

## Sta je uradjeno

- Uzrok: (1) deadlock writeMutex (gate + ugnjezdeni runExclusive) blokirao sve upise; (2) buildCityRecord parsirao i decor JSON mape.
- Fix: reentrantni writeMutex (ALS do kraja HTTP odgovora); ekonomija grada ucitava mapu bez decor-a.
- Datum: 2026-11-21
