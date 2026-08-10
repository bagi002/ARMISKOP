import { listEligibleFamilies } from '../models/marketBotCatalogModel.js';

function normalizeDiversityName(name) {
  return String(name ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
}

function resolveMarketWeaponDiversityKey(weapon) {
  const familyKey = String(weapon?.familyKey ?? '').trim();

  if (familyKey) {
    return `family:${familyKey}`;
  }

  return `manual:${normalizeDiversityName(weapon?.name)}`;
}

function countActiveCategoryFamilies(categoryWeapons = []) {
  return new Set(categoryWeapons.map(resolveMarketWeaponDiversityKey)).size;
}

function resolveCategoryDiversityTarget(category, year) {
  const eligibleFamilyCount = listEligibleFamilies(category, year).length;
  return eligibleFamilyCount > 0 ? Math.ceil(Math.sqrt(eligibleFamilyCount)) : 0;
}

function hasCategoryDiversityDeficit(categoryWeapons, category, year) {
  return countActiveCategoryFamilies(categoryWeapons)
    < resolveCategoryDiversityTarget(category, year);
}

export {
  countActiveCategoryFamilies,
  hasCategoryDiversityDeficit,
  normalizeDiversityName,
  resolveCategoryDiversityTarget,
  resolveMarketWeaponDiversityKey
};
