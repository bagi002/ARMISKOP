import { useDeferredValue, useMemo, useRef, useState } from 'react';
import { createBorderDrag, findBorderAt, listBorderEdges } from '../../../shared/military/borderShift.js';
import { buildAreaOutline, describeSavedArea, listOwnCells } from '../utils/armyAreaUi';
import { listUnitIds, planBorders } from '../utils/armyBorderPlanUi';
import { buildBorderBase, listAreaChanges, resolveHeldShare, resolveMinCells } from '../utils/armyBorderUi';
import { createHexGrid } from '../utils/mapEngine';
import useEscapeLayer from './useEscapeLayer';

const GRAB_PX = 9;
// Nacrtana granica je zaobljena, pa odstupa od ivice ćelije najviše za ovoliko.
const GRAB_CELLS = 0.4;
const START_PX = 4;

// Pomjeranje granice između dvije formacije direktno na Karti (REQ-SW-1434). Granica se hvata mišem bez posebnog načina rada.
// Pomaci se slažu jedan na drugi, svaki se može poništiti, a jedna potvrda upisuje prostore i izdaje naređenja.
function useFormationBorders({ formations, isMap, isLocked, onBatch }) {
  const { branchRows, canMove, isPeace, mapState: { record }, mapUnits, positions, stateIds, territory, territoryView } = formations;
  const [session, setSession] = useState(null);
  const [drag, setDrag] = useState(null);
  const [hover, setHover] = useState(null);
  const grab = useRef(null);
  const isAvailable = Boolean(isMap && record.map && territory && positions && territory.areas.length > 1 && formations.canCommand && !isLocked && !mapUnits.pending);
  const isValid = session && isAvailable && session.map === record.map && session.level === territory.level && session.domain === territory.domain
    && session.ids === territory.areas.map((area) => area.id).join();
  const active = isValid ? session : null;
  const settled = active ? active.steps.at(-1)?.owners ?? active.base : null;
  const current = active ? drag?.owners ?? settled : null;
  const rowById = useMemo(() => new Map(branchRows.map((row) => [row.id, row])), [branchRows]);
  const grid = useMemo(() => (record.map ? createHexGrid(record.map.cols, record.map.rows) : null), [record.map]);

  const shown = settled ?? territory?.ownerByCell;
  // Prostor se zadaje samo formaciji, pa se granica jedinice bez formacije (REQ-SW-1497) ne hvata.
  const edges = useMemo(() => (isAvailable ? listBorderEdges(grid, shown).filter(({ pair }) => pair.every((id) => rowById.get(id)?.kind === 'formation')) : []), [isAvailable, grid, shown, rowById]);
  const drawn = useMemo(() => (current ? territoryView.drawOwners(current) : null), [current]); // eslint-disable-line react-hooks/exhaustive-deps
  // Prijedlog prati miša, ali ne zadržava kartu: računa se za posljednji položaj koji stigne.
  const wanted = useDeferredValue(current);
  const context = { territory, record, rows: branchRows, nodes: mapUnits.nodes, positions, stateIds, colorById: territory?.colorById, isPeace, canMove };
  const plan = useMemo(() => (active && wanted ? planBorders({ ...context, base: active.base, current: wanted }) : null), [active?.base, wanted, mapUnits.nodes, branchRows]); // eslint-disable-line react-hooks/exhaustive-deps
  const heldShare = useMemo(() => (plan && !drag && wanted === settled ? resolveHeldShare({
    current: settled, changedIds: plan.changedIds,
    predicted: territoryView.predictOwners(mapUnits.nodes.map((node) => (plan.goalByUnit.has(node.id) ? { ...node, cell: plan.goalByUnit.get(node.id) } : node)))
  }) : null), [plan, drag, wanted, settled]); // eslint-disable-line react-hooks/exhaustive-deps

  // Dok jedinice putuju u zadati prostor, njegov obris stoji i bez izbora; kada stignu, nestaje.
  const pendingOutlines = useMemo(() => {
    if (!isMap || !territory || !positions) return [];
    const nodeById = new Map(mapUnits.nodes.map((node) => [node.id, node]));
    return territory.areas.flatMap(({ id, color }) => {
      const area = rowById.get(id)?.group.mapArea;
      if (!area || !describeSavedArea({ units: listUnitIds(territory, id).map((unitId) => ({ id: unitId })), nodeById, points: area, positions }).isPending) return [];
      return [{ id, ...buildAreaOutline({ area, map: record.map, color }) }];
    });
  }, [isMap, territory, rowById, mapUnits.nodes, positions, record.map]);

  const cancel = () => { grab.current = null; setDrag(null); setSession(null); setHover(null); };
  const stopDrag = () => { grab.current = null; setDrag(null); if (active && !active.steps.length) setSession(null); };
  const undo = () => {
    if (!active || active.steps.length < 2) return cancel();
    return setSession({ ...active, steps: active.steps.slice(0, -1) });
  };
  useEscapeLayer(Boolean(active), () => (drag ? stopDrag() : undo()));

  const findAt = ({ x, y, scale }) => findBorderAt(edges, { x, y }, Math.max(GRAB_PX / scale, GRAB_CELLS));
  const begin = () => {
    const { edge } = grab.current;
    const base = settled ?? buildBorderBase({ territory, rowById, positions });
    if (!active) setSession({ map: record.map, level: territory.level, domain: territory.domain, ids: territory.areas.map((area) => area.id).join(), base, steps: [] });
    return createBorderDrag({ grid, ownerByCell: base, pair: edge.pair, from: edge.point, minCells: resolveMinCells(territory, base) });
  };
  const tool = isAvailable ? {
    isPassive: true,
    cursorClass: drag ? 'is-grabbing' : hover ? 'is-grab' : '',
    onHover: (world) => {
      const edge = world ? findAt(world) : null;
      if (edge || hover) setHover(edge);
      return Boolean(edge);
    },
    onDown: (world) => {
      const edge = findAt(world);
      if (!edge) return false;
      grab.current = { edge, start: world, bend: null };
      return true;
    },
    onMove: (world) => {
      const held = grab.current;
      if (!held || (!held.bend && Math.hypot(world.x - held.start.x, world.y - held.start.y) * world.scale < START_PX)) return;
      held.bend ??= begin();
      const point = { x: held.edge.point.x + world.x - held.start.x, y: held.edge.point.y + world.y - held.start.y };
      const { ownerByCell, limitedId } = held.bend(point);
      setDrag({ pair: held.edge.pair, normal: held.edge.normal, point, owners: ownerByCell, limitedId });
    },
    // Klik bez pomaka ostaje običan klik na teritoriju.
    onUp: () => {
      const isMoved = Boolean(grab.current?.bend);
      grab.current = null;
      if (!isMoved) return false;
      const isChanged = drag && [...drag.owners].some(([cell, owner]) => settled.get(cell) !== owner);
      if (isChanged) setSession({ ...active, steps: [...active.steps, { owners: drag.owners, limitedId: drag.limitedId }] });
      else if (!active?.steps.length) setSession(null);
      setDrag(null);
      setHover(null);
      return true;
    },
    onCancel: stopDrag
  } : null;

  const apply = async () => {
    const areas = listAreaChanges({ ...context, base: active.base, current: settled, plan, ownCells: listOwnCells(record, stateIds) });
    const outcome = await onBatch({ action: 'borders', areas, orders: plan.moves.map((move) => ({ groupId: move.memberId, ...move.order })) });
    if (outcome) cancel();
  };
  const limitedId = drag ? drag.limitedId : active?.steps.at(-1)?.limitedId ?? null;
  return {
    isActive: Boolean(active), isDragging: Boolean(drag), isReady: Boolean(plan) && wanted === settled, territory: drawn, plan, heldShare, tool, undo, cancel, apply, pendingOutlines: active ? [] : pendingOutlines,
    stepCount: active?.steps.length ?? 0, limitedName: limitedId === null ? '' : rowById.get(limitedId)?.name ?? '',
    grip: drag ?? (hover ? { pair: hover.pair, point: hover.point, normal: hover.normal } : null)
  };
}

export default useFormationBorders;
