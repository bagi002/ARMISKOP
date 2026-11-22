# [Unapredjenje] Budzet AI clanica

- Datum: 2026-11-21T20:27:33.798Z
- Tip: improvement
- Stranica: /simulations/238/states/1021
- Simulacija: 238

## Problem

AI clanica konfederacije ako joj je zabranjeno da ima vosjku nece stavlajti novac u vojni budzet

## Predlog resenja

(nema)

## Sta je uradjeno

- Uzrok: AI budzet nije gledao armyAllowed.
- Fix: militaryDesire=0 i bez idle transfera u Vojsku kada je armyAllowed=false (REQ-SW-611).
- Datum: 2026-11-21
