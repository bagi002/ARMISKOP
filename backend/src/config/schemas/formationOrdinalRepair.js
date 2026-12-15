import { planArmyGroupNames } from '../../../../shared/weapons/unitNamingPolicy.js';
import { toNamingNode } from '../../models/armyGroupNamingModel.js';

// Issue #254 (REQ-SW-815): redni brojevi brace se racunaju po nivou, pa formacije sa automatskim nazivom
// postojecih partija jednom dobijaju najmanje slobodne brojeve (npr. "7. divizija" postaje "1. divizija").
const MIGRATION_ID = 'formation-ordinals-per-level-254';
// Issue #258 (REQ-SW-816): brojevi su jedinstveni po vidu, pa se jednom zbijaju svi automatski nazivi,
// i bataljoni u formacijama (npr. "1111. bataljon PVO" postaje "111. bataljon PVO").
const ALL_AUTO_MIGRATION_ID = 'group-ordinals-per-branch-258';

async function renumberArmy(run, all, armyId, includeUnits = false) {
  const rows = await all(
    `SELECT id, parent_group_id, group_type, name, is_default, unit_type, personnel, name_is_auto, name_ordinal, branch_kind
       FROM simulation_army_groups WHERE army_id = ? ORDER BY id ASC;`,
    [armyId]
  );
  const autoFormations = new Set(rows
    .filter((row) => (includeUnits || row.group_type === 'holding') && Number(row.name_is_auto) === 1 && !row.branch_kind)
    .map((row) => Number(row.id)));
  // Zbijanje cuva postojeci redoslijed: uredni brojevi (1, 2, 3...) ostaju isti.
  const plan = planArmyGroupNames(rows.map(toNamingNode), { compactNode: (node) => autoFormations.has(Number(node.id)) });
  let changed = 0;
  for (const row of rows) {
    const entry = plan.get(String(row.id));
    if (!entry) continue;
    const name = Number(row.name_is_auto) === 1 ? entry.templateName : row.name;
    if (Number(row.name_ordinal) === entry.ordinal && name === row.name) continue;
    await run('UPDATE simulation_army_groups SET name = ?, name_ordinal = ? WHERE id = ?;', [name, entry.ordinal, row.id]);
    changed += 1;
  }
  return changed;
}

async function runRenumbering(run, all, migrationId, includeUnits) {
  const [marker] = await all('SELECT id FROM armiskop_data_migrations WHERE id = ?;', [migrationId]);
  if (marker) return;
  const armies = await all(
    `SELECT DISTINCT army_id FROM simulation_army_groups
      WHERE (? = 1 OR group_type = 'holding') AND name_is_auto = 1 AND branch_kind IS NULL;`,
    [includeUnits ? 1 : 0]
  );
  let changed = 0;
  for (const { army_id: armyId } of armies) changed += await renumberArmy(run, all, armyId, includeUnits);
  await run('INSERT INTO armiskop_data_migrations (id, details) VALUES (?, ?);', [
    migrationId, JSON.stringify({ armies: armies.length, renamedRows: changed })
  ]);
}

async function repairFormationOrdinals(run, all) {
  await run(`CREATE TABLE IF NOT EXISTS armiskop_data_migrations (
    id TEXT PRIMARY KEY, applied_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, details TEXT NOT NULL
  );`);
  await runRenumbering(run, all, MIGRATION_ID, false);
  await runRenumbering(run, all, ALL_AUTO_MIGRATION_ID, true);
}

export { repairFormationOrdinals };
