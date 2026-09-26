import { getSimulationMarketBotSnapshot } from './simulationMarketBotRepository.js';
import { markLearnedMarketWeaponUsed } from './simulationMarketBotLearningRepository.js';
import { withdrawStaleWeapons } from './simulationMarketBotWeaponRepository.js';
import {
  findDueLearnedRelease,
  findDueUpgrade,
  findNewFamilyRelease,
  isRegularReleaseDue
} from './simulationMarketBotReleasePlanner.js';
import {
  ensureCategoryCapacity,
  withdrawUnderperformingWeapons
} from './simulationMarketBotCapacity.js';
import {
  insertRelease,
  loadMarketBotContext,
  maintainCategoryDiversity,
  saveMarketBotContextRun
} from './simulationMarketBotContext.js';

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
    replacement: release,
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
  const context = await loadMarketBotContext(simulationId, settings, year, month, staleWithdrawnCount);

  context.withdrawnCount += await withdrawUnderperformingWeapons(context);
  await maintainCategoryDiversity(context);

  if (isRegularReleaseDue(settings, year, month)) {
    await executeRegularRelease(context);
  }

  await saveMarketBotContextRun(context, settings);
}

export { runSimulationMarketBot };
