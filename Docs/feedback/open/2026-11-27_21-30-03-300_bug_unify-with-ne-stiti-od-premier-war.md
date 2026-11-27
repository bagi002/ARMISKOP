# [Bug] unify_with zabrana agresije ne stiti od premier.war

- Datum: 2026-11-27T21:30:03.300Z
- Tip: bug
- Stranica: /simulations/253/states?tab=relations
- Simulacija: 253

## Problem

Nacionalni cilj `unify_with` puni `avoidAggressionIds` (host KF / `avoidStateIds`) u `resolveGoalBias` (`nationalGoalPolicy.js`), s namjerom da se ne napada federacija u kojoj je kin/cilj (npr. BiH dok je RS članica).

Ta zabrana se koristi u:

- `pickUltimatumTarget` (foreignTreatyPolicy)
- `resolvePreparedTarget` / defense planer (`defenseGoalPlanner.js`)

ali **ne** u `premier.war`:

- `loadTensionContext` učitava samo `claimCityIds` iz bias-a, ne `avoidAggressionIds` / `aggressionPenalty`.
- `listTargets` / `computeTargetTensions` / `planPremierWar` ne filtriraju zabranjene ID-jeve.

Igra: AI sa `unify_with` može i dalje pripremiti / objaviti rat protiv host KF koju cilj zabranjuje.

## Predlog resenja

- U war-tension listu / skor mete primijeniti `avoidAggressionIds` (i/ili `aggressionPenalty`) isto kao ultimatum / defense.
- Test: država sa unify_with + hostConfederationId ne dobija napetost / prepare_attack prema tom hostu.
