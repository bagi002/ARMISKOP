import { resolveWeaponPrice } from './weaponPricingPolicy.js';
import {
  marketWeaponCategoryConstraints
} from './marketWeaponModel.js';
import { marketBotFamiliesByCategory } from './marketBotCatalog/index.js';
import { applyActiveWeaponHealthMultiplier } from './weaponHealthBalancePolicy.js';
import { resolveVariantBaseStats } from './marketBotPowerPolicy.js';

const marketBotCategoryKeys = Object.keys(marketBotFamiliesByCategory);

function resolveFamily(category, familyKey) {
  return marketBotFamiliesByCategory[category]?.find((family) => family.key === familyKey) ?? null;
}

function isFamilyRegionallyAvailable(family, year) {
  const numericYear = Number(year);
  const firstRegionalYear = Number(family?.variants?.[0]?.year);
  const lastRegionalYear = family?.serviceUntil === null || family?.serviceUntil === undefined
    ? Number.POSITIVE_INFINITY
    : Number(family.serviceUntil);

  return Number.isFinite(numericYear)
    && Number.isFinite(firstRegionalYear)
    && firstRegionalYear <= numericYear
    && numericYear <= lastRegionalYear;
}

function listEligibleFamilies(category, year) {
  const families = marketBotFamiliesByCategory[category] ?? [];
  return families.filter((family) => isFamilyRegionallyAvailable(family, year));
}

function resolveInitialVersionIndex(category, familyKey, year) {
  const family = resolveFamily(category, familyKey);

  if (!isFamilyRegionallyAvailable(family, year)) {
    return null;
  }

  let initialVersionIndex = null;

  family.variants.forEach((variant, versionIndex) => {
    if (Number(variant.year) <= Number(year)) {
      initialVersionIndex = versionIndex;
    }
  });

  return initialVersionIndex;
}

function resolveNextVersionIndex(category, familyKey, currentVersionIndex, year) {
  const family = resolveFamily(category, familyKey);
  const nextVersionIndex = Number(currentVersionIndex) + 1;
  const nextVariant = family?.variants[nextVersionIndex];

  if (!isFamilyRegionallyAvailable(family, year) || !nextVariant || Number(nextVariant.year) > year) {
    return null;
  }

  return nextVersionIndex;
}

function createMarketBotWeapon(category, familyKey, versionIndex) {
  const constraints = marketWeaponCategoryConstraints[category];
  const family = resolveFamily(category, familyKey);
  const variant = family?.variants[versionIndex];

  if (!constraints || !family || !variant) {
    throw new Error('AI market bot je dobio nepodrzanu porodicu ili verziju naoruzanja.');
  }

  const { attack, defense, health } = resolveVariantBaseStats(
    constraints,
    family.profile,
    variant.year,
    versionIndex
  );
  const finalHealth = applyActiveWeaponHealthMultiplier(health);

  return {
    name: variant.name,
    category,
    attack,
    defense,
    health: finalHealth,
    price: resolveWeaponPrice({ category, attack, defense, health: finalHealth }),
    soldCopies: 0,
    familyKey,
    versionIndex,
    introducedYear: variant.year
  };
}

function createInitialFamilyRelease(category, familyKey, year) {
  const family = resolveFamily(category, familyKey);

  if (!family) {
    throw new Error('AI market bot nije pronasao trazenu porodicu naoruzanja.');
  }

  const initialVersionIndex = resolveInitialVersionIndex(category, familyKey, year);

  if (initialVersionIndex === null) {
    return null;
  }

  return createMarketBotWeapon(category, familyKey, initialVersionIndex);
}

function createFamilyUpgrade(category, familyKey, currentVersionIndex, year) {
  const nextVersionIndex = resolveNextVersionIndex(category, familyKey, currentVersionIndex, year);

  if (nextVersionIndex === null) {
    return null;
  }

  return createMarketBotWeapon(category, familyKey, nextVersionIndex);
}

export {
  createFamilyUpgrade,
  createInitialFamilyRelease,
  createMarketBotWeapon,
  isFamilyRegionallyAvailable,
  listEligibleFamilies,
  marketBotCategoryKeys,
  resolveFamily,
  resolveInitialVersionIndex,
  resolveNextVersionIndex
};
