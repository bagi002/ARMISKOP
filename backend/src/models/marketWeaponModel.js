import { WEAPON_CATEGORY_LIMITS } from '../../../shared/weapons/weaponLimits.js';
import { resolveWeaponUnitPoints } from '../../../shared/weapons/weaponPoints.js';

// Granice kategorija su zajednicke sa frontendom (REQ-SW-1483).
const marketWeaponCategoryConstraints = WEAPON_CATEGORY_LIMITS;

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
