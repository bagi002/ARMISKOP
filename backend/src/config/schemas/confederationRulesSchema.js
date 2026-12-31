import { LEGACY_ARMY_COUNT_MAX, SOLDIERS_PER_LEGACY_ARMY } from '../../../../shared/confederation/memberRulesPolicy.js';
import { ensureMemberWeaponLimitSchema } from './memberWeaponLimitSchema.js';
import { repairBalkanStanceSchedules, repairLockedBalkanStances } from './confederationStanceScheduleRepair.js';

// Pravila konfederacije po republici (REQ-SW-611 / REQ-SW-669): UN, vojska, kontinuum stava.
const MIGRATION_ID = 'confederation-army-limit-soldiers-v1';
const STANCE_MIGRATION_ID = 'confederation-member-stance-continuum-v1';

async function addMissingColumn(run, all, column, definition) {
  const columns = await all('PRAGMA table_info(simulation_confederation_members);');
  if (!columns.some((entry) => entry.name === column)) {
    await run(`ALTER TABLE simulation_confederation_members ADD COLUMN ${column} ${definition};`);
  }
}

async function migrateLegacyArmyCountLimits(run, all) {
  await run(`CREATE TABLE IF NOT EXISTS armiskop_data_migrations (
    id TEXT PRIMARY KEY, applied_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, details TEXT NOT NULL
  );`);
  const [marker] = await all('SELECT id FROM armiskop_data_migrations WHERE id = ?;', [MIGRATION_ID]);
  if (marker) return;

  const result = await run(
    `UPDATE simulation_confederation_members
        SET army_limit = army_limit * ?
      WHERE army_limit IS NOT NULL AND army_limit > 0 AND army_limit <= ?;`,
    [SOLDIERS_PER_LEGACY_ARMY, LEGACY_ARMY_COUNT_MAX]
  );
  await run('INSERT INTO armiskop_data_migrations (id, details) VALUES (?, ?);', [
    MIGRATION_ID,
    JSON.stringify({ convertedRows: result?.changes ?? 0 })
  ]);
}

async function migrateStanceContinuum(run, all) {
  await run(`CREATE TABLE IF NOT EXISTS armiskop_data_migrations (
    id TEXT PRIMARY KEY, applied_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, details TEXT NOT NULL
  );`);
  const [marker] = await all('SELECT id FROM armiskop_data_migrations WHERE id = ?;', [STANCE_MIGRATION_ID]);
  if (marker) return;

  const bias = await run(
    `UPDATE simulation_confederation_members
        SET power_bias = CASE
          WHEN power_focus = 'confederation' THEN 25
          WHEN power_focus = 'republic' THEN -25
          ELSE 0
        END
      WHERE power_bias = 0;`
  );
  const desire = await run(
    `UPDATE simulation_confederation_members
        SET independence_desire = CASE
          WHEN independence_stance = 'loyal' THEN 10
          WHEN independence_stance = 'separatist' THEN 80
          ELSE 40
        END
      WHERE independence_desire = 40
        AND independence_stance IN ('loyal', 'separatist', 'open');`
  );
  // Loyal/separatist rows that already had default 40 need explicit set even if WHERE matched open too —
  // re-apply loyal/separatist specifically.
  await run(
    `UPDATE simulation_confederation_members
        SET independence_desire = 10 WHERE independence_stance = 'loyal';`
  );
  await run(
    `UPDATE simulation_confederation_members
        SET independence_desire = 80 WHERE independence_stance = 'separatist';`
  );

  await run('INSERT INTO armiskop_data_migrations (id, details) VALUES (?, ?);', [
    STANCE_MIGRATION_ID,
    JSON.stringify({ biasRows: bias?.changes ?? 0, desireRows: desire?.changes ?? 0 })
  ]);
}

async function ensureConfederationRulesSchema(run, all) {
  await addMissingColumn(run, all, 'un_allowed', 'INTEGER NOT NULL DEFAULT 1');
  await addMissingColumn(run, all, 'army_allowed', 'INTEGER NOT NULL DEFAULT 1');
  await addMissingColumn(run, all, 'army_limit', 'INTEGER');
  await addMissingColumn(run, all, 'power_focus', "TEXT NOT NULL DEFAULT 'republic'");
  await addMissingColumn(run, all, 'independence_stance', "TEXT NOT NULL DEFAULT 'open'");
  await addMissingColumn(run, all, 'power_bias', 'INTEGER NOT NULL DEFAULT 0');
  await addMissingColumn(run, all, 'independence_desire', 'INTEGER NOT NULL DEFAULT 40');
  // Scenario timeline stava (REQ-SW-670): JSON lista raspona godina, NULL = bez rasporeda.
  await addMissingColumn(run, all, 'stance_schedule', 'TEXT');
  // Trajan stav clanice iz scenarija (REQ-SW-675): ne pomjeraju ga ni interakcije ni raspored.
  await addMissingColumn(run, all, 'stance_locked', 'INTEGER NOT NULL DEFAULT 0');
  // Upravljanje univerzitetima republike (REQ-SW-813): federal | guided | autonomous.
  await addMissingColumn(run, all, 'university_control', "TEXT NOT NULL DEFAULT 'guided'");
  // Autonomija u spoljnim poslovima (REQ-SW-909, #393): none | limited | full; postojece clanice dobijaju limited.
  await addMissingColumn(run, all, 'foreign_autonomy', "TEXT NOT NULL DEFAULT 'limited'");
  // Zbir ustupaka KF clanici (REQ-SW-1517): plus = dato, minus = oduzeto.
  await addMissingColumn(run, all, 'concession_balance', 'REAL NOT NULL DEFAULT 0');
  await migrateLegacyArmyCountLimits(run, all);
  await migrateStanceContinuum(run, all);
  await repairBalkanStanceSchedules(run, all);
  await repairLockedBalkanStances(run, all);
  await ensureMemberWeaponLimitSchema(run, all);
}

export { ensureConfederationRulesSchema };
