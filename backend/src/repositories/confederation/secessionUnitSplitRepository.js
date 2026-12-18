import { all, run } from '../../config/database.js';
import { PERSONNEL_LIMITS } from '../../../../shared/weapons/unitFormationPolicy.js';
import { splitPersonnel, splitQuantity } from '../../../../shared/confederation/index.js';
import { createChildUnitGroup } from '../simulationArmyStructureGroupConversionHelpers.js';
import { listArmyGroupRows, listArmyWeaponStackRows } from '../simulationArmyStructureShared.js';
import { resolveStackMergeSignature, upsertWeaponStackInGroup } from '../simulationArmyStructureWriteHelpers.js';
import { applyArmyGroupNaming } from '../simulationArmyGroupNamingRepository.js';
import { findSimulationMap } from '../simulationMapRepository.js';

// Jedinice federalnih vojski (konfederacija + preostale clanice) na teritoriji republike (REQ-SW-526);
// jedinice koje je poslao saveznik (REQ-SW-938) se ne dijele.
async function listFederalUnitsOnRepublic(simulationId, { federalStateIds, republicStateId }) {
  const map = await findSimulationMap(simulationId);
  if (!map) return [];
  const republicCells = new Set();
  map.landCells.forEach((cell, local) => {
    if (Number(map.holders[local]) === Number(republicStateId)) republicCells.add(Number(cell));
  });
  if (!republicCells.size) return [];

  const placeholders = federalStateIds.map(() => '?').join(', ');
  const rows = await all(
    `SELECT g.id AS group_id, g.army_id, g.personnel, g.unit_type, g.map_cell, g.parent_group_id, g.auto_refill, g.elite_level,
            a.state_id, a.name AS army_name
     FROM simulation_army_groups g
     INNER JOIN simulation_armies a ON a.id = g.army_id
     WHERE g.simulation_id = ? AND g.group_type = 'unit' AND COALESCE(g.is_default, 0) = 0
       AND a.state_id IN (${placeholders}) AND a.is_allied_deployment = 0 AND g.map_cell IS NOT NULL;`,
    [simulationId, ...federalStateIds]
  );
  return rows
    .filter((row) => republicCells.has(Number(row.map_cell)))
    .map((row) => ({
      groupId: Number(row.group_id),
      armyId: Number(row.army_id),
      stateId: Number(row.state_id),
      personnel: Number(row.personnel) || 0,
      unitType: row.unit_type,
      mapCell: Number(row.map_cell),
      parentGroupId: row.parent_group_id === null ? null : Number(row.parent_group_id),
      autoRefill: Number(row.auto_refill) || 0,
      eliteLevel: Number(row.elite_level) || 0,
      armyName: row.army_name
    }));
}

async function ensureRepublicArmy(simulationId, republicStateId, republicName, preferredArmyId = null) {
  if (preferredArmyId) {
    const [row] = await all(
      'SELECT id FROM simulation_armies WHERE simulation_id = ? AND id = ? AND state_id = ?;',
      [simulationId, preferredArmyId, republicStateId]
    );
    if (row) return Number(row.id);
  }
  const [existing] = await all(
    'SELECT id FROM simulation_armies WHERE simulation_id = ? AND state_id = ? AND is_allied_deployment = 0 ORDER BY id LIMIT 1;',
    [simulationId, republicStateId]
  );
  if (existing) return Number(existing.id);
  const insertArmy = await run(
    `INSERT INTO simulation_armies (
      simulation_id, state_id, name, points,
      armored_vehicle_count, artillery_count, tank_count, pvo_count, helicopter_count, airplane_count
    ) VALUES (?, ?, ?, 0, 0, 0, 0, 0, 0, 0);`,
    [simulationId, republicStateId, `Vojska ${republicName}`]
  );
  const armyId = Number(insertArmy.lastID);
  await run(
    `INSERT INTO simulation_army_groups (
      simulation_id, army_id, parent_group_id, group_type, name, is_default, points,
      armored_vehicle_count, artillery_count, tank_count, pvo_count, helicopter_count, airplane_count
    ) VALUES (?, ?, NULL, 'unit', 'Rezerva', 1, 0, 0, 0, 0, 0, 0, 0);`,
    [simulationId, armyId]
  );
  return armyId;
}

async function findDefaultHoldingParent(simulationId, armyId) {
  const rows = await listArmyGroupRows(simulationId, armyId);
  const holding = rows.find((row) => row.group_type === 'holding' && row.parent_group_id === null)
    ?? rows.find((row) => Number(row.is_default) !== 1 && row.parent_group_id === null)
    ?? null;
  return holding ? Number(holding.id) : null;
}

async function moveStackPart(simulationId, armyId, toGroupId, stack, quantity) {
  const remaining = Number(stack.quantity) - quantity;
  if (remaining > 0) await run('UPDATE simulation_army_weapon_stacks SET quantity = ? WHERE id = ?;', [remaining, stack.id]);
  else await run('DELETE FROM simulation_army_weapon_stacks WHERE id = ?;', [stack.id]);
  await upsertWeaponStackInGroup(simulationId, armyId, toGroupId, resolveStackMergeSignature(stack), quantity, { capacity: 'skip' });
}

async function splitOneUnitToRepublic(simulationId, unit, { splitPercent, targetArmyId }) {
  const { kept, leaving } = splitPersonnel(unit.personnel, splitPercent);
  if (leaving < PERSONNEL_LIMITS.min || kept < PERSONNEL_LIMITS.min) return null;

  const stacks = (await listArmyWeaponStackRows(simulationId, unit.armyId))
    .filter((stack) => Number(stack.group_id) === unit.groupId);
  const parts = stacks.map((stack) => {
    const split = splitQuantity(stack.quantity, splitPercent);
    return { stack, quantity: split.leaving };
  }).filter((part) => part.quantity > 0);

  await run('UPDATE simulation_army_groups SET personnel = ? WHERE id = ?;', [kept, unit.groupId]);
  const newId = await createChildUnitGroup(simulationId, unit.armyId, unit.parentGroupId, {
    unitType: unit.unitType, personnel: leaving, nameIsAuto: true
  }, unit.mapCell);
  await run('UPDATE simulation_army_groups SET auto_refill = ?, elite_level = ? WHERE id = ?;', [
    unit.autoRefill, unit.eliteLevel, newId
  ]);
  for (const part of parts) await moveStackPart(simulationId, unit.armyId, newId, part.stack, part.quantity);

  const parentId = await findDefaultHoldingParent(simulationId, targetArmyId);
  await run(
    'UPDATE simulation_army_weapon_stacks SET army_id = ? WHERE simulation_id = ? AND group_id = ?;',
    [targetArmyId, simulationId, newId]
  );
  await run(
    'UPDATE simulation_army_groups SET army_id = ?, parent_group_id = ?, is_default = 0 WHERE simulation_id = ? AND id = ?;',
    [targetArmyId, parentId, simulationId, newId]
  );
  await applyArmyGroupNaming(simulationId, unit.armyId);
  await applyArmyGroupNaming(simulationId, targetArmyId);
  return { sourceGroupId: unit.groupId, newGroupId: newId, leaving, kept };
}

async function applySecessionUnitSplits(simulationId, {
  federalStateIds, republicStateId, republicName, splitPercent, targetArmyId = null
}) {
  const units = await listFederalUnitsOnRepublic(simulationId, { federalStateIds, republicStateId });
  if (!units.length) return { splitCount: 0, units: [] };
  const armyId = await ensureRepublicArmy(simulationId, republicStateId, republicName, targetArmyId);
  const results = [];
  for (const unit of units) {
    const result = await splitOneUnitToRepublic(simulationId, unit, { splitPercent, targetArmyId: armyId });
    if (result) results.push(result);
  }
  return { splitCount: results.length, units: results, targetArmyId: armyId };
}

export { applySecessionUnitSplits, ensureRepublicArmy, listFederalUnitsOnRepublic };
