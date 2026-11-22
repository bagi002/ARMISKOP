# [Bug] Odluke na cekanju

- Datum: 2026-11-22T18:27:36.480Z
- Tip: bug
- Stranica: /simulations/245
- Simulacija: 245

## Problem

PIse mi da imam odluke na cekanju 
klikom na njih ne saznajem nsita 
A nemogu d anajdme sta su te odluke rijesi

## Predlog resenja

(nema)

## Konzola pregledaca

```
[18:19:15.098] DEBUG [vite] hot updated: /src/components/mapeditor/MapEditorWorkspace.jsx
[18:19:15.098] DEBUG [vite] hot updated: /src/components/mapeditor/MapEditorNationalitiesStep.jsx
[18:19:15.098] DEBUG [vite] hot updated: /src/components/mapeditor/MapEditorNationalityCities.jsx
[18:19:15.098] DEBUG [vite] hot updated: /src/components/mapeditor/MapEditorScenarioStep.jsx
[18:19:15.098] DEBUG [vite] hot updated: /src/components/mapeditor/MapEditorScenarioArmyCard.jsx
[18:19:17.015] DEBUG [vite] hot updated: /src/components/mapeditor/MapEditorWorkspace.jsx
[18:19:17.015] DEBUG [vite] hot updated: /src/components/mapeditor/MapEditorNationalitiesStep.jsx
[18:19:17.015] DEBUG [vite] hot updated: /src/components/mapeditor/MapEditorNationalityCities.jsx
[18:19:17.015] DEBUG [vite] hot updated: /src/components/mapeditor/MapEditorScenarioStep.jsx
[18:19:17.016] DEBUG [vite] hot updated: /src/components/mapeditor/MapEditorScenarioArmyCard.jsx
[18:19:21.660] DEBUG [vite] hot updated: /src/components/mapeditor/MapEditorWorkspace.jsx
[18:19:21.660] DEBUG [vite] hot updated: /src/components/mapeditor/MapEditorNationalitiesStep.jsx
[18:19:21.660] DEBUG [vite] hot updated: /src/components/mapeditor/MapEditorNationalityCities.jsx
[18:19:21.661] DEBUG [vite] hot updated: /src/components/mapeditor/MapEditorScenarioStep.jsx
[18:19:21.661] DEBUG [vite] hot updated: /src/components/mapeditor/MapEditorScenarioArmyCard.jsx
[18:19:24.198] DEBUG [vite] hot updated: /src/components/mapeditor/MapEditorWorkspace.jsx
[18:19:24.198] DEBUG [vite] hot updated: /src/components/mapeditor/MapEditorNationalitiesStep.jsx
[18:19:24.198] DEBUG [vite] hot updated: /src/components/mapeditor/MapEditorNationalityCities.jsx
[18:19:24.199] DEBUG [vite] hot updated: /src/components/mapeditor/MapEditorScenarioStep.jsx
[18:19:24.199] DEBUG [vite] hot updated: /src/components/mapeditor/MapEditorScenarioArmyCard.jsx
```

## Sta je uradjeno

- Uzrok: ista skrivena ladica (par piksela) pa lista odluka nije bila citljiva; dosije je bio suvise kratak.
- Fix: portal ladice na `document.body` + bogatiji `DecisionDossier` (`describePendingDecision`).
- Datum: 2026-11-22
