import { run } from '../../config/database.js';
import { PERSONNEL_LIMITS } from '../../../../shared/weapons/unitFormationPolicy.js';
import { withTransaction } from '../simulationWarWriteHelpers.js';
import { listArmyGroupRows, listArmyWeaponStackRows } from '../simulationArmyStructureShared.js';
import { resolveStackMergeSignature, upsertWeaponStackInGroup } from '../simulationArmyStructureWriteHelpers.js';
import { createChildUnitGroup } from '../simulationArmyStructureGroupConversionHelpers.js';
import { applyArmyGroupNaming } from '../simulationArmyGroupNamingRepository.js';
import { ensureNotEngaged } from './generalUnitMergeRepository.js';

// Razbijanje prevelike jedinice (REQ-SW-396, REQ-SW-517): pola ljudi i pola naoruzanja po kategoriji prelazi u
// novu jedinicu istog tipa pod istim roditeljem, pa formacija ne dobija novi nivo.
function secondHalf(stacks) {
  const keepLeft = new Map();
  stacks.forEach((stack) => keepLeft.set(stack.category, (keepLeft.get(stack.category) ?? 0) + Number(stack.quantity)));
  keepLeft.forEach((total, category) => keepLeft.set(category, Math.floor(total / 2)));
  return stacks.map((stack) => {
    const keep = Math.min(Number(stack.quantity), keepLeft.get(stack.category));
    keepLeft.set(stack.category, keepLeft.get(stack.category) - keep);
    return { stack, quantity: Number(stack.quantity) - keep };
  }).filter((entry) => entry.quantity > 0);
}

async function moveStackPart(simulationId, armyId, toGroupId, { stack, quantity }) {
  const remaining = Number(stack.quantity) - quantity;
  if (remaining > 0) await run('UPDATE simulation_army_weapon_stacks SET quantity = ? WHERE id = ?;', [remaining, stack.id]);
  else await run('DELETE FROM simulation_army_weapon_stacks WHERE id = ?;', [stack.id]);
  await upsertWeaponStackInGroup(simulationId, armyId, toGroupId, resolveStackMergeSignature(stack), quantity, { capacity: 'skip' });
}

async function splitArmyUnit(simulationId, armyId, groupId) {
  const row = (await listArmyGroupRows(simulationId, armyId)).find((entry) => Number(entry.id) === Number(groupId));
  if (!row || row.group_type !== 'unit' || Number(row.is_default) === 1) throw new Error('Razbija se samo jedinica vojske.');
  await ensureNotEngaged([Number(groupId)]);
  const personnel = Number(row.personnel) || 0;
  const kept = Math.floor(personnel / 2);
  if (kept < PERSONNEL_LIMITS.min) throw new Error('Jedinica je premala za razbijanje.');
  const stacks = (await listArmyWeaponStackRows(simulationId, armyId)).filter((stack) => Number(stack.group_id) === Number(groupId));
  await withTransaction(async () => {
    await run('UPDATE simulation_army_groups SET personnel = ? WHERE id = ?;', [kept, groupId]);
    const newId = await createChildUnitGroup(simulationId, armyId, row.parent_group_id, {
      unitType: row.unit_type, personnel: personnel - kept, nameIsAuto: true
    }, row.map_cell);
    await run('UPDATE simulation_army_groups SET auto_refill = ?, elite_level = ? WHERE id = ?;', [row.auto_refill, row.elite_level, newId]);
    for (const part of secondHalf(stacks)) await moveStackPart(simulationId, armyId, newId, part);
    await applyArmyGroupNaming(simulationId, armyId);
  });
}

export { secondHalf, splitArmyUnit };
