# [Unapredjenje] Ministar odbrane gradi vazduhoplovne baze samo u ratu

- Datum: 2026-11-27T20:02:42.403Z
- Tip: improvement
- Stranica: /simulations/253/map
- Simulacija: 253

## Problem

Analiza AI (BALKANIKA 253): defense.airBases 88 izvjestaja, 0 akcija, uvijek "Nema granice prema neprijatelju."
- Baze se planiraju tek kad rat pocne, a izgradnja traje; avijacija u miru ostaje u par gradova (general: "Mir: avijacija po gradovima/bazama: Subotica, Kikinda").

## Predlog resenja

- U miru planirati bazu prema najjacem neprijateljski raspolozenom susjedu (odnos <= -20 ili napetost iz premier.war), uz ogranicenje novca iz kase Vojska.

## Sta je uradjeno

- Uzrok: sa `onlyAtWar` planer je gledao samo `world.enemies` (aktivni rat), pa u miru uvijek zavrsavao sa "Nema granice prema neprijatelju." i 0 akcija.
- Fix (REQ-SW-408): u miru `resolveThreatIds` bira jednog najgoreg kopnenog susjeda — odnos <= -20 ili meta `warPlan` (rat koji premijer sprema); `loadDefenseWorld` sada nosi `relationOf`. Gradnja i dalje ide iz nerasporedjenog dijela kase Vojska. Testovi u `generalDefenseFixes.test.js`.
- Datum: 2026-11-27
