import fs from 'node:fs/promises';
import path from 'node:path';
import { all, getDatabasePath, run } from '../config/database.js';
import { repairDuplicateArmyWeaponStacks } from '../config/schemas/armyWeaponStackRepair.js';
import { settleBattle } from '../repositories/simulationBattleSettlementRepository.js';

// Prelaz postojecih simulacija na ljudstvo (REQ-SW-324): sve naoruzanje u Rezervu bez prelaza, ostale grupe
// se brisu, ciljevi nabavke na Rezervu, aktivne bitke se zatvaraju uz zadrzanu teritoriju. Jednokratno, uz backup.
const MIGRATION_ID = 'army-personnel-v1';
const TARGET_TABLES = ['simulation_procurement_negotiations', 'simulation_procurement_contracts', 'simulation_procurement_tenders'];

async function findMarker() {
  await run(`CREATE TABLE IF NOT EXISTS armiskop_data_migrations (
    id TEXT PRIMARY KEY, applied_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, details TEXT NOT NULL
  );`);
  const [marker] = await all('SELECT id FROM armiskop_data_migrations WHERE id = ?;', [MIGRATION_ID]);
  return marker ?? null;
}

async function backupDatabase() {
  const databasePath = getDatabasePath();
  const backupDirectory = path.join(path.dirname(databasePath), 'backups');
  await fs.mkdir(backupDirectory, { recursive: true });
  const backupPath = path.join(backupDirectory, `armiskop-before-${MIGRATION_ID}-${new Date().toISOString().replace(/[:.]/g, '-')}.sqlite`);
  await fs.copyFile(databasePath, backupPath);
  return backupPath;
}

async function closeActiveBattles() {
  const battles = await all("SELECT * FROM simulation_battles WHERE status = 'active' ORDER BY id;");
  for (const battleRow of battles) {
    const [simulationRow] = await all('SELECT turn_number, current_year, current_month FROM simulations WHERE id = ?;', [battleRow.simulation_id]);
    const simulation = {
      turnNumber: Number(simulationRow?.turn_number ?? 0),
      currentYear: Number(simulationRow?.current_year ?? 0),
      currentMonth: Number(simulationRow?.current_month ?? 1)
    };
    await settleBattle(battleRow, { completionReason: 'army_reform', simulation, allowTerritoryOverride: true });
  }
  return battles.length;
}

async function ensureReserveGroup(army) {
  const [reserve] = await all('SELECT id FROM simulation_army_groups WHERE army_id = ? AND is_default = 1 ORDER BY id LIMIT 1;', [army.id]);
  if (reserve) return Number(reserve.id);
  const result = await run(
    "INSERT INTO simulation_army_groups (simulation_id, army_id, parent_group_id, group_type, name, is_default) VALUES (?, ?, NULL, 'unit', 'Rezerva', 1);",
    [army.simulation_id, army.id]
  );
  return Number(result.lastID);
}

async function flattenArmy(army) {
  const reserveId = await ensureReserveGroup(army);
  await run(
    `UPDATE simulation_army_groups SET group_type = 'unit', parent_group_id = NULL, unit_type = NULL, personnel = 0,
       auto_refill = 0, formation_status = NULL, formation_ready_turn = NULL WHERE id = ?;`,
    [reserveId]
  );
  await run(
    'UPDATE simulation_army_weapon_stacks SET group_id = ?, transit_kind = NULL, transit_ready_turn = NULL WHERE army_id = ?;',
    [reserveId, army.id]
  );
  for (const table of TARGET_TABLES) {
    await run(
      `UPDATE ${table} SET group_id = ?, holding_distribution = NULL WHERE army_id = ? AND group_id IS NOT NULL AND group_id <> ?;`,
      [reserveId, army.id, reserveId]
    );
  }
  const removed = await run('DELETE FROM simulation_army_groups WHERE army_id = ? AND id <> ?;', [army.id, reserveId]);
  return Number(removed.changes ?? 0);
}

async function runArmyPersonnelMigration() {
  if (await findMarker()) return null;
  const armies = await all('SELECT id, simulation_id FROM simulation_armies ORDER BY id;');
  const backupPath = armies.length > 0 ? await backupDatabase() : null;

  await run('BEGIN TRANSACTION;');
  try {
    const closedBattles = await closeActiveBattles();
    let removedGroups = 0;
    for (const army of armies) removedGroups += await flattenArmy(army);
    await repairDuplicateArmyWeaponStacks(run, all, { inTransaction: true });
    const details = { armies: armies.length, removedGroups, closedBattles, backupPath };
    await run('INSERT INTO armiskop_data_migrations (id, details) VALUES (?, ?);', [MIGRATION_ID, JSON.stringify(details)]);
    await run('COMMIT;');
    return details;
  } catch (error) {
    await run('ROLLBACK;');
    throw error;
  }
}

export { runArmyPersonnelMigration };
