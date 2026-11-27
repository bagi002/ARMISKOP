# [Unapredjenje] Izvjestaji popune i reorganizacije ostaju prazni bez napomene

- Datum: 2026-11-27T20:26:55.600Z
- Tip: improvement
- Stranica: /simulations/253/armies
- Simulacija: 253

## Problem

Kao kod starog `general.retire`, i ove opcije cesto upisu potpuno prazan izvjestaj (0 actions, 0 skipped), pa igrac ne zna da li AI "nista nije trebao" ili je opcija mrtva:

- `general.refill` (t30–45): desetine praznih izvjestaja po vojskama (npr. Helenska 9 praznih / 5 sa akcijom; Bugarska 7/7). `planRefill` vraca samo niz — nema skipped kad je sve popunjeno ili Rezerva prazna.
- `general.reorganize`: 55/61 praznih u t35–45; `planReorganize` / `planHierarchy` vracaju samo niz akcija.
- `defense.generals` za republike bez vojske (BiH, CG, Makedonija, Slovenija…): prazan izvjestaj umjesto napomene da nema vojske / konfederacija zabranjuje (dok `defense.createArmy` u istom potezu ima skipped).

## Predlog resenja

- `planRefill`: prazan plan → napomena ("Sve jedinice iznad praga" / "Rezerva nema kategorija koje fale: …").
- `planReorganize` / hierarchy: prazan plan → napomena (vec grupisano / fali partner / brigade pune).
- `defense.generals`: kad nema vojski, skipped sa istim razlogom kao createArmy, ne prazan report.
