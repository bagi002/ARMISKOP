# [Bug] BiH konfederacija - buzet

- Datum: 2026-11-23T19:18:37.475Z
- Tip: bug
- Stranica: /simulations/245/statistics?tab=states
- Simulacija: 245

## Problem

BiH ne Ulaze novac gomila novac
Zabilejzeno psoebno zabrinavajuce gomilanje novca od strane AI vodjene drzave
![alt text](image.png)

## Predlog resenja

AI drzave ne smiju slucajno gomialti novac


## Konzola pregledaca

```
[18:52:23.337] DEBUG [vite] hot updated: /src/components/army/ArmyCategoryCards.jsx
[18:52:23.369] DEBUG [vite] hot updated: /src/components/army/ArmyUnitsCard.jsx
[18:52:23.370] DEBUG [vite] hot updated: /src/components/army/ArmyViewNav.jsx
[18:52:23.434] DEBUG [vite] hot updated: /src/components/army/ArmyTreeNav.jsx
[18:52:23.434] DEBUG [vite] hot updated: /src/components/army/ArmyTreeNavItem.jsx
[18:52:23.444] DEBUG [vite] hot updated: /src/components/army/ArmyWeaponDrawer.jsx
[18:52:23.447] DEBUG [vite] hot updated: /src/components/army/ArmyWeaponActions.jsx
[18:52:23.485] DEBUG [vite] hot updated: /src/components/ArmyActionMenu.jsx
[18:52:23.517] DEBUG [vite] hot updated: /src/components/army/ArmyReadinessCard.jsx
[18:52:23.524] DEBUG [vite] hot updated: /src/components/army/ArmyWeaponsView.jsx
[18:52:23.524] DEBUG [vite] hot updated: /src/components/ArmyNodeDetailPanel.jsx
[18:52:23.813] DEBUG [vite] hot updated: /src/styles/global.css
[18:52:23.815] DEBUG [vite] hot updated: /src/styles/global.css
[18:52:23.817] DEBUG [vite] hot updated: /src/styles/global.css
[19:18:32.953] DEBUG [vite] hot updated: /src/components/mapeditor/MapEditorWorkspace.jsx
[19:18:32.953] DEBUG [vite] hot updated: /src/components/mapeditor/MapEditorNationalitiesStep.jsx
[19:18:32.953] DEBUG [vite] hot updated: /src/components/mapeditor/MapEditorNationalityCities.jsx
[19:18:32.953] DEBUG [vite] hot updated: /src/components/mapeditor/MapEditorScenarioStep.jsx
[19:18:32.953] DEBUG [vite] hot updated: /src/components/mapeditor/MapEditorScenarioArmyCard.jsx
[19:18:35.973] DEBUG [vite] hot updated: /src/components/mapeditor/MapEditorWorkspace.jsx
[19:18:35.974] DEBUG [vite] hot updated: /src/components/mapeditor/MapEditorNationalitiesStep.jsx
[19:18:35.974] DEBUG [vite] hot updated: /src/components/mapeditor/MapEditorNationalityCities.jsx
[19:18:35.974] DEBUG [vite] hot updated: /src/components/mapeditor/MapEditorScenarioStep.jsx
[19:18:35.974] DEBUG [vite] hot updated: /src/components/mapeditor/MapEditorScenarioArmyCard.jsx
```

## Sta je uradjeno

- Uzrok: AI BiH (KF) izgubila sve premier mandate dok je i dalje primala doprinose clanica (~4.4M u kasama); generali OS BiH bili na state_id RS pa se nisu izvrsavali.
- Fix (REQ-SW-689):
- aiGovernanceRepairService na pocetku AI faza poteza: poravna general.* sa army.state_id i ponovo bootstrap-uje AI drzave/KF bez premier.* mandata (ako imaju vojsku, KF ili kasu >10k).
- mergeGovernment pri ujedinjenju ne prebacuje generale cija vojska nije na hostu; naknadno poravnanje sa army.state_id.
- Popravljena ziva partija 245 (BiH 1058: premi+generali vraceni; 8 mismatched generala pomjereno).
- Datum: 2026-11-23
