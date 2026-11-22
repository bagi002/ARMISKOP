# [Bug] Nakon predloga konfederaciji

- Datum: 2026-11-22T19:55:40.384Z
- Tip: bug
- Stranica: /simulations/245
- Simulacija: 245

## Problem

Kad ai kako dobijam odgovor nma moj predlog kondfederaciji trenutno bas nije jasno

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
[19:52:53.166] DEBUG [vite] hot updated: /src/components/state/economy/StateLastTurnSpendCard.jsx
[19:53:02.441] DEBUG [vite] hot updated: /src/components/diplomacy/StateRelationsDirectory.jsx
[19:53:27.751] DEBUG [vite] hot updated: /src/components/diplomacy/StateRelationsDirectory.jsx
[19:53:43.498] DEBUG [vite] hot updated: /src/components/diplomacy/StateRelationsTab.jsx
[19:53:50.529] DEBUG [vite] hot updated: /src/styles/global.css
[19:53:57.402] DEBUG [vite] hot updated: /src/styles/global.css
[19:54:02.838] DEBUG [vite] hot updated: /src/styles/global.css
[19:54:27.762] DEBUG [vite] hot updated: /src/components/state/economy/StateMoneyFlowView.jsx
```

## Sta je uradjeno

- Uzrok: potvrda forme (REQ-SW-662) je pravila zahtjev u redu odluka konfederacije; clanica nije vidjela da ceka, do kada, ni ishod. U simulaciji 245 tako je cekao zahtjev #361.
- Fix (REQ-SW-664): forma predloga kaze kada i kako stize odgovor; Odnosi > Obaveze ka konfederaciji prikazuje posljednji predlog, rok, ishod i obrazlozenje; svaki ishod (prihvacen, odbijen, neizvrsen, istekao) stize kao depesa sa dugmetom Procitano.
- Kada: AI KF odgovara pri sljedecem potezu; igrac ili GM do isteka roka.
- Provjera: backend/test/confederationRightsAnswer.test.js i jedan potez simulacije 245 na kopiji baze (zahtjev #361: depesa "odbijen, odnos 0 < 50"). U pregledacu nije provjereno.
- Napomena: upozorenja UnitSymbol o "key" iz prilozene konzole nisu vezana za ovaj bug i nisu mijenjana.
- Datum: 2026-11-22
