import { useMemo } from 'react';
import useMapViewport from '../../hooks/useMapViewport';
import { MAX_FRONT_WIDTH, MIN_FRONT_WIDTH, DEFAULT_FRONT_WIDTH } from '../../utils/mapEngine.js';
import { buildPlacementOverlay, describeShortfall, validateMapPlacement } from '../../utils/battleMapPlacementUi.js';
import { buildSimulationMapModel } from '../../utils/simulationMapViewUi.js';
import MapHatchPatterns from './MapHatchPatterns';
import MapPoliticalLayer from './MapPoliticalLayer';
import MapSvgFrame from './MapSvgFrame';

function PlacementPatterns() {
  return (
    <defs>
      <pattern id="battle-reserved-pattern" patternUnits="userSpaceOnUse" width="1.2" height="1.2" patternTransform="rotate(-45)">
        <rect width="1.2" height="1.2" fill="rgba(20, 24, 28, 0.55)" />
        <rect width="0.4" height="1.2" fill="rgba(220, 220, 220, 0.6)" />
      </pattern>
    </defs>
  );
}

// Izbor dela granice: klik bira tacku, klizac sirinu fronta. Crveno je podrucje
// napada, plavo zaledje napadaca, a sivo srafirano zauzeto drugim bitkama.
function BattleMapPlacement({ record, context, preview, attackerStateId, defenderStateId, frontWidth, onPlace, onWidthChange, isBusy }) {
  const model = useMemo(
    () => buildSimulationMapModel({ map: record.map, states: record.states, battles: record.battles, mode: 'states' }),
    [record]
  );
  const overlay = useMemo(() => buildPlacementOverlay(context, preview), [context, preview]);
  const viewport = useMapViewport(model.viewBox, `${record.map.seed}|battle`);
  const stateById = useMemo(() => new Map(record.states.map((state) => [String(state.id), state])), [record.states]);
  const colorOf = (key) => stateById.get(String(key))?.color ?? '#6b7a74';
  const nameOf = (key) => stateById.get(String(key))?.name ?? '';
  const involved = new Set([String(attackerStateId), String(defenderStateId)]);
  const message = validateMapPlacement(preview);
  const shortfall = describeShortfall(preview, record.map.cellKm2);
  const width = frontWidth ?? DEFAULT_FRONT_WIDTH;

  return (
    <div className="battle-map-placement">
      <div className="battle-map-header">
        <div>
          <strong>Deo granice na mapi</strong>
          <p className="muted-text">Klikni blizu zajednicke granice {nameOf(attackerStateId)} i {nameOf(defenderStateId)}.</p>
        </div>
        <label className="battle-map-width">
          Sirina fronta
          <input
            type="range"
            min={MIN_FRONT_WIDTH}
            max={MAX_FRONT_WIDTH}
            step="0.1"
            value={width}
            onChange={(event) => onWidthChange(Number(event.target.value))}
            disabled={isBusy}
          />
          <span>{width < 1 ? 'Uzak' : width > 2 ? 'Sirok' : 'Srednji'} ({width.toFixed(1)})</span>
        </label>
      </div>
      <MapSvgFrame
        viewport={viewport}
        className="battle-map-frame"
        ariaLabel="Izbor dela granice za bitku"
        onMapClick={isBusy ? null : (point) => onPlace({ x: point.x, y: point.y })}
        defs={<><MapHatchPatterns pairs={model.hatchPairs} colorOf={colorOf} /><PlacementPatterns /></>}
      >
        <MapPoliticalLayer
          unitsPerPixel={viewport.unitsPerPixel}
          silhouette={model.silhouette}
          paths={model.paths}
          labels={model.labels}
          hatchPaths={model.hatchPaths}
          colorOf={colorOf}
          nameOf={nameOf}
          dimmed={(owner) => !involved.has(owner)}
        />
        {overlay.reserved ? <path d={overlay.reserved} fill="url(#battle-reserved-pattern)" className="battle-map-area reserved" /> : null}
        {overlay.demilitarized ? <path d={overlay.demilitarized} className="battle-map-area demilitarized" fillRule="evenodd" /> : null}
        {overlay.backline ? <path d={overlay.backline} className="battle-map-area backline" fillRule="evenodd" /> : null}
        {overlay.target ? <path d={overlay.target} className="battle-map-area target" fillRule="evenodd" /> : null}
        {preview?.anchorPoint ? (
          <g className="battle-map-anchor" transform={`translate(${preview.anchorPoint.x} ${preview.anchorPoint.y})`}>
            <circle r="2.4" className="battle-map-anchor-halo" />
            <circle r="1" className="battle-map-anchor-dot" />
          </g>
        ) : null}
      </MapSvgFrame>
      <div className="battle-map-legend">
        <span><i className="battle-map-swatch target" /> Podrucje napada</span>
        <span><i className="battle-map-swatch backline" /> Zaledje napadaca</span>
        <span><i className="battle-map-swatch reserved" /> Druge aktivne bitke</span>
        {context?.demilitarized?.size > 0 ? <span><i className="battle-map-swatch demilitarized" /> Demilitarizovana zona</span> : null}
      </div>
      {message ? <p className={`map-panel-status ${preview?.error === 'missing_anchor' ? '' : 'warn'}`}>{message}</p> : null}
      {shortfall ? <p className="map-panel-status warn">{shortfall}</p> : null}
    </div>
  );
}

export default BattleMapPlacement;
