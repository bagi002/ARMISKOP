import { resolveWeaponUnitPoints } from '../../../shared/weapons/weaponPoints.js';

// Puske (REQ-SW-321) imaju statistike ispod 2, pa se zaokruzuju na dvije decimale.
const marketWeaponCategoryConstraints = {
  small_arms: {
    label: 'Puške',
    statDecimals: 2,
    attack: { min: 0.3, max: 1.5 },
    defense: { min: 0.2, max: 1.0 },
    health: { min: 0.5, max: 2.0 }
  },
  armored_vehicles: {
    label: 'Oklopna vozila',
    attack: { min: 10, max: 40 },
    defense: { min: 12, max: 50 },
    health: { min: 16, max: 62 }
  },
  artillery: {
    label: 'Artiljerija',
    attack: { min: 25, max: 95 },
    defense: { min: 7, max: 30 },
    health: { min: 25, max: 80 }
  },
  tanks: {
    label: 'Tenkovi',
    attack: { min: 35, max: 110 },
    defense: { min: 45, max: 120 },
    health: { min: 62, max: 180 }
  },
  pvo: {
    label: 'PVO',
    attack: { min: 20, max: 85 },
    defense: { min: 35, max: 115 },
    health: { min: 34, max: 84 }
  },
  helicopters: {
    label: 'Helikopteri',
    attack: { min: 40, max: 125 },
    defense: { min: 20, max: 72 },
    health: { min: 50, max: 150 }
  },
  aircraft: {
    label: 'Avioni',
    attack: { min: 65, max: 210 },
    defense: { min: 30, max: 98 },
    health: { min: 126, max: 261 }
  }
};

function resolveCategoryConstraints(category) {
  return marketWeaponCategoryConstraints[category] ?? null;
}

function resolveWeaponPoints(attack, defense, health) {
  return resolveWeaponUnitPoints({ attack, defense, health });
}

function resolvePricePerPoint(price, points) {
  const normalizedPrice = Number(price);
  const normalizedPoints = Number(points);

  if (!Number.isFinite(normalizedPrice) || !Number.isFinite(normalizedPoints) || normalizedPoints <= 0) {
    return Number.NaN;
  }

  return normalizedPrice / normalizedPoints;
}

function normalizeMarketWeaponRow(row) {
  const constraints = resolveCategoryConstraints(row.category);

  return {
    id: row.id,
    simulationId: row.simulation_id,
    name: row.name,
    category: row.category,
    categoryLabel: constraints?.label ?? row.category,
    attack: Number(row.attack),
    defense: Number(row.defense),
    health: Number(row.health),
    price: Number(row.price),
    soldCopies: Number(row.sold_copies ?? 0),
    listingSource: row.listing_source ?? 'manual',
    botFamilyKey: row.bot_family_key ?? null,
    botVersionIndex: row.bot_version_index === null || row.bot_version_index === undefined
      ? null
      : Number(row.bot_version_index),
    listedYear: row.listed_year === null || row.listed_year === undefined ? null : Number(row.listed_year),
    listedMonth: row.listed_month === null || row.listed_month === undefined ? null : Number(row.listed_month),
    isWithdrawn: Boolean(Number(row.is_withdrawn ?? 0)),
    withdrawnYear: row.withdrawn_year === null || row.withdrawn_year === undefined ? null : Number(row.withdrawn_year),
    withdrawnMonth: row.withdrawn_month === null || row.withdrawn_month === undefined ? null : Number(row.withdrawn_month),
    withdrawalReason: row.withdrawal_reason ?? null,
    listedAt: row.listed_at
  };
}

export { marketWeaponCategoryConstraints, normalizeMarketWeaponRow, resolveCategoryConstraints, resolvePricePerPoint, resolveWeaponPoints };
