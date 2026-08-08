import { selectWeakestBotWeapon } from './simulationMarketBotPerformance.js';
import {
  MARKET_BOT_HARD_MAX_PER_CATEGORY,
  MARKET_BOT_SOFT_MAX_PER_CATEGORY
} from './simulationMarketBotPolicy.js';

function planCategoryCapacity(categoryWeapons, context) {
  if (categoryWeapons.length < MARKET_BOT_SOFT_MAX_PER_CATEGORY) {
    return { canInsert: true, withdrawalCandidate: null };
  }

  const withdrawalCandidate = selectWeakestBotWeapon(categoryWeapons, context);

  return {
    canInsert: Boolean(withdrawalCandidate)
      || categoryWeapons.length < MARKET_BOT_HARD_MAX_PER_CATEGORY,
    withdrawalCandidate
  };
}

export { planCategoryCapacity };
