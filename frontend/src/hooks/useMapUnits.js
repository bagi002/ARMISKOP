import { useMemo, useState } from 'react';
import { cancelUnitOrder, issueUnitOrder } from '../api/simulationMovementApi';
import { resolveCommandStateId } from '../utils/alliedDeploymentUi';
import { buildMapUnitNodes, expandSelection, resolvePendingPatrolPoint, resolveUnitRoute } from '../utils/mapUnitsUi';
import { buildAttackUnitPayload, cellOf, isReserveNode, resolveOrderRoots, runForGroups } from '../utils/mapOrderUi';
import { countHiddenUnits, filterNodesByBranch, splitToShownRoots } from '../utils/mapBranchFilterUi';
import { resolveAirComposition, summarizeAirSelection } from '../utils/mapAirSelectionUi';
import { resolveOrderContext } from '../utils/mapOrderLocks';
import { createUnitRouteOverlay } from '../utils/mapRenderer/unitRouteOverlay.js';

// Izbor jedinica i naredjenja na mapi (REQ-SW-347, REQ-SW-351). pendingOrder ceka klik na cilj:
// celija (Kreni, Povlacenje, Patrola x2), jedinica ili grad (Napadni), grad (Garnizon, Baza), bitka.
const TARGET_HINTS = {
  move: 'Klikni ćeliju na koju jedinica ide.',
  retreat: 'Klikni ćeliju do koje se jedinica povlači.',
  attack: 'Klikni neprijateljsku jedinicu, grad ili ćeliju.',
  garrison: 'Klikni grad za garnizon.',
  rebase: 'Klikni grad ili vazduhoplovnu bazu u koju se avijacija premješta.',
  patrol: 'Klikni prvu tačku patrole.',
  join_battle: 'Klikni ikonu bitke.'
};

// Avijacija ulazi u bitku samo iz dometa svoje baze (REQ-SW-357).
const AIR_TARGET_HINTS = { join_battle: 'Klikni ikonu bitke u dometu baze (plavi krug).' };

function buildPayload(type, target, pending) {
  if (type === 'attack' && target.kind === 'unit') return buildAttackUnitPayload(target);
  if ((type === 'attack' || type === 'garrison' || type === 'rebase') && target.kind === 'city') return { type, targetCityId: target.city.id };
  if (type === 'rebase' && target.kind === 'airBase') return { type, targetBaseId: target.airBase.id };
  if (type === 'join_battle' && target.kind === 'battle') return { type, targetBattleId: target.battle.id };
  if (type === 'patrol') return pending.firstCell === undefined || cellOf(target) === undefined ? null : { type, patrolCells: [pending.firstCell, cellOf(target)] };
  if (cellOf(target) !== undefined && ['move', 'retreat', 'attack'].includes(type)) return { type, targetCell: cellOf(target) };
  return null;
}

function useMapUnits({ simulationId, record, canCommand, onUnitsChange, branch = 'all' }) {
  const [selectedIds, setSelectedIds] = useState(() => new Set());
  const [pending, setPending] = useState(null);
  const [message, setMessage] = useState('');
  const [notice, setNotice] = useState('');
  const [isBusy, setIsBusy] = useState(false);
  const allNodes = useMemo(() => buildMapUnitNodes(record.map, record.units ?? [], record.states), [record.map, record.units, record.states]);
  // Klik, okvir i naredjenja rade samo sa jedinicama izabranog vida (REQ-SW-1418).
  const nodes = useMemo(() => filterNodesByBranch(allNodes, branch), [allNodes, branch]);
  const nodeById = useMemo(() => new Map(nodes.map((node) => [node.id, node])), [nodes]);
  const selectedNodes = [...selectedIds].map((id) => nodeById.get(id)).filter(Boolean);
  const highlightIds = useMemo(() => expandSelection(nodes, selectedIds), [nodes, selectedIds]);
  const overlay = useMemo(() => createUnitRouteOverlay([
    ...[...highlightIds].map((id) => resolveUnitRoute(record.map, nodeById.get(id))),
    pending?.type === 'patrol' ? resolvePendingPatrolPoint(record.map, pending.firstCell) : null
  ].filter(Boolean)), [highlightIds, nodeById, record.map, pending]);
  // Jedinicom poslatom savezniku komanduje posiljalac, ne drzava cija je oznaka (REQ-SW-937).
  const commandable = selectedNodes.filter((node) => canCommand(resolveCommandStateId(node)));
  const airRangePoints = useMemo(() => [...highlightIds].map((id) => nodeById.get(id))
    .filter((node) => node?.isBaseBound && node.x !== undefined).map((node) => ({ x: node.x, y: node.y })), [highlightIds, nodeById]);
  // Formacija sa avijacijom (npr. vazduhoplovna brigada) se rebazira kao i jedinica avijacije (REQ-SW-1000).
  const { isAirOnly, hasAir } = summarizeAirSelection(nodes, commandable);

  // Izbor samo od rezervnog sastava se premjesta u svoj grad (REQ-SW-501, REQ-SW-949).
  const isReserveOnly = commandable.length > 0 && commandable.every((node) => isReserveNode(nodes, node));
  // Rebaziranje mjesovitog izbora ide samo formacijama sa avijacijom; kopnena formacija bi dobila gresku servera.
  const orderRoots = (type) => splitToShownRoots(allNodes, nodes, resolveOrderRoots({ nodes, nodeById, selectedIds, commandable, type }))
    .filter((node) => type !== 'rebase' || !hasAir || resolveAirComposition(nodes, node) !== 'ground');

  const runTask = async (task) => {
    setIsBusy(true);
    setMessage('');
    setNotice('');
    try {
      const result = await task();
      if (result?.units) onUnitsChange(result.units);
      setNotice(result?.notice ?? '');
      setMessage(result?.error ?? '');
    } catch (error) {
      setMessage(error.message);
    } finally {
      setIsBusy(false);
      setPending(null);
    }
  };

  const run = (work, type = null) => runTask(() => runForGroups(orderRoots(type), work));

  const issue = (payload) => run((node) => issueUnitOrder(simulationId, node.armyId, node.id, payload), payload.type);
  const startOrder = (type) => {
    if (type === 'hold') return issue({ type });
    setPending({ type });
    return setMessage('');
  };

  // Kada je cilj Garnizon/Baza a klik je pao na oznaku u gradu, tretira se kao klik na taj grad.
  const resolvePendingTarget = (target) => {
    if (!target || !pending) return target;
    if (pending.type !== 'garrison' && pending.type !== 'rebase') return target;
    if (target.kind === 'city' || (pending.type === 'rebase' && target.kind === 'airBase')) return target;
    const cell = cellOf(target);
    if (cell === undefined) return target;
    const city = (record.cities ?? []).find((entry) => Number(entry.cell) === Number(cell));
    if (city) return { kind: 'city', city, key: `city-${city.id}` };
    if (pending.type === 'rebase') {
      const airBase = (record.airBases ?? []).find((entry) => Number(entry.cell) === Number(cell));
      if (airBase) return { kind: 'airBase', airBase, key: `airBase-${airBase.id}` };
    }
    return target;
  };

  // Klik na mapi: cilj zapocetog naredjenja ili izbor jedinice. Vraca true kada je klik potrosen.
  const handleMapClick = (target, meta = {}) => {
    if (pending) {
      if (!target) return true;
      const resolved = resolvePendingTarget(target);
      // Rezervni sastav: klik van grada salje ga u svoj grad najblizi tom mjestu (REQ-SW-949).
      const nearCity = isReserveOnly && pending.type === 'garrison' && resolved?.kind !== 'city';
      const payload = buildPayload(nearCity ? 'move' : pending.type, resolved, pending);
      if (pending.type === 'patrol' && pending.firstCell === undefined && cellOf(resolved) !== undefined) {
        setPending({ ...pending, firstCell: cellOf(resolved) });
        return true;
      }
      if (payload) issue(payload); else setMessage('Taj cilj ne odgovara naređenju.');
      return true;
    }
    if (target?.kind === 'unit') {
      setSelectedIds((current) => (meta.additive ? new Set([...current, target.unitId]) : new Set([target.unitId])));
      return true;
    }
    if (!meta.additive) setSelectedIds(new Set());
    return false;
  };

  const selectInBox = (rect) => setSelectedIds(new Set(nodes.filter((node) => node.x !== undefined
    && node.x >= rect.minX && node.x <= rect.maxX && node.y >= rect.minY && node.y <= rect.maxY).map((node) => node.id)));

  return {
    map: record.map,
    nodes,
    allNodes,
    hiddenCount: countHiddenUnits(allNodes, nodes, commandable.map((node) => node.id)),
    selectedIds,
    selectedNodes,
    commandable,
    isAirOnly,
    hasAir,
    isReserveOnly,
    ...resolveOrderContext({ nodes: allNodes, highlightIds, commandable, battles: record.battles }),
    highlightIds,
    overlay,
    pending,
    airRangePoints,
    hint: pending ? (pending.type === 'patrol' && pending.firstCell !== undefined ? 'Klikni drugu tačku patrole.'
      : (isAirOnly && AIR_TARGET_HINTS[pending.type]) || TARGET_HINTS[pending.type]) : null,
    message,
    notice,
    isBusy,
    select: (ids) => setSelectedIds(new Set(ids)),
    clearSelection: () => setSelectedIds(new Set()),
    startOrder,
    cancelPending: () => setPending(null),
    issue,
    previewTarget: (target) => {
      const resolved = resolvePendingTarget(target);
      const nearCity = isReserveOnly && pending?.type === 'garrison' && resolved?.kind !== 'city';
      return pending && resolved ? { payload: buildPayload(nearCity ? 'move' : pending.type, resolved, pending), roots: orderRoots(nearCity ? 'move' : pending.type) } : null;
    },
    runTask,
    cancelOrders: () => run((node) => cancelUnitOrder(simulationId, node.armyId, node.id)),
    handleMapClick,
    selectInBox
  };
}

export default useMapUnits;
