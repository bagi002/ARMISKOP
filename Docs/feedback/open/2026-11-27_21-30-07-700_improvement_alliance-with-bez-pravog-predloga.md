# [Improvement] alliance_with nema pravi predlog saveza

- Datum: 2026-11-27T21:30:07.700Z
- Tip: improvement
- Stranica: /simulations/253/states?tab=relations
- Simulacija: 253

## Problem

`unify_with` ima dedicated put (`planUnificationFromGoals` u `foreignTreatyHandler.js`) koji forsira ponudu i može spustiti prag odnosa za 5 kad je favor jak.

`alliance_with` samo dodaje soft `treatyScoreAdjust` unutar `pickTreatyProposal`. Kandidati sa odnosom **ispod** `allianceRelation` se u potpunosti preskaču (`relation < treatyThreshold` → return) — soft score nikad ne spušta prag.

Scenarij: Rumunija → `alliance_with` FNR Jugoslavija; Crna Gora kasnije → `alliance_with` Srbija. Cilj često ostane bez savezničke ponude; AI predlaže slabije ugovore ili ništa.

## Predlog resenja

- Ogledalo unification: ako `alliance_with` meta prođe soft floor (favor), forsira / prioritizuje `kind: 'alliance'` predlog.
- Completion cilja već postoji kad je savez aktivan — treba samo da AI stvarno ponudi.
