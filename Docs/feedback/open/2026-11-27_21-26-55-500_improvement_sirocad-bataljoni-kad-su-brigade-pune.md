# [Unapredjenje] Sirocad bataljoni ostaju van brigade kad su brigade pune

- Datum: 2026-11-27T20:26:55.500Z
- Tip: improvement
- Stranica: /simulations/253/armies
- Simulacija: 253

## Problem

Analiza strukture (BALKANIKA 253, potez 45):
- JNA: obje kopnene brigade imaju **4/4** djece (`MAX_CHILDREN`); "4. oklopni bataljon" visi direktno na KoV i nema kome da se pripoji, a sam ne moze novu brigadu (treba 2 manevarske).
- Helenska / Albanija / Rumunija: artiljerijski (i ponekad pjesadijski) bataljoni ostaju sirocad na KoV dok je jedina brigada puna.
- `general.reorganize` u ~90% izvjestaja (55/61 u t35–45) je potpuno prazan — bez napomene zasto se nista ne grupise.

Igrac vidi "rasute" bataljone ispod vida bez obrazlozenja.

## Predlog resenja

- Kad su sve brigade pune a ima ≥2 slobodne manevarske (ili 1 manevarska + podrska po pravilima), otvoriti **novu** brigadu umjesto da siroce ostane na KoV.
- Ili blago dignuti `MAX_CHILDREN` / dozvoliti 5. dijete podrške.
- Prazan plan → skipped: "Brigade pune (4/4); N bataljona ceka novu brigadu / drugog partnera."
