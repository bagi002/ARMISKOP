import { resolveWeaponUnitPoints } from '../../../shared/weapons/weaponPoints.js';
import { resolveModernizationQuote, resolveWeaponPrice } from './weaponPricingPolicy.js';
import { resolveBaseStats, resolveConditionPercent } from './weaponAgingPolicy.js';
const armyCategoryLabelByValue = {
  small_arms: 'Puške',
  armored_vehicles: 'Oklopna vozila',
  artillery: 'Artiljerija',
  tanks: 'Tenkovi',
  pvo: 'PVO',
  helicopters: 'Helikopteri',
  aircraft: 'Avioni'
};

const armyCategoryCountKeyByValue = {
  small_arms: 'smallArmsCount',
  armored_vehicles: 'armoredVehicleCount',
  artillery: 'artilleryCount',
  tanks: 'tankCount',
  pvo: 'pvoCount',
  helicopters: 'helicopterCount',
  aircraft: 'airplaneCount'
};

const armyCategoryCountKeys = Object.values(armyCategoryCountKeyByValue);

function createEmptyCategoryCounts() {
  return {
    smallArmsCount: 0,
    armoredVehicleCount: 0,
    artilleryCount: 0,
    tankCount: 0,
    pvoCount: 0,
    helicopterCount: 0,
    airplaneCount: 0
  };
}

function normalizeNonNegativeInteger(value) {
  const parsed = Number(value);

  if (!Number.isInteger(parsed) || parsed < 0) {
    return 0;
  }

  return parsed;
}

function normalizePositiveNumber(value) {
  const parsed = Number(value);

  if (!Number.isFinite(parsed) || parsed <= 0) {
    return 0;
  }

  return parsed;
}

function normalizeArmyWeaponStackRow(row) {
  const quantity = normalizeNonNegativeInteger(row.quantity);
  const modernizationLevel = normalizeNonNegativeInteger(row.modernization_level);
  const attack = normalizePositiveNumber(row.attack);
  const defense = normalizePositiveNumber(row.defense);
  const health = normalizePositiveNumber(row.health);
  const baseStats = resolveBaseStats(row);
  const price = resolveWeaponPrice({ category: row.category, attack, defense, health });
  const unitPoints = resolveWeaponUnitPoints({ attack, defense, health });
  const modernizationQuote = resolveModernizationQuote({ category: row.category, ...baseStats });

  return {
    id: row.id,
    simulationId: row.simulation_id,
    armyId: row.army_id,
    groupId: row.group_id,
    marketWeaponId: row.market_weapon_id ?? null,
    name: row.name,
    category: row.category,
    categoryLabel: armyCategoryLabelByValue[row.category] ?? row.category,
    attack,
    defense,
    health,
    price,
    baseAttack: baseStats.attack,
    baseDefense: baseStats.defense,
    baseHealth: baseStats.health,
    conditionPercent: resolveConditionPercent({ attack }, baseStats),
    modernizationUnitCost: modernizationLevel < 3 ? modernizationQuote.unitCost : 0,
    quantity,
    purchaseYear: row.purchase_year === null || row.purchase_year === undefined ? null : Number(row.purchase_year),
    purchaseMonth: row.purchase_month === null || row.purchase_month === undefined ? null : Number(row.purchase_month),
    refitMonths: normalizeNonNegativeInteger(row.refit_months),
    reserveWearMonths: Math.max(0, Number(row.reserve_wear_months ?? 0) || 0),
    transitKind: row.transit_kind ?? null,
    transitReadyTurn: row.transit_kind ? Number(row.transit_ready_turn) : null,
    modernizationLevel,
    unitPoints,
    totalPoints: unitPoints * quantity,
    createdAt: row.created_at
  };
}

export {
  armyCategoryCountKeyByValue,
  armyCategoryCountKeys,
  armyCategoryLabelByValue,
  createEmptyCategoryCounts,
  normalizeArmyWeaponStackRow
};
