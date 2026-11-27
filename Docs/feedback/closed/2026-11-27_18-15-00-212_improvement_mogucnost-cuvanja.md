# [Unapredjenje] Mogucnost cuvanja

- Datum: 2026-11-27T18:15:00.212Z
- Tip: improvement
- Stranica: /simulations/253/statistics?tab=states
- Simulacija: 253

## Problem

Mogucnost d ajasacuvam filter koje drzave ocu da su prikazane da ih ne moram stiklirati i odstiklirati svaki put

## Predlog resenja

(nema)

## Sta je uradjeno

- Trazeno: pamtiti koje drzave su stiklirane na Statistika → Drzave, da se ne biraju svaki put.
- Fix (REQ-SW-714): izbor se automatski cuva u localStorage po partiji (`armiskop.statistics.statesSelection.<id>`); pri ulasku se vraca (nestale drzave se odbacuju). Dugme "Zaboravi sacuvano" brise snimak i vraca Top 8.
- Datum: 2026-11-27
