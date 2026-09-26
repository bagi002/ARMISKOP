import {
  createInitialFamilyRelease,
  marketBotCategoryKeys
} from '../models/marketBotCatalogModel.js';
import { listLearnedMarketWeapons } from './simulationMarketBotLearningRepository.js';
import {
  insertGeneratedMarketBotWeapon,
  listActiveMarketBotWeapons,
  listMarketBotFamilyHistory
} from './simulationMarketBotWeaponRepository.js';
import {
  buildLatestFamilyHistory,
  groupActiveWeaponsByCategory,
  selectNewFamily
} from './simulationMarketBotReleasePlanner.js';
import { hasOfferDeficit } from './simulationMarketBotOfferPolicy.js';
import { saveSimulationMarketBotRun } from './simulationMarketBotRepository.js';

async function loadMarketBotContext(simulationId, settings, year, month, withdrawnCount = 0) {
  const [activeWeapons, familyHistory, learnedTemplates] = await Promise.all([
    listActiveMarketBotWeapons(simulationId),
    listMarketBotFamilyHistory(simulationId),
    listLearnedMarketWeapons(simulationId)
  ]);

  return {
    simulationId,
    year,
    month,
    sequence: settings.generationSequence,
    addedCount: 0,
    withdrawnCount,
    groupedWeapons: groupActiveWeaponsByCategory(activeWeapons),
    latestHistory: buildLatestFamilyHistory(familyHistory),
    learnedTemplates
  };
}

async function insertRelease(context, release) {
  const id = await insertGeneratedMarketBotWeapon(
    context.simulationId,
    release,
    context.year,
    context.month
  );
  const storedWeapon = {
    ...release,
    id,
    category: release.category,
    listingSource: release.listingSource ?? 'ai_bot',
    familyKey: release.familyKey,
    versionIndex: release.versionIndex,
    listedYear: context.year,
    listedMonth: context.month,
    isWithdrawn: false
  };
  context.groupedWeapons.get(release.category).push(storedWeapon);

  if (storedWeapon.listingSource === 'ai_bot') {
    context.latestHistory.set(`${release.category}:${release.familyKey}`, storedWeapon);
  }

  context.sequence += 1;
  context.addedCount += 1;
}

async function maintainCategoryDiversity(context) {
  for (const category of marketBotCategoryKeys) {
    const categoryWeapons = context.groupedWeapons.get(category);

    while (hasOfferDeficit(categoryWeapons, category, context.year)) {
      const family = selectNewFamily(context, category);

      if (!family) {
        break;
      }

      const release = createInitialFamilyRelease(category, family.key, context.year);

      if (!release) {
        break;
      }

      await insertRelease(context, release);
    }
  }
}

async function saveMarketBotContextRun(context, settings) {
  await saveSimulationMarketBotRun(context.simulationId, {
    year: context.year,
    month: context.month,
    generationSequence: context.sequence,
    lastReleaseYear: context.addedCount > 0 ? context.year : settings.lastReleaseYear,
    lastReleaseMonth: context.addedCount > 0 ? context.month : settings.lastReleaseMonth,
    addedCount: context.addedCount,
    withdrawnCount: context.withdrawnCount
  });
}

export {
  insertRelease,
  loadMarketBotContext,
  maintainCategoryDiversity,
  saveMarketBotContextRun
};
