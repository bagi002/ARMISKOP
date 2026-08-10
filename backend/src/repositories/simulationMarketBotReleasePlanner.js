import {
  createFamilyUpgrade,
  createInitialFamilyRelease,
  listEligibleFamilies,
  marketBotCategoryKeys
} from '../models/marketBotCatalogModel.js';
import { createLearnedWeaponSuccessor } from '../models/marketBotLearningModel.js';
import {
  isFamilyUpgradeDue,
  isRegularReleaseDue,
  monthsBetween
} from './simulationMarketBotSchedule.js';
import { MARKET_BOT_UPGRADE_INTERVAL_MONTHS } from './simulationMarketBotPolicy.js';

function groupActiveWeaponsByCategory(activeWeapons) {
  const grouped = new Map(marketBotCategoryKeys.map((category) => [category, []]));

  for (const weapon of activeWeapons) {
    grouped.get(weapon.category)?.push(weapon);
  }

  return grouped;
}

function buildLatestFamilyHistory(history) {
  const latestByFamily = new Map();

  for (const weapon of history) {
    latestByFamily.set(`${weapon.category}:${weapon.familyKey}`, weapon);
  }

  return latestByFamily;
}

function removeActiveWeapon(groupedWeapons, weaponId) {
  for (const weapons of groupedWeapons.values()) {
    const index = weapons.findIndex((weapon) => weapon.id === weaponId);

    if (index >= 0) {
      weapons.splice(index, 1);
      return;
    }
  }
}

function findDueLearnedRelease(context) {
  const candidates = context.learnedTemplates.flatMap((template) => {
    const learnedDate = template.learnedYear * 12 + template.learnedMonth;
    const lastUsedDate = template.lastUsedYear === null
      ? Number.NEGATIVE_INFINITY
      : template.lastUsedYear * 12 + template.lastUsedMonth;
    const useLastUsedDate = lastUsedDate > learnedDate;
    const referenceYear = useLastUsedDate ? template.lastUsedYear : template.learnedYear;
    const referenceMonth = useLastUsedDate ? template.lastUsedMonth : template.learnedMonth;
    const ageMonths = monthsBetween(referenceYear, referenceMonth, context.year, context.month);
    const release = ageMonths >= MARKET_BOT_UPGRADE_INTERVAL_MONTHS
      ? createLearnedWeaponSuccessor(template)
      : null;

    return release ? [{ template, release, referenceYear, referenceMonth }] : [];
  });

  return candidates.sort((left, right) => {
    return left.referenceYear - right.referenceYear
      || left.referenceMonth - right.referenceMonth
      || left.template.useCount - right.template.useCount
      || left.template.id - right.template.id;
  })[0] ?? null;
}

function resolveCurrentRegionalVersionYear(family, year) {
  return Math.max(
    ...family.variants
      .filter((variant) => Number(variant.year) <= Number(year))
      .map((variant) => Number(variant.year))
  );
}

function rankRegionalFamilies(families, currentYear) {
  return [...families].sort((left, right) => {
    return resolveCurrentRegionalVersionYear(right, currentYear)
      - resolveCurrentRegionalVersionYear(left, currentYear)
      || right.operators.length - left.operators.length
      || left.key.localeCompare(right.key);
  });
}

function selectNewFamily(context, category) {
  const activeFamilyKeys = new Set(
    context.groupedWeapons.get(category).map((weapon) => weapon.familyKey).filter(Boolean)
  );
  const unusedFamilies = listEligibleFamilies(category, context.year).filter((family) => {
    return !activeFamilyKeys.has(family.key) && !context.latestHistory.has(`${category}:${family.key}`);
  });

  if (unusedFamilies.length === 0) {
    return null;
  }

  return rankRegionalFamilies(unusedFamilies, context.year)[0];
}

function findDueUpgrade(context) {
  const candidates = [];

  for (const latest of context.latestHistory.values()) {
    const release = createFamilyUpgrade(latest.category, latest.familyKey, latest.versionIndex, context.year);
    if (release && isFamilyUpgradeDue(latest, context.year, context.month)) {
      const activePredecessor = context.groupedWeapons
        .get(latest.category)
        .find((weapon) => weapon.familyKey === latest.familyKey);
      candidates.push({ release, latest, activePredecessor });
    }
  }

  return candidates.sort((left, right) => {
    if (Boolean(left.activePredecessor) !== Boolean(right.activePredecessor)) {
      return left.activePredecessor ? -1 : 1;
    }

    return left.latest.listedYear - right.latest.listedYear || left.latest.listedMonth - right.latest.listedMonth;
  })[0] ?? null;
}

function findNewFamilyRelease(context) {
  const rotationStart = context.sequence % marketBotCategoryKeys.length;
  const categories = [...marketBotCategoryKeys].sort((left, right) => {
    const countDifference = context.groupedWeapons.get(left).length - context.groupedWeapons.get(right).length;

    if (countDifference !== 0) {
      return countDifference;
    }

    const leftIndex = (marketBotCategoryKeys.indexOf(left) - rotationStart + marketBotCategoryKeys.length) % marketBotCategoryKeys.length;
    const rightIndex = (marketBotCategoryKeys.indexOf(right) - rotationStart + marketBotCategoryKeys.length) % marketBotCategoryKeys.length;
    return leftIndex - rightIndex;
  });

  for (const category of categories) {
    const family = selectNewFamily(context, category);

    if (family) {
      const release = createInitialFamilyRelease(category, family.key, context.year);

      if (release) {
        return release;
      }
    }
  }

  return null;
}

export {
  buildLatestFamilyHistory,
  findDueLearnedRelease,
  findDueUpgrade,
  findNewFamilyRelease,
  groupActiveWeaponsByCategory,
  isRegularReleaseDue,
  removeActiveWeapon,
  selectNewFamily
};
