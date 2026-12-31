import { planAreaDeployment } from '../../../shared/military/areaDeploymentPlanner.js';
import { createAreaTest, isCellArea, listAreaCells } from '../../../shared/military/formationArea.js';
import { isBaseBound } from '../../../shared/movement/index.js';
import { countOccupants, goalCellOf, listOwnCities } from './armyFieldUnitsUi.js';
import { NEUTRAL_COLOR, describePosts } from './armyPostsUi.js';
import { applyBattleProgress, createHexGrid } from './mapEngine.js';
import { buildOwnerGeometry } from './mapRenderGeometry.js';

// Prostor formacije na Karti (REQ-SW-1377): šta je u nacrtanom prostoru, ko kuda ide i dijelovi brigada za crtanje.
function listOwnCells(record, stateIds) {
  if (!record.map) return [];
  const holders = applyBattleProgress(record.map, record.battles);
  return record.map.landCells.map(Number).filter((_cell, local) => stateIds.has(Number(holders[local])));
}

const areaTest = (area, positions) => createAreaTest(area, (cell) => positions.toMap(positions.pointOf(cell)));
const cellsInside = (ownCells, area, positions) => ownCells.filter(areaTest(area, positions));

// Stablo za raspored; jedinica u bici i jedinica bez položaja ne ulaze. usesSaved: podređene formacije zadržavaju svoj prostor.
function buildAreaTree({ rows, nodeById, formationId, ownCells, positions, usesSaved, airBases = [] }) {
  const baseCells = new Set(airBases.map((base) => Number(base.cell)));
  const engaged = [];
  const visit = (row) => {
    if (row.kind === 'unit') {
      const node = nodeById.get(row.id);
      if (!node || node.cell === null) return null;
      if (row.group.engagedBattleId != null) {
        engaged.push(row.id);
        return null;
      }
      const isAir = isBaseBound(row.group.unitType);
      return { id: row.id, cell: goalCellOf(node), needsCity: row.group.zone === 'formation' || isAir, isAtBase: isAir && baseCells.has(goalCellOf(node)) };
    }
    const children = rows.filter((child) => child.parentId === row.id).map(visit).filter(Boolean);
    const own = usesSaved && row.id !== formationId && row.group.mapArea ? cellsInside(ownCells, row.group.mapArea, positions) : null;
    return { id: row.id, children, own };
  };
  return { root: visit(rows.find((row) => row.id === formationId)), engaged };
}

const listLeafIds = (node) => (node.children ? node.children.flatMap(listLeafIds) : [node.id]);

function planFormationArea({ record, rows, layout, mapUnits, positions, stateIds, formationId, points, usesSaved = false, isPeace = false }) {
  const ownCells = listOwnCells(record, stateIds);
  const cells = cellsInside(ownCells, points, positions);
  const nodeById = new Map(mapUnits.nodes.map((node) => [node.id, node]));
  const { root, engaged } = buildAreaTree({ rows, nodeById, formationId, ownCells, positions, usesSaved, airBases: record.airBases });
  const ownCities = listOwnCities(record, stateIds);
  const grid = createHexGrid(record.map.cols, record.map.rows);
  const inside = new Set(cells);
  const planned = new Set(listLeafIds(root));
  // U miru svaki bataljon dobija grad, a gradovi drugih formacija se dijele tek kada slobodnih nema (REQ-SW-1433).
  const peace = isPeace ? { cities: ownCities, occupants: countOccupants(mapUnits.nodes, stateIds, planned) } : null;
  const plan = planAreaDeployment({ grid, cells, root, cities: ownCities.filter((city) => inside.has(city.cell)), peace });
  const rowById = new Map(rows.map((row) => [row.id, row]));
  const colorById = new Map(layout.map((entry) => [entry.id, entry.color]));
  const { groups, moves, stayCount } = describePosts({ posts: plan.posts, rowById, nodeById, colorById, positions, cities: ownCities, airBases: record.airBases, occupants: peace?.occupants });
  return {
    formationId, points, usesSaved, hasTerritory: cells.length > 0, groups, moves, stayCount,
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

// Isprekidan obris zadatog prostora: nacrtana linija, ili rub ćelija kada je prostor nastao pomjeranjem granice.
function buildAreaOutline({ area, map, color }) {
  if (!isCellArea(area)) return { points: area, color };
  const cells = listAreaCells(area);
  return { color, path: buildOwnerGeometry(createHexGrid(map.cols, map.rows), cells, cells.map(() => 'prostor'), { smoothing: 1 }).paths.prostor ?? '' };
}

const averagePoint = (points) => ({ x: points.reduce((sum, [x]) => sum + x, 0) / points.length, y: points.reduce((sum, [, y]) => sum + y, 0) / points.length });

// Prostori koje su već dobile druge formacije istog ranga (REQ-SW-1515), za crtanje i za spisak u ploči.
function listPeerAreas({ rows, peerIds, map, positions, colorById }) {
  const peers = new Set(peerIds);
  return rows.filter((row) => peers.has(row.id) && row.group.mapArea).map((row) => {
    const area = row.group.mapArea;
    const points = isCellArea(area) ? listAreaCells(area).map((cell) => positions.toMap(positions.pointOf(cell))) : area;
    return { id: row.id, name: row.name, label: averagePoint(points), ...buildAreaOutline({ area, map, color: colorById?.get(row.id) ?? NEUTRAL_COLOR }) };
  });
}

// Koliko jedinica je u zadatom prostoru, a koliko je tek krenulo u njega; isPending: neka još putuje na svoje mjesto u njemu.
function describeSavedArea({ units, nodeById, points, positions }) {
  const placed = units.map((unit) => nodeById.get(Number(unit.id))).filter((node) => node && node.cell !== null);
  const isIn = areaTest(points, positions);
  const inside = placed.filter((node) => isIn(node.cell)).length;
  const coming = placed.filter((node) => !isIn(node.cell) && isIn(goalCellOf(node))).length;
  const isPending = placed.some((node) => goalCellOf(node) !== Number(node.cell) && isIn(goalCellOf(node)));
  return { total: placed.length, inside, coming, isPending };
}

export { NEUTRAL_COLOR, areaTest, buildAreaOutline, describeSavedArea, listOwnCells, listPeerAreas, planFormationArea };
