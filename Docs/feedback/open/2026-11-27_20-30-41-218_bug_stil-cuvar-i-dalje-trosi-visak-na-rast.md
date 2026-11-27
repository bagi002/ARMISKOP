# [Bug] Stil Cuvar i dalje trosi visak na rast (invest_surplus)

- Datum: 2026-11-27T20:30:41.218Z
- Tip: bug
- Stranica: /simulations/253/states/1155?tab=government
- Simulacija: 253

## Problem

Hint stila "Cuvar / samo sprecava propadanje" (infrastruktura) i "samo cuva nivoe" (industrija) nije tacan u izvrsenju.

`ministryDirectiveCore` defaultuje `investSurplus: true`; stilovi mijenjaju samo enabled ciljeve, ne gase surplus. `planInfrastructureMinister` uvijek zove `runSurplusStage` → `runBirths` do nivoa 200; industrija isto ulaze visak kad trziste nije zategnuto.

Reprodukcija: infrastruktura Cuvar na 1M kase trosi keep_level + veliki `invest_surplus` (stotine hiljada EUR na births). Igrac/AI koji stavi Cuvar da stedi i dalje gradi rast; premier.budget moze ih tretirati kao ulagace viska.

## Predlog resenja

Na stilovima keeper postaviti `investSurplus: false` (i/ili u planeru preskociti surplus kad je style=keeper). Test: Cuvar infrastrukture trosi samo keep_level; Cuvar industrije bez laborTight samo keep_level.
