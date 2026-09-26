import {
  selectUnderperformingMarketWeapon,
  selectWeakestMarketWeapon
} from './simulationMarketBotPerformance.js';
import { MARKET_BOT_REPLACEMENT_MIN_AGE_MONTHS } from './simulationMarketBotPolicy.js';

function planCategoryCapacity(categoryWeapons, context, options = {}) {
  if (categoryWeapons.length === 0) {
    return { canInsert: true, withdrawalCandidate: null };
  }

  const preferredCandidate = options.preferredWeaponId === null
    || options.preferredWeaponId === undefined
    ? null
    : selectWeakestMarketWeapon(categoryWeapons, context, {
      replacement: options.replacement,
      minimumAgeMonths: MARKET_BOT_REPLACEMENT_MIN_AGE_MONTHS,
      candidatePredicate: (weapon) => weapon.id === options.preferredWeaponId
    });
  const withdrawalCandidate = preferredCandidate
    ?? selectUnderperformingMarketWeapon(categoryWeapons, context, options);

  return {
    canInsert: Boolean(withdrawalCandidate),
    withdrawalCandidate
  };
}

export { planCategoryCapacity };
