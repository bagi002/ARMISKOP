import { marketBotCategoryKeys, createInitialFamilyRelease } from '../../src/models/marketBotCatalogModel.js';
import { planMarketBotRefresh } from '../../src/repositories/simulationMarketBotRefreshPlanner.js';
import { buildLatestFamilyHistory, groupActiveWeaponsByCategory, selectNewFamily } from '../../src/repositories/simulationMarketBotReleasePlanner.js';
import { hasOfferDeficit } from '../../src/repositories/simulationMarketBotOfferPolicy.js';

function normalize(row) {
  return { ...row, familyKey: row.bot_family_key, versionIndex: row.bot_version_index,
    listingSource: row.listing_source, listedYear: row.listed_year, listedMonth: row.listed_month };
}

async function buildRebalancePlan(db) {
  const simulations = await db.all(`SELECT s.* FROM simulations s
    JOIN simulation_market_bot_settings b ON b.simulation_id=s.id WHERE b.is_enabled=1 ORDER BY s.id`);
  const plans = [];
  for (const simulation of simulations) {
    const year = simulation.current_year ?? simulation.start_year;
    const month = simulation.current_month ?? 1;
    const rows = await db.all('SELECT * FROM simulation_market_weapons WHERE simulation_id=? ORDER BY listed_year, listed_month, id', [simulation.id]);
    const active = rows.filter((row) => !row.is_withdrawn).map(normalize);
    const groupedWeapons = groupActiveWeaponsByCategory(active);
    const refreshed = planMarketBotRefresh(groupedWeapons, year);
    const withdrawals = refreshed.flatMap((part) => [
      ...part.retiredIds.map((id) => ({ id, reason: 'ai_bot_stale' })),
      ...part.replacements.flatMap((item) => item.withdrawnIds.map((id) => ({ id, reason: 'ai_bot_rebalance' })))
    ]);
    const releases = refreshed.flatMap((part) => part.replacements.map((item) => item.release));
    const removed = new Set(withdrawals.map((item) => item.id));
    const context = { year, month,
      groupedWeapons: groupActiveWeaponsByCategory([...active.filter((row) => !removed.has(row.id)), ...releases]),
      latestHistory: buildLatestFamilyHistory(rows.filter((row) => row.listing_source === 'ai_bot').map(normalize)) };
    for (const category of marketBotCategoryKeys) {
      const weapons = context.groupedWeapons.get(category);
      while (hasOfferDeficit(weapons, category, year)) {
        const family = selectNewFamily(context, category);
        if (!family) break;
        const release = createInitialFamilyRelease(category, family.key, year);
        weapons.push(release);
        releases.push(release);
      }
    }
    plans.push({ simulationId: simulation.id, name: simulation.name, year, month, withdrawals, releases });
  }
  return plans;
}
export { buildRebalancePlan };
