import { createInitialFamilyRelease, listEligibleFamilies } from '../models/marketBotCatalogModel.js';
import { countActiveCategoryFamilies, resolveCategoryDiversityTarget } from './simulationMarketBotDiversityPolicy.js';

function offerBands(category, year) {
  const releases = listEligibleFamilies(category, year)
    .map((family) => createInitialFamilyRelease(category, family.key, year));
  const low = Math.min(...releases.map((weapon) => weapon.price));
  const high = Math.max(...releases.map((weapon) => weapon.price));
  const tier = (weapon) => high === low ? 0
    : Math.max(0, Math.min(2, Math.floor(3 * (weapon.price - low) / (high - low))));
  return { tier, available: new Set(releases.map(tier)) };
}

function hasOfferDeficit(weapons, category, year) {
  const { tier, available } = offerBands(category, year);
  const covered = new Set(weapons.map(tier));
  return countActiveCategoryFamilies(weapons) < resolveCategoryDiversityTarget(category, year)
    || [...available].some((band) => !covered.has(band));
}

function selectBalancedFamily(category, year, weapons, families) {
  const { tier } = offerBands(category, year);
  const counts = [0, 0, 0];
  weapons.forEach((weapon) => { counts[tier(weapon)] += 1; });
  return families.map((family) => ({ family, release: createInitialFamilyRelease(category, family.key, year) }))
    .sort((a, b) => counts[tier(a.release)] - counts[tier(b.release)]
      || tier(a.release) - tier(b.release)
      || b.release.introducedYear - a.release.introducedYear
      || a.family.key.localeCompare(b.family.key))[0]?.family ?? null;
}

function preservesOfferCoverage(weapons, candidate, year, replacement = null) {
  const category = candidate.category;
  if (!category) return true;
  const after = weapons.filter((weapon) => weapon !== candidate);
  if (replacement) after.push(replacement);
  const target = Math.min(countActiveCategoryFamilies(weapons), resolveCategoryDiversityTarget(category, year));
  if (countActiveCategoryFamilies(after) < target) return false;
  const { tier, available } = offerBands(category, year);
  const beforeBands = new Set(weapons.map(tier));
  const afterBands = new Set(after.map(tier));
  return [...available].every((band) => !beforeBands.has(band) || afterBands.has(band));
}

export { hasOfferDeficit, offerBands, preservesOfferCoverage, selectBalancedFamily };
