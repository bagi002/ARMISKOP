import { all, run } from '../config/database.js';
import { resolveGroupZone, resolveGroupZones } from '../../../shared/weapons/armyReserveGroups.js';
import { weaponPointsSql } from '../../../shared/weapons/weaponPoints.js';
import {
  countGroupWeapons,
  findArmyReserveGroupId,
  listCapacityGroupRows,
  resolveRowCapacity
} from './simulationArmyCapacityRepository.js';
import { findDescendantUnitGroupIds } from './simulationArmyStructureDistributionRepository.js';
import { relocateWeaponStackQuantityInTransaction } from './simulationArmyWeaponRelocation.js';
import { findSimulationArmyStructureById } from './simulationArmyStructureReadRepository.js';
import { ensureArmyInSimulation, ensureSimulationExists } from './simulationArmyStructureShared.js';

// Popuna iz Rezerve (REQ-SW-323): samo naoruzanje same grupe Rezerva koje nije u prelazu, najbolje prvo,
// do maksimuma tablice; prelaz iz rezerve traje kao kod rucnog premjestanja.
async function listReserveStacksBestFirst(reserveGroupId, category) {
  return all(
    `SELECT * FROM simulation_army_weapon_stacks
     WHERE group_id = ? AND category = ? AND transit_kind IS NULL AND quantity > 0
     ORDER BY ${weaponPointsSql()} DESC, id ASC;`,
    [reserveGroupId, category]
  );
}

// Puske prve: tek dopunjeni naoruzani vojnici otvaraju mjesto za ostalo naoruzanje (REQ-SW-345).
async function refillUnit(simulationId, armyId, row, zones, reserveGroupId, category) {
  const target = { armyId: Number(armyId), groupRow: row, holdingUnitTargets: null };
  if (category) return refillCategories(simulationId, row, zones, reserveGroupId, target, [category]);
  let moved = await refillCategories(simulationId, row, zones, reserveGroupId, target, ['small_arms']);
  moved += await refillCategories(simulationId, row, zones, reserveGroupId, target, null);
  return moved;
}

async function refillCategories(simulationId, row, zones, reserveGroupId, target, onlyCategories) {
  const counts = await countGroupWeapons(Number(row.id));
  const capacity = resolveRowCapacity(row, zones, counts) ?? {};
  let moved = 0;
  for (const [category, maximum] of Object.entries(capacity)) {
    if (onlyCategories && !onlyCategories.includes(category)) continue;
    let gap = maximum - (counts.get(category) ?? 0);
    for (const stack of gap > 0 ? await listReserveStacksBestFirst(reserveGroupId, category) : []) {
      if (gap <= 0) break;
      const take = Math.min(gap, Number(stack.quantity));
      await relocateWeaponStackQuantityInTransaction(simulationId, stack, target, take, null);
      gap -= take;
      moved += take;
    }
  }
  return moved;
}

// Popunjava jedinicu ili sve jedinice ispod holdinga; jedinice bez ogranicenja i u prelazu sastava se preskacu.
// Zadata kategorija popunjava samo nju (REQ-SW-1431).
async function refillGroupFromReserve(simulationId, armyId, groupId, category = null) {
  const rows = await listCapacityGroupRows(simulationId, armyId);
  const zones = resolveGroupZones(rows);
  const row = rows.find((entry) => Number(entry.id) === Number(groupId));
  if (!row) throw new Error('Grupa nije pronadjena u izabranoj vojsci.');
  const reserveGroupId = await findArmyReserveGroupId(simulationId, armyId);
  if (!reserveGroupId) return 0;

  const unitIds = row.group_type === 'holding'
    ? await findDescendantUnitGroupIds(simulationId, armyId, Number(row.id))
    : [Number(row.id)];
  let moved = 0;
  for (const unitId of unitIds) {
    const unit = rows.find((entry) => Number(entry.id) === Number(unitId));
    if (!resolveRowCapacity(unit, zones, new Map()) || resolveGroupZone(zones, unitId).phase) continue;
    moved += await refillUnit(simulationId, armyId, unit, zones, reserveGroupId, category);
  }
  return moved;
}

// Kraj poteza: jedinice sa ukljucenom automatskom popunom.
async function applyAutoRefillTurn(simulationId) {
  const rows = await all(
    "SELECT id, army_id FROM simulation_army_groups WHERE simulation_id = ? AND auto_refill = 1 AND group_type = 'unit';",
    [simulationId]
  );
  for (const row of rows) {
    await refillGroupFromReserve(simulationId, Number(row.army_id), Number(row.id));
  }
}

// Dugme "Popuni" (jedinica ili holding).
async function refillSimulationArmyGroup(simulationId, armyId, groupId, category = null) {
  await ensureSimulationExists(simulationId);
  await ensureArmyInSimulation(simulationId, armyId);
  await run('BEGIN TRANSACTION;');
  try {
    await refillGroupFromReserve(simulationId, armyId, groupId, category);
    await run('COMMIT;');
  } catch (error) {
    await run('ROLLBACK;');
    throw error;
  }
  return findSimulationArmyStructureById(simulationId, armyId);
}

export { applyAutoRefillTurn, refillGroupFromReserve, refillSimulationArmyGroup };
