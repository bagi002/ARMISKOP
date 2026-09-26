import { all, run } from '../config/database.js';
import { getSimulationMarketBotSnapshot } from './simulationMarketBotRepository.js';
import { withdrawMarketBotWeapon } from './simulationMarketBotWeaponRepository.js';
import { removeActiveWeapon } from './simulationMarketBotReleasePlanner.js';
import { planMarketBotRefresh } from './simulationMarketBotRefreshPlanner.js';
import {
  insertRelease,
  loadMarketBotContext,
  maintainCategoryDiversity,
  saveMarketBotContextRun
} from './simulationMarketBotContext.js';

async function findSimulationCurrentDate(simulationId) {
  const [row] = await all(
    'SELECT start_year, current_year, current_month FROM simulations WHERE id = ?;',
    [simulationId]
  );

  if (!row) {
    throw new Error('Simulacija nije pronadjena.');
  }

  const year = Number.isInteger(Number(row.current_year)) ? Number(row.current_year) : Number(row.start_year);
  const month = Number(row.current_month);

  return { year, month: Number.isInteger(month) && month >= 1 && month <= 12 ? month : 1 };
}

async function withdrawRefreshedWeapon(context, weaponId, reason) {
  const withdrawn = await withdrawMarketBotWeapon(
    context.simulationId,
    weaponId,
    context.year,
    context.month,
    reason
  );

  if (withdrawn > 0) {
    context.withdrawnCount += withdrawn;
    removeActiveWeapon(context.groupedWeapons, weaponId);
  }
}

async function applyRefreshPlan(context) {
  for (const categoryPlan of planMarketBotRefresh(context.groupedWeapons, context.year)) {
    for (const weaponId of categoryPlan.retiredIds) {
      await withdrawRefreshedWeapon(context, weaponId, 'ai_bot_stale');
    }

    for (const { release, withdrawnIds } of categoryPlan.replacements) {
      for (const weaponId of withdrawnIds) {
        await withdrawRefreshedWeapon(context, weaponId, 'ai_bot_rebalance');
      }

      await insertRelease(context, release);
    }
  }
}

async function refreshSimulationMarketBotOffer(simulationId) {
  const { year, month } = await findSimulationCurrentDate(simulationId);

  await run('BEGIN TRANSACTION;');

  try {
    const settings = await getSimulationMarketBotSnapshot(simulationId);

    if (!settings.isEnabled) {
      throw new Error('AI market bot mora biti ukljucen za rebalansiranje ponude.');
    }

    const context = await loadMarketBotContext(simulationId, settings, year, month);
    await applyRefreshPlan(context);
    await maintainCategoryDiversity(context);
    await saveMarketBotContextRun(context, settings);
    await run('COMMIT;');
  } catch (error) {
    await run('ROLLBACK;');
    throw error;
  }
}

export { refreshSimulationMarketBotOffer };
