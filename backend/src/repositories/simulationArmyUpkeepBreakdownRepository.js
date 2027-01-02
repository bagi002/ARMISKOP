import { resolveStackUpkeep, summarizeArmyUpkeep } from '../../../shared/weapons/armyReadinessPolicy.js';
import { armyCategoryLabelByValue } from '../models/armyWeaponStackModel.js';
import { resolveWeaponPrice } from '../models/weaponPricingPolicy.js';
import { listStackRowsWithReadiness } from './simulationArmyReadinessTurnRepository.js';
import { loadTechnologyEffects } from './science/technologyRepository.js';
import { bonusFactor } from '../../../shared/government/index.js';
import { loadStateGovernmentBonuses } from './simulationGovernmentBonusRepository.js';

function addTo(map, key, seed, quantity, upkeep) {
  const entry = map.get(key) ?? { ...seed, quantity: 0, upkeep: 0 };
  entry.quantity += quantity;
  entry.upkeep += upkeep;
  map.set(key, entry);
  return entry;
}

function scaleSummary(summary, factor) {
  const scaled = { perTurn: summary.perTurn * factor };
  for (const [key, bucket] of Object.entries(summary)) {
    if (key !== 'perTurn') scaled[key] = { ...bucket, upkeep: bucket.upkeep * factor };
  }
  return scaled;
}

function sortByUpkeep(map) {
  return [...map.values()].sort((left, right) => right.upkeep - left.upkeep);
}

// Odrzavanje naoruzanja drzave po tipu naoruzanja, kategoriji, vojsci i spremnosti (REQ-SW-269),
// na trenutnom stanju vojski i tekucim cenama, isto kao obracun poteza (REQ-SW-266).
async function buildStateArmyUpkeepBreakdown(simulationId, stateId) {
  const rows = await listStackRowsWithReadiness(simulationId, stateId);
  const byWeapon = new Map();
  const byCategory = new Map();
  const byArmy = new Map();
  // Faktor države: logističar u vladi i vojna tehnika, isto kao obračun.
  const governmentFactor = bonusFactor(await loadStateGovernmentBonuses(stateId), 'armyUpkeep')
    * (await loadTechnologyEffects(simulationId))(stateId).armyCostFactor;
  const priced = rows.map((row) => {
    const price = resolveWeaponPrice({ category: row.category, attack: row.attack, defense: row.defense, health: row.health });
    const quantity = Number(row.quantity);
    const upkeep = resolveStackUpkeep({ price, quantity }, row.readiness) * governmentFactor;
    const categoryLabel = armyCategoryLabelByValue[row.category] ?? row.category;
    const weapon = addTo(
      byWeapon,
      `${row.category}|${row.name}`,
      { name: row.name, category: row.category, categoryLabel, value: 0, readiness: {} },
      quantity,
      upkeep
    );
    weapon.value += price * quantity;
    weapon.readiness[row.readiness] = (weapon.readiness[row.readiness] ?? 0) + quantity;
    addTo(byCategory, row.category, { category: row.category, categoryLabel }, quantity, upkeep);
    addTo(byArmy, Number(row.payer_army_id), { armyId: Number(row.payer_army_id), name: row.payer_army_name }, quantity, upkeep);
    return { price, quantity, readiness: row.readiness };
  });
  const weapons = sortByUpkeep(byWeapon).map((weapon) => ({
    ...weapon,
    unitPrice: weapon.quantity > 0 ? weapon.value / weapon.quantity : 0,
    upkeepPerUnit: weapon.quantity > 0 ? weapon.upkeep / weapon.quantity : 0
  }));
  return {
    summary: scaleSummary(summarizeArmyUpkeep(priced), governmentFactor),
    governmentFactor,
    weapons,
    categories: sortByUpkeep(byCategory),
    armies: sortByUpkeep(byArmy)
  };
}

export { buildStateArmyUpkeepBreakdown };
