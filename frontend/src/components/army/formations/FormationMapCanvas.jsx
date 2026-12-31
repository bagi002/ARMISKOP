import { useMemo, useState } from 'react';
import useMapScene from '../../../hooks/useMapScene';
import { buildMoveArrows, resolveFrame } from '../../../utils/armyFormationMapUi';
import { buildMapAreas, describeGrip, hideStateLabels, pickShownUnits, resolveAreaAt } from '../../../utils/armyMapAreasUi';
import { buildContextMenuItems } from '../../../utils/mapContextMenuUi';
import { createBorderOverlay } from '../../../utils/mapRenderer/borderOverlay';
import { createAreaOutlinesOverlay, createFormationAreasUnderlay, createFormationMarksOverlay } from '../../../utils/mapRenderer/formationAreasPainter';
import { createMoveArrowsOverlay } from '../../../utils/mapRenderer/moveArrowsOverlay';
import { resolveMapPickOptions } from '../../../utils/mapScreenUi';
import CanvasMapFrame from '../../map/CanvasMapFrame';
import MapUnitContextMenu from '../../map/MapUnitContextMenu';
import FormationLevelTools from './FormationLevelTools';
import FormationMapTools from './FormationMapTools';

const located = (node) => node?.x !== undefined;
const NO_MOVES = Object.freeze([]);
const NO_PEERS = Object.freeze([]);
const UNITS_KEY = 'armiskop.armyMap.units';
const readWantsUnits = () => { try { return window.localStorage.getItem(UNITS_KEY) === '1'; } catch (_error) { return false; } };
const NONE = Object.freeze(new Set());
// Na Karti platno ide preko cijele površine (REQ-SW-1417), pa kadar ostavlja mjesto zaglavlju, ploči desno i alatkama dolje.
const DESK_FRAME = Object.freeze({ aspect: 2.05, insets: { top: 0.09, right: 0.22, bottom: 0.05 } });

// Platno karte (REQ-SW-1361, REQ-SW-1375, REQ-SW-1432): ista scena i ista naređenja kao glavna mapa, uz stvarni prostor svake
// formacije u njenoj boji i strelice prijedloga (REQ-SW-1376). Klik na prostor bira njegovu formaciju. Mala karta uz Spisak
// (isCompact) crta samo prostor izbora. Simboli jedinica prate izbor, a sve se vide na „Jedinice“ i dok se bira meta naređenja.
// centerRequest: { key, target } je zahtjev da se kadar vrati na cijelu vojsku ili na izbor.
function FormationMapCanvas({ formations, armyId, centerRequest, territory: actual = formations.territory, moves = NO_MOVES, acceptedIds = NONE, area = null, borders = null, onCenter = null, isCompact = false, children = null }) {
  const { mapState: { record }, mapUnits, matched, positions, selection, stateIds, branchRows } = formations;
  const [menu, setMenu] = useState(null);
  const [wantsCities, setWantsCities] = useState(false);
  const [wantsUnits, setWantsUnits] = useState(readWantsUnits);
  const nodeById = useMemo(() => new Map(mapUnits.nodes.map((node) => [node.id, node])), [mapUnits.nodes]);
  const { highlightIds, overlay: routes } = mapUnits;
  const highlighted = useMemo(() => new Set([...mapUnits.selectedIds, ...highlightIds]), [mapUnits.selectedIds, highlightIds]);
  // Dok igrač pomjera granicu, karta pokazuje podjelu koju pravi (REQ-SW-1434).
  const territory = borders?.territory ?? actual;
  const { outline = null, peers = NO_PEERS, tool = null } = area ?? {};
  const plan = borders?.plan ?? area?.plan ?? null;
  const needsUnits = Boolean(mapUnits.pending);
  const shownUnits = useMemo(() => pickShownUnits(mapUnits.nodes, { showAll: wantsUnits || needsUnits, highlighted, matched, moves: plan?.moves ?? moves }), [mapUnits.nodes, wantsUnits, needsUnits, highlighted, matched, plan, moves]);
  const { scene: worldScene } = useMapScene({ record, mode: 'states', units: shownUnits, showUnits: true, ownStateIds: stateIds, isPlayerView: false });
  const hasTerritory = !isCompact && Boolean(territory?.areas.length);
  const scene = useMemo(() => (hasTerritory ? hideStateLabels(worldScene, stateIds) : worldScene), [worldScene, hasTerritory, stateIds]);
  const nameById = useMemo(() => new Map(branchRows.map((row) => [row.id, row.name])), [branchRows]);
  const areas = useMemo(() => buildMapAreas({ territory, highlighted, nameById, plan, isCompact }), [territory, highlighted, nameById, plan, isCompact]);
  const hasFocus = areas.some((entry) => entry.isSelected);
  const focus = plan ? null : territory?.focus ?? null;
  const underlay = useMemo(() => createFormationAreasUnderlay(areas, hasFocus, focus), [areas, hasFocus, focus]);
  const overlay = useMemo(() => {
    const arrows = plan ? buildMoveArrows(plan.moves, new Set(plan.moves.map((move) => move.memberId)), positions) : buildMoveArrows(moves, acceptedIds, positions);
    const lines = createMoveArrowsOverlay(arrows, plan ? null : routes);
    // Naziv zadatog prostora se dodaje samo kada karta u ovom nivou već ne ispisuje tu formaciju.
    const peerLabels = peers.filter(({ id }) => !areas.some((entry) => entry.id === id && entry.label)).map((peer) => ({ ...peer, isSelected: true }));
    const pending = (borders?.pendingOutlines ?? []).filter(({ id }) => !peers.some((peer) => peer.id === id) && (!outline || id !== area.row?.id));
    // Linije susjeda idu ispod naziva, da se nazivi čitaju.
    return createAreaOutlinesOverlay(borders?.isActive ? [] : peers, createFormationMarksOverlay({
      areas: [...areas, ...peerLabels], looseIds: new Set(territory?.loose), matchedIds: matched, hasSelection: hasFocus
    }, createAreaOutlinesOverlay(borders?.isActive ? [] : [...pending, outline].filter(Boolean), lines)));
  }, [territory, positions, moves, acceptedIds, routes, areas, matched, hasFocus, outline, peers, plan, borders?.isActive, borders?.pendingOutlines]);
  const overlayWithGrip = useMemo(() => createBorderOverlay({ areas, grip: borders?.grip, isDragging: borders?.isDragging, note: describeGrip(borders) }, overlay), [areas, borders, overlay]);

  // Kadar se mijenja samo na otvaranju i na zahtjev, da izbor u spisku ne pomjera kartu ispod kursora.
  const frame = useMemo(() => {
    const army = mapUnits.nodes.filter((node) => Number(node.armyId) === Number(armyId) && located(node));
    const chosen = centerRequest.target === 'selection' ? [...highlightIds].map((id) => nodeById.get(id)).filter(located) : [];
    const box = isCompact ? [] : [DESK_FRAME.aspect, DESK_FRAME.insets];
    const wanted = resolveFrame(chosen.length ? chosen : army, scene.worldBox, `${armyId}-${centerRequest.key}`, ...box);
    return wanted && { ...wanted, isExact: centerRequest.key > 0 };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [armyId, centerRequest.key]);

  // Dok se crta ili provjerava prostor, klik po karti ne mijenja izbor, da se nacrtano ne izgubi.
  const isLocked = Boolean(area?.isDrawing || plan || borders?.isActive);
  const handleSelect = (target, meta = {}) => {
    setMenu(null);
    if (isLocked) return undefined;
    if (mapUnits.pending) return mapUnits.handleMapClick(target, meta);
    if (target?.kind === 'unit') return selection.chooseFromMap([target.unitId], meta.additive);
    const areaId = resolveAreaAt(territory, target);
    if (areaId !== null) return selection.choose(areaId, { additive: meta.additive });
    return meta.additive ? undefined : selection.clear();
  };
  const selectInBox = (rect) => !isLocked && selection.chooseFromMap(mapUnits.nodes.filter((node) => located(node)
    && node.x >= rect.minX && node.x <= rect.maxX && node.y >= rect.minY && node.y <= rect.maxY).map((node) => node.id));
  const toggleUnits = (value) => {
    setWantsUnits(value);
    try { window.localStorage.setItem(UNITS_KEY, value ? '1' : '0'); } catch (_error) { /* izbor važi do osvježavanja */ }
  };
  const openMenu = (target, point) => {
    const items = buildContextMenuItems({ target, ownStateIds: stateIds, airborneOnly: mapUnits.isAirOnly, hasAir: mapUnits.hasAir });
    setMenu(!isLocked && mapUnits.commandable.length && items.length ? { target, x: point.x, y: point.y } : null);
  };

  // Nad prostorom stoji ime formacije koju klik bira, uz ime države; grad i jedinica zadržavaju svoje ime.
  const describeTarget = (target) => {
    const name = target.kind === 'state' && !mapUnits.pending && !isLocked ? nameById.get(resolveAreaAt(territory, target)) : null;
    return name ? [name, target.name].filter(Boolean).join(' · ') : null;
  };
  // Gradovi su potrebni kao cilj naređenja; inače bi natpisi zaklonili jedinice i područja.
  const needsCities = Boolean(mapUnits.pending) || mapUnits.isAirOnly;

  return (
    <CanvasMapFrame scene={scene} fitKey={`${record.map.seed}|vojska-${armyId}`} className="ks-formation-map-frame"
      ariaLabel="Karta rasporeda vojske. Jedinice se mogu izabrati i u spisku."
      unitDepthKey="armiskop.armyMap.unitDepth" unitDepthTitle="Oznake" defaultUnitDepth={0} fixedUnitDepth={wantsUnits ? null : 0} showDecor={false} showCities={wantsCities || needsCities} onSelect={handleSelect} overlay={overlayWithGrip} underlay={underlay} selectedUnitIds={highlighted} onBoxSelect={selectInBox} onContextMenu={openMenu} describeTarget={describeTarget}
      focus={frame} airRangePoints={mapUnits.airRangePoints} tool={tool ?? borders?.tool ?? null} hint={area?.hint ?? mapUnits.hint}
      pickOptions={(interaction) => resolveMapPickOptions(mapUnits, interaction)}>
      {children}
      {isCompact ? null : <FormationLevelTools formations={formations} territory={territory} isLocked={isLocked} />}
      <FormationMapTools hasSelection={selection.selectedIds.size > 0} wantsCities={wantsCities} needsCities={needsCities} wantsUnits={wantsUnits} needsUnits={needsUnits} onCenter={onCenter} onCitiesChange={setWantsCities} onUnitsChange={toggleUnits} />
      <MapUnitContextMenu menu={menu} ownStateIds={stateIds} airborneOnly={mapUnits.isAirOnly} hasAir={mapUnits.hasAir} onAction={mapUnits.issue} onClose={() => setMenu(null)} />
    </CanvasMapFrame>
  );
}

export default FormationMapCanvas;
