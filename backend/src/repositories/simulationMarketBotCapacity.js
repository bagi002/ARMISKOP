import { marketBotCategoryKeys } from '../models/marketBotCatalogModel.js';
import { withdrawMarketBotWeapon } from './simulationMarketBotWeaponRepository.js';
import { removeActiveWeapon, selectReplaceableWeapon } from './simulationMarketBotReleasePlanner.js';

const MARKET_BOT_MIN_PER_CATEGORY = 3;
const MARKET_BOT_TARGET_PER_CATEGORY = 6;
const MARKET_BOT_SOFT_MAX_PER_CATEGORY = 8;
const MARKET_BOT_HARD_MAX_PER_CATEGORY = 10;

async function ensureCategoryCapacity(context, category, reason = 'ai_bot_balance') {
  const categoryWeapons = context.groupedWeapons.get(category);

  if (categoryWeapons.length < MARKET_BOT_SOFT_MAX_PER_CATEGORY) {
    return 0;
  }

  const allowProtected = categoryWeapons.length >= MARKET_BOT_HARD_MAX_PER_CATEGORY;
  const weakestWeapon = selectReplaceableWeapon(categoryWeapons, context, { allowProtected });

  if (!weakestWeapon) {
    return 0;
  }

  const withdrawn = await withdrawMarketBotWeapon(
    context.simulationId,
    weakestWeapon.id,
    context.year,
    context.month,
    reason
  );
  removeActiveWeapon(context.groupedWeapons, weakestWeapon.id);
  return withdrawn;
}

async function trimCategoryExcess(context) {
  let withdrawnCount = 0;

  for (const category of marketBotCategoryKeys) {
    const categoryWeapons = context.groupedWeapons.get(category);

    while (categoryWeapons.length > MARKET_BOT_HARD_MAX_PER_CATEGORY) {
      const weapon = selectReplaceableWeapon(categoryWeapons, context, { allowProtected: true });

      if (!weapon) {
        break;
      }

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

export {
  MARKET_BOT_MIN_PER_CATEGORY,
  MARKET_BOT_TARGET_PER_CATEGORY,
  ensureCategoryCapacity,
  trimCategoryExcess
};
