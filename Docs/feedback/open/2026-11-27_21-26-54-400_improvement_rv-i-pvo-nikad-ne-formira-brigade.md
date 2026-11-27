# [Unapredjenje] RV i PVO nikad ne formira brigade

- Datum: 2026-11-27T20:26:54.400Z
- Tip: improvement
- Stranica: /simulations/253/armies
- Simulacija: 253

## Problem

U BALKANIKA 253 **nijedna** vojska nema holding ispod vida RV i PVO — sve eskadrile/bataljoni PVO vise direktno na "RV i PVO".

Primjeri (potez 45):
- JNA: 2× aviation + 1× helicopter + 1× PVO → 0 vazduhoplovnih brigada
- Rumunija: 2× aviation + 2× helicopter + 1× PVO → i dalje 0
- Madjarska: 2× aviation + 1× helicopter + 1× PVO → 0

Uzrok u `planHierarchy` / `formBrigades`: za `branchKind === 'air'` vazi `formTriples` (tačno **3** jedinice **istog** `unitType`). Tipicna vojska ima 1–2 eskadrile po tipu, pa se brigada nikad ne formira (za razliku od KoV gdje je prag spusten na 2 manevarske).

## Predlog resenja

- Za RV/PVO dozvoliti brigadu od 2 jedinice istog tipa (kao `MIN_BRIGADE_MANEUVER` na kopnu), ili mjesovitu vazduhoplovnu brigadu (npr. 2 aviation + 1 PVO) uz jasna pravila.
- U izvjestaju `general.reorganize` napomena kad fali jedinica do praga ("RV: 2/3 eskadrila istog tipa").
