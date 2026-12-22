import { planAreaDeployment } from '../../../shared/military/areaDeploymentPlanner.js';
import { isInsideArea } from '../../../shared/military/formationArea.js';
import { isBaseBound } from '../../../shared/movement/index.js';
import { distanceKm } from './armyFormationPositionsUi.js';
import { applyBattleProgress, createHexGrid } from './mapEngine.js';
import { buildOwnerGeometry } from './mapRenderGeometry.js';
import { isOnTheWay } from './mapUnitOrdersUi.js';

// Prostor formacije na Karti (REQ-SW-1377): šta je u nacrtanom prostoru, ko kuda ide i dijelovi brigada za crtanje.
const NEUTRAL_COLOR = '#f4ecd2';

// Ćelija na kojoj jedinica stoji ili na koju je već krenula.
const goalCellOf = (node) => Number(isOnTheWay(node) ? node.order.path.at(-1) : node.cell);

function listOwnCells(record, stateIds) {
  if (!record.map) return [];
  const holders = applyBattleProgress(record.map, record.battles);
  return record.map.landCells.map(Number).filter((_cell, local) => stateIds.has(Number(holders[local])));
}

const cellsInside = (ownCells, points, positions) => ownCells.filter((cell) => isInsideArea(positions.toMap(positions.pointOf(cell)), points));

// Stablo za raspored; jedinica u bici i jedinica bez položaja ne ulaze. usesSaved: podređene formacije zadržavaju svoj prostor.
function buildAreaTree({ rows, nodeById, formationId, ownCells, positions, usesSaved }) {
  const engaged = [];
  const visit = (row) => {
    if (row.kind === 'unit') {
      const node = nodeById.get(row.id);
      if (!node || node.cell === null) return null;
      if (row.group.engagedBattleId != null) {
        engaged.push(row.id);
        return null;
      }
      return { id: row.id, cell: goalCellOf(node), needsCity: row.group.zone === 'formation' || isBaseBound(row.group.unitType) };
    }
    const children = rows.filter((child) => child.parentId === row.id).map(visit).filter(Boolean);
    const own = usesSaved && row.id !== formationId && row.group.mapArea ? cellsInside(ownCells, row.group.mapArea, positions) : null;
    return { id: row.id, children, own };
  };
  return { root: visit(rows.find((row) => row.id === formationId)), engaged };
}

function orderOf(row, post) {
  if (isBaseBound(row.group.unitType)) return { type: 'rebase', targetCityId: post.cityId };
  return post.cityId === null ? { type: 'move', targetCell: post.cell } : { type: 'garrison', targetCityId: post.cityId };
}

function planFormationArea({ record, rows, layout, mapUnits, positions, stateIds, formationId, points, usesSaved = false }) {
  const ownCells = listOwnCells(record, stateIds);
  const cells = cellsInside(ownCells, points, positions);
  const nodeById = new Map(mapUnits.nodes.map((node) => [node.id, node]));
  const { root, engaged } = buildAreaTree({ rows, nodeById, formationId, ownCells, positions, usesSaved });
  const ownCities = (record.cities ?? []).filter((city) => stateIds.has(Number(city.stateId))).map((city) => ({ id: city.id, name: city.name, population: Number(city.population) || 0, cell: Number(city.cell), point: positions.pointOf(city.cell) }));
  const grid = createHexGrid(record.map.cols, record.map.rows);
  const inside = new Set(cells);
  const plan = planAreaDeployment({ grid, cells, root, cities: ownCities.filter((city) => inside.has(city.cell)) });
  const rowById = new Map(rows.map((row) => [row.id, row]));
  const colorById = new Map(layout.map((entry) => [entry.id, entry.color]));
  // Mjesto bez grada se imenuje po najbližem gradu.
  const placeOf = (post) => {
    const city = ownCities.find((entry) => entry.cell === post.cell);
    if (city) return city.name;
    const point = positions.pointOf(post.cell);
    const near = ownCities.reduce((best, entry) => (!best || distanceKm(entry.point, point) < distanceKm(best.point, point) ? entry : best), null);
    return near ? `blizu: ${near.name}` : 'na terenu';
  };
  const units = plan.posts.map((post) => {
    const row = rowById.get(post.unitId);
    const node = nodeById.get(post.unitId);
    const from = positions.pointOf(node.cell);
    const to = positions.pointOf(post.cell);
    return {
      memberId: row.id, node, name: row.name, formationId: row.parentId, color: colorById.get(row.parentId) ?? NEUTRAL_COLOR, isStaying: post.isStaying,
      from, to, km: distanceKm(from, to), place: placeOf(post), fromPlace: row.city, order: post.isStaying ? null : orderOf(row, post)
    };
  });
  const holders = [...new Set(units.map((unit) => unit.formationId))].map((id) => rowById.get(id));
  const groups = holders.map((row) => ({ id: row.id, name: row.name, color: colorById.get(row.id) ?? NEUTRAL_COLOR, units: units.filter((unit) => unit.formationId === row.id) }));
  return {
    formationId, points, usesSaved, hasTerritory: cells.length > 0, groups, moves: units.filter((unit) => unit.order), stayCount: units.filter((unit) => unit.isStaying).length,
    engaged: engaged.map((id) => rowById.get(id).name), stranded: plan.stranded.map((id) => rowById.get(id).name),
    zones: buildZones({ grid, groups, sectors: plan.sectors, positions })
  };
}

// Dio prostora svake formacije koja neposredno drži jedinice; path je linija u koordinatama mape.
function buildZones({ grid, groups, sectors, positions }) {
  return groups.map((group) => {
    const cells = sectors.get(group.id);
    const path = buildOwnerGeometry(grid, cells, cells.map(() => 'prostor'), { smoothing: 1 }).paths.prostor ?? '';
    const spots = cells.map((cell) => positions.toMap(positions.pointOf(cell)));
    const center = [0, 1].map((axis) => spots.reduce((sum, spot) => sum + spot[axis], 0) / spots.length);
    return { id: group.id, name: group.name, color: group.color, path, points: group.units.map((unit) => positions.toMap(unit.to)), center, isSelected: true };
  });
}

// Koliko jedinica je u zadatom prostoru, a koliko je tek krenulo u njega.
function describeSavedArea({ units, nodeById, points, positions }) {
  const placed = units.map((unit) => nodeById.get(Number(unit.id))).filter((node) => node && node.cell !== null);
  const isIn = (cell) => isInsideArea(positions.toMap(positions.pointOf(cell)), points);
  const inside = placed.filter((node) => isIn(node.cell)).length;
  const coming = placed.filter((node) => !isIn(node.cell) && isIn(goalCellOf(node))).length;
  return { total: placed.length, inside, coming };
}

export { NEUTRAL_COLOR, describeSavedArea, planFormationArea };
