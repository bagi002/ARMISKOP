import { all } from '../config/database.js';
import { normalizeMarketWeaponRow } from '../models/marketWeaponModel.js';

const MARKET_WEAPON_SELECT = `
  SELECT
    id,
    simulation_id,
    name,
    category,
    attack,
    defense,
    health,
    price,
    sold_copies,
    listing_source,
    bot_family_key,
    bot_version_index,
    listed_at,
    listed_year,
    listed_month,
    is_withdrawn,
    withdrawn_year,
    withdrawn_month,
    withdrawal_reason
  FROM simulation_market_weapons
`;

async function listSimulationMarketWeaponSnapshots(simulationId) {
  const activeRows = await all(
    `
      ${MARKET_WEAPON_SELECT}
      WHERE simulation_id = ? AND is_withdrawn = 0
      ORDER BY listed_year DESC, listed_month DESC, id DESC;
    `,
    [simulationId]
  );
  const withdrawnRows = await all(
    `
      ${MARKET_WEAPON_SELECT}
      WHERE simulation_id = ? AND is_withdrawn = 1
      ORDER BY withdrawn_year DESC, withdrawn_month DESC, id DESC;
    `,
    [simulationId]
  );

  return {
    marketWeapons: activeRows.map(normalizeMarketWeaponRow),
    withdrawnMarketWeapons: withdrawnRows.map(normalizeMarketWeaponRow)
  };
}

export { listSimulationMarketWeaponSnapshots };
