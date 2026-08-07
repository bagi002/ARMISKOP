import {
  marketWeaponCategoryConstraints,
  resolveWeaponPoints
} from './marketWeaponModel.js';
import { marketBotFamiliesByCategory } from './marketBotCatalog/index.js';

const marketBotCategoryKeys = Object.keys(marketBotFamiliesByCategory);

function clamp(value, minimum, maximum) {
  return Math.min(maximum, Math.max(minimum, value));
}

function resolveFamily(category, familyKey) {
  return marketBotFamiliesByCategory[category]?.find((family) => family.key === familyKey) ?? null;
}

function listEligibleFamilies(category, year) {
  const families = marketBotFamiliesByCategory[category] ?? [];
  const eligibleFamilies = families.filter((family) => Number(family.variants[0]?.year) <= year);

  if (eligibleFamilies.length > 0) {
    return eligibleFamilies;
  }

  return [...families]
    .sort((left, right) => Number(left.variants[0]?.year) - Number(right.variants[0]?.year))
    .slice(0, 2);
}

function resolveLatestEligibleVersionIndex(family, year) {
  let latestIndex = 0;

  family.variants.forEach((variant, index) => {
    if (Number(variant.year) <= year) {
      latestIndex = index;
    }
  });

  return latestIndex;
}

function resolveInitialVersionIndex(family, year) {
  const latestEligibleIndex = resolveLatestEligibleVersionIndex(family, year);
  return latestEligibleIndex > 0 ? latestEligibleIndex - 1 : 0;
}

function resolveNextVersionIndex(category, familyKey, currentVersionIndex, year) {
  const family = resolveFamily(category, familyKey);
  const nextVersionIndex = Number(currentVersionIndex) + 1;
  const nextVariant = family?.variants[nextVersionIndex];

  if (!nextVariant || Number(nextVariant.year) > year) {
    return null;
  }

  return nextVersionIndex;
}

function interpolateRange(range, factor) {
  return Math.round(range.min + (range.max - range.min) * clamp(factor, 0.18, 0.97));
}

function createMarketBotWeapon(category, familyKey, versionIndex) {
  const constraints = marketWeaponCategoryConstraints[category];
  const family = resolveFamily(category, familyKey);
  const variant = family?.variants[versionIndex];

  if (!constraints || !family || !variant) {
    throw new Error('AI market bot je dobio nepodrzanu porodicu ili verziju naoruzanja.');
  }

  const versionProgress = family.variants.length > 1 ? versionIndex / (family.variants.length - 1) : 0;
  const baseFactor = 0.35 + versionProgress * 0.55;
  const attack = interpolateRange(constraints.attack, baseFactor + Number(family.profile.attack ?? 0));
  const defense = interpolateRange(constraints.defense, baseFactor + Number(family.profile.defense ?? 0));
  const health = interpolateRange(constraints.health, baseFactor + Number(family.profile.health ?? 0));
  const points = resolveWeaponPoints(attack, defense, health);
  const pricePerPoint = clamp(constraints.pricePerPoint.target + (baseFactor - 0.6) * 8, 87, 103);
  const targetPrice = Math.round(points * pricePerPoint);

  return {
    name: variant.name,
    category,
    attack,
    defense,
    health,
    price: clamp(targetPrice, constraints.price.min, constraints.price.max),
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

  const versionIndex = resolveInitialVersionIndex(family, year);
  return createMarketBotWeapon(category, familyKey, versionIndex);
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
  listEligibleFamilies,
  marketBotCategoryKeys,
  resolveFamily,
  resolveNextVersionIndex
};
