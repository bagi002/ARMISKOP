import { run } from '../../config/database.js';
import {
  CITY_FALL_FORMATION_LOSS_PERCENT, applyPercentLoss, resolveNearestEscapeCityCell, resolveOwnStates
} from '../../../../shared/movement/index.js';
import { ARMY_ZONE, resolveGroupZone, resolveGroupZones } from '../../../../shared/weapons/armyReserveGroups.js';
import { listArmyWeaponStackRows } from '../simulationArmyStructureShared.js';
import { listMovementCities, listMovementGroupRows } from './unitPositionRepository.js';

// Jedinice rezervnog sastava na celiji palog grada (REQ-SW-536).
async function listFormationUnitsOnCells(simulationId, cells, loserStateIds) {
  if (!cells.length || !loserStateIds.length) return [];
  const cellSet = new Set(cells.map(Number));
  const loser = new Set(loserStateIds.map(Number));
  const rows = await listMovementGroupRows(simulationId);
  const zones = resolveGroupZones(rows);
  return rows
    .filter((row) => row.group_type === 'unit' && Number(row.is_default) !== 1
      && row.map_cell !== null && cellSet.has(Number(row.map_cell))
      && loser.has(Number(row.state_id))
      && resolveGroupZone(zones, row.id).zone === ARMY_ZONE.FORMATION)
    .map((row) => {
      const zone = resolveGroupZone(zones, row.id);
      return {
        groupId: Number(row.id),
        armyId: Number(row.army_id),
        stateId: Number(row.state_id),
        personnel: Number(row.personnel) || 0,
        mapCell: Number(row.map_cell),
        formationOwnerId: zone.ownerGroupId ?? Number(row.id)
      };
    });
}

async function applyLossesToUnit(simulationId, unit) {
  const { kept } = applyPercentLoss(unit.personnel, CITY_FALL_FORMATION_LOSS_PERCENT);
  await run('UPDATE simulation_army_groups SET personnel = ? WHERE id = ?;', [kept, unit.groupId]);
  const stacks = (await listArmyWeaponStackRows(simulationId, unit.armyId))
    .filter((stack) => Number(stack.group_id) === unit.groupId && stack.transit_kind === null);
  for (const stack of stacks) {
    const { kept: quantity } = applyPercentLoss(stack.quantity, CITY_FALL_FORMATION_LOSS_PERCENT);
    if (quantity <= 0) await run('DELETE FROM simulation_army_weapon_stacks WHERE id = ?;', [stack.id]);
    else await run('UPDATE simulation_army_weapon_stacks SET quantity = ? WHERE id = ?;', [quantity, stack.id]);
  }
  return kept;
}

async function activateFormationOwner(formationOwnerId) {
  await run(
    'UPDATE simulation_army_groups SET formation_status = NULL, formation_ready_turn = NULL WHERE id = ?;',
    [formationOwnerId]
  );
}

async function relocateUnit(groupId, cell) {
  await run(
    'UPDATE simulation_army_groups SET map_cell = ?, map_order = NULL, move_progress = 0 WHERE id = ?;',
    [cell, groupId]
  );
}

// fallenCities: [{ cell, from, to }] — celije gradova koje su upravo promijenile drzaoca.
async function applyCityFallFormationEscapes(simulationId, {
  fallenCities, grid, holderByCell, relations
}) {
  if (!fallenCities?.length || !grid || !holderByCell) return { evacuated: 0, units: [] };
  const cities = await listMovementCities(simulationId);
  const cityByCell = new Map(cities.map((city) => [Number(city.map_cell), city]));
  const relevant = fallenCities.filter((change) => cityByCell.has(Number(change.cell)));
  if (!relevant.length) return { evacuated: 0, units: [] };

  const results = [];
  const activatedOwners = new Set();
  for (const change of relevant) {
    const cell = Number(change.cell);
    const from = Number(change.from);
    const ownStates = resolveOwnStates(relations, from);
    const units = await listFormationUnitsOnCells(simulationId, [cell], [...ownStates]);
    for (const unit of units) {
      const personnelKept = await applyLossesToUnit(simulationId, unit);
      if (!activatedOwners.has(unit.formationOwnerId)) {
        await activateFormationOwner(unit.formationOwnerId);
        activatedOwners.add(unit.formationOwnerId);
      }
      const escapeCell = resolveNearestEscapeCityCell({
        grid,
        fromCell: cell,
        cities,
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
        formationOwnerId: unit.formationOwnerId
      });
    }
  }
  return { evacuated: results.length, units: results };
}

export { applyCityFallFormationEscapes, listFormationUnitsOnCells };
