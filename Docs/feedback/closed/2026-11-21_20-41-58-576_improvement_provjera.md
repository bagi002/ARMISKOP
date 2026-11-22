# [Unapredjenje] Provjera

- Datum: 2026-11-21T20:41:58.576Z
- Tip: improvement
- Stranica: /simulations/238/states/1020
- Simulacija: 238

## Problem

Provjeriti da li su za scenario balkan na koji je vezanna i ova simualcija sedovana imena vosjki za drzave ako nisu postavi i koriguj u simulaciji dirtketno za AI drzave nazive vosjki

## Predlog resenja

(nema)

## Sta je uradjeno

- Uzrok: scenario.armyNames se nisu koristili pri AI createArmy.
- Fix: loadPlannedArmyNames + resolveNewArmyName bira imena iz mape (npr. Balkan 1960).
- Datum: 2026-11-21
