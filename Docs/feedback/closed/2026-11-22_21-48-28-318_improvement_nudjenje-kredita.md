# [Unapredjenje] NUdjenje kredita

- Datum: 2026-11-22T21:48:28.318Z
- Tip: improvement
- Stranica: /simulations/245
- Simulacija: 245

## Problem

Mislim d aje mehhanizam po kom drzave nude kredite ajko neuravnotezen id a mu treba sredjivanje uvijek se desi da u sitom potezu meni sve drzave ponude kreedite a to bas i nema smisla

## Predlog resenja

(nema)

## Sta je uradjeno

- Uzrok: svaki AI zajmodavac (finance.lend) birao je istu drzavu u manjku po najboljem odnosu i provjeravao samo da li njegova ponuda vec ceka, pa su sve drzave u istom potezu nudile kredit istom primaocu.
- Fix: REQ-SW-674 — jedna ponuda po primaocu: nema ponude drzavi koja vec ima ponudu na cekanju, dobila je ponudu u zadnja 4 poteza ili vec trazi kredit; zajmodavac cija je ponuda odbijena/istekla ceka 12 poteza. Drugi zajmodavac u istom potezu bira sljedecu drzavu u manjku ili ne nudi nista (razlog u izvjestaju ministra).
- Datum: 2026-11-22
