import { useMemo } from 'react';
import useMapViewport from '../../hooks/useMapViewport';
import { buildCityMarkers } from '../../utils/cityEconomyUi';
import { buildCityLabelObstacles } from '../../utils/mapLabelAvoidance.js';
import { buildSimulationMapModel } from '../../utils/simulationMapViewUi.js';
import MapCityLayer from './MapCityLayer';
import MapHatchPatterns from './MapHatchPatterns';
import MapPoliticalLayer from './MapPoliticalLayer';
import MapSvgFrame from './MapSvgFrame';

const CITY_LABEL_ZOOM = 2;
const LEGEND_LABELS = {
  front: 'Bitka se zatvara na liniji fronta',
  ally: 'Vraća se savezniku',
  annex: 'Priznaje se držaocu',
  return: 'Vraća se zvaničnoj državi',
  transfer: 'Preneto odredbom',
  selected: 'Trenutni izbor',
  changed: 'Mijenja držaoca sporazumom',
  demilitarized: 'Demilitarizovana zona',
  hatch: 'Srafirano: još nije raspoređeno'
};

function PeaceMapPatterns() {
  return (
    <defs>
      <pattern id="peace-return-pattern" patternUnits="userSpaceOnUse" width="1.4" height="1.4" patternTransform="rotate(45)">
        <rect width="1.4" height="1.4" fill="rgba(90, 170, 255, 0.35)" />
        <rect width="0.5" height="1.4" fill="rgba(210, 235, 255, 0.85)" />
      </pattern>
    </defs>
  );
}

// Mapa mirovnog sporazuma: politicka karta (trenutna ili zadato stanje posle sporazuma
// kroz holders/officials), gradovi i slojevi. Klik bez pomeranja prosledjuje SVG tacku;
// paint ukljucuje crtanje cetkom, a brushPolygons prikazuje obris cetke ispod kursora.
function PeaceTerritoryMap({
  record, overlay, overlayFills = null, holders = null, officials = null, involvedStateIds = [], legend = [], stateLegendIds = [],
  onMapClick = null, paint = null, brushPolygons = [], brushTone = 'add', anchorPoint = null, ariaLabel,
  mode = 'states', resolveColor = null, resolveName = null
}) {
  const model = useMemo(
    () => buildSimulationMapModel({
      map: record.map,
      states: record.states,
      battles: record.battles,
      mode,
      holdersOverride: holders,
      officialsOverride: officials,
      cities: record.cities
    }),
    [record, holders, officials, mode]
  );
  const viewport = useMapViewport(model.viewBox, `${record.map.seed}|peace|${mode}`);
  const stateById = useMemo(() => new Map(record.states.map((state) => [String(state.id), state])), [record.states]);
  const cityMarkers = useMemo(() => buildCityMarkers(record.map, record.cities ?? []), [record]);
  const showCityLabels = viewport.zoomRatio >= CITY_LABEL_ZOOM;
  const labelObstacles = useMemo(
    () => buildCityLabelObstacles(cityMarkers, viewport.unitsPerPixel, showCityLabels),
    [cityMarkers, viewport.unitsPerPixel, showCityLabels]
  );
  const colorOf = resolveColor
    ?? ((key) => stateById.get(String(key))?.color ?? '#6b7a74');
  const nameOf = resolveName
    ?? ((key) => stateById.get(String(key))?.name ?? '');
  const involved = new Set(involvedStateIds.map(String));

  return (
    <div className="peace-territory-map">
      <MapSvgFrame
        viewport={viewport}
        className={`peace-map-frame ${onMapClick || paint ? 'interactive' : ''} ${paint ? 'painting' : ''}`}
        ariaLabel={ariaLabel ?? 'Teritorija mirovnog sporazuma'}
        onMapClick={onMapClick}
        paint={paint}
        defs={<><MapHatchPatterns pairs={model.hatchPairs} colorOf={colorOf} /><PeaceMapPatterns /></>}
      >
        <MapPoliticalLayer
          unitsPerPixel={viewport.unitsPerPixel}
          silhouette={model.silhouette}
          paths={model.paths}
          labels={model.labels}
          hatchPaths={model.hatchPaths}
          colorOf={colorOf}
          nameOf={nameOf}
          dimmed={involved.size > 0 ? (owner) => !involved.has(owner) : null}
          labelObstacles={labelObstacles}
        />
        {Object.entries(overlay ?? {}).map(([key, path]) => (
          <path key={key} d={path} fillRule="evenodd" className={`peace-map-area ${key}`}
            fill={overlayFills?.[key]
              ?? (key === 'return' ? 'url(#peace-return-pattern)' : undefined)}
            opacity={overlayFills?.[key] ? 0.55 : undefined} />
        ))}
        {anchorPoint ? (
          <g className="battle-map-anchor" transform={`translate(${anchorPoint.x} ${anchorPoint.y})`}>
            <circle r="2.4" className="battle-map-anchor-halo" />
            <circle r="1" className="battle-map-anchor-dot" />
          </g>
        ) : null}
        <MapCityLayer markers={cityMarkers} unitsPerPixel={viewport.unitsPerPixel} showLabels={showCityLabels} />
        {brushPolygons.length > 0 ? (
          <g className={`peace-map-brush ${brushTone}`}>
            {brushPolygons.map((polygon) => <polygon key={polygon.local} points={polygon.points} />)}
          </g>
        ) : null}
      </MapSvgFrame>
      {legend.length > 0 || stateLegendIds.length > 0 ? (
        <div className="battle-map-legend">
          {stateLegendIds.map((stateId) => (
            <span key={`state-${stateId}`}><i className="peace-map-swatch" style={{ background: colorOf(stateId) }} /> {nameOf(stateId)}</span>
          ))}
          {legend.map((key) => (
            <span key={key}><i className={`peace-map-swatch ${key}`} /> {LEGEND_LABELS[key] ?? key}</span>
          ))}
        </div>
      ) : null}
    </div>
  );
}

export default PeaceTerritoryMap;
