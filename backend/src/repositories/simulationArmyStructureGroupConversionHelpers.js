import { all, run } from '../config/database.js';

// Nove jedinice ostaju na celiji izvorne jedinice i nastavljaju njenu borbu (REQ-SW-458).
async function createChildUnitGroup(simulationId, armyId, parentGroupId, unit, mapCell) {
  const insertResult = await run(
    `INSERT INTO simulation_army_groups
       (simulation_id, army_id, parent_group_id, group_type, name, is_default, unit_type, personnel, name_is_auto, map_cell)
     VALUES (?, ?, ?, 'unit', ?, 0, ?, ?, ?, ?);`,
    [simulationId, armyId, parentGroupId, unit.name ?? '', unit.unitType, unit.personnel, unit.nameIsAuto === true || !unit.name ? 1 : 0, mapCell]
  );
  return Number(insertResult.lastID);
}

async function findGroupMapCell(groupIds) {
  if (!groupIds.length) return null;
  const [row] = await all(
    `SELECT map_cell FROM simulation_army_groups WHERE id IN (${groupIds.map(() => '?').join(', ')}) AND map_cell IS NOT NULL
     ORDER BY id LIMIT 1;`,
    groupIds
  );
  return row ? Number(row.map_cell) : null;
}

export { createChildUnitGroup, findGroupMapCell };
