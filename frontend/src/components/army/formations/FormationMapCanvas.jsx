import { useMemo, useState } from 'react';
import useMapScene from '../../../hooks/useMapScene';
import useResponsibilityZone from '../../../hooks/useResponsibilityZone';
import { buildFormationLinks, buildMoveArrows, resolveFrame } from '../../../utils/armyFormationMapUi';
import { buildFormationAreas } from '../../../utils/armyLayoutUi';
import { buildContextMenuItems } from '../../../utils/mapContextMenuUi';
import { createAreaOutlineOverlay, createFormationAreasUnderlay, createFormationMarksOverlay } from '../../../utils/mapRenderer/formationAreasPainter';
import { createFormationLinksOverlay } from '../../../utils/mapRenderer/formationLinksOverlay';
import { resolveMapPickOptions } from '../../../utils/mapScreenUi';
import CanvasMapFrame from '../../map/CanvasMapFrame';
import MapUnitContextMenu from '../../map/MapUnitContextMenu';
import FormationMapTools from './FormationMapTools';

const located = (node) => node?.x !== undefined;
const NO_MOVES = Object.freeze([]);
const NONE = Object.freeze(new Set());
// Na Karti platno ide preko cijele površine (REQ-SW-1417), pa kadar ostavlja mjesto zaglavlju, ploči desno i alatkama dolje.
const DESK_FRAME = Object.freeze({ aspect: 2.05, insets: { top: 0.09, right: 0.22, bottom: 0.05 } });

// Platno karte (REQ-SW-1361, REQ-SW-1375): ista scena i ista naređenja kao glavna mapa, uz područje svake formacije u njenoj
// boji i strelice reorganizacije (REQ-SW-1376). Mala karta uz Spisak (isCompact) crta samo područje izbora. Bira se samo ova vojska; tuđe jedinice ostaju vidljive kao mete.
// centerRequest: { key, target } je zahtjev da se kadar vrati na cijelu vojsku ili na izbor.
function FormationMapCanvas({ formations, armyId, centerRequest, layout = formations.layout, moves = NO_MOVES, acceptedIds = NONE, area = null, onCenter = null, isCompact = false, children = null }) {
  const { mapState: { record }, mapUnits, matched, positions, selection, stateIds } = formations;
  const [menu, setMenu] = useState(null);
  const [wantsCities, setWantsCities] = useState(false);
  const { model, scene } = useMapScene({ record, mode: 'states', units: mapUnits.nodes, showUnits: true, ownStateIds: stateIds, isPlayerView: false });
  const nodeById = useMemo(() => new Map(mapUnits.nodes.map((node) => [node.id, node])), [mapUnits.nodes]);
  const zone = useResponsibilityZone({ map: record.map, holderKeys: model.holderKeys, nodes: mapUnits.nodes, selectedNodes: mapUnits.selectedNodes, isVisible: true, states: record.states });
  const { highlightIds, overlay: routes } = mapUnits;
  const highlighted = useMemo(() => new Set([...mapUnits.selectedIds, ...highlightIds]), [mapUnits.selectedIds, highlightIds]);
  const { outline = null, plan = null, tool = null } = area ?? {};
  // Raspored po prostoru (REQ-SW-1377) umjesto sadašnjeg područja formacije pokazuje njen dio prostora.
  const areas = useMemo(() => {
    const zones = (plan?.zones ?? []).map((zone) => ({ ...zone, path2d: new Path2D(zone.path) }));
    const planned = new Set(zones.map((zone) => zone.id));
    return [...buildFormationAreas(layout, positions, highlighted).filter((entry) => !planned.has(entry.id) && (!isCompact || entry.isSelected)), ...zones];
  }, [layout, positions, highlighted, isCompact, plan]);
  const hasFocus = areas.some((entry) => entry.isSelected);
  const underlay = useMemo(() => createFormationAreasUnderlay(areas, hasFocus), [areas, hasFocus]);
  const overlay = useMemo(() => {
    const colorByUnit = new Map(layout.flatMap((entry) => entry.members.map((member) => [member.id, entry.color])));
    const links = plan ? [] : buildFormationLinks({ layout, highlightIds: highlighted, positions }).filter((link) => link.isSelected);
    const arrows = plan ? buildMoveArrows(plan.moves, new Set(plan.moves.map((move) => move.memberId)), positions) : buildMoveArrows(moves, acceptedIds, positions);
    const lines = createFormationLinksOverlay({ links, moves: arrows }, plan ? null : routes);
    return createFormationMarksOverlay({ areas, colorByUnit, matchedIds: matched, hasSelection: hasFocus }, createAreaOutlineOverlay(outline, lines));
  }, [layout, highlighted, positions, moves, acceptedIds, routes, areas, matched, hasFocus, outline, plan]);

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
  const isLocked = Boolean(area?.isDrawing || plan);
  const handleSelect = (target, meta = {}) => {
    setMenu(null);
    if (isLocked) return undefined;
    if (mapUnits.pending) return mapUnits.handleMapClick(target, meta);
    if (target?.kind === 'unit') return selection.chooseFromMap([target.unitId], meta.additive);
    return meta.additive ? undefined : selection.clear();
  };
  const selectInBox = (rect) => !isLocked && selection.chooseFromMap(mapUnits.nodes.filter((node) => located(node)
    && node.x >= rect.minX && node.x <= rect.maxX && node.y >= rect.minY && node.y <= rect.maxY).map((node) => node.id));
  const openMenu = (target, point) => {
    const items = buildContextMenuItems({ target, ownStateIds: stateIds, airborneOnly: mapUnits.isAirOnly, hasAir: mapUnits.hasAir });
    setMenu(!isLocked && mapUnits.commandable.length && items.length ? { target, x: point.x, y: point.y } : null);
  };

  // Gradovi su potrebni kao cilj naređenja; inače bi natpisi zaklonili jedinice i područja.
  const needsCities = Boolean(mapUnits.pending) || mapUnits.isAirOnly;

  return (
    <CanvasMapFrame scene={scene} fitKey={`${record.map.seed}|vojska-${armyId}`} className="ks-formation-map-frame"
      ariaLabel="Karta rasporeda vojske. Jedinice se mogu izabrati i u spisku."
      unitDepthKey="armiskop.armyMap.unitDepth" defaultUnitDepth={0} showDecor={false} showCities={wantsCities || needsCities} onSelect={handleSelect} overlay={overlay} underlay={underlay} selectedUnitIds={highlighted} onBoxSelect={selectInBox} onContextMenu={openMenu}
      focus={frame} airRangePoints={mapUnits.airRangePoints} zone={outline ? null : zone} tool={tool} hint={area?.hint ?? mapUnits.hint}
      pickOptions={(interaction) => resolveMapPickOptions(mapUnits, interaction)}>
      {children}
      <FormationMapTools hasSelection={selection.selectedIds.size > 0} wantsCities={wantsCities} needsCities={needsCities} onCenter={onCenter} onCitiesChange={setWantsCities} />
      <MapUnitContextMenu menu={menu} ownStateIds={stateIds} airborneOnly={mapUnits.isAirOnly} hasAir={mapUnits.hasAir} onAction={mapUnits.issue} onClose={() => setMenu(null)} />
    </CanvasMapFrame>
  );
}

export default FormationMapCanvas;
