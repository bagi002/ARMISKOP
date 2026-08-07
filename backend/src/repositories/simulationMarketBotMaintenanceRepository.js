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
  withdrawMarketBotWeapon,
  withdrawStaleWeapons
} from './simulationMarketBotWeaponRepository.js';
import {
  buildLatestFamilyHistory,
  findDueLearnedRelease,
  findDueUpgrade,
  findNewFamilyRelease,
  groupActiveWeaponsByCategory,
  isRegularReleaseDue,
  removeActiveWeapon,
  selectNewFamily,
  selectOldestReplaceableWeapon
} from './simulationMarketBotReleasePlanner.js';

const MARKET_BOT_MIN_PER_CATEGORY = 2;
const MARKET_BOT_MAX_PER_CATEGORY = 5;

async function ensureCategoryCapacity(context, category, reason = 'ai_bot_balance') {
  const categoryWeapons = context.groupedWeapons.get(category);

  if (categoryWeapons.length < MARKET_BOT_MAX_PER_CATEGORY) {
    return 0;
  }

  const oldestWeapon = selectOldestReplaceableWeapon(categoryWeapons);

  if (!oldestWeapon) {
    return 0;
  }

  const withdrawn = await withdrawMarketBotWeapon(
    context.simulationId,
    oldestWeapon.id,
    context.year,
    context.month,
    reason
  );
  removeActiveWeapon(context.groupedWeapons, oldestWeapon.id);
  return withdrawn;
}

async function trimCategoryExcess(context) {
  let withdrawnCount = 0;

  for (const category of marketBotCategoryKeys) {
    const categoryWeapons = context.groupedWeapons.get(category);

    while (categoryWeapons.length > MARKET_BOT_MAX_PER_CATEGORY) {
      const weapon = selectOldestReplaceableWeapon(categoryWeapons);
      withdrawnCount += await withdrawMarketBotWeapon(
        context.simulationId,
        weapon.id,
        context.year,
        context.month,
        'ai_bot_balance'
      );
      removeActiveWeapon(context.groupedWeapons, weapon.id);
    }
  }

  return withdrawnCount;
}

async function insertRelease(context, release) {
  const id = await insertGeneratedMarketBotWeapon(
    context.simulationId,
    release,
    context.year,
    context.month
  );
  const storedWeapon = {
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

async function fillCategoryMinimums(context) {
  for (const category of marketBotCategoryKeys) {
    const categoryWeapons = context.groupedWeapons.get(category);

    while (categoryWeapons.length < MARKET_BOT_MIN_PER_CATEGORY) {
      const family = selectNewFamily(context, category);

      if (!family) {
        break;
      }

      await insertRelease(context, createInitialFamilyRelease(category, family.key, context.year));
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

  if (upgrade?.activePredecessor) {
    context.withdrawnCount += await withdrawMarketBotWeapon(
      context.simulationId,
      upgrade.activePredecessor.id,
      context.year,
      context.month,
      'ai_bot_upgrade'
    );
    removeActiveWeapon(context.groupedWeapons, upgrade.activePredecessor.id);
  }

  context.withdrawnCount += await ensureCategoryCapacity(context, release.category, 'ai_bot_rotation');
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

  context.withdrawnCount += await trimCategoryExcess(context);
  await fillCategoryMinimums(context);
  const hadInitialFill = context.addedCount > 0;

  if (!hadInitialFill && isRegularReleaseDue(settings, year, month)) {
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
