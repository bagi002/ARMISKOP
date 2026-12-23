import { neighborIndex } from '../../../shared/map/hexGrid.js';
import { planBorderPosts } from '../../../shared/military/borderDeployment.js';
import { listAreaCells } from '../../../shared/military/formationArea.js';
import { isBaseBound } from '../../../shared/movement/index.js';
import { listOwnCells } from './armyAreaUi.js';
import { countOccupants, goalCellOf, listOwnCities } from './armyFieldUnitsUi.js';
import { describePosts } from './armyPostsUi.js';
import { createHexGrid } from './mapEngine.js';

// Prijedlog uz pomjerenu granicu (REQ-SW-1434): ko kreće, ko ne može i koliko prostora ko dobija ili gubi.
const NEIGHBOR_COUNT = 6;

const cellsByOwner = (ownerByCell) => {
  const cells = new Map();
  ownerByCell.forEach((owner, cell) => { if (cells.has(owner)) cells.get(owner).push(cell); else cells.set(owner, [cell]); });
  return cells;
};

const listUnitIds = (territory, areaId) => [...territory.areaByUnit].filter(([, holder]) => holder === areaId).map(([unitId]) => unitId);

function listAncestorIds(rowById, id) {
  const chain = [];
  for (let row = rowById.get(rowById.get(id)?.parentId); row && !chain.includes(row.id); row = rowById.get(row.parentId)) chain.push(row.id);
  return chain;
}

function labelRegions(grid, cells) {
  const inside = new Set(cells);
  const regions = new Map();
  cells.forEach((start) => {
    if (regions.has(start)) return;
    const queue = [start];
    regions.set(start, start);
    for (let at = 0; at < queue.length; at += 1) {
      for (let direction = 0; direction < NEIGHBOR_COUNT; direction += 1) {
        const next = neighborIndex(grid, queue[at], direction);
        if (!inside.has(next) || regions.has(next)) continue;
        regions.set(next, start);
        queue.push(next);
      }
    }
  });
  return regions;
}

// Razlog zbog kojeg jedinica ostaje gdje jeste; prazno kada joj se može narediti.
function resolveFixedReason(row, node, canMove) {
  if (row.group.engagedBattleId != null) return 'u bici';
  if (node.order?.forced) return 'u prinudnom povlačenju';
  return node.deployment || node.isGuerrilla || !canMove(node) ? 'nije pod tvojom komandom' : '';
}

const strengthOf = (node) => Number(node?.soldiers) || Number(node?.personnel) || 0;

// Raspored u koji ulaze samo jedinice navedenih formacija: entries: [{ id, cells, gained, unitIds }].
function planEntries({ entries, record, rowById, nodes, positions, stateIds, colorById, isPeace, canMove }) {
  const grid = createHexGrid(record.map.cols, record.map.rows);
  const nodeById = new Map(nodes.map((node) => [node.id, node]));
  const regions = labelRegions(grid, listOwnCells(record, stateIds));
  const baseCells = new Set((record.airBases ?? []).map((airBase) => Number(airBase.cell)));
  const fixed = [];
  const formations = entries.map(({ id, cells, gained, unitIds }) => {
    const inside = new Set(cells);
    const units = [];
    const fixedCells = [];
    unitIds.map((unitId) => ({ row: rowById.get(unitId), node: nodeById.get(unitId) })).filter(({ row, node }) => row && node && node.cell !== null).forEach(({ row, node }) => {
      const cell = goalCellOf(node);
      const reason = resolveFixedReason(row, node, canMove);
      if (reason) {
        fixedCells.push(cell);
        if (!inside.has(cell)) fixed.push({ id: row.id, name: row.name, reason });
        return;
      }
      const isAir = isBaseBound(row.group.unitType);
      units.push({ id: row.id, cell, needsCity: isAir || row.group.zone === 'formation', isAir, isAtBase: isAir && baseCells.has(cell) });
    });
    return { id, weight: strengthOf(nodeById.get(id)), cells, gained, units, fixedCells };
  });
  const cities = listOwnCities(record, stateIds);
  const occupants = countOccupants(nodes, stateIds, new Set(formations.flatMap(({ units }) => units.map((unit) => unit.id))));
  const { posts, stranded } = planBorderPosts({ grid, formations, cities, occupants, regionOf: (cell) => regions.get(cell), isPeace });
  return {
    ...describePosts({ posts, rowById, nodeById, colorById, positions, cities, airBases: record.airBases, occupants: isPeace ? occupants : null }),
    hasTerritory: true, engaged: [], stranded: stranded.map((id) => rowById.get(id).name), fixed, zones: [], goalByUnit: new Map(posts.map((post) => [post.unitId, post.cell]))
  };
}

// base i current: ćelija -> formacija, prije i poslije pomjeranja. Isti oblik prijedloga kao planFormationArea, uz changes.
function planBorders({ territory, base, current, record, rows, ...context }) {
  const rowById = new Map(rows.map((row) => [row.id, row]));
  const [before, after] = [cellsByOwner(base), cellsByOwner(current)];
  const changed = [...current].filter(([cell, owner]) => base.get(cell) !== owner);
  const changedIds = [...new Set(changed.flatMap(([cell, owner]) => [owner, base.get(cell)]))].sort((left, right) => left - right);
  const entries = changedIds.map((id) => ({
    id, cells: after.get(id), gained: changed.filter(([, owner]) => owner === id).map(([cell]) => cell), unitIds: listUnitIds(territory, id)
  }));
  const cellArea = Number(record.map.cellKm2);
  return {
    ...planEntries({ entries, record, rowById, ...context }), changedIds,
    changes: changedIds.map((id) => ({ id, name: rowById.get(id).name, color: context.colorById.get(id), before: before.get(id).length * cellArea, after: after.get(id).length * cellArea }))
  };
}

// „Rasporedi ponovo“ za prostor nastao pomjeranjem granice: vraćaju se samo jedinice koje su van njega.
function planAreaReturn({ record, rows, layout, mapUnits, stateIds, formationId, points, ...context }) {
  const rowById = new Map(rows.map((row) => [row.id, row]));
  const held = new Set(listOwnCells(record, stateIds));
  const cells = listAreaCells(points).filter((cell) => held.has(cell));
  const unitIds = rows.filter((row) => row.kind === 'unit' && listAncestorIds(rowById, row.id).includes(formationId)).map((row) => row.id);
  const result = { formationId, points, usesSaved: true };
  if (!cells.length) return { ...result, hasTerritory: false, groups: [], moves: [], stayCount: 0, engaged: [], stranded: [], zones: [] };
  return {
    ...planEntries({ entries: [{ id: formationId, cells, gained: [], unitIds }], record, rowById, nodes: mapUnits.nodes, stateIds, colorById: new Map(layout.map((entry) => [entry.id, entry.color])), ...context }), ...result
  };
}

export { cellsByOwner, listAncestorIds, listUnitIds, planAreaReturn, planBorders };
