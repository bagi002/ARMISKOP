import { all, run } from '../config/database.js';
import { resolveGroupZone, resolveGroupZones } from '../../../shared/weapons/armyReserveGroups.js';
import { findArmyReserveGroupId, listCapacityGroupRows } from './simulationArmyCapacityRepository.js';
import { demobilizeGroupPersonnel } from './simulationArmyGroupStaffingRepository.js';
import { applyArmyGroupNaming } from './simulationArmyGroupNamingRepository.js';
import { findSimulationTurnNumber } from './simulationArmyReserveRepository.js';
import {
  ensureArmyGroupInSimulation,
  ensureArmyInSimulation,
  ensureSimulationExists,
  listArmyWeaponStackRows
} from './simulationArmyStructureShared.js';
import { insertOrMergeWeaponStack, resolveStackMergeSignature } from './simulationArmyStructureWriteHelpers.js';
import { findSimulationArmyStructureById } from './simulationArmyStructureReadRepository.js';
import { ensureGroupIdentityNotEngaged } from './simulationBattleLockRepository.js';

// Raspustanje jedinice (REQ-SW-539): ljudstvo se demobilise, sve naoruzanje ide u Rezervu, cvor se brise.

async function moveAllWeaponsToReserve(simulationId, armyId, groupId) {
  const reserveGroupId = await findArmyReserveGroupId(simulationId, armyId);
  if (!reserveGroupId) throw new Error('Vojska nema grupu Rezerva.');
  if (Number(reserveGroupId) === Number(groupId)) throw new Error('Rezerva se ne moze raspustiti.');

  const rows = await listCapacityGroupRows(simulationId, armyId);
  const zones = resolveGroupZones(rows);
  const zone = resolveGroupZone(zones, groupId);
  const transitSource = { zone: { ...zone, phase: null }, currentTurn: await findSimulationTurnNumber(simulationId) };

  const stacks = (await listArmyWeaponStackRows(simulationId, armyId))
    .filter((stack) => Number(stack.group_id) === Number(groupId));
  let moved = 0;
  for (const stack of stacks) {
    const quantity = Number(stack.quantity) || 0;
    if (quantity <= 0) {
      await run('DELETE FROM simulation_army_weapon_stacks WHERE id = ?;', [stack.id]);
      continue;
    }
    const signature = {
      ...resolveStackMergeSignature(stack),
      transitKind: null,
      transitReadyTurn: null,
      transitSource
    };
    await run('DELETE FROM simulation_army_weapon_stacks WHERE id = ?;', [stack.id]);
    await insertOrMergeWeaponStack(simulationId, armyId, reserveGroupId, signature, quantity);
    moved += quantity;
  }
  return moved;
}

async function disbandSimulationArmyUnit(simulationId, armyId, groupId) {
  await ensureSimulationExists(simulationId);
  await ensureArmyInSimulation(simulationId, armyId);
  const groupRow = await ensureArmyGroupInSimulation(simulationId, armyId, groupId);

  if (Boolean(Number(groupRow.is_default ?? 0))) {
    throw new Error('Default grupa "Rezerva" ne moze biti raspustena.');
  }
  if (groupRow.group_type !== 'unit') {
    throw new Error('Raspustiti se moze samo jedinica (ne holding).');
  }

  const [childCountRow] = await all(
    `SELECT COUNT(*) AS child_count FROM simulation_army_groups
     WHERE simulation_id = ? AND army_id = ? AND parent_group_id = ?;`,
    [simulationId, armyId, groupId]
  );
  if (Number(childCountRow?.child_count ?? 0) > 0) {
    throw new Error('Jedinica sa podgrupama se ne moze raspustiti.');
  }

  await ensureGroupIdentityNotEngaged(groupId);

  let weaponsMoved = 0;
  await run('BEGIN TRANSACTION;');
  try {
    weaponsMoved = await moveAllWeaponsToReserve(simulationId, armyId, groupId);
    await demobilizeGroupPersonnel(simulationId, armyId, [groupRow]);
    await run('DELETE FROM simulation_army_groups WHERE simulation_id = ? AND army_id = ? AND id = ?;', [
      simulationId, armyId, groupId
    ]);
    await applyArmyGroupNaming(simulationId, armyId);
    await run('COMMIT;');
  } catch (error) {
    await run('ROLLBACK;');
    throw error;
  }

  const army = await findSimulationArmyStructureById(simulationId, armyId);
  return { army, weaponsMoved, personnelReleased: Number(groupRow.personnel ?? 0) };
}

export { disbandSimulationArmyUnit };
