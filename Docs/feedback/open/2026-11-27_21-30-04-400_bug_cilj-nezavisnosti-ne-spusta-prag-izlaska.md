# [Bug] Cilj independence ne spusta prag izlaska iz KF

- Datum: 2026-11-27T21:30:04.400Z
- Tip: bug
- Stranica: /simulations/253/states/1159?tab=relations&panel=confederation
- Simulacija: 253

## Problem

`leaveFloorAdjust()` u `nationalGoalPolicy.js` treba da olakša AI izlazak kad je aktivan cilj `independence` (negativan adjust na `leaveRelation`). U praksi je uvijek ~0:

- `GOAL_LEAN = 0.2`; za jedini independence cilj `independenceLean ≈ 0.2`.
- `lean(independenceLean * -8) = lean(-1.6) = -0.32` → `Math.round` → **0**.
- `foreignSupportHandlers` dodaje taj adjust na `leaveRelation`, pa žica radi, ali delta je nula.

Efekat: republikama sa scenarijskim `independence` (npr. kasnije godine Hrvatska / BiH / Makedonija) cilj ne pomjera prag odnosa za `declare_independence`; ostaje samo sirovi `leaveRelation` iz foreign opcija.

## Predlog resenja

- Skala / zaokruživanje: npr. bez `Math.round` na sub-jedinične vrijednosti, ili veći koeficijent da jedan independence cilj spusti prag za nekoliko poena odnosa.
- Test: `leaveFloorAdjust()` sa `{ kind: 'independence', priority: 1 }` nije 0; planConfederation lakše bira leave uz isti relation.
