import {
  createInitialFamilyRelease,
  marketBotCategoryKeys
} from '../models/marketBotCatalogModel.js';
import { resolveWeaponPointsValue } from './simulationMarketBotPerformance.js';

function isCatalogBotWeapon(weapon) {
  return weapon.listingSource === 'ai_bot' && Boolean(weapon.familyKey);
}

function groupCatalogWeaponsByFamily(categoryWeapons) {
  const families = new Map();

  for (const weapon of categoryWeapons.filter(isCatalogBotWeapon)) {
    if (!families.has(weapon.familyKey)) {
      families.set(weapon.familyKey, []);
    }

    families.get(weapon.familyKey).push(weapon);
  }

  return families;
}

function selectStrongestWeapon(weapons) {
  return [...weapons].sort(
    (left, right) => resolveWeaponPointsValue(right) - resolveWeaponPointsValue(left)
      || Number(right.id) - Number(left.id)
  )[0] ?? null;
}

// REQ-SW-095: dostupne porodice se ponovo izdaju po REQ-SW-094, istorijski
// nedostupne se povlace bez zamene, ali kategorija se nikad ne prazni.
function planCategoryRefresh(category, categoryWeapons, year) {
  const preservedCount = categoryWeapons.filter((weapon) => !isCatalogBotWeapon(weapon)).length;
  const replacements = [];
  const retiredWeapons = [];

  for (const [familyKey, familyWeapons] of groupCatalogWeaponsByFamily(categoryWeapons)) {
    const release = createInitialFamilyRelease(category, familyKey, year);

    if (release) {
      replacements.push({ release, withdrawnIds: familyWeapons.map((weapon) => weapon.id) });
    } else {
      retiredWeapons.push(...familyWeapons);
    }
  }

  const keptWeapon = preservedCount + replacements.length === 0
    ? selectStrongestWeapon(retiredWeapons)
    : null;

  return {
    replacements,
    retiredIds: retiredWeapons
      .filter((weapon) => weapon !== keptWeapon)
      .map((weapon) => weapon.id)
  };
}

function planMarketBotRefresh(groupedWeapons, year) {
  return marketBotCategoryKeys.map((category) => ({
    category,
    ...planCategoryRefresh(category, groupedWeapons.get(category) ?? [], year)
  }));
}

export { isCatalogBotWeapon, planCategoryRefresh, planMarketBotRefresh };
