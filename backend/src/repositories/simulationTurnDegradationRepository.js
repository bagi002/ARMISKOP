import { all, run } from '../config/database.js';
import {
  applyCondition,
  resolveArmyStackCondition,
  resolveBaseStats,
  resolveMarketWeaponCondition
} from '../models/weaponAgingPolicy.js';

function hasChanged(row, stats) {
  return Number(row.attack) !== stats.attack
    || Number(row.defense) !== stats.defense
    || Number(row.health) !== stats.health
    || row.base_attack === null
    || row.base_attack === undefined;
}

async function writeAgedStats(table, row, baseStats, stats) {
  await run(
    `
      UPDATE ${table}
      SET attack = ?, defense = ?, health = ?, base_attack = ?, base_defense = ?, base_health = ?
      WHERE id = ?;
    `,
    [stats.attack, stats.defense, stats.health, baseStats.attack, baseStats.defense, baseStats.health, row.id]
  );
}

// Tekuce vrednosti su uvek bazne puta stanje za datum, pa se degradacija ne gomila po potezima.
async function applyArmyStackAging(simulationId, date) {
  const rows = await all(
    `
      SELECT id, attack, defense, health, base_attack, base_defense, base_health,
        purchase_year, purchase_month, refit_months, reserve_wear_months
      FROM simulation_army_weapon_stacks
      WHERE simulation_id = ?;
    `,
    [simulationId]
  );

  for (const row of rows) {
    const baseStats = resolveBaseStats(row);
    const stats = applyCondition(baseStats, resolveArmyStackCondition(row, date));

    if (hasChanged(row, stats)) {
      await writeAgedStats('simulation_army_weapon_stacks', row, baseStats, stats);
    }
  }
}

// Nova market stavka bez baznih parametara za bazu uzima tekuce parametre pri prvom obracunu.
async function applyMarketWeaponAging(simulationId, date) {
  const rows = await all(
    `
      SELECT id, attack, defense, health, base_attack, base_defense, base_health, listed_year, listed_month
      FROM simulation_market_weapons
      WHERE simulation_id = ? AND is_withdrawn = 0;
    `,
    [simulationId]
  );

  for (const row of rows) {
    const baseStats = resolveBaseStats(row);
    const stats = applyCondition(baseStats, resolveMarketWeaponCondition(row, date));

    if (hasChanged(row, stats)) {
      await writeAgedStats('simulation_market_weapons', row, baseStats, stats);
    }
  }
}

async function applyTurnDegradationMutations(simulationId, date) {
  await applyArmyStackAging(simulationId, date);
  await applyMarketWeaponAging(simulationId, date);
}

export { applyTurnDegradationMutations };
