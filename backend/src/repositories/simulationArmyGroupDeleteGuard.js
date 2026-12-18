import { all } from '../config/database.js';

// Provjere prije brisanja grupe/jedinice vojske.
async function ensureGroupCanBeDeleted(simulationId, armyId, groupRow) {
  if (Boolean(Number(groupRow.is_default ?? 0))) {
    throw new Error('Default grupa "Rezerva" ne moze biti obrisana.');
  }

  const [childCountRow] = await all(
    `
      SELECT COUNT(*) AS child_count
      FROM simulation_army_groups
      WHERE simulation_id = ? AND army_id = ? AND parent_group_id = ?;
    `,
    [simulationId, armyId, groupRow.id]
  );

  const childCount = Number(childCountRow?.child_count ?? 0);

  if (groupRow.group_type === 'holding' && childCount > 0) {
    throw new Error('Holding grupa koja ima podgrupe/jedinice ne moze biti obrisana.');
  }

  const [stackCountRow] = await all(
    `
      SELECT COUNT(*) AS stack_count
      FROM simulation_army_weapon_stacks
      WHERE simulation_id = ? AND army_id = ? AND group_id = ?;
    `,
    [simulationId, armyId, groupRow.id]
  );

  const stackCount = Number(stackCountRow?.stack_count ?? 0);

  if (groupRow.group_type === 'unit' && stackCount > 0) {
    throw new Error('Jedinica koja ima naoruzanje ne moze biti obrisana.');
  }

  if (groupRow.group_type === 'holding' && stackCount > 0) {
    throw new Error('Holding grupa koja ima direktno naoruzanje ne moze biti obrisana.');
  }
}

export { ensureGroupCanBeDeleted };
