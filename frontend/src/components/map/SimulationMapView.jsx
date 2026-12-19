import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMultiplayer } from '../../context/MultiplayerContext';
import useAirBaseBuilder from '../../hooks/useAirBaseBuilder';
import useMapEntityFinder from '../../hooks/useMapEntityFinder';
import useMapEscape from '../../hooks/useMapEscape';
import useMapScene from '../../hooks/useMapScene';
import useMapUnits from '../../hooks/useMapUnits';
import useMapViewPreferences from '../../hooks/useMapViewPreferences';
import useResponsibilityZone from '../../hooks/useResponsibilityZone';
import { expandSelection } from '../../utils/mapUnitsUi';
import { mapReturnHref, readMapContext, restoreMapSelection, writeMapContext } from '../../utils/mapReturnContext';
import { resolveMapSelection } from '../../utils/mapScreenUi';
import MapEntityFinder from './MapEntityFinder';
import MapAirBasePanel from './MapAirBasePanel';
import MapSelectionPanel from './MapSelectionPanel';
import MapToolbar from './MapToolbar';
import MapUnitContextMenu from './MapUnitContextMenu';
import MapUnitPanel from './MapUnitPanel';
import CanvasMapFrame from './CanvasMapFrame';
import MapLegend from './MapLegend';
import { buildContextMenuItems } from '../../utils/mapContextMenuUi';
import { resolveHomeFocus } from '../../utils/mapFocusUi';
import { describeFog } from '../../utils/mapFogUi';

// Teziste izabrane grupe za "Prikazi na mapi".
function resolveFocus(nodes, unitId) {
  const members = [...expandSelection(nodes, [unitId])].map((id) => nodes.find((node) => node.id === id)).filter((node) => node?.x !== undefined);
  if (!members.length) return null;
  return { key: `unit-${unitId}`, x: members.reduce((sum, node) => sum + node.x, 0) / members.length, y: members.reduce((sum, node) => sum + node.y, 0) / members.length };
}

// Glavna mapa simulacije na Canvas-u (REQ-SW-335) sa jedinicama i naredjenjima (REQ-SW-351) i bazama (REQ-SW-357).
// Mapa je glavni ekran (REQ-SW-586): zauzima cijeli prostor ljuske, a preko nje su tri cjeline (REQ-SW-955): alati gore,
// legenda lijevo i jedan desni detalj (pretraga, baza, jedinica ili drzava/grad). Esc zatvara samo najgornji sloj.
function SimulationMapView({
  record, onBattleSelect = null, simulationId = null, onUnitsChange = null, focusUnitId = null, onAirBasesChange = null, onMobilized = null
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
  const { cityMarkers, model, legend, scene } = useMapScene({
    record, mode: view.mode, units: mapUnits.nodes, showUnits: areUnitsVisible, ownStateIds, isPlayerView
  });
  // Zona odgovornosti izabrane formacije iznad bataljona (REQ-SW-1246).
  const zone = useResponsibilityZone({ map: record.map, holderKeys: model.holderKeys, nodes: mapUnits.nodes, selectedNodes: mapUnits.selectedNodes, isVisible: areUnitsVisible, states: record.states });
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
  // Klik na mapu zatvara pretragu: desni detalj uvijek pokazuje posljednji izbor.
  const handleMapClick = (target, meta) => { finder.forgetOpener(); finder.close(); setPanelFocus(0); handleSelect(target, meta); };
  const selectInBox = (rect) => { finder.forgetOpener(); finder.close(); mapUnits.selectInBox(rect); };
  const airBaseTools = { ...airBaseBuilder, toggle: () => { finder.forgetOpener(); finder.close(); airBaseBuilder.toggle(); } };
  // Jedinici kod saveznika njegovi gradovi i baze vaze kao svoji (REQ-SW-937).
  const menuStateIds = new Set([...ownStateIds, ...mapUnits.commandable.map((node) => Number(node.stateId))]);
  const handleContextMenu = (target, point) => {
    const items = buildContextMenuItems({ target, ownStateIds: menuStateIds, airborneOnly: mapUnits.isAirOnly, hasAir: mapUnits.hasAir });
    setMenu(mapUnits.commandable.length && items.length ? { target, x: point.x, y: point.y } : null);
  };

  let detail = <MapSelectionPanel selection={selection} record={record} legend={legend} simulationId={simulationId}
    focusRequest={panelFocus}
    resolveReturnTo={() => (selection ? mapReturnHref(simulationId, writeMapContext(params, { selection, view, camera: cameraRef.current })) : null)}
    onClose={() => setSelection(null)} onMobilized={onMobilized} />;
  if (airBaseBuilder.isActive) detail = <MapAirBasePanel builder={airBaseBuilder} />;
  else if (hasUnitSelection) detail = <MapUnitPanel units={mapUnits} zone={zone} simulationId={simulationId} onClose={mapUnits.clearSelection} />;

  const modeHint = airBaseBuilder.hint ?? (areUnitsVisible ? mapUnits.hint : null);

  return (
    <div className="map-screen-view">
      <CanvasMapFrame
        scene={scene}
        fitKey={`${record.map.seed}|${record.map.landCells.length}`}
        className="simulation-map-frame"
        ariaLabel="Politička mapa simulacije. Države i gradove možeš izabrati i tastaturom preko dugmeta Pronađi na traci alata."
        highlightKey={highlightKey ?? (selection?.kind === 'state' ? selection.stateKey : null)}
        showCities={view.areCitiesVisible}
        showDecor={view.areDetailsVisible}
        showCityBorders={view.areCityBordersVisible}
        onSelect={handleMapClick}
        onHoverChange={(target) => setHighlightKey(target?.kind === 'state' ? target.stateKey : null)}
        overlay={areUnitsVisible ? mapUnits.overlay : null}
        selectedUnitIds={selectedForRenderer}
        onBoxSelect={areUnitsVisible ? selectInBox : null}
        onContextMenu={areUnitsVisible ? handleContextMenu : null}
        focus={focus}
        initialCamera={context.camera}
        onCameraChange={saveCamera}
        airRangePoints={areUnitsVisible ? mapUnits.airRangePoints : null}
        zone={zone}
        pickOptions={() => ({
          preferCity: mapUnits.pending?.type === 'garrison' || mapUnits.pending?.type === 'rebase' || mapUnits.isAirOnly
        })}
      >
        <div className="map-hud">
          <MapToolbar record={record} view={view} cityCount={cityMarkers.length} hasConfederations={record.states.some((state) => state.isConfederation)}
            onToggleUnits={toggleUnits} airBaseBuilder={airBaseTools} canBuildAirBase={airBaseBuilder.canBuild && Boolean(simulationId)}
            fogLabel={describeFog(record.map, record.fog)} onGoHome={isPlayerView ? goHome : null} finder={finder} />
          {view.isLegendVisible ? (
            <MapLegend entries={legend} highlightKey={highlightKey} onHover={setHighlightKey} map={record.map} hasHatch={model.hatchPaths.length > 0}
              hasBattles={(record.battles?.length ?? 0) > 0} hasFog={Boolean(record.fog)} hasGuerrilla={areUnitsVisible && mapUnits.nodes.some((node) => node.isGuerrilla)} onClose={view.toggleLegend} />
          ) : null}
          {modeHint ? <p className="map-mode-hint" role="status" data-ui-variant="stab">{modeHint} <span>Esc prekida.</span></p> : null}
          <div className="map-detail-slot">
            {finder.isOpen ? <MapEntityFinder finder={finder} /> : null}
            <div className="map-detail-current" hidden={finder.isOpen}>{detail}</div>
          </div>
        </div>
        {areUnitsVisible ? <MapUnitContextMenu menu={menu} ownStateIds={menuStateIds} airborneOnly={mapUnits.isAirOnly} hasAir={mapUnits.hasAir} onAction={mapUnits.issue} onClose={() => setMenu(null)} /> : null}
      </CanvasMapFrame>
    </div>
  );
}

export default SimulationMapView;
