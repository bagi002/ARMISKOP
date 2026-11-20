import { all, run } from '../config/database.js';
import { createChildUnitGroup } from './simulationArmyStructureGroupConversionHelpers.js';
import { listArmyGroupRows } from './simulationArmyStructureShared.js';
import { resolveStackMergeSignature, upsertWeaponStackInGroup } from './simulationArmyStructureWriteHelpers.js';
import { applyArmyGroupNaming } from './simulationArmyGroupNamingRepository.js';

// Jedinica ne smije imati podgrupe (REQ-SW-541). Ako postoje (npr. prekinuta konverzija),
// cvor postaje holding, a direktni ljudi i naoruzanje prelaze u novu jedinicu ispod njega.
async function repairArmyUnitNodesWithChildren(simulationId, armyId) {
  const groupRows = await listArmyGroupRows(simulationId, armyId);
  const childrenByParent = new Map();
  for (const row of groupRows) {
    if (row.parent_group_id === null) continue;
    const parentId = Number(row.parent_group_id);
    if (!childrenByParent.has(parentId)) childrenByParent.set(parentId, []);
    childrenByParent.get(parentId).push(row);
  }

  const broken = groupRows.filter((row) => row.group_type === 'unit' && Number(row.is_default) !== 1
    && (childrenByParent.get(Number(row.id)) ?? []).length > 0);
  if (!broken.length) return 0;

  for (const row of broken) {
    const stacks = await all(
      'SELECT * FROM simulation_army_weapon_stacks WHERE simulation_id = ? AND army_id = ? AND group_id = ?;',
      [simulationId, armyId, row.id]
    );
    const personnel = Number(row.personnel) || 0;
    const unitType = row.unit_type || 'infantry';
    const mapCell = row.map_cell === null || row.map_cell === undefined ? null : Number(row.map_cell);

    await run(
      `UPDATE simulation_army_groups
       SET group_type = 'holding', unit_type = NULL, personnel = 0, auto_refill = 0, map_cell = NULL
       WHERE simulation_id = ? AND army_id = ? AND id = ?;`,
      [simulationId, armyId, row.id]
    );
    await run('DELETE FROM simulation_army_weapon_stacks WHERE simulation_id = ? AND army_id = ? AND group_id = ?;', [
      simulationId, armyId, row.id
    ]);

    if (personnel > 0 || stacks.length > 0) {
      const residualId = await createChildUnitGroup(simulationId, armyId, Number(row.id), {
        unitType, personnel, nameIsAuto: true
      }, mapCell);
      await run('UPDATE simulation_army_groups SET auto_refill = ?, elite_level = ? WHERE id = ?;', [
        Number(row.auto_refill) || 0, Number(row.elite_level) || 1, residualId
      ]);
      for (const stack of stacks) {
        await upsertWeaponStackInGroup(
          simulationId,
          armyId,
          residualId,
          resolveStackMergeSignature(stack),
          Number(stack.quantity),
          { capacity: 'skip' }
        );
      }
    }
  }

  await applyArmyGroupNaming(simulationId, armyId);
  return broken.length;
}

export { repairArmyUnitNodesWithChildren };
