# [Bug] Pregled troskova konfdederacije

- Datum: 2026-11-22T19:49:07.919Z
- Tip: bug
- Stranica: /simulations/245/states/1058?tab=economy&view=flow
- Simulacija: 245

## Problem

Zauzima cio panel iz bog toga sve sotalo je npregledno jakos am on  je nepregledan itesko koristan trazi hitnos redjivanje

## Predlog resenja

(nema)

## Konzola pregledaca

```
[19:40:57.400] ERROR Warning: A props object containing a "key" prop is being spread into JSX:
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
    at SimulationMapView (http://192.168.0.100:5173/src/components/map/SimulationMapView.jsx:45:3)
    at div
    at SimulationMapPage (http://192.168.0.100:5173/src/pages/Simulat…
[19:40:57.400] ERROR Warning: A props object containing a "key" prop is being spread into JSX:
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
    at SimulationMapView (http://192.168.0.100:5173/src/components/map/SimulationMapView.jsx:45:3)
    at div
    at SimulationMapPage (http://192.168.0.100:5173/src/pages/Simulat…
[19:40:59.602] ERROR Warning: A props object containing a "key" prop is being spread into JSX:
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
    at SimulationMapView (http://192.168.0.100:5173/src/components/map/SimulationMapView.jsx:45:3)
    at div
    at SimulationMapPage (http://192.168.0.100:5173/src/pages/Simulat…
[19:40:59.602] ERROR Warning: A props object containing a "key" prop is being spread into JSX:
  let props = %s;
  <%s {...props} />
React keys must be passed directly to JSX without using spread:
  let props = %s;
  <%s key={someKey} {...props} />%s {key: someKey, opacity: ..., fill: ..., stroke: ..., strokeWidth: ..., strokeDasharray: ..., strokeLinecap: ..., strokeLinejoin: ..., cx: ..., cy: ..., r: ...} circle {opacity: ..., fill: ..., stroke: ..., strokeWidth: ..., strokeDasharray: ..., strokeLinecap: ..., strokeLinejoin: ..., cx: ..., cy: ..., r: ...} circle 
    at UnitSymbol (http://192.168.0.100:5173/src/components/units/UnitSymbol.jsx:93:23)
    at header
    at aside
    at MapUnitPanel (http://192.168.0.100:5173/src/components/map/MapUnitPanel.jsx:53:25)
    at div
    at CanvasMapFrame (http://192.168.0.100:5173/src/components/map/CanvasMapFrame.jsx:49:3)
    at div
    at SimulationMapView (http://192.168.0.100:5173/src/components/map/SimulationMapView.jsx:45:3)
    at div
    at SimulationMapPage (http://192.168.0.100:5173/src/pages/Simulat…
[19:46:48.149] DEBUG [vite] hot updated: /src/pages/SimulationStatePage.jsx
[19:46:48.149] DEBUG [vite] hot updated: /src/components/state/StateEconomyTab.jsx
[19:46:48.149] DEBUG [vite] hot updated: /src/components/state/StateOverviewTab.jsx
[19:46:48.149] DEBUG [vite] hot updated: /src/components/state/StateBudgetPotsCard.jsx
[19:46:48.149] DEBUG [vite] hot updated: /src/components/state/economy/StateMoneyFlowView.jsx
[19:46:48.150] DEBUG [vite] hot updated: /src/components/state/StateLedgerView.jsx
[19:46:48.150] DEBUG [vite] hot updated: /src/components/state/StateLedgerTable.jsx
[19:46:48.150] DEBUG [vite] hot updated: /src/components/state/StateFlowList.jsx
[19:46:54.718] DEBUG [vite] hot updated: /src/components/state/StateEconomyTab.jsx
[19:46:57.373] DEBUG [vite] hot updated: /src/components/state/StateEconomyTab.jsx
[19:47:01.490] DEBUG [vite] hot updated: /src/components/state/economy/StateMoneyFlowView.jsx
[19:47:02.740] DEBUG [vite] hot updated: /src/components/headquarters/OpenItemsList.jsx
[19:48:02.974] DEBUG [vite] hot updated: /src/components/government/PendingDecisionActions.jsx
[19:48:04.079] DEBUG [vite] hot updated: /src/components/government/PendingDecisionActions.jsx
[19:48:05.354] DEBUG [vite] hot updated: /src/components/government/StateGovernmentTab.jsx
[19:48:05.354] DEBUG [vite] hot updated: /src/components/government/PendingDecisionsBar.jsx
[19:48:05.354] DEBUG [vite] hot updated: /src/components/government/DecisionDossier.jsx
[19:48:05.354] DEBUG [vite] hot updated: /src/components/government/CandidatePicker.jsx
[19:48:05.354] DEBUG [vite] hot updated: /src/components/government/mandate/MinistryTimeline.jsx
[19:48:06.700] DEBUG [vite] hot updated: /src/components/diplomacy/ConfederationObligationsCard.jsx
[19:48:10.979] DEBUG [vite] hot updated: /src/pages/SimulationHomePage.jsx
[19:48:10.979] DEBUG [vite] hot updated: /src/pages/SimulationStatePage.jsx
[19:48:10.979] DEBUG [vite] hot updated: /src/components/headquarters/InboundMailQueue.jsx
[19:48:10.979] DEBUG [vite] hot updated: /src/components/headquarters/OpenItemsList.jsx
[19:48:10.979] DEBUG [vite] hot updated: /src/components/state/StateOverviewTab.jsx
[19:48:10.979] DEBUG [vite] hot updated: /src/components/shell/DispatchTray.jsx
[19:48:10.979] DEBUG [vite] hot updated: /src/components/government/PendingDecisionsBar.jsx
[19:48:10.979] DEBUG [vite] hot updated: /src/components/government/DecisionDossier.jsx
[19:48:28.784] DEBUG [vite] hot updated: /src/styles/global.css
```

## Sta je uradjeno

- Uzrok: kartica „Prosli potez“ je bila pun DashCard sa akcijama i grupama inline i zauzimala cijeli panel Toka novca KF.
- Fix: `StateLastTurnSpendCard` je kompaktan red (ukupno + Detalji); detalji u `GameModal` (`StateLastTurnSpendDetail`). REQ-SW-663.
- Datum: 2026-11-22
