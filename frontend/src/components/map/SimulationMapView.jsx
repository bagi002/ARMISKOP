import { useEffect, useMemo, useState } from 'react';
import { useMultiplayer } from '../../context/MultiplayerContext';
import useAirBaseBuilder from '../../hooks/useAirBaseBuilder';
import useMapUnits from '../../hooks/useMapUnits';
import { expandSelection } from '../../utils/mapUnitsUi';
import MapAirBasePanel from './MapAirBasePanel';
import MapUnitContextMenu from './MapUnitContextMenu';
import MapUnitPanel from './MapUnitPanel';
import { buildLegendEntries } from '../../utils/simulationMapViewUi.js';
import { buildMapDecor } from '../../utils/mapEngine.js';
import { buildRecordModel, buildRecordScene } from '../../utils/simulationMapSceneUi.js';
import CanvasMapFrame from './CanvasMapFrame';
import MapLegend from './MapLegend';
import { buildCityMarkers } from '../../utils/cityEconomyUi';

const LEGEND_STORAGE_KEY = 'armiskop.mapLegendVisible';
const DECOR_STORAGE_KEY = 'armiskop.mapDecorVisible';

function readLegendPreference() {
  try {
    return window.localStorage.getItem(LEGEND_STORAGE_KEY) !== 'false';
  } catch {
    return true;
  }
}

function readDecorPreference() {
  try {
    return window.localStorage.getItem(DECOR_STORAGE_KEY) !== 'false';
  } catch {
    return true;
  }
}

// Teziste izabrane grupe za "Prikazi na mapi".
function resolveFocus(nodes, unitId) {
  const members = [...expandSelection(nodes, [unitId])].map((id) => nodes.find((node) => node.id === id)).filter((node) => node?.x !== undefined);
  if (!members.length) return null;
  return { key: `unit-${unitId}`, x: members.reduce((sum, node) => sum + node.x, 0) / members.length, y: members.reduce((sum, node) => sum + node.y, 0) / members.length };
}

// Glavna mapa simulacije na Canvas-u (REQ-SW-335): detalji, tri nivoa zuma, bitke kao ikone i jedinice
// sa naredjenjima (REQ-SW-351). onUnitsChange osvjezava jedinice posle naredjenja; focusUnitId ih istice.
// Vazduhoplovne baze (REQ-SW-357): izgradnja sa mape, onAirBasesChange dobija novu listu baza.
function SimulationMapView({
  record, title = '', onCitySelect = null, onBattleSelect = null, simulationId = null, onUnitsChange = null, focusUnitId = null,
  onAirBasesChange = null
}) {
  const { ownsState } = useMultiplayer();
  const mapUnits = useMapUnits({ simulationId, record, canCommand: ownsState, onUnitsChange: onUnitsChange ?? (() => {}) });
  const airBaseBuilder = useAirBaseBuilder({ simulationId, record, canCommand: ownsState, onAirBasesChange: onAirBasesChange ?? (() => {}) });
  const [menu, setMenu] = useState(null);
  const focus = useMemo(() => (focusUnitId ? resolveFocus(mapUnits.nodes, Number(focusUnitId)) : null), [focusUnitId, mapUnits.nodes]);
  useEffect(() => {
    if (focusUnitId) mapUnits.select([Number(focusUnitId)]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusUnitId]);
  const ownStateIds = useMemo(() => new Set(record.states.filter((state) => ownsState(state.id)).map((state) => Number(state.id))), [record.states, ownsState]);
  const selectedForRenderer = useMemo(() => new Set([...mapUnits.selectedIds, ...mapUnits.highlightIds]), [mapUnits.selectedIds, mapUnits.highlightIds]);
  const [mode, setMode] = useState('states');
  const [areCitiesVisible, setAreCitiesVisible] = useState(true);
  const [areDetailsVisible, setAreDetailsVisible] = useState(readDecorPreference);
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
  const toggleDetails = () => setAreDetailsVisible((visible) => {
    try {
      window.localStorage.setItem(DECOR_STORAGE_KEY, String(!visible));
    } catch {
      // Podesavanje prikaza nije kriticno ako localStorage nije dostupan.
    }
    return !visible;
  });
  const [highlightKey, setHighlightKey] = useState(null);
  const hasConfederations = record.states.some((state) => state.isConfederation);
  const model = useMemo(() => buildRecordModel(record, mode), [record, mode]);
  const legend = useMemo(() => buildLegendEntries(record.states, mode), [record.states, mode]);
  const decor = useMemo(() => buildMapDecor(record.map, record.cities ?? [], record.map.decor ?? null), [record.map, record.cities]);
  const scene = useMemo(
    () => buildRecordScene({ record, model, decor, cityMarkers, units: mapUnits.nodes }),
    [record, model, decor, cityMarkers, mapUnits.nodes]
  );
  const handleSelect = (target, meta) => {
    setMenu(null);
    if (airBaseBuilder.handleMapClick(target)) return;
    if (mapUnits.handleMapClick(target, meta) || !target) return;
    if (target.kind === 'city') onCitySelect?.(target.city);
    if (target.kind === 'battle') onBattleSelect?.(target.battle);
  };
  const handleContextMenu = (target, point) => setMenu(mapUnits.commandable.length ? { target, x: point.x, y: point.y } : null);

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
            className="button secondary"
            onClick={toggleDetails}
            aria-pressed={areDetailsVisible}
            title={areDetailsVisible ? 'Sakrij rijeke, sume, puteve i naselja' : 'Prikazi rijeke, sume, puteve i naselja'}
          >
            {areDetailsVisible ? 'Sakrij detalje' : 'Prikazi detalje'}
          </button>
          {airBaseBuilder.canBuild && simulationId ? (
            <button type="button" className="button secondary" onClick={airBaseBuilder.toggle} aria-pressed={airBaseBuilder.isActive}
              title="Nova vazduhoplovna baza na celiji tvoje drzave van grada">
              {airBaseBuilder.isActive ? 'Prekini izgradnju baze' : `Gradi vazduhoplovnu bazu${record.airBases?.length ? ` (${record.airBases.length})` : ''}`}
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
        <CanvasMapFrame
          scene={scene}
          fitKey={`${record.map.seed}|${record.map.landCells.length}`}
          className="simulation-map-frame"
          ariaLabel="Politicka mapa simulacije"
          highlightKey={highlightKey}
          showCities={areCitiesVisible}
          showDecor={areDetailsVisible}
          onSelect={handleSelect}
          onHoverChange={(target) => setHighlightKey(target?.kind === 'state' ? target.stateKey : null)}
          overlay={mapUnits.overlay}
          selectedUnitIds={selectedForRenderer}
          onBoxSelect={mapUnits.selectInBox}
          onContextMenu={handleContextMenu}
          focus={focus}
          hint={airBaseBuilder.hint ?? mapUnits.hint}
          airRangePoints={mapUnits.airRangePoints}
          pickOptions={() => ({
            preferCity: mapUnits.pending?.type === 'garrison'
              || mapUnits.pending?.type === 'rebase'
              || mapUnits.isAirOnly
          })}
        >
          {airBaseBuilder.isActive ? <MapAirBasePanel builder={airBaseBuilder} /> : <MapUnitPanel units={mapUnits} simulationId={simulationId} onClose={mapUnits.clearSelection} />}
          <MapUnitContextMenu
            menu={menu}
            ownStateIds={ownStateIds}
            airborneOnly={mapUnits.isAirOnly}
            onAction={mapUnits.issue}
            onClose={() => setMenu(null)}
          />
        </CanvasMapFrame>
      </div>
      {isLegendVisible ? (
        <MapLegend entries={legend} highlightKey={highlightKey} onHover={setHighlightKey} hasHatch={model.hatchPaths.length > 0} />
      ) : null}
    </div>
  );
}

export default SimulationMapView;
