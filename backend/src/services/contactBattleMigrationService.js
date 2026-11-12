import fs from 'node:fs/promises';
import path from 'node:path';
import { all, getDatabasePath, run } from '../config/database.js';
import { settleBattle } from '../repositories/simulationBattleSettlementRepository.js';

// Prelaz na bitke susreta (REQ-SW-359): postojece aktivne bitke starog modela (wizard, front u km2) se
// zatvaraju uz zadrzanu teritoriju fronta. Jednokratno, uz backup baze ako ima sta da se zatvori.
const MIGRATION_ID = 'contact-battles-v1';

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

async function runContactBattleMigration() {
  if (await findMarker()) return null;
  const battles = await all("SELECT * FROM simulation_battles WHERE status = 'active' AND origin <> 'contact' ORDER BY id;");
  const backupPath = battles.length > 0 ? await backupDatabase() : null;
  await run('BEGIN TRANSACTION;');
  try {
    for (const battleRow of battles) {
      const [row] = await all('SELECT turn_number, current_year, current_month FROM simulations WHERE id = ?;', [battleRow.simulation_id]);
      const simulation = {
        turnNumber: Number(row?.turn_number ?? 0), currentYear: Number(row?.current_year ?? 0), currentMonth: Number(row?.current_month ?? 1)
      };
      await settleBattle(battleRow, { completionReason: 'battle_reform', simulation, allowTerritoryOverride: true });
    }
    const details = { closedBattles: battles.length, backupPath };
    await run('INSERT INTO armiskop_data_migrations (id, details) VALUES (?, ?);', [MIGRATION_ID, JSON.stringify(details)]);
    await run('COMMIT;');
    return details;
  } catch (error) {
    await run('ROLLBACK;');
    throw error;
  }
}

export { runContactBattleMigration };
