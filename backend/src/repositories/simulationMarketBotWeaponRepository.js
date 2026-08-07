import { all, run } from '../config/database.js';

const MARKET_BOT_MAX_AGE_MONTHS = 20 * 12;

function normalizeMarketBotWeaponRow(row) {
  return {
    id: Number(row.id),
    category: row.category,
    listingSource: row.listing_source ?? 'manual',
    familyKey: row.bot_family_key ?? null,
    versionIndex: row.bot_version_index === null ? null : Number(row.bot_version_index),
    listedYear: Number(row.listed_year),
    listedMonth: Number(row.listed_month ?? 1),
    isWithdrawn: Boolean(Number(row.is_withdrawn ?? 0))
  };
}

async function withdrawStaleWeapons(simulationId, year, month) {
  const result = await run(
    `
      UPDATE simulation_market_weapons
      SET
        is_withdrawn = 1,
        withdrawn_year = ?,
        withdrawn_month = ?,
        withdrawal_reason = 'ai_bot_stale'
      WHERE simulation_id = ?
        AND is_withdrawn = 0
        AND (((? - listed_year) * 12) + (? - COALESCE(listed_month, 1))) >= ?;
    `,
    [year, month, simulationId, year, month, MARKET_BOT_MAX_AGE_MONTHS]
  );

  return Number(result.changes ?? 0);
}

async function listActiveMarketBotWeapons(simulationId) {
  const rows = await all(
    `
      SELECT
        id, category, listing_source, bot_family_key, bot_version_index,
        listed_year, listed_month, is_withdrawn
      FROM simulation_market_weapons
      WHERE simulation_id = ? AND is_withdrawn = 0
      ORDER BY listed_year ASC, listed_month ASC, id ASC;
    `,
    [simulationId]
  );

  return rows.map(normalizeMarketBotWeaponRow);
}

async function listMarketBotFamilyHistory(simulationId) {
  const rows = await all(
    `
      SELECT
        id, category, listing_source, bot_family_key, bot_version_index,
        listed_year, listed_month, is_withdrawn
      FROM simulation_market_weapons
      WHERE simulation_id = ?
        AND listing_source = 'ai_bot'
        AND bot_family_key IS NOT NULL
      ORDER BY listed_year ASC, listed_month ASC, id ASC;
    `,
    [simulationId]
  );

  return rows.map(normalizeMarketBotWeaponRow);
}

async function withdrawMarketBotWeapon(simulationId, weaponId, year, month, reason) {
  const result = await run(
    `
      UPDATE simulation_market_weapons
      SET is_withdrawn = 1, withdrawn_year = ?, withdrawn_month = ?, withdrawal_reason = ?
      WHERE simulation_id = ? AND id = ? AND is_withdrawn = 0;
    `,
    [year, month, reason, simulationId, weaponId]
  );

  return Number(result.changes ?? 0);
}

async function insertGeneratedMarketBotWeapon(simulationId, weapon, year, month) {
  const result = await run(
    `
      INSERT INTO simulation_market_weapons (
        simulation_id, name, category, attack, defense, health, price,
        listing_source, bot_family_key, bot_version_index,
        listed_year, listed_month, sold_copies
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0);
    `,
    [
      simulationId,
      weapon.name,
      weapon.category,
      weapon.attack,
      weapon.defense,
      weapon.health,
      weapon.price,
      weapon.listingSource ?? 'ai_bot',
      weapon.familyKey,
      weapon.versionIndex,
      year,
      month
    ]
  );

  return Number(result.lastID);
}

export {
  insertGeneratedMarketBotWeapon,
  listActiveMarketBotWeapons,
  listMarketBotFamilyHistory,
  withdrawMarketBotWeapon,
  withdrawStaleWeapons
};
