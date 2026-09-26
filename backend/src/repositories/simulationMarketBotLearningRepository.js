import { resolveWeaponPrice } from '../models/weaponPricingPolicy.js';
import { all, run } from '../config/database.js';

function normalizeLearnedWeaponName(name) {
  return String(name ?? '')
    .trim()
    .toLocaleLowerCase('sr-Latn')
    .replaceAll('đ', 'dj')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function normalizeLearnedWeaponRow(row) {
  return {
    id: Number(row.id),
    simulationId: Number(row.simulation_id),
    sourceMarketWeaponId: row.source_market_weapon_id === null ? null : Number(row.source_market_weapon_id),
    name: row.name,
    category: row.category,
    attack: Number(row.attack),
    defense: Number(row.defense),
    health: Number(row.health),
    price: Number(row.price),
    learnedYear: Number(row.learned_year),
    learnedMonth: Number(row.learned_month),
    useCount: Number(row.use_count ?? 0),
    lastUsedYear: row.last_used_year === null ? null : Number(row.last_used_year),
    lastUsedMonth: row.last_used_month === null ? null : Number(row.last_used_month)
  };
}

async function rememberManualMarketWeapon(simulationId, marketWeaponId, payload, year, month) {
  const nameKey = normalizeLearnedWeaponName(payload.name);

  if (!nameKey) {
    throw new Error('Naziv naoruzanja nije moguce sacuvati kao znanje market bota.');
  }

  await run(
    `
      INSERT INTO simulation_market_bot_learned_weapons (
        simulation_id, source_market_weapon_id, name_key, name, category,
        attack, defense, health, price, learned_year, learned_month
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(simulation_id, name_key) DO UPDATE SET
        source_market_weapon_id = excluded.source_market_weapon_id,
        name = excluded.name,
        category = excluded.category,
        attack = excluded.attack,
        defense = excluded.defense,
        health = excluded.health,
        price = excluded.price,
        learned_year = excluded.learned_year,
        learned_month = excluded.learned_month,
        updated_at = CURRENT_TIMESTAMP;
    `,
    [
      simulationId,
      marketWeaponId,
      nameKey,
      payload.name,
      payload.category,
      payload.attack,
      payload.defense,
      payload.health,
      resolveWeaponPrice(payload),
      year,
      month
    ]
  );
}

async function listLearnedMarketWeapons(simulationId) {
  const rows = await all(
    `
      SELECT
        id, simulation_id, source_market_weapon_id, name, category,
        attack, defense, health, price, learned_year, learned_month,
        use_count, last_used_year, last_used_month
      FROM simulation_market_bot_learned_weapons
      WHERE simulation_id = ?
      ORDER BY use_count ASC, learned_year ASC, learned_month ASC, id ASC;
    `,
    [simulationId]
  );

  return rows.map(normalizeLearnedWeaponRow);
}

async function markLearnedMarketWeaponUsed(templateId, year, month) {
  await run(
    `
      UPDATE simulation_market_bot_learned_weapons
      SET
        use_count = use_count + 1,
        last_used_year = ?,
        last_used_month = ?,
        updated_at = CURRENT_TIMESTAMP
      WHERE id = ?;
    `,
    [year, month, templateId]
  );
}

export {
  listLearnedMarketWeapons,
  markLearnedMarketWeaponUsed,
  normalizeLearnedWeaponName,
  rememberManualMarketWeapon
};
