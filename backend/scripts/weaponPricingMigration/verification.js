import { createHash } from 'node:crypto';
import { buildArmyGroupTree } from '../../src/models/armyStructureModel.js';
import { PRICED_WEAPON_TABLES } from '../../src/config/schemas/weaponPricingSchema.js';
import { resolveWeaponPrice } from '../../src/models/weaponPricingPolicy.js';

const METRICS = {
  points: 'points', armored_vehicle_count: 'armoredVehicleCount', artillery_count: 'artilleryCount',
  tank_count: 'tankCount', pvo_count: 'pvoCount', helicopter_count: 'helicopterCount', airplane_count: 'airplaneCount'
};

async function protectedDataDigest(database) {
  const tables = await database.all("SELECT name FROM sqlite_master WHERE type='table' AND name LIKE 'simulation%' ORDER BY name;");
  const hash = createHash('sha256');
  for (const { name } of tables) {
    const rows = await database.all(`SELECT * FROM "${name}" ORDER BY rowid;`);
    hash.update(name);
    for (const row of rows) {
      if (PRICED_WEAPON_TABLES.includes(name)) delete row.price;
      if (['simulation_armies', 'simulation_army_groups'].includes(name)) {
        for (const key of Object.keys(METRICS)) delete row[key];
      }
      hash.update(JSON.stringify(row));
    }
  }
  return hash.digest('hex');
}

async function refreshCachedMetrics(database) {
  for (const army of await database.all('SELECT id FROM simulation_armies ORDER BY id;')) {
    const groups = await database.all('SELECT * FROM simulation_army_groups WHERE army_id = ?;', [army.id]);
    const stacks = await database.all('SELECT * FROM simulation_army_weapon_stacks WHERE army_id = ?;', [army.id]);
    const tree = buildArmyGroupTree(groups, stacks);
    const totals = Object.fromEntries(Object.values(METRICS).map((key) => [key, 0]));
    for (const group of tree.groups) {
      await database.run(`UPDATE simulation_army_groups SET ${Object.keys(METRICS).map((key) => `${key} = ?`).join(', ')} WHERE id = ?;`,
        [...Object.values(METRICS).map((key) => group[key]), group.id]);
      if (group.parentGroupId === null) {
        for (const key of Object.values(METRICS)) totals[key] += group[key];
      }
    }
    await database.run(`UPDATE simulation_armies SET ${Object.keys(METRICS).map((key) => `${key} = ?`).join(', ')} WHERE id = ?;`,
      [...Object.values(METRICS).map((key) => totals[key]), army.id]);
  }
}

async function inspectPrices(database) {
  const report = {};
  for (const table of PRICED_WEAPON_TABLES) {
    const rows = await database.all(`SELECT category, attack, defense, health, price FROM ${table};`);
    report[table] = { rows: rows.length, mismatches: 0, beforeTotal: 0, derivedTotal: 0 };
    for (const row of rows) {
      const derived = resolveWeaponPrice(row);
      if (!(derived > 0)) throw new Error(`Neispravna izvedena cena u ${table}.`);
      const entry = report[table];
      entry.beforeTotal += row.price;
      entry.derivedTotal += derived;
      if (Math.abs(row.price - derived) > Math.max(1, derived) * 1e-12) entry.mismatches++;
    }
  }
  return report;
}

async function verifyPricingMigration(database, protectedDigest) {
  const prices = await inspectPrices(database);
  if (Object.values(prices).some((entry) => entry.mismatches)) throw new Error('Rekalkulacija cena nije potpuna.');
  if (await protectedDataDigest(database) !== protectedDigest) throw new Error('Migracija je promenila zasticene podatke.');
  if ((await database.all('PRAGMA foreign_key_check;')).length) throw new Error('Narusen referencijalni integritet.');
  const integrity = await database.all('PRAGMA integrity_check;');
  if (integrity.length !== 1 || integrity[0].integrity_check !== 'ok') throw new Error('SQLite integritet nije ispravan.');
  return prices;
}

export { inspectPrices, protectedDataDigest, refreshCachedMetrics, verifyPricingMigration };
