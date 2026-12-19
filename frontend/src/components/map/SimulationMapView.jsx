import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMultiplayer } from '../../context/MultiplayerContext';
import useAirBaseBuilder from '../../hooks/useAirBaseBuilder';
import useMapEntityFinder from '../../hooks/useMapEntityFinder';
import useMapEscape from '../../hooks/useMapEscape';
import useMapUnits from '../../hooks/useMapUnits';
import useMapViewPreferences from '../../hooks/useMapViewPreferences';
import { expandSelection } from '../../utils/mapUnitsUi';
import { mapReturnHref, readMapContext, restoreMapSelection, writeMapContext } from '../../utils/mapReturnContext';
import { resolveMapSelection } from '../../utils/mapScreenUi';
import MapEntityFinder from './MapEntityFinder';
import MapAirBasePanel from './MapAirBasePanel';
import MapSelectionPanel from './MapSelectionPanel';
import MapToolbar from './MapToolbar';
import MapUnitContextMenu from './MapUnitContextMenu';
import MapUnitPanel from './MapUnitPanel';
import { buildLegendEntries } from '../../utils/simulationMapViewUi.js';
import { buildMapDecor } from '../../utils/mapEngine.js';
import { buildRecordModel, buildRecordScene } from '../../utils/simulationMapSceneUi.js';
import CanvasMapFrame from './CanvasMapFrame';
import MapLegend from './MapLegend';
import { buildCityMarkers } from '../../utils/cityEconomyUi';
import { orderLegendMineFirst, resolveHomeFocus, resolveMineKeys } from '../../utils/mapFocusUi';
import { describeFog } from '../../utils/mapFogUi';

// Teziste izabrane grupe za "Prikazi na mapi".
function resolveFocus(nodes, unitId) {
  const members = [...expandSelection(nodes, [unitId])].map((id) => nodes.find((node) => node.id === id)).filter((node) => node?.x !== undefined);
  if (!members.length) return null;
  return { key: `unit-${unitId}`, x: members.reduce((sum, node) => sum + node.x, 0) / members.length, y: members.reduce((sum, node) => sum + node.y, 0) / members.length };
}

// Glavna mapa simulacije na Canvas-u (REQ-SW-335) sa jedinicama i naredjenjima (REQ-SW-351) i bazama (REQ-SW-357).
// Mapa je glavni ekran (REQ-SW-586): zauzima cijeli prostor ljuske, traka alata, legenda i paneli plutaju preko nje;
// klik na drzavu ili grad otvara panel, Esc zatvara jedan po jedan panel prije menija pauze.
function SimulationMapView({
  record, onBattleSelect = null, simulationId = null, onUnitsChange = null, focusUnitId = null, onAirBasesChange = null
}) {
  const { ownsState, usesSeats } = useMultiplayer();
  const [params, setParams] = useSearchParams();
  const context = readMapContext(params);
  const view = useMapViewPreferences(context);
  const cameraRef = useRef(context.camera);
  const saveCamera = useCallback((camera) => { cameraRef.current = camera; }, []);
  const { areUnitsVisible, setUnitsVisible } = view;
  const ownStateIds = useMemo(() => new Set(record.states.filter((state) => ownsState(state.id)).map((state) => Number(state.id))), [record.states, ownsState]);
  // "Moja drzava" i moje drzave u legendi (REQ-SW-616) imaju smisla kada igrac vodi svoje drzave (SP/MP);
  // tudje jedinice, baze i bitke van vidokruga backend vec skriva (magla rata).
  const isPlayerView = Boolean(usesSeats) && ownStateIds.size > 0;
  const [homeFocus, setHomeFocus] = useState(null);
  const mapUnits = useMapUnits({ simulationId, record, canCommand: ownsState, onUnitsChange: onUnitsChange ?? (() => {}) });
  const airBaseBuilder = useAirBaseBuilder({ simulationId, record, canCommand: ownsState, onAirBasesChange: onAirBasesChange ?? (() => {}) });
  const [menu, setMenu] = useState(null);

  const [highlightKey, setHighlightKey] = useState(null);
  const unitFocus = useMemo(() => (focusUnitId ? resolveFocus(mapUnits.nodes, Number(focusUnitId)) : null), [focusUnitId, mapUnits.nodes]);
  const focus = homeFocus ?? unitFocus;
  useEffect(() => {
    setHomeFocus(null);
    if (focusUnitId) {
      setUnitsVisible(true);
      mapUnits.select([Number(focusUnitId)]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusUnitId]);
  const selectedForRenderer = useMemo(() => new Set([...mapUnits.selectedIds, ...mapUnits.highlightIds]), [mapUnits.selectedIds, mapUnits.highlightIds]);
  const cityMarkers = useMemo(() => buildCityMarkers(record.map, record.cities ?? []), [record.map, record.cities]);
  const model = useMemo(() => buildRecordModel(record, view.mode), [record, view.mode]);
  const mineKeys = useMemo(() => (
    view.mode === 'nationalities' || !isPlayerView
      ? null
      : resolveMineKeys(record.states, ownStateIds, view.mode)
  ), [isPlayerView, record.states, ownStateIds, view.mode]);
  const legend = useMemo(
    () => orderLegendMineFirst(
      buildLegendEntries(record.states, view.mode, record.nationalities, model.cellCountByOwner),
      mineKeys
    ),
    [record.states, record.nationalities, view.mode, model.cellCountByOwner, mineKeys]
  );
  const decor = useMemo(() => buildMapDecor(record.map, record.cities ?? [], record.map.decor ?? null), [record.map, record.cities]);
  const scene = useMemo(
    () => buildRecordScene({ record, model, decor, cityMarkers, units: mapUnits.nodes, showUnits: areUnitsVisible, mode: view.mode }),
    [record, model, decor, cityMarkers, mapUnits.nodes, areUnitsVisible, view.mode]
  );
  const selection = restoreMapSelection(context.selection, scene, view.areCitiesVisible);
  const [panelFocus, setPanelFocus] = useState(0);
  const finderRef = useRef(null);
  const setSelection = (nextSelection) => {
    if (!nextSelection) finderRef.current?.restoreFocus();
    const next = writeMapContext(params, { selection: nextSelection, view, camera: cameraRef.current });
    if (params.toString() !== next.toString()) setParams(next, { replace: true });
  };
  const goHome = () => {
    const target = resolveHomeFocus({ states: record.states, ownIds: ownStateIds, cityMarkers, labels: model.labels });
    if (target) setHomeFocus({ ...target, key: `${target.key}-${Date.now()}` });
  };
  const hasUnitSelection = areUnitsVisible && (mapUnits.selectedNodes?.length ?? 0) > 0;
  const toggleUnits = () => {
    if (areUnitsVisible) {
      setMenu(null);
      mapUnits.cancelPending();
      mapUnits.clearSelection();
    }
    setUnitsVisible(!areUnitsVisible);
  };

  const pickFromList = (target, meta) => { handleSelect(target, meta); setPanelFocus((value) => value + 1); };
  const finder = useMapEntityFinder({ scene, showCities: view.areCitiesVisible, states: record.states, onPick: pickFromList });
  finderRef.current = finder;

  useMapEscape(
    { hasFinder: finder.isOpen, hasMenu: Boolean(menu), hasPendingOrder: Boolean(mapUnits.pending), isAirBaseActive: airBaseBuilder.isActive, hasUnitSelection, hasSelection: Boolean(selection) },
    {
      finder: finder.close,
      menu: () => setMenu(null),
      pending: mapUnits.cancelPending,
      airBase: airBaseBuilder.cancel,
      units: mapUnits.clearSelection,
      selection: () => setSelection(null)
    }
  );

  const handleSelect = (target, meta) => {
    setMenu(null);
    if (airBaseBuilder.handleMapClick(target)) return;
    if (areUnitsVisible && mapUnits.handleMapClick(target, meta)) return setSelection(null);
    if (target?.kind === 'battle') return onBattleSelect?.(target.battle);
    return setSelection(resolveMapSelection(target));
  };
  const handleMapClick = (target, meta) => { finderRef.current?.forgetOpener(); setPanelFocus(0); handleSelect(target, meta); };
  // Jedinici kod saveznika njegovi gradovi i baze vaze kao svoji (REQ-SW-937).
  const menuStateIds = new Set([...ownStateIds, ...mapUnits.commandable.map((node) => Number(node.stateId))]);
  const handleContextMenu = (target, point) => setMenu(mapUnits.commandable.length ? { target, x: point.x, y: point.y } : null);

  let floatingPanel = <MapSelectionPanel selection={selection} record={record} legend={legend} simulationId={simulationId}
    focusRequest={panelFocus}
    returnTo={selection ? mapReturnHref(simulationId, writeMapContext(params, { selection, view, camera: cameraRef.current })) : null} onClose={() => setSelection(null)} />;
  if (airBaseBuilder.isActive) floatingPanel = <MapAirBasePanel builder={airBaseBuilder} />;
  else if (hasUnitSelection) floatingPanel = <MapUnitPanel units={mapUnits} simulationId={simulationId} onClose={mapUnits.clearSelection} />;

  return (
    <div className="map-screen-view">
      <CanvasMapFrame
        scene={scene}
        fitKey={`${record.map.seed}|${record.map.landCells.length}`}
        className="simulation-map-frame"
        ariaLabel="Politicka mapa simulacije. Drzave i gradove mozes izabrati i tastaturom preko dugmeta Pronadji na traci alata."
        highlightKey={highlightKey ?? (selection?.kind === 'state' ? selection.stateKey : null)}
        showCities={view.areCitiesVisible}
        showDecor={view.areDetailsVisible}
        showCityBorders={view.areCityBordersVisible}
        onSelect={handleMapClick}
        onHoverChange={(target) => setHighlightKey(target?.kind === 'state' ? target.stateKey : null)}
        overlay={areUnitsVisible ? mapUnits.overlay : null}
        selectedUnitIds={selectedForRenderer}
        onBoxSelect={areUnitsVisible ? mapUnits.selectInBox : null}
        onContextMenu={areUnitsVisible ? handleContextMenu : null}
        focus={focus}
        initialCamera={context.camera}
        onCameraChange={saveCamera}
        hint={airBaseBuilder.hint ?? (areUnitsVisible ? mapUnits.hint : null)}
        airRangePoints={areUnitsVisible ? mapUnits.airRangePoints : null}
        pickOptions={() => ({
          preferCity: mapUnits.pending?.type === 'garrison' || mapUnits.pending?.type === 'rebase' || mapUnits.isAirOnly
        })}
      >
        <MapToolbar record={record} view={view} cityCount={cityMarkers.length} hasConfederations={record.states.some((state) => state.isConfederation)}
          onToggleUnits={toggleUnits} airBaseBuilder={airBaseBuilder} canBuildAirBase={airBaseBuilder.canBuild && Boolean(simulationId)}
          fogLabel={describeFog(record.map, record.fog)} onGoHome={isPlayerView ? goHome : null} finder={finder} />
        {finder.isOpen ? <MapEntityFinder finder={finder} /> : null}
        {floatingPanel}
        {view.isLegendVisible ? (
          <MapLegend entries={legend} highlightKey={highlightKey} onHover={setHighlightKey} hasHatch={model.hatchPaths.length > 0}
            hasBattles={(record.battles?.length ?? 0) > 0} hasFog={Boolean(record.fog)} hasGuerrilla={areUnitsVisible && mapUnits.nodes.some((node) => node.isGuerrilla)} onClose={view.toggleLegend} />
        ) : null}
        {areUnitsVisible ? <MapUnitContextMenu menu={menu} ownStateIds={menuStateIds} airborneOnly={mapUnits.isAirOnly} onAction={mapUnits.issue} onClose={() => setMenu(null)} /> : null}
      </CanvasMapFrame>
    </div>
  );
}

export default SimulationMapView;
