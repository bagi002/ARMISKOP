const armyCategoryLabelByValue = {
  armored_vehicles: 'Oklopna vozila',
  artillery: 'Artiljerija',
  tanks: 'Tenkovi',
  pvo: 'PVO',
  helicopters: 'Helikopteri',
  aircraft: 'Avioni'
};

const armyCategoryCountKeyByValue = {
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

function normalizeArmyWeaponUnitPoints({ attack, defense, health, modernizationLevel }) {
  const basePoints = (attack + defense + health) / 3;
  const multiplier = 1 + modernizationLevel * 0.2;
  return basePoints * multiplier;
}

function normalizeArmyWeaponStackRow(row) {
  const quantity = normalizeNonNegativeInteger(row.quantity);
  const modernizationLevel = normalizeNonNegativeInteger(row.modernization_level);
  const attack = normalizePositiveNumber(row.attack);
  const defense = normalizePositiveNumber(row.defense);
  const health = normalizePositiveNumber(row.health);
  const price = normalizePositiveNumber(row.price);
  const unitPoints = normalizeArmyWeaponUnitPoints({ attack, defense, health, modernizationLevel });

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
    quantity,
    purchaseYear: row.purchase_year === null || row.purchase_year === undefined ? null : Number(row.purchase_year),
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
