# [Unapredjenje] klik na karticu grada

- Datum: 2026-11-21T19:59:34.724Z
- Tip: improvement
- Stranica: /simulations/237/states/1008?tab=cities
- Simulacija: 237

## Problem

Klikom na krticu grada ne desi s ensita vec samo na ime

## Predlog resenja

Trebalo bih da se klikom na ime ide na stranicu grada

## Sta je uradjeno

- Uzrok: samo ime grada je bilo Link; ostatak kartice nije navigirao.
- Fix: klik (i Enter/Space) na cijelu StateCityTile otvara grad; dugme "Proglasi glavnim" i dalje stopPropagation.
- Datum: 2026-11-21
