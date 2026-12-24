import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMultiplayer } from '../../context/MultiplayerContext';
import useAirBaseBuilder from '../../hooks/useAirBaseBuilder';
import useMapCamera from '../../hooks/useMapCamera';
import useMapDeskFocus from '../../hooks/useMapDeskFocus';
import useMapEntityFinder from '../../hooks/useMapEntityFinder';
import useMapEscape from '../../hooks/useMapEscape';
import useMapScene from '../../hooks/useMapScene';
import useMapUnitLayer from '../../hooks/useMapUnitLayer';
import useMapUnits from '../../hooks/useMapUnits';
import useMapViewPreferences from '../../hooks/useMapViewPreferences';
import useResponsibilityZone from '../../hooks/useResponsibilityZone';
import { expandSelection } from '../../utils/mapUnitsUi';
import { mapReturnHref, readMapContext, restoreMapSelection, writeMapContext } from '../../utils/mapReturnContext';
import { resolveMapSelection } from '../../utils/mapScreenUi';
import MapHudLayer from './MapHudLayer';
import MapAirBasePanel from './MapAirBasePanel';
import MapSelectionPanel from './MapSelectionPanel';
import MapToolbar from './MapToolbar';
import MapUnitPanel from './MapUnitPanel';
import LiveMapCanvas from './LiveMapCanvas';
import { buildContextMenuItems, resolveMenuStateIds } from '../../utils/mapContextMenuUi';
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
  record, onBattleSelect = null, simulationId = null, onUnitsChange = null, focusUnitId = null, onAirBasesChange = null, onMobilized = null, desk = false
}) {
  const { ownsState, player, usesSeats } = useMultiplayer();
  const [params, setParams] = useSearchParams();
  const context = readMapContext(params);
  const view = useMapViewPreferences(context, { defaultLegend: !desk });
  const mapFocus = useMapDeskFocus(desk);
  const { areUnitsVisible, setUnitsVisible } = view;
  const ownStateIds = useMemo(() => new Set(record.states.filter((state) => ownsState(state.id)).map((state) => Number(state.id))), [record.states, ownsState]);
  // "Moja drzava" i moje drzave u legendi (REQ-SW-616) imaju smisla kada igrac vodi svoje drzave (SP/MP);
  // tudje jedinice, baze i bitke van vidokruga backend vec skriva (magla rata).
  const isPlayerView = Boolean(usesSeats) && ownStateIds.size > 0;
  const [homeFocus, setHomeFocus] = useState(null);
  const mapUnits = useMapUnits({ simulationId, record, canCommand: ownsState, onUnitsChange: onUnitsChange ?? (() => {}), branch: view.unitBranch });
  const airBaseBuilder = useAirBaseBuilder({ simulationId, record, canCommand: ownsState, onAirBasesChange: onAirBasesChange ?? (() => {}) });
  const [menu, setMenu] = useState(null);

  const [highlightKey, setHighlightKey] = useState(null);
  const unitFocus = useMemo(() => (focusUnitId ? resolveFocus(mapUnits.allNodes, Number(focusUnitId)) : null), [focusUnitId, mapUnits.allNodes]);
  const focus = homeFocus ?? unitFocus;
  const returnedUnitId = context.selection?.kind === 'unit' && context.areUnitsVisible ? context.selection.id : null;
  const unitToSelect = focusUnitId ?? returnedUnitId;
  useEffect(() => {
    setHomeFocus(null);
    if (focusUnitId) {
      setUnitsVisible(true);
      if (!mapUnits.nodes.some(({ id }) => Number(focusUnitId) === id)) view.setUnitBranch('all');
    }
    if (unitToSelect && (focusUnitId ? mapUnits.allNodes : mapUnits.nodes).some(({ id }) => Number(unitToSelect) === id)) {
      mapUnits.select([Number(unitToSelect)]);
    }
    // Izaberi povratni predmet samo pri promjeni adrese. Promjena scene ne ponavlja stari odabir.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [unitToSelect]);
  const selectedForRenderer = useMemo(() => new Set([...mapUnits.selectedIds, ...mapUnits.highlightIds]), [mapUnits.selectedIds, mapUnits.highlightIds]);
  const { cityMarkers, model, legend, scene } = useMapScene({
    record, mode: view.mode, units: mapUnits.nodes, showUnits: areUnitsVisible, ownStateIds, isPlayerView
  });
  const { cameraRef, saveCamera, startCamera, wholeMap } = useMapCamera({
    returned: context.camera, playerKey: isPlayerView ? `${simulationId}:${player?.id ?? ''}` : null, scene, states: record.states, ownIds: ownStateIds
  });
  // Zona odgovornosti izabrane formacije iznad bataljona (REQ-SW-1246).
  const zone = useResponsibilityZone({ map: record.map, holderKeys: model.holderKeys, nodes: mapUnits.allNodes, selectedNodes: mapUnits.selectedNodes, isVisible: areUnitsVisible, states: record.states });
  const selection = restoreMapSelection(context.selection, scene, view.areCitiesVisible);
  const [panelFocus, setPanelFocus] = useState(() => desk && context.selection ? 1 : 0);
  const finderRef = useRef(null);
  const setSelection = (nextSelection) => {
    if (!nextSelection && !desk) finderRef.current?.restoreFocus();
    const next = writeMapContext(params, { selection: nextSelection, view, camera: cameraRef.current });
    if (params.toString() !== next.toString()) setParams(next, { replace: true });
  };
  const returnToMap = (subject, keepView = false) => mapReturnHref(simulationId,
    writeMapContext(params, { selection: subject, camera: cameraRef.current, view, keepView }));
  const goHome = () => {
    const target = resolveHomeFocus({ states: record.states, ownIds: ownStateIds, cityMarkers, labels: model.labels });
    if (target) setHomeFocus({ ...target, key: `${target.key}-${Date.now()}` });
  };
  const hasUnitSelection = areUnitsVisible && (mapUnits.selectedNodes?.length ?? 0) > 0;
  const { toggleUnits, changeBranch } = useMapUnitLayer({ view, mapUnits, closeMenu: () => setMenu(null) });

  const closeSelection = () => {
    setSelection(null);
    finderRef.current?.restoreFocus();
    mapFocus.focusControl('finder');
  };
  const closeUnit = () => {
    mapUnits.clearSelection();
    if (!desk) return;
    if (returnedUnitId || focusUnitId) {
      const next = writeMapContext(params, { selection: null, view, camera: cameraRef.current, keepView: true });
      setParams(next, { replace: true });
    }
    mapFocus.focusControl('units');
  };
  const closeAirBase = () => {
    airBaseBuilder.cancel();
    mapFocus.focusControl('base');
  };
  const cancelOrder = () => {
    mapUnits.cancelPending();
    mapFocus.focusOrderOpener();
  };
  const closeMenu = () => {
    setMenu(null);
    mapFocus.focusInspector();
  };

  const pickFromList = (target, meta) => { handleSelect(target, meta); setPanelFocus((value) => value + 1); };
  const finder = useMapEntityFinder({ scene, showCities: view.areCitiesVisible, states: record.states, onPick: pickFromList });
  finderRef.current = finder;

  useMapEscape(
    { hasFinder: finder.isOpen, hasMenu: Boolean(menu), hasPendingOrder: Boolean(mapUnits.pending), isAirBaseActive: airBaseBuilder.isActive, hasUnitSelection, hasSelection: Boolean(selection) },
    {
      finder: finder.close,
      menu: closeMenu,
      pending: cancelOrder,
      airBase: closeAirBase,
      units: closeUnit,
      selection: closeSelection
    }
  );

  const handleSelect = (target, meta) => {
    setMenu(null);
    if (airBaseBuilder.handleMapClick(target)) return;
    if (areUnitsVisible && mapUnits.handleMapClick(target, meta)) return setSelection(null);
    if (target?.kind === 'battle') return onBattleSelect?.(target.battle, desk ? returnToMap(selection, true) : null);
    return setSelection(resolveMapSelection(target));
  };
  // Klik na mapu zatvara pretragu: desni detalj uvijek pokazuje posljednji izbor.
  const handleMapClick = (target, meta) => { finder.forgetOpener(); finder.close(); setPanelFocus(0); handleSelect(target, meta); };
  const selectInBox = (rect) => {
    finder.forgetOpener();
    finder.close();
    if (desk) setSelection(null);
    mapUnits.selectInBox(rect);
  };
  const airBaseTools = { ...airBaseBuilder, toggle: () => { finder.forgetOpener(); finder.close(); airBaseBuilder.toggle(); } };
  // Jedinici kod saveznika njegovi gradovi i baze važe kao svoji (REQ-SW-937), a za konfederaciju sve njene članice (REQ-SW-1341).
  const menuStateIds = resolveMenuStateIds({ states: record.states, ownStateIds, commandable: mapUnits.commandable });
  const handleContextMenu = (target, point) => {
    const items = buildContextMenuItems({ target, ownStateIds: menuStateIds, airborneOnly: mapUnits.isAirOnly, hasAir: mapUnits.hasAir });
    setMenu(mapUnits.commandable.length && items.length ? { target, x: point.x, y: point.y } : null);
  };

  let detail = <MapSelectionPanel selection={selection} record={record} legend={legend} simulationId={simulationId}
    focusRequest={panelFocus}
    resolveReturnTo={() => (selection ? returnToMap(selection) : null)}
    onClose={closeSelection} onMobilized={onMobilized} />;
  if (airBaseBuilder.isActive) detail = <MapAirBasePanel builder={{ ...airBaseBuilder, cancel: closeAirBase }} />;
  else if (hasUnitSelection) detail = (
    <MapUnitPanel units={mapUnits} zone={zone} simulationId={simulationId} onClose={closeUnit}
      onStartOrder={mapFocus.rememberOrderOpener} onCancelPending={cancelOrder}
      resolveReturnTo={() => returnToMap({ key: `unit-${mapUnits.selectedNodes[0].id}` })} />
  );

  const modeHint = airBaseBuilder.hint ?? (areUnitsVisible ? mapUnits.hint : null);

  const toolbar = (
    <MapToolbar desk={desk} record={record} view={view} cityCount={cityMarkers.length}
      hasConfederations={record.states.some((state) => state.isConfederation)}
      onToggleUnits={toggleUnits} onBranchChange={changeBranch} airBaseBuilder={airBaseTools} canBuildAirBase={airBaseBuilder.canBuild && Boolean(simulationId)}
      fogLabel={describeFog(record.map, record.fog)} onGoHome={isPlayerView ? goHome : null} onShowAll={() => setHomeFocus(wholeMap())} finder={finder} />
  );
  return (
    <div className="map-screen-view" ref={mapFocus.mapRoot}>
      {desk ? toolbar : null}
      <LiveMapCanvas simulationId={simulationId} record={record} scene={scene} view={view} selection={selection} highlightKey={highlightKey}
        selectedForRenderer={selectedForRenderer} setHighlightKey={setHighlightKey} mapUnits={mapUnits}
        handleMapClick={handleMapClick} selectInBox={selectInBox} handleContextMenu={handleContextMenu} focus={focus}
        camera={startCamera} saveCamera={saveCamera} zone={zone} menu={menu} menuStateIds={menuStateIds} closeMenu={closeMenu}>
        <MapHudLayer desk={desk} toolbar={desk ? null : toolbar} view={view} record={record} legend={legend} model={model}
          areUnitsVisible={areUnitsVisible} nodes={mapUnits.nodes} highlightKey={highlightKey} onHover={setHighlightKey}
          onCloseLegend={() => { view.toggleLegend(); mapFocus.focusControl('legend'); }}
          modeHint={modeHint} finder={finder} detail={detail} inspector={mapFocus.inspector} />
      </LiveMapCanvas>
    </div>
  );
}

export default SimulationMapView;
