import { marketBotCategoryKeys } from '../models/marketBotCatalogModel.js';
import { withdrawMarketBotWeapon } from './simulationMarketBotWeaponRepository.js';
import { removeActiveWeapon } from './simulationMarketBotReleasePlanner.js';
import { planCategoryCapacity } from './simulationMarketBotCapacityPolicy.js';
import {
  MARKET_BOT_HARD_MAX_PER_CATEGORY,
  MARKET_BOT_MIN_PER_CATEGORY,
  MARKET_BOT_TARGET_PER_CATEGORY
} from './simulationMarketBotPolicy.js';

async function ensureCategoryCapacity(context, category, reason = 'ai_bot_balance') {
  const categoryWeapons = context.groupedWeapons.get(category);
  const capacityPlan = planCategoryCapacity(categoryWeapons, context);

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
    canInsert: withdrawn > 0 || categoryWeapons.length < MARKET_BOT_HARD_MAX_PER_CATEGORY,
    withdrawnCount: withdrawn
  };
}

async function trimCategoryExcess(context) {
  let withdrawnCount = 0;

  for (const category of marketBotCategoryKeys) {
    const categoryWeapons = context.groupedWeapons.get(category);

    while (categoryWeapons.length > MARKET_BOT_HARD_MAX_PER_CATEGORY) {
      const weapon = planCategoryCapacity(categoryWeapons, context).withdrawalCandidate;

      if (!weapon) {
        break;
      }

      const withdrawn = await withdrawMarketBotWeapon(
        context.simulationId,
        weapon.id,
        context.year,
        context.month,
        'ai_bot_balance'
      );

      if (withdrawn <= 0) {
        break;
      }

      withdrawnCount += withdrawn;
      removeActiveWeapon(context.groupedWeapons, weapon.id);
    }
  }

  return withdrawnCount;
}

export {
  MARKET_BOT_MIN_PER_CATEGORY,
  MARKET_BOT_TARGET_PER_CATEGORY,
  ensureCategoryCapacity,
  trimCategoryExcess
};
