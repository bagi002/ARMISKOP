import { run } from '../../config/database.js';
import {
  CITY_FALL_AIR_LOSS_PERCENT,
  applyPercentLoss,
  isBaseBound,
  resolveNearestEscapeAirCell,
  resolveOwnStates
} from '../../../../shared/movement/index.js';
import { listArmyWeaponStackRows } from '../simulationArmyStructureShared.js';
import { listAirBases } from '../airBases/airBaseRepository.js';
import { listMovementCities, listMovementGroupRows } from './unitPositionRepository.js';

// Avijacija i helikopteri na celiji palog grada ili izgubljene baze (REQ-SW-567).
async function listAirUnitsOnCells(simulationId, cells, loserStateIds) {
  if (!cells.length || !loserStateIds.length) return [];
  const cellSet = new Set(cells.map(Number));
  const loser = new Set(loserStateIds.map(Number));
  const rows = await listMovementGroupRows(simulationId);
  return rows
    .filter((row) => row.group_type === 'unit' && Number(row.is_default) !== 1
      && row.map_cell !== null && cellSet.has(Number(row.map_cell))
      && loser.has(Number(row.state_id))
      && isBaseBound(row.unit_type))
    .map((row) => ({
      groupId: Number(row.id),
      armyId: Number(row.army_id),
      stateId: Number(row.state_id),
      personnel: Number(row.personnel) || 0,
      mapCell: Number(row.map_cell),
      unitType: row.unit_type
    }));
}

async function applyLossesToUnit(simulationId, unit) {
  const { kept } = applyPercentLoss(unit.personnel, CITY_FALL_AIR_LOSS_PERCENT);
  await run('UPDATE simulation_army_groups SET personnel = ? WHERE id = ?;', [kept, unit.groupId]);
  const stacks = (await listArmyWeaponStackRows(simulationId, unit.armyId))
    .filter((stack) => Number(stack.group_id) === unit.groupId && stack.transit_kind === null);
  for (const stack of stacks) {
    const { kept: quantity } = applyPercentLoss(stack.quantity, CITY_FALL_AIR_LOSS_PERCENT);
    if (quantity <= 0) await run('DELETE FROM simulation_army_weapon_stacks WHERE id = ?;', [stack.id]);
    else await run('UPDATE simulation_army_weapon_stacks SET quantity = ? WHERE id = ?;', [quantity, stack.id]);
  }
  return kept;
}

async function relocateUnit(groupId, cell) {
  await run(
    'UPDATE simulation_army_groups SET map_cell = ?, map_order = NULL, move_progress = 0 WHERE id = ?;',
    [cell, groupId]
  );
}

// fallenCells: [{ cell, from, to }] — gradovi i vazduhoplovne baze koje su upravo promijenile drzaoca.
async function applyCityFallAirEscapes(simulationId, {
  fallenCells, grid, holderByCell, relations
}) {
  if (!fallenCells?.length || !grid || !holderByCell) return { evacuated: 0, units: [] };
  const [cities, airBases] = await Promise.all([
    listMovementCities(simulationId),
    listAirBases(simulationId)
  ]);
  const cityCells = new Set(cities.map((city) => Number(city.map_cell)));
  const airBaseCells = new Set(airBases.map((base) => Number(base.cell)));
  const relevant = fallenCells.filter((change) => {
    const cell = Number(change.cell);
    return cityCells.has(cell) || airBaseCells.has(cell);
  });
  if (!relevant.length) return { evacuated: 0, units: [] };

  const results = [];
  for (const change of relevant) {
    const cell = Number(change.cell);
    const from = Number(change.from);
    const ownStates = resolveOwnStates(relations, from);
    const units = await listAirUnitsOnCells(simulationId, [cell], [...ownStates]);
    for (const unit of units) {
      const personnelKept = await applyLossesToUnit(simulationId, unit);
      const escapeCell = resolveNearestEscapeAirCell({
        grid,
        fromCell: cell,
        cities,
        airBases,
        holderByCell,
        ownStateIds: ownStates,
        excludeCells: new Set([cell])
      });
      await relocateUnit(unit.groupId, escapeCell);
      results.push({
        groupId: unit.groupId,
        fromCell: cell,
        toCell: escapeCell,
        personnelKept,
        unitType: unit.unitType
      });
    }
  }
  return { evacuated: results.length, units: results };
}

export { applyCityFallAirEscapes, listAirUnitsOnCells };
