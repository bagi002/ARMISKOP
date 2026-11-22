# [Bug] Nisam pitan za predlog uslova ka konfederaciji

- Datum: 2026-11-22T19:43:03.449Z
- Tip: bug
- Stranica: /simulations/245/states/1059?tab=relations
- Simulacija: 245

## Problem

Na dve godine nsiam dobio iskacuci prozor za pregovaranje sulova s akonfederacijom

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
```


## Sta je uradjeno

- Uzrok: dvogodisnji zahtjev je isao samo AI clanica → premijer KF; igrac-clanica nikad nije dobijala depesu.
- Fix: REQ-SW-662 — u januaru start+2k createPlayerRightsProposals kreira confederation_rights_propose za igrac-clanice (forma doprinosa/prava → demand na KF); AI put za igrace se ne salje automatski.
- Datum: 2026-11-22
