# [Bug] osnovana ustanicka vlada

- Datum: 2026-11-27T15:19:44.781Z
- Tip: bug
- Stranica: /simulations/245/states/1118?tab=relations
- Simulacija: 245

## Problem

Kada e osnuje sutanicka vlada njom krece rukovoditi AI ne igrac u rezimu singlepaltyera i multiplayera
ISpraviti za RSK u ovoj simulaciji da je vodi AI. Tj 

## Predlog resenja

Pitati igraca da li nastavlaj da upravlja svojom drzavom ili zeli da vodi novu drazavu al iu svakom slucaju jedna od te dvije mora poceti biti vosjena od strane AI
U slucaju simualcije SIMULA RSK preuzim AI


## Konzola pregledaca

```
[15:18:07.025] DEBUG [vite] hot updated: /src/components/state/StateDevelopmentActions.jsx
[15:18:07.025] DEBUG [vite] hot updated: /src/pages/SimulationArmiesPage.jsx
[15:18:07.025] DEBUG [vite] hot updated: /src/components/SimulationArmiesView.jsx
[15:18:07.025] DEBUG [vite] hot updated: /src/components/SimulationArmiesTable.jsx
[15:18:07.025] DEBUG [vite] hot updated: /src/pages/MapEditorPage.jsx
[15:18:07.025] DEBUG [vite] hot updated: /src/components/mapeditor/MapEditorWorkspace.jsx
[15:18:07.025] DEBUG [vite] hot updated: /src/components/mapeditor/MapEditorProperties.jsx
[15:18:07.025] DEBUG [vite] hot updated: /src/components/mapeditor/MapEditorToolRail.jsx
[15:18:07.025] DEBUG [vite] hot updated: /src/components/map/CreationCitiesMap.jsx
[15:18:07.025] DEBUG [vite] hot updated: /src/components/SimulationCitiesTable.jsx
[15:18:07.025] DEBUG [vite] hot updated: /src/components/CityHeader.jsx
[15:18:07.025] DEBUG [vite] hot updated: /src/components/CityOccupationBanner.jsx
[15:18:07.025] DEBUG [vite] hot updated: /src/components/city/CityRules.jsx
[15:18:07.025] DEBUG [vite] hot updated: /src/components/CreateSimulationCitiesStep.jsx
[15:18:07.025] DEBUG [vite] hot updated: /src/components/FactoryNameEditor.jsx
[15:18:07.025] DEBUG [vite] hot updated: /src/components/state/StateCitiesDirectory.jsx
[15:18:07.025] DEBUG [vite] hot updated: /src/components/state/StateArmyCards.jsx
[15:18:07.025] DEBUG [vite] hot updated: /src/components/kin/KinBirthSection.jsx
[15:18:07.025] DEBUG [vite] hot updated: /src/components/government/EngineerPerkSelect.jsx
[15:18:07.025] DEBUG [vite] hot updated: /src/components/government/EngineerPerkChip.jsx
[15:18:07.025] DEBUG [vite] hot updated: /src/components/government/StateGovernmentTab.jsx
[15:18:07.025] DEBUG [vite] hot updated: /src/components/government/PendingDecisionsBar.jsx
[15:18:07.025] DEBUG [vite] hot updated: /src/components/government/DecisionDossier.jsx
[15:18:07.026] DEBUG [vite] hot updated: /src/components/government/CandidatePicker.jsx
[15:18:07.026] DEBUG [vite] hot updated: /src/components/government/mandate/MinistryTimeline.jsx
[15:18:07.026] DEBUG [vite] hot updated: /src/components/government/MinistryDrawer.jsx
[15:18:07.026] DEBUG [vite] hot updated: /src/components/government/cabinet/CabinetBoard.jsx
[15:18:07.026] DEBUG [vite] hot updated: /src/components/government/MinisterSection.jsx
[15:18:07.026] DEBUG [vite] hot updated: /src/components/shell/DispatchTray.jsx
[15:18:07.026] DEBUG [vite] hot updated: /src/components/government/mandate/MandateOptionCard.jsx
[15:18:07.026] DEBUG [vite] hot updated: /src/components/government/directive/MinistryManagementSection.jsx
[15:18:07.026] DEBUG [vite] hot updated: /src/components/government/directive/DirectiveCitiesTab.jsx
[15:18:07.026] DEBUG [vite] hot updated: /src/components/government/directive/DirectiveMoneyTab.jsx
[15:18:07.026] DEBUG [vite] hot updated: /src/components/government/directive/DirectivePlanSummary.jsx
[15:18:07.026] DEBUG [vite] hot updated: /src/components/government/directive/DirectiveActionList.jsx
[15:18:07.026] DEBUG [vite] hot updated: /src/components/government/directive/DirectiveGoalsTab.jsx
[15:18:07.026] DEBUG [vite] hot updated: /src/components/government/directive/DirectiveOverviewTab.jsx
[15:18:23.505] DEBUG [vite] hot updated: /src/components/mapeditor/MapEditorWorkspace.jsx
[15:18:23.505] DEBUG [vite] hot updated: /src/components/mapeditor/MapEditorNationalitiesStep.jsx
[15:18:23.505] DEBUG [vite] hot updated: /src/components/mapeditor/MapEditorNationalityCities.jsx
[15:18:23.506] DEBUG [vite] hot updated: /src/components/mapeditor/MapEditorScenarioStep.jsx
[15:18:23.506] DEBUG [vite] hot updated: /src/components/mapeditor/MapEditorScenarioArmyCard.jsx
[15:18:23.506] DEBUG [vite] hot updated: /src/components/mapeditor/MapEditorScenarioGoalsCard.jsx
[15:18:23.506] DEBUG [vite] hot updated: /src/components/government/EngineerPerkSelect.jsx
[15:18:23.506] DEBUG [vite] hot updated: /src/components/government/EngineerPerkChip.jsx
[15:18:23.506] DEBUG [vite] hot updated: /src/components/government/StateGovernmentTab.jsx
[15:18:23.506] DEBUG [vite] hot updated: /src/components/government/PendingDecisionsBar.jsx
[15:18:23.506] DEBUG [vite] hot updated: /src/components/government/DecisionDossier.jsx
[15:18:23.506] DEBUG [vite] hot updated: /src/components/government/CandidatePicker.jsx
[15:18:23.506] DEBUG [vite] hot updated: /src/components/government/mandate/MinistryTimeline.jsx
[15:18:23.506] DEBUG [vite] hot updated: /src/components/government/MinistryDrawer.jsx
[15:18:23.506] DEBUG [vite] hot updated: /src/components/government/cabinet/CabinetBoard.jsx
[15:18:23.506] DEBUG [vite] hot updated: /src/components/government/MinisterSection.jsx
[15:18:23.506] DEBUG [vite] hot updated: /src/components/shell/DispatchTray.jsx
[15:18:23.506] DEBUG [vite] hot updated: /src/components/government/mandate/MandateOptionCard.jsx
[15:18:23.506] DEBUG [vite] hot updated: /src/components/government/directive/MinistryManagementSection.jsx
[15:18:23.506] DEBUG [vite] hot updated: /src/components/government/directive/DirectiveCitiesTab.jsx
[15:18:23.506] DEBUG [vite] hot updated: /src/components/government/directive/DirectiveMoneyTab.jsx
[15:18:23.506] DEBUG [vite] hot updated: /src/components/government/directive/DirectivePlanSummary.jsx
[15:18:23.506] DEBUG [vite] hot updated: /src/components/government/directive/DirectiveActionList.jsx
[15:18:23.506] DEBUG [vite] hot updated: /src/components/government/directive/DirectiveGoalsTab.jsx
[15:18:23.506] DEBUG [vite] hot updated: /src/components/government/directive/DirectiveOverviewTab.jsx
[15:18:24.994] DEBUG [vite] hot updated: /src/components/mapeditor/MapEditorWorkspace.jsx
[15:18:24.994] DEBUG [vite] hot updated: /src/components/mapeditor/MapEditorNationalitiesStep.jsx
[15:18:24.994] DEBUG [vite] hot updated: /src/components/mapeditor/MapEditorNationalityCities.jsx
[15:18:24.994] DEBUG [vite] hot updated: /src/components/mapeditor/MapEditorScenarioStep.jsx
[15:18:24.994] DEBUG [vite] hot updated: /src/components/mapeditor/MapEditorScenarioArmyCard.jsx
[15:18:24.994] DEBUG [vite] hot updated: /src/components/mapeditor/MapEditorScenarioGoalsCard.jsx
[15:19:22.041] DEBUG [vite] hot updated: /src/components/mapeditor/MapEditorWorkspace.jsx
[15:19:22.041] DEBUG [vite] hot updated: /src/components/mapeditor/MapEditorNationalitiesStep.jsx
[15:19:22.041] DEBUG [vite] hot updated: /src/components/mapeditor/MapEditorNationalityCities.jsx
[15:19:22.042] DEBUG [vite] hot updated: /src/components/mapeditor/MapEditorScenarioStep.jsx
[15:19:22.042] DEBUG [vite] hot updated: /src/components/mapeditor/MapEditorScenarioArmyCard.jsx
[15:19:22.042] DEBUG [vite] hot updated: /src/components/mapeditor/MapEditorScenarioGoalsCard.jsx
[15:19:29.474] DEBUG [vite] hot updated: /src/components/map/SimulationMapView.jsx
[15:19:29.474] DEBUG [vite] hot updated: /src/components/map/BattleSurroundingsMap.jsx
[15:19:29.474] DEBUG [vite] hot updated: /src/components/map/MapUnitPanel.jsx
[15:19:41.053] DEBUG [vite] hot updated: /src/components/map/SimulationMapView.jsx
[15:19:41.053] DEBUG [vite] hot updated: /src/components/map/BattleSurroundingsMap.jsx
[15:19:41.054] DEBUG [vite] hot updated: /src/components/map/MapUnitPanel.jsx
```

## Sta je uradjeno

- Uzrok: nova vlada u egzilu dobijala je player_id igraca sponzora, pa je isti igrac vodio obje drzave i AI nije upravljao pokretom.
- Fix: REQ-SW-706 - pri osnivanju igrac bira "Vodi je AI" (podrazumijevano, pokret dobija Full AI) ili "Ja prelazim na nju" (igrac prelazi na pokret, njegova drzava dobija Full AI); jedna od dvije uvijek vodi AI. Migracija pri startu servera prebacuje postojece pokrete sa istim igracem kao sponzor na AI (i RSK u simulaciji 245), a repairAiGovernance im na sledecem obracunu poteza pali Full AI.
- Datum: 2026-11-27
