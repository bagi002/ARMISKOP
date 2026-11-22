# [Bug] Broj odluka na cekanju

- Datum: 2026-11-22T19:09:33.291Z
- Tip: bug
- Stranica: /simulations/245
- Simulacija: 245

## Problem

Prikazuje d aimam * odluka na cekanju a nemam nijednu

## Predlog resenja

(nema)

## Konzola pregledaca

```
[18:47:56.398] DEBUG [vite] hot updated: /src/components/chronicle/ChronicleEditionView.jsx
[18:47:56.398] DEBUG [vite] hot updated: /src/components/chronicle/ChroniclePopup.jsx
[18:47:56.398] DEBUG [vite] hot updated: /src/components/multiplayer/MultiplayerBar.jsx
[18:47:56.398] DEBUG [vite] hot updated: /src/components/multiplayer/MultiplayerLobby.jsx
[18:47:56.398] DEBUG [vite] hot updated: /src/components/multiplayer/MultiplayerSeatPicker.jsx
[18:47:56.398] DEBUG [vite] hot updated: /src/components/shell/GameHud.jsx
[18:47:56.398] DEBUG [vite] hot updated: /src/components/shell/TurnControl.jsx
[18:47:56.398] DEBUG [vite] hot updated: /src/components/headquarters/OpenItemsList.jsx
[18:47:56.398] DEBUG [vite] hot updated: /src/components/map/MapSelectionPanel.jsx
[18:47:56.398] DEBUG [vite] hot updated: /src/components/map/MapLegend.jsx
[18:47:56.398] DEBUG [vite] hot updated: /src/components/StateOwnerChip.jsx
[18:47:56.398] DEBUG [vite] hot updated: /src/components/StateUprisingPanel.jsx
[18:47:56.398] DEBUG [vite] hot updated: /src/components/government/StateGovernmentTab.jsx
[18:47:56.398] DEBUG [vite] hot updated: /src/components/diplomacy/StateRelationsTab.jsx
[18:47:56.398] DEBUG [vite] hot updated: /src/components/state/StateCitiesTab.jsx
[18:47:56.398] DEBUG [vite] hot updated: /src/components/state/StateFactoriesTab.jsx
[18:47:56.398] DEBUG [vite] hot updated: /src/components/state/StateOverviewTab.jsx
[18:47:56.399] DEBUG [vite] hot updated: /src/components/companies/CompanyDetailView.jsx
[18:47:56.399] DEBUG [vite] hot updated: /src/components/companies/IndustryOverview.jsx
[18:47:56.399] DEBUG [vite] hot updated: /src/components/BattleRulesPanel.jsx
[18:47:56.399] DEBUG [vite] hot updated: /src/components/WarEditorModal.jsx
[18:47:56.399] DEBUG [vite] hot updated: /src/components/WarDetailHeader.jsx
[18:47:56.399] DEBUG [vite] hot updated: /src/components/WarRenameModal.jsx
[18:47:56.399] DEBUG [vite] hot updated: /src/components/education/UniversityCard.jsx
[18:47:56.399] DEBUG [vite] hot updated: /src/components/chronicle/ChronicleStory.jsx
[18:47:56.399] DEBUG [vite] hot updated: /src/components/multiplayer/MultiplayerProposalsPanel.jsx
[18:47:56.399] DEBUG [vite] hot updated: /src/components/shell/DispatchTray.jsx
[18:47:56.399] DEBUG [vite] hot updated: /src/components/state/armyBudget/ArmyBudgetsPanel.jsx
[18:47:56.399] DEBUG [vite] hot updated: /src/components/state/StateArmyCards.jsx
[18:47:56.399] DEBUG [vite] hot updated: /src/components/state/StateCitiesDirectory.jsx
[18:47:56.399] DEBUG [vite] hot updated: /src/components/state/ConfederationRulesCard.jsx
[18:47:56.399] DEBUG [vite] hot updated: /src/components/state/StateBudgetPotsCard.jsx
[18:47:56.399] DEBUG [vite] hot updated: /src/components/state/StateLoansCard.jsx
[18:47:56.399] DEBUG [vite] hot updated: /src/components/companies/CompanyAgentSection.jsx
[18:47:56.399] DEBUG [vite] hot updated: /src/components/multiplayer/MultiplayerReadyButton.jsx
[18:47:56.399] DEBUG [vite] hot updated: /src/components/shell/EndTurnButton.jsx
[18:47:56.399] DEBUG [vite] hot updated: /src/components/UnAdmissionPanel.jsx
[18:47:56.399] DEBUG [vite] hot updated: /src/components/UnImfLoansPanel.jsx
[18:47:56.399] DEBUG [vite] hot updated: /src/components/UnTreasuryPanel.jsx
[18:47:56.400] DEBUG [vite] hot updated: /src/components/UnBallot.jsx
[18:47:56.400] DEBUG [vite] hot updated: /src/components/UnCloseVoteButton.jsx
[18:47:56.400] DEBUG [vite] hot updated: /src/components/UnMemberCard.jsx
[18:47:56.400] DEBUG [vite] hot updated: /src/components/UnResolutionBasics.jsx
[18:47:56.400] DEBUG [vite] hot updated: /src/components/UnImfLoanForm.jsx
[18:47:56.400] DEBUG [vite] hot updated: /src/components/government/DecisionDossier.jsx
[18:47:56.400] DEBUG [vite] hot updated: /src/components/kin/KinSupportPanel.jsx
[18:47:56.441] DEBUG [vite] hot updated: /src/pages/SimulationStatePage.jsx
[18:47:56.441] DEBUG [vite] hot updated: /src/pages/SimulationCityPage.jsx
[18:47:56.441] DEBUG [vite] hot updated: /src/components/SimulationCitiesTable.jsx
[18:47:56.441] DEBUG [vite] hot updated: /src/components/state/StatePeopleTab.jsx
[18:47:56.441] DEBUG [vite] hot updated: /src/components/state/StateCitiesDirectory.jsx
[18:47:56.441] DEBUG [vite] hot updated: /src/components/state/StateCityTile.jsx
[18:47:57.092] DEBUG [vite] hot updated: /src/pages/SimulationStatePage.jsx
[18:47:57.092] DEBUG [vite] hot updated: /src/components/state/DiplomaticStateView.jsx
[18:48:01.226] DEBUG [vite] hot updated: /src/pages/SimulationStatePage.jsx
[18:48:02.674] DEBUG [vite] hot updated: /src/pages/SimulationStatePage.jsx
[18:48:05.132] DEBUG [vite] hot updated: /src/pages/SimulationStatePage.jsx
[18:48:27.685] ERROR Warning: A props object containing a "key" prop is being spread into JSX:
  let props = %s;
  <%s {...props} />
React keys must be passed directly to JSX without using spread:
  let props = %s;
  <%s key={someKey} {...props} />%s {key: someKey, opacity: ..., fill: ..., stroke: ..., strokeWidth: ..., strokeDasharray: ..., strokeLinecap: ..., strokeLinejoin: ..., x: ..., y: ..., width: ..., height: ..., rx: ...} rect {opacity: ..., fill: ..., stroke: ..., strokeWidth: ..., strokeDasharray: ..., strokeLinecap: ..., strokeLinejoin: ..., x: ..., y: ..., width: ..., height: ..., rx: ...} rect 
    at UnitSymbol (http://192.168.0.100:5173/src/components/units/UnitSymbol.jsx:93:23)
    at header
    at aside
    at MapUnitPanel (http://192.168.0.100:5173/src/components/map/MapUnitPanel.jsx:53:25)
    at div
    at CanvasMapFrame (http://192.168.0.100:5173/src/components/map/CanvasMapFrame.jsx:49:3)
    at div
    at SimulationMapView (http://192.168.0.100:5173/src/components/map/SimulationMapView.jsx?t=1795373275488:45:3)
    at div
    at SimulationMapPage (http://192.168.0.100:5173/s…
[18:48:27.685] ERROR Warning: A props object containing a "key" prop is being spread into JSX:
  let props = %s;
  <%s {...props} />
React keys must be passed directly to JSX without using spread:
  let props = %s;
  <%s key={someKey} {...props} />%s {key: someKey, opacity: ..., fill: ..., stroke: ..., strokeWidth: ..., strokeDasharray: ..., strokeLinecap: ..., strokeLinejoin: ..., x1: ..., y1: ..., x2: ..., y2: ...} line {opacity: ..., fill: ..., stroke: ..., strokeWidth: ..., strokeDasharray: ..., strokeLinecap: ..., strokeLinejoin: ..., x1: ..., y1: ..., x2: ..., y2: ...} line 
    at UnitSymbol (http://192.168.0.100:5173/src/components/units/UnitSymbol.jsx:93:23)
    at header
    at aside
    at MapUnitPanel (http://192.168.0.100:5173/src/components/map/MapUnitPanel.jsx:53:25)
    at div
    at CanvasMapFrame (http://192.168.0.100:5173/src/components/map/CanvasMapFrame.jsx:49:3)
    at div
    at SimulationMapView (http://192.168.0.100:5173/src/components/map/SimulationMapView.jsx?t=1795373275488:45:3)
    at div
    at SimulationMapPage (http://192.168.0.100:5173/s…
[18:48:49.296] DEBUG [vite] hot updated: /src/pages/SimulationStatePage.jsx
[18:48:49.296] DEBUG [vite] hot updated: /src/components/state/StateSectionView.jsx
[18:48:52.127] DEBUG [vite] hot updated: /src/pages/SimulationStatePage.jsx
[18:48:52.127] DEBUG [vite] hot updated: /src/components/state/StateEconomyTab.jsx
[18:48:52.127] DEBUG [vite] hot updated: /src/components/state/StateOverviewTab.jsx
[18:48:52.127] DEBUG [vite] hot updated: /src/components/state/StateBudgetPotsCard.jsx
[18:48:52.127] DEBUG [vite] hot updated: /src/components/state/economy/StateMoneyFlowView.jsx
[18:48:52.127] DEBUG [vite] hot updated: /src/components/state/StateLedgerView.jsx
[18:48:52.127] DEBUG [vite] hot updated: /src/components/state/StateLedgerTable.jsx
[18:48:52.127] DEBUG [vite] hot updated: /src/components/state/StateFlowList.jsx
[18:48:53.637] DEBUG [vite] hot updated: /src/pages/SimulationStatePage.jsx
[18:48:53.637] DEBUG [vite] hot updated: /src/components/multiplayer/MyStateRedirect.jsx
[18:48:53.637] DEBUG [vite] hot updated: /src/components/state/StateCommandHeader.jsx
[18:48:57.793] DEBUG [vite] hot updated: /src/components/state/StateCommandHeader.jsx
[18:49:09.484] DEBUG [vite] hot updated: /src/components/state/ConfederationContributionsCard.jsx
[18:49:19.585] DEBUG [vite] hot updated: /src/components/state/StateEconomyTab.jsx
[18:49:20.983] DEBUG [vite] hot updated: /src/components/diplomacy/ConfederationObligationsCard.jsx
[18:49:29.124] DEBUG [vite] hot updated: /src/components/state/StateEconomyTab.jsx
[18:50:00.827] ERROR Warning: A props object containing a "key" prop is being spread into JSX:
  let props = %s;
  <%s {...props} />
React keys must be passed directly to JSX without using spread:
  let props = %s;
  <%s key={someKey} {...props} />%s {key: someKey, opacity: ..., fill: ..., stroke: ..., strokeWidth: ..., strokeDasharray: ..., strokeLinecap: ..., strokeLinejoin: ..., d: ...} path {opacity: ..., fill: ..., stroke: ..., strokeWidth: ..., strokeDasharray: ..., strokeLinecap: ..., strokeLinejoin: ..., d: ...} path 
    at UnitSymbol (http://192.168.0.100:5173/src/components/units/UnitSymbol.jsx:93:23)
    at header
    at aside
    at MapUnitPanel (http://192.168.0.100:5173/src/components/map/MapUnitPanel.jsx:53:25)
    at div
    at CanvasMapFrame (http://192.168.0.100:5173/src/components/map/CanvasMapFrame.jsx:49:3)
    at div
    at SimulationMapView (http://192.168.0.100:5173/src/components/map/SimulationMapView.jsx?t=1795373275488:45:3)
    at div
    at SimulationMapPage (http://192.168.0.100:5173/s…
[18:50:18.498] DEBUG [vite] hot updated: /src/pages/SimulationStatePage.jsx
[18:50:18.498] DEBUG [vite] hot updated: /src/components/state/StateSectionView.jsx
```

## Povezani tiket

- [closed/2026-11-22_18-27-36-480_bug_odluke-na-cekanju.md](./2026-11-22_18-27-36-480_bug_odluke-na-cekanju.md)

## Zasto prvi fix nije drzao

- Prvi fix je otvorio ladicu depesa; brojac na Stabu/Pregledu je ostajao iz starog command-summary posle odgovora na odluku, a nula u listi "Odluke na cekanju" je izgledala kao da ih ima.

## Sta je uradjeno

- Uzrok: `useHeadquarters` nije osvjezavao summary posle odgovora na depesu; OpenItemsList je uvijek pokazivao red sa 0.
- Fix: `OPEN_ITEMS_CHANGED_EVENT` + reload summary; lista samo stavke > 0; alert Pregleda "Ima otvorenih stavki".
- Datum: 2026-11-22
