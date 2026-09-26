import fs from 'node:fs/promises';
import path from 'node:path';
import { listTurnDates, reconstructArmyStack, reconstructMarketOriginal } from '../../models/weaponAgingLegacyModel.js';
import {
  applyCondition,
  resolveArmyStackCondition,
  resolveMarketWeaponCondition
} from '../../models/weaponAgingPolicy.js';
import { repairDuplicateArmyWeaponStacks } from './armyWeaponStackRepair.js';

const MIGRATION_ID = 'weapon-aging-v2';
const WITHDRAWN_MIGRATION_ID = 'weapon-aging-v2-withdrawn';

async function findMarker(run, all, id = MIGRATION_ID) {
  await run(`CREATE TABLE IF NOT EXISTS armiskop_data_migrations (
    id TEXT PRIMARY KEY, applied_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, details TEXT NOT NULL
  );`);
  const [marker] = await all('SELECT id FROM armiskop_data_migrations WHERE id = ?;', [id]);
  return marker ?? null;
}

async function backupDatabase(databasePath) {
  const backupDirectory = path.join(path.dirname(databasePath), 'backups');
  await fs.mkdir(backupDirectory, { recursive: true });
  const backupPath = path.join(backupDirectory, `before-${MIGRATION_ID}-${new Date().toISOString().replace(/[:.]/g, '-')}.sqlite`);
  await fs.copyFile(databasePath, backupPath);
  return backupPath;
}

async function updateStats(run, table, id, baseStats, stats, extraSql = '', extraParams = []) {
  await run(
    `UPDATE ${table}
     SET base_attack = ?, base_defense = ?, base_health = ?, attack = ?, defense = ?, health = ?${extraSql}
     WHERE id = ?;`,
    [baseStats.attack, baseStats.defense, baseStats.health, stats.attack, stats.defense, stats.health, ...extraParams, id]
  );
}

// Povucena ponuda zadrzava stanje sa datuma povlacenja.
function resolveMarketStatsAt(row, baseStats, currentDate) {
  const isWithdrawn = Number(row.is_withdrawn) === 1;
  const hasWithdrawalDate = row.withdrawn_year !== null && row.withdrawn_year !== undefined;
  const date = isWithdrawn && hasWithdrawalDate
    ? { year: Number(row.withdrawn_year), month: Number(row.withdrawn_month ?? 1) || 1 }
    : currentDate;
  return applyCondition(baseStats, resolveMarketWeaponCondition(row, date));
}

async function migrateSimulationMarket(run, all, simulationId, turnDates, currentDate) {
  const marketRows = await all('SELECT * FROM simulation_market_weapons WHERE simulation_id = ?;', [simulationId]);
  const marketById = new Map();

  for (const row of marketRows) {
    const baseStats = applyCondition(reconstructMarketOriginal(row, turnDates), 1);
    await updateStats(run, 'simulation_market_weapons', row.id, baseStats, resolveMarketStatsAt(row, baseStats, currentDate));
    marketById.set(Number(row.id), { row, original: baseStats });
  }

  return marketById;
}

async function migrateSimulationStacks(run, all, simulationId, turnDates, currentDate, marketById) {
  const stackRows = await all('SELECT * FROM simulation_army_weapon_stacks WHERE simulation_id = ?;', [simulationId]);

  for (const row of stackRows) {
    const market = marketById.get(Number(row.market_weapon_id)) ?? null;
    const reconstructed = reconstructArmyStack(row, turnDates, market);
    const purchaseDate = reconstructed?.purchaseDate ?? currentDate;
    const baseStats = reconstructed?.baseStats ?? applyCondition(row, 1);
    const aging = { purchase_year: purchaseDate.year, purchase_month: purchaseDate.month, refit_months: 0 };
    const stats = applyCondition(baseStats, resolveArmyStackCondition(aging, currentDate));
    await updateStats(run, 'simulation_army_weapon_stacks', row.id, baseStats, stats,
      ', purchase_year = ?, purchase_month = ?, refit_months = 0', [purchaseDate.year, purchaseDate.month]);
  }
}

// Baze migrirane pre ispravke povucenih ponuda: povucene ponude dobijaju stanje sa datuma povlacenja.
async function migrateWithdrawnMarketStats(run, all) {
  if (await findMarker(run, all, WITHDRAWN_MIGRATION_ID)) {
    return;
  }

  const rows = await all(`SELECT m.*, s.current_year, s.current_month FROM simulation_market_weapons m
    JOIN simulations s ON s.id = m.simulation_id WHERE m.is_withdrawn = 1 AND m.base_attack IS NOT NULL;`);
  await run('BEGIN TRANSACTION;');

  try {
    for (const row of rows) {
      const baseStats = applyCondition({ attack: row.base_attack, defense: row.base_defense, health: row.base_health }, 1);
      const currentDate = { year: Number(row.current_year), month: Number(row.current_month) || 1 };
      await updateStats(run, 'simulation_market_weapons', row.id, baseStats, resolveMarketStatsAt(row, baseStats, currentDate));
    }

    await run('INSERT INTO armiskop_data_migrations (id, details) VALUES (?, ?);',
      [WITHDRAWN_MIGRATION_ID, JSON.stringify({ withdrawnRows: rows.length })]);
    await run('COMMIT;');
  } catch (error) {
    await run('ROLLBACK;');
    throw error;
  }
}

// Jednokratno vraca performanse umanjene starim gomilanjem degradacije i upisuje bazne parametre.
async function migrateWeaponAging(run, all, databasePath) {
  if (await findMarker(run, all)) {
    await migrateWithdrawnMarketStats(run, all);
    return { status: 'already_applied' };
  }

  const [{ weaponCount }] = await all(`SELECT
    (SELECT COUNT(*) FROM simulation_army_weapon_stacks) + (SELECT COUNT(*) FROM simulation_market_weapons) AS weaponCount;`);
  const backupPath = Number(weaponCount) > 0 && databasePath ? await backupDatabase(databasePath) : null;
  const simulations = await all('SELECT id, current_year, current_month, start_year, turn_number FROM simulations;');

  await run('BEGIN TRANSACTION;');

  try {
    for (const simulation of simulations) {
      const turnDates = listTurnDates(simulation);
      const currentDate = { year: Number(simulation.current_year), month: Number(simulation.current_month) || 1 };
      const marketById = await migrateSimulationMarket(run, all, simulation.id, turnDates, currentDate);
      await migrateSimulationStacks(run, all, simulation.id, turnDates, currentDate, marketById);
    }

    await run('INSERT INTO armiskop_data_migrations (id, details) VALUES (?, ?);',
      [MIGRATION_ID, JSON.stringify({ backupPath, weaponCount: Number(weaponCount) })]);
    await run('COMMIT;');
  } catch (error) {
    await run('ROLLBACK;');
    throw error;
  }

  await repairDuplicateArmyWeaponStacks(run, all);
  await migrateWithdrawnMarketStats(run, all);
  return { status: 'applied', backupPath };
}

export { MIGRATION_ID, migrateWeaponAging };
