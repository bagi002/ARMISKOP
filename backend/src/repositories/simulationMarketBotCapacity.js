import { marketBotCategoryKeys } from '../models/marketBotCatalogModel.js';
import { selectUnderperformingMarketWeapon } from './simulationMarketBotPerformance.js';
import { withdrawMarketBotWeapon } from './simulationMarketBotWeaponRepository.js';
import { removeActiveWeapon } from './simulationMarketBotReleasePlanner.js';
import { planCategoryCapacity } from './simulationMarketBotCapacityPolicy.js';

async function ensureCategoryCapacity(context, category, reason = 'ai_bot_balance', options = {}) {
  const categoryWeapons = context.groupedWeapons.get(category);
  const capacityPlan = planCategoryCapacity(categoryWeapons, context, options);

  if (!capacityPlan.withdrawalCandidate) {
    return {
      canInsert: capacityPlan.canInsert,
      withdrawnCount: 0
    };
  }

  const withdrawn = await withdrawMarketBotWeapon(
    context.simulationId,
    capacityPlan.withdrawalCandidate.id,
    context.year,
    context.month,
    reason
  );
  if (withdrawn > 0) {
    removeActiveWeapon(context.groupedWeapons, capacityPlan.withdrawalCandidate.id);
  }

  return {
    canInsert: withdrawn > 0,
    withdrawnCount: withdrawn
  };
}

async function withdrawUnderperformingWeapons(context) {
  let withdrawnCount = 0;

  for (const category of marketBotCategoryKeys) {
    const categoryWeapons = context.groupedWeapons.get(category);
    const weapon = selectUnderperformingMarketWeapon(categoryWeapons, context);

    if (!weapon) {
      continue;
    }

    const withdrawn = await withdrawMarketBotWeapon(
      context.simulationId,
      weapon.id,
      context.year,
      context.month,
      'ai_bot_market_performance'
    );

    if (withdrawn > 0) {
      withdrawnCount += withdrawn;
      removeActiveWeapon(context.groupedWeapons, weapon.id);
    }
  }

  return withdrawnCount;
}

export {
  ensureCategoryCapacity,
  withdrawUnderperformingWeapons
};
