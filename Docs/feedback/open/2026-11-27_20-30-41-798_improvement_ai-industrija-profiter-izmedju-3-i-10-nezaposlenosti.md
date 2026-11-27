# [Unapredjenje] AI industrija ostaje Profiter izmedju 3% i 10% nezaposlenosti

- Datum: 2026-11-27T20:30:41.798Z
- Tip: improvement
- Stranica: /simulations/253/states/1155?tab=government
- Simulacija: 253

## Problem

`resolveTuning` (`premierTuningPolicy.js`) pali Zaposljavac tek pri slack ≥10%, a Cuvar pri tight ≤3%. U opsegu 3–10% economic profil drzi default **Profiter** (ciljevi keep/best_return/finish — **bez employment / new_factory**).

Srednja nezaposlenost (npr. 6–9%) je cesta mid-game: AI dize postojece fabrike radi povrata, a gradovi bez fabrike ostaju bez posla. Slack-fix (employer) nikad ne stigne dok ne predje 10%. Threshold cilja "Zaposljavanje" je 5%, ali stil ga ne ukljucuje.

## Predlog resenja

Iznad praga employment (~5%) forsati employer (ili ubaciti employment/new_factory u economic default / kontinuum). Test: economic AI na 7% nezaposlenosti ima ukljucen employment ili new_factory i otvara poslove u gradu bez fabrike.
