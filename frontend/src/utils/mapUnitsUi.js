import { cellCenterX, cellCenterY, createHexGrid } from './mapEngine.js';
import { resolveArrivalTurns } from '../../../shared/movement/index.js';

// Jedinice mape za scenu (REQ-SW-351): polozaj iz celije (vise jedinica u celiji se rasporedi oko
// centra), NATO oznaka u boji drzave, izbor i putanja sa potezom dolaska.
const CELL_SPREAD = 0.55;

function symbolSpecOf(unit, color, hasEngagedDescendant) {
  return {
    unitType: unit.unitType,
    dominantTypes: unit.dominantTypes,
    level: unit.level,
    color,
    number: unit.number,
    isReserveGroup: false,
    states: {
      reserve: unit.zone === 'formation',
      battle: unit.engagedBattleId !== null || hasEngagedDescendant,
      retreat: unit.order?.type === 'retreat',
      ai: unit.order?.issuedBy === 'general'
    },
    fill: unit.fill
  };
}

function buildMapUnitNodes(map, units, states, cellSpread = CELL_SPREAD) {
  if (!map || !units?.length) return [];
  const grid = createHexGrid(map.cols, map.rows);
  const colorById = new Map(states.map((state) => [Number(state.id), state.color]));
  const byCell = new Map();
  units.filter((unit) => unit.cell !== null).forEach((unit) => {
    if (!byCell.has(unit.cell)) byCell.set(unit.cell, []);
    byCell.get(unit.cell).push(unit.id);
  });
  const engagedAncestors = new Set();
  const byId = new Map(units.map((unit) => [unit.id, unit]));
  units.filter((unit) => unit.engagedBattleId !== null).forEach((unit) => {
    for (let parent = byId.get(unit.parentId); parent; parent = byId.get(parent.parentId)) engagedAncestors.add(parent.id);
  });
  return units.map((unit) => {
    const node = { ...unit, symbolSpec: symbolSpecOf(unit, colorById.get(unit.stateId) ?? '#6b7a74', engagedAncestors.has(unit.id)) };
    if (unit.cell === null) return node;
    const mates = byCell.get(unit.cell);
    const index = mates.indexOf(unit.id);
    const angle = (index / mates.length) * Math.PI * 2;
    const radius = mates.length > 1 ? cellSpread : 0;
    return { ...node, x: cellCenterX(grid, unit.cell) + Math.cos(angle) * radius, y: cellCenterY(grid, unit.cell) + Math.sin(angle) * radius };
  });
}

// Izbor holdinga ukljucuje sve njegove jedinice na mapi.
function expandSelection(nodes, selectedIds) {
  const childrenOf = new Map();
  nodes.forEach((node) => {
    if (node.parentId === null) return;
    if (!childrenOf.has(node.parentId)) childrenOf.set(node.parentId, []);
    childrenOf.get(node.parentId).push(node);
  });
  const result = new Set();
  const visit = (id) => {
    const node = nodes.find((entry) => entry.id === id);
    if (node?.cell !== null && node?.cell !== undefined) result.add(id);
    (childrenOf.get(id) ?? []).forEach((child) => visit(child.id));
  };
  selectedIds.forEach(visit);
  return result;
}

// Putanja jedinice u koordinatama mape, oznake poteza dolaska [{ turn, x, y }] i, za patrolu, obje
// tacke patrole (patrol: { points, activeIndex }) da se vidi gdje jedinica patrolira; byGeneral = naredio general (REQ-SW-402).
function resolveUnitRoute(map, unit) {
  if (!map || !unit) return null;
  const grid = createHexGrid(map.cols, map.rows);
  const toPoint = (cell) => [cellCenterX(grid, cell), cellCenterY(grid, cell)];
  const patrolCells = unit.order?.type === 'patrol' ? unit.order.target?.cells : null;
  const patrol = patrolCells?.length === 2 ? { points: patrolCells.map(toPoint), activeIndex: unit.order.patrolIndex ?? 0 } : null;
  const byGeneral = unit.order?.issuedBy === 'general';
  const path = unit.order?.path;
  if (!path || path.length < 2) return patrol ? { points: [], marks: [], turns: 0, patrol, byGeneral } : null;
  const points = path.map(toPoint);
  const marks = resolveArrivalTurns(path.length, unit.speed ?? 6, unit.progress ?? 0)
    .map((mark) => ({ turn: mark.turn, x: points[mark.index][0], y: points[mark.index][1] }));
  return { points, marks, turns: marks.length, patrol, byGeneral };
}

// Prva izabrana tacka patrole dok se ceka druga.
function resolvePendingPatrolPoint(map, cell) {
  if (!map || cell === undefined) return null;
  const grid = createHexGrid(map.cols, map.rows);
  return { points: [], marks: [], turns: 0, patrol: { points: [[cellCenterX(grid, cell), cellCenterY(grid, cell)]], activeIndex: -1 } };
}

export { buildMapUnitNodes, expandSelection, resolvePendingPatrolPoint, resolveUnitRoute };
