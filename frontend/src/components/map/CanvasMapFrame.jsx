import { useState } from 'react';
import useCanvasMap from '../../hooks/useCanvasMap';
import { formatPopulation } from '../../utils/cityEconomyUi';
import { describeBattleHover } from '../../utils/mapFocusUi';
import { normalizeUnitDepth, resolveZoomLevel } from '../../utils/mapRenderer/mapZoomLevels.js';
import MapUnitDepthControl from './MapUnitDepthControl';
import MapZoomControls from './MapZoomControls';

const UNIT_DEPTH_STORAGE_KEY = 'armiskop.map.unitDepth';

function readStoredUnitDepth(storageKey, fallback) {
  try {
    const stored = window.localStorage.getItem(storageKey);
    return stored === null ? normalizeUnitDepth(fallback) : normalizeUnitDepth(stored);
  } catch (_error) {
    return normalizeUnitDepth(fallback);
  }
}

function describeHover(hover) {
  if (hover.kind === 'city') {
    const { city } = hover;
    return `${city.name}${city.isCapital ? ' (glavni grad)' : ''} - ${formatPopulation(city.population)} stanovnika`;
  }
  if (hover.kind === 'battle') return describeBattleHover(hover.battle);
  if (hover.kind === 'airBase') return `Vazduhoplovna baza: ${hover.airBase.name}`;
  if (hover.kind === 'unit') {
    const { unit, memberIds } = hover;
    const members = memberIds.length > 1 ? ` · ${memberIds.length} jedinica` : '';
    return `${unit.name}${members} · ${unit.personnel.toLocaleString('sr-RS')} ljudi`;
  }
  return hover.name;
}

// Okvir Canvas mape (REQ-SW-335, REQ-SW-341): platno, zum, nivo detalja i oblacic pri prelazu misem.
// tool, overlay i minLayerRatio koristi editor detalja mape (REQ-SW-344); hint je kratko uputstvo. Pasivan alat
// (tool.isPassive, REQ-SW-1434) radi samo nad onim što sam prepozna, a ostatak karte zadržava klik, okvir i oblačić.
// unitDepthKey i defaultUnitDepth: karta vojske pamti svoj nivo jedinica odvojeno od glavne mape (REQ-SW-1361);
// fixedUnitDepth drži jedan nivo i sklanja izbor, dok karta pokazuje samo jedinice na kojima se radi (REQ-SW-1432).
// focusBattle { id, unitIds }: karta jedne bitke (REQ-SW-1452). Ostale jedinice su prigušene, a i dalje se mogu izabrati;
// njena ikonica se ne crta preko učesnika, a radijus je jači.
// Jedinice (REQ-SW-351): selectedUnitIds, onBoxSelect, onContextMenu, focus; children su plutajuci paneli.
function CanvasMapFrame({
  scene, fitKey, highlightKey = null, showCities = true, showDecor = true, showCityBorders = false, onSelect = null, onHoverChange = null, className = '', ariaLabel,
  tool = null, overlay = null, minLayerRatio = 0, hint = null, selectedUnitIds = null, focusBattle = null, onBoxSelect = null,
  onContextMenu = null, focus = null, initialCamera = null, onCameraChange = null, airRangePoints = null, pickOptions = null, zone = null, underlay = null, transition = null,
  unitDepthKey = UNIT_DEPTH_STORAGE_KEY, unitDepthTitle, defaultUnitDepth, fixedUnitDepth = null, describeTarget = null, children = null
}) {
  const [unitDepth, setUnitDepth] = useState(() => readStoredUnitDepth(unitDepthKey, defaultUnitDepth));
  const changeUnitDepth = (value) => {
    setUnitDepth(value);
    try { window.localStorage.setItem(unitDepthKey, String(value)); } catch (_error) { /* izbor vazi do osvjezavanja */ }
  };
  const map = useCanvasMap(scene, {
    fitKey, highlightKey, showCities, showDecor, showCityBorders, onSelect, onHoverChange, tool, overlay, minLayerRatio, selectedUnitIds, focusBattle, onBoxSelect, onContextMenu, focus,
    airRangePoints, unitDepth: fixedUnitDepth ?? unitDepth, pickOptions, initialCamera, onCameraChange, zone, underlay, transition
  });
  const hasUnits = (scene?.units?.length ?? 0) > 0;
  const level = resolveZoomLevel(map.zoomRatio);
  const hover = map.hover?.kind === 'unit' && !hasUnits ? null : map.hover;
  const targetName = hover ? describeTarget?.(hover) ?? null : null;
  const isClickable = hover && (hover.kind !== 'state' || targetName !== null);

  return (
    <div className={`map-frame ${className}`}>
      <canvas
        ref={map.attachCanvas}
        className={`map-canvas ${isClickable ? 'is-clickable' : ''} ${tool ? tool.cursorClass ?? 'has-tool' : ''}`}
        role="img"
        aria-label={ariaLabel}
        {...map.pointerHandlers}
      />
      <MapZoomControls viewport={map} />
      {hasUnits && fixedUnitDepth === null ? <MapUnitDepthControl title={unitDepthTitle} value={unitDepth} onChange={changeUnitDepth} /> : null}
      <span className="map-zoom-level" title="Nivo detalja mape">
        {level.label} · {map.zoomRatio.toFixed(1)}x
      </span>
      {hint ? <p className="map-frame-hint">{hint}</p> : null}
      {map.box ? (
        <span className="map-select-box" style={{
          left: Math.min(map.box.x0, map.box.x1), top: Math.min(map.box.y0, map.box.y1),
          width: Math.abs(map.box.x1 - map.box.x0), height: Math.abs(map.box.y1 - map.box.y0)
        }} />
      ) : null}
      {children}
      {hover && map.pointer ? (
        <span className="map-canvas-tooltip" style={{ left: map.pointer.x + 14, top: map.pointer.y + 14 }}>
          {targetName ?? describeHover(hover)}
        </span>
      ) : null}
    </div>
  );
}

export default CanvasMapFrame;
