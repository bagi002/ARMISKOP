# [Bug] ne vidi se sav tekst u polju

- Datum: 2026-11-21T19:45:22.367Z
- Tip: bug
- Stranica: /simulations/237/cities/520?from=%2Fsimulations%2F237%2Fstates%2F1013%3Ftab%3Dcities
- Simulacija: 237

## Problem

ne vidi se sav tekst u polju, npr kod infrasturkture gradova

## Predlog resenja

(nema)

## Sta je uradjeno

- Uzrok: uske celije brzog izbora poena i dugme "Ulozi" sa dugim EUR tekstom + clip-path seckali prikaz.
- Fix: sire quick-point celije, overflow-wrap, flex submit red, dugme samo "Ulozi" (cijena ostaje u preview).
- Datum: 2026-11-21
