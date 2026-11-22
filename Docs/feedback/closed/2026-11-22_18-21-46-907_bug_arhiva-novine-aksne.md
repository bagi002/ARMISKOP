# [Bug] ARHIVA novine aksne

- Datum: 2026-11-22T18:21:46.907Z
- Tip: bug
- Stranica: /simulations/245/chronicle
- Simulacija: 245

## Problem

Nakon klikas ledeci potez i prelaksa na sledeci potez nema novina 
Ulazim u hroniku i pise ucitavanje i novine iskacu sa zalksnjenjem od vise sekundi skoro pola minuta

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

- Uzrok: novine su se otvarale ispod prelaznog ekrana poteza (`z-index` 40 vs 90) i cesto prije kraja prelaza.
- Fix: `useChronicleAutoOpen` ceka `TURN_TRANSITION_DONE` (ili timeout prelaza); modal hronike ima `z-index` 100.
- Datum: 2026-11-22
