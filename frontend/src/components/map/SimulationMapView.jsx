import { useMemo, useState } from 'react';
import useMapViewport from '../../hooks/useMapViewport';
import { buildLegendEntries, buildSimulationMapModel } from '../../utils/simulationMapViewUi.js';
import MapHatchPatterns from './MapHatchPatterns';
import MapLegend from './MapLegend';
import MapPoliticalLayer from './MapPoliticalLayer';
import MapSvgFrame from './MapSvgFrame';
import MapCityLayer from './MapCityLayer';
import { buildCityMarkers } from '../../utils/cityEconomyUi';
import { buildCityLabelObstacles } from '../../utils/mapLabelAvoidance.js';

const LEGEND_STORAGE_KEY = 'armiskop.mapLegendVisible';
const CITY_LABEL_ZOOM = 2;

function readLegendPreference() {
  try {
    return window.localStorage.getItem(LEGEND_STORAGE_KEY) !== 'false';
  } catch {
    return true;
  }
}

function SimulationMapView({ record, title = '', onCitySelect = null }) {
  const [mode, setMode] = useState('states');
  const [areCitiesVisible, setAreCitiesVisible] = useState(true);
  const cityMarkers = useMemo(() => buildCityMarkers(record.map, record.cities ?? []), [record]);
  const [isLegendVisible, setIsLegendVisible] = useState(readLegendPreference);
  const toggleLegend = () => setIsLegendVisible((visible) => {
    try {
      window.localStorage.setItem(LEGEND_STORAGE_KEY, String(!visible));
    } catch {
      // Podesavanje prikaza nije kriticno ako localStorage nije dostupan.
    }
    return !visible;
  });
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
  const showCityLabels = viewport.zoomRatio >= CITY_LABEL_ZOOM;
  const labelObstacles = useMemo(
    () => (areCitiesVisible ? buildCityLabelObstacles(cityMarkers, viewport.unitsPerPixel, showCityLabels) : null),
    [areCitiesVisible, cityMarkers, viewport.unitsPerPixel, showCityLabels]
  );

  return (
    <div className={`simulation-map-view ${isLegendVisible ? '' : 'legend-hidden'}`}>
      <div className="simulation-map-main">
        <div className="map-view-toolbar">
          {title ? <h1 className="map-view-title">{title}</h1> : null}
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
          {cityMarkers.length > 0 ? (
            <button
              type="button"
              className="button secondary"
              onClick={() => setAreCitiesVisible((visible) => !visible)}
              aria-pressed={areCitiesVisible}
            >
              {areCitiesVisible ? `Sakrij gradove (${cityMarkers.length})` : `Prikazi gradove (${cityMarkers.length})`}
            </button>
          ) : null}
          <button
            type="button"
            className="button secondary map-legend-toggle"
            onClick={toggleLegend}
            aria-pressed={isLegendVisible}
            title={isLegendVisible ? 'Sakrij legendu i prosiri mapu' : 'Prikazi legendu'}
          >
            {isLegendVisible ? 'Sakrij legendu' : 'Prikazi legendu'}
          </button>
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
            labelObstacles={labelObstacles}
          />
          {areCitiesVisible ? (
            <MapCityLayer
              markers={cityMarkers}
              unitsPerPixel={viewport.unitsPerPixel}
              showLabels={showCityLabels}
              onSelect={onCitySelect}
            />
          ) : null}
        </MapSvgFrame>
      </div>
      {isLegendVisible ? (
        <MapLegend entries={legend} highlightKey={highlightKey} onHover={setHighlightKey} hasHatch={model.hatchPaths.length > 0} />
      ) : null}
    </div>
  );
}

export default SimulationMapView;
