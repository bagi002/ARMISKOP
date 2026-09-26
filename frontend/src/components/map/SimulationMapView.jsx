import { useMemo, useState } from 'react';
import useMapViewport from '../../hooks/useMapViewport';
import { buildLegendEntries, buildSimulationMapModel } from '../../utils/simulationMapViewUi.js';
import MapHatchPatterns from './MapHatchPatterns';
import MapLegend from './MapLegend';
import MapPoliticalLayer from './MapPoliticalLayer';
import MapSvgFrame from './MapSvgFrame';

function SimulationMapView({ record }) {
  const [mode, setMode] = useState('states');
  const [highlightKey, setHighlightKey] = useState(null);
  const hasConfederations = record.states.some((state) => state.isConfederation);
  const model = useMemo(
    () => buildSimulationMapModel({ map: record.map, states: record.states, battles: record.battles, mode }),
    [record, mode]
  );
  const legend = useMemo(() => buildLegendEntries(record.states, mode), [record.states, mode]);
  const viewport = useMapViewport(model.viewBox, `${record.map.seed}|${record.map.landCells.length}`);
  const stateById = useMemo(() => new Map(record.states.map((state) => [String(state.id), state])), [record.states]);
  const colorOf = (key) => stateById.get(String(key))?.color ?? '#6b7a74';
  const nameOf = (key) => stateById.get(String(key))?.name ?? '';

  return (
    <div className="simulation-map-view">
      <div className="simulation-map-main">
        <div className="map-view-toolbar">
          {hasConfederations ? (
            <div className="map-mode-toggle" role="radiogroup" aria-label="Prikaz">
              {[['states', 'Drzave'], ['confederations', 'Konfederacije']].map(([value, label]) => (
                <button key={value} type="button" role="radio" aria-checked={mode === value}
                  className={mode === value ? 'active' : ''} onClick={() => setMode(value)}>
                  {label}
                </button>
              ))}
            </div>
          ) : null}
          <span className="muted-text">
            {record.map.landCells.length.toLocaleString('sr-RS')} celija · {record.map.cellKm2} km2 po celiji
          </span>
        </div>
        <MapSvgFrame
          viewport={viewport}
          className="simulation-map-frame"
          ariaLabel="Politicka mapa simulacije"
          defs={<MapHatchPatterns pairs={model.hatchPairs} colorOf={colorOf} />}
        >
          <MapPoliticalLayer
            unitsPerPixel={viewport.unitsPerPixel}
            silhouette={model.silhouette}
            paths={model.paths}
            labels={model.labels}
            hatchPaths={model.hatchPaths}
            colorOf={colorOf}
            nameOf={nameOf}
            highlightKey={highlightKey}
            onHover={setHighlightKey}
            dimmed={highlightKey ? (owner) => owner !== highlightKey : null}
          />
        </MapSvgFrame>
      </div>
      <MapLegend entries={legend} highlightKey={highlightKey} onHover={setHighlightKey} hasHatch={model.hatchPaths.length > 0} />
    </div>
  );
}

export default SimulationMapView;
