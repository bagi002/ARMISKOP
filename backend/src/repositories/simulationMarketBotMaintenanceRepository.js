import {
  createInitialFamilyRelease,
  marketBotCategoryKeys
} from '../models/marketBotCatalogModel.js';
import {
  getSimulationMarketBotSnapshot,
  saveSimulationMarketBotRun
} from './simulationMarketBotRepository.js';
import {
  listLearnedMarketWeapons,
  markLearnedMarketWeaponUsed
} from './simulationMarketBotLearningRepository.js';
import {
  insertGeneratedMarketBotWeapon,
  listActiveMarketBotWeapons,
  listMarketBotFamilyHistory,
  withdrawStaleWeapons
} from './simulationMarketBotWeaponRepository.js';
import {
  buildLatestFamilyHistory,
  findDueLearnedRelease,
  findDueUpgrade,
  findNewFamilyRelease,
  groupActiveWeaponsByCategory,
  isRegularReleaseDue,
  selectNewFamily
} from './simulationMarketBotReleasePlanner.js';
import {
  ensureCategoryCapacity,
  withdrawUnderperformingWeapons
} from './simulationMarketBotCapacity.js';
import { hasCategoryDiversityDeficit } from './simulationMarketBotDiversityPolicy.js';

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

    while (hasCategoryDiversityDeficit(categoryWeapons, category, context.year)) {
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

async function executeRegularRelease(context) {
  const learned = findDueLearnedRelease(context);
  const upgrade = learned ? null : findDueUpgrade(context);
  const release = learned?.release ?? upgrade?.release ?? findNewFamilyRelease(context);

  if (!release) {
    return;
  }

  const activeLearnedPredecessor = learned
    ? context.groupedWeapons.get(release.category)
      .filter((weapon) => weapon.familyKey === release.familyKey)
      .sort((left, right) => Number(right.versionIndex ?? 0) - Number(left.versionIndex ?? 0))[0]
    : null;
  const capacity = await ensureCategoryCapacity(context, release.category, 'ai_bot_rotation', {
    preferredWeaponId: upgrade?.activePredecessor?.id ?? activeLearnedPredecessor?.id
  });
  context.withdrawnCount += capacity.withdrawnCount;

  if (!capacity.canInsert) {
    return;
  }

  await insertRelease(context, release);

  if (learned) {
    await markLearnedMarketWeaponUsed(learned.template.id, context.year, context.month);
    learned.template.useCount += 1;
    learned.template.lastUsedYear = context.year;
    learned.template.lastUsedMonth = context.month;
  }
}

async function runSimulationMarketBot(simulationId, year, month) {
  const settings = await getSimulationMarketBotSnapshot(simulationId);

  if (!settings.isEnabled) {
    return;
  }

  const staleWithdrawnCount = await withdrawStaleWeapons(simulationId, year, month);
  const [activeWeapons, familyHistory, learnedTemplates] = await Promise.all([
    listActiveMarketBotWeapons(simulationId),
    listMarketBotFamilyHistory(simulationId),
    listLearnedMarketWeapons(simulationId)
  ]);
  const context = {
    simulationId,
    year,
    month,
    sequence: settings.generationSequence,
    addedCount: 0,
    withdrawnCount: staleWithdrawnCount,
    groupedWeapons: groupActiveWeaponsByCategory(activeWeapons),
    latestHistory: buildLatestFamilyHistory(familyHistory),
    learnedTemplates
  };

  context.withdrawnCount += await withdrawUnderperformingWeapons(context);
  await maintainCategoryDiversity(context);

  if (isRegularReleaseDue(settings, year, month)) {
    await executeRegularRelease(context);
  }

  await saveSimulationMarketBotRun(simulationId, {
    year,
    month,
    generationSequence: context.sequence,
    lastReleaseYear: context.addedCount > 0 ? year : settings.lastReleaseYear,
    lastReleaseMonth: context.addedCount > 0 ? month : settings.lastReleaseMonth,
    addedCount: context.addedCount,
    withdrawnCount: context.withdrawnCount
  });
}

export { runSimulationMarketBot };
