import { all, run } from '../../config/database.js';
import { PERSONNEL_LIMITS } from '../../../../shared/weapons/unitFormationPolicy.js';
import { withTransaction } from '../simulationWarWriteHelpers.js';
import { listArmyGroupRows, listArmyWeaponStackRows } from '../simulationArmyStructureShared.js';
import { resolveStackMergeSignature, upsertWeaponStackInGroup } from '../simulationArmyStructureWriteHelpers.js';
import { sendGroupExcessToReserve } from '../simulationArmyExcessRepository.js';
import { changeStatePersonnel, findArmyStateId } from '../simulationArmyPersonnelRepository.js';
import { applyArmyGroupNaming } from '../simulationArmyGroupNamingRepository.js';

// Spajanje dvije jedinice istog tipa (REQ-SW-396): ljudi i naoruzanje u jedinicu keep, jedinica merge se brise;
// visak preko formacijske tablice ide u Rezervu, ljudi preko maksimuma se demobilisu. Sve u jednoj transakciji.
async function ensureNotEngaged(groupIds) {
  const [row] = await all(
    `SELECT COUNT(*) AS count FROM simulation_battle_engagements WHERE status = 'active' AND group_id IN (${groupIds.map(() => '?').join(', ')});`,
    groupIds
  );
  if (Number(row?.count) > 0) throw new Error('Jedinica u bici se ne spaja.');
}

async function mergeArmyUnits(simulationId, armyId, keepId, mergeId) {
  const rows = await listArmyGroupRows(simulationId, armyId);
  const keep = rows.find((row) => Number(row.id) === Number(keepId));
  const merge = rows.find((row) => Number(row.id) === Number(mergeId));
  if (!keep || !merge || keep.group_type !== 'unit' || merge.group_type !== 'unit' || Number(merge.is_default) === 1 || Number(keep.is_default) === 1) {
    throw new Error('Spajaju se samo dvije jedinice iste vojske.');
  }
  if (keep.unit_type !== merge.unit_type) throw new Error('Spajaju se samo jedinice istog tipa.');
  await ensureNotEngaged([Number(keepId), Number(mergeId)]);
  const stacks = (await listArmyWeaponStackRows(simulationId, armyId)).filter((stack) => Number(stack.group_id) === Number(mergeId));
  const total = Number(keep.personnel ?? 0) + Number(merge.personnel ?? 0);
  const personnel = Math.min(PERSONNEL_LIMITS.max, total);
  const stateId = await findArmyStateId(simulationId, armyId);

  await withTransaction(async () => {
    if (total > personnel) await changeStatePersonnel(simulationId, stateId, personnel - total);
    await run('UPDATE simulation_army_groups SET personnel = ? WHERE id = ?;', [personnel, keepId]);
    await run('UPDATE simulation_army_groups SET personnel = 0 WHERE id = ?;', [mergeId]);
    for (const stack of stacks) {
      await upsertWeaponStackInGroup(simulationId, armyId, Number(keepId), resolveStackMergeSignature(stack), Number(stack.quantity), { capacity: 'skip' });
      await run('DELETE FROM simulation_army_weapon_stacks WHERE id = ?;', [stack.id]);
    }
    await sendGroupExcessToReserve(simulationId, armyId, Number(keepId));
    await run('DELETE FROM simulation_army_groups WHERE simulation_id = ? AND army_id = ? AND id = ?;', [simulationId, armyId, mergeId]);
    await applyArmyGroupNaming(simulationId, armyId);
  });
}

export { ensureNotEngaged, mergeArmyUnits };
