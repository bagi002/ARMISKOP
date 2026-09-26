import { resolveWeaponPrice } from '../models/weaponPricingPolicy.js';
import { all, run } from '../config/database.js';
import { selectStaleMarketWeapon } from './simulationMarketBotPerformance.js';

function normalizeMarketBotWeaponRow(row) {
  return {
    id: Number(row.id),
    name: row.name,
    category: row.category,
    attack: Number(row.attack ?? 0),
    defense: Number(row.defense ?? 0),
    health: Number(row.health ?? 0),
    price: Number(row.price ?? 0),
    soldCopies: Number(row.sold_copies ?? 0),
    listingSource: row.listing_source ?? 'manual',
    familyKey: row.bot_family_key ?? null,
    versionIndex: row.bot_version_index === null ? null : Number(row.bot_version_index),
    listedYear: Number(row.listed_year),
    listedMonth: Number(row.listed_month ?? 1),
    isWithdrawn: Boolean(Number(row.is_withdrawn ?? 0))
  };
}

async function withdrawStaleWeapons(simulationId, year, month) {
  const activeWeapons = await listActiveMarketBotWeapons(simulationId);
  const weaponsByCategory = new Map();
  let withdrawnCount = 0;

  for (const weapon of activeWeapons) {
    if (!weaponsByCategory.has(weapon.category)) {
      weaponsByCategory.set(weapon.category, []);
    }

    weaponsByCategory.get(weapon.category).push(weapon);
  }

  for (const categoryWeapons of weaponsByCategory.values()) {
    const staleCandidate = selectStaleMarketWeapon(categoryWeapons, { year, month });

    if (!staleCandidate) {
      continue;
    }

    withdrawnCount += await withdrawMarketBotWeapon(
      simulationId,
      staleCandidate.id,
      year,
      month,
      'ai_bot_stale'
    );
  }

  return withdrawnCount;
}

async function listActiveMarketBotWeapons(simulationId) {
  const rows = await all(
    `
      SELECT
        id, name, category, attack, defense, health, price, sold_copies,
        listing_source, bot_family_key, bot_version_index,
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
        id, name, category, attack, defense, health, price, sold_copies,
        listing_source, bot_family_key, bot_version_index,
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
      resolveWeaponPrice(weapon),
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
