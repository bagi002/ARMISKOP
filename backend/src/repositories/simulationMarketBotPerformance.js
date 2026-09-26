import { resolveWeaponUnitPoints } from '../../../shared/weapons/weaponPoints.js';
import { preservesOfferCoverage } from './simulationMarketBotOfferPolicy.js';
import {
  MARKET_BOT_MAX_AGE_MONTHS,
  MARKET_BOT_REPLACEMENT_MIN_AGE_MONTHS,
  MARKET_BOT_UNDERPERFORMANCE_SCORE_RATIO
} from './simulationMarketBotPolicy.js';

function resolveMarketWeaponAgeMonths(weapon, year, month) {
  return (year - Number(weapon.listedYear)) * 12 + (month - Number(weapon.listedMonth ?? 1));
}

function isStaleRetirementCandidate(weapon, year, month) {
  return resolveMarketWeaponAgeMonths(weapon, year, month) > MARKET_BOT_MAX_AGE_MONTHS;
}

function resolveWeaponPointsValue(weapon) {
  return resolveWeaponUnitPoints({
    attack: weapon.attack ?? 0,
    defense: weapon.defense ?? 0,
    health: weapon.health ?? 0
  });
}

function resolveValuePerPrice(weapon) {
  const price = Number(weapon.price ?? 0);

  if (!Number.isFinite(price) || price <= 0) {
    return 0;
  }

  return resolveWeaponPointsValue(weapon) / price;
}

function resolveCategoryBenchmark(categoryWeapons) {
  const valueRatios = categoryWeapons.map((weapon) => resolveValuePerPrice(weapon)).filter((ratio) => ratio > 0);
  const qualityPoints = categoryWeapons.map((weapon) => resolveWeaponPointsValue(weapon)).filter((points) => points > 0);
  const soldCopies = categoryWeapons.map((weapon) => Number(weapon.soldCopies ?? 0));
  const benchmark = {
    bestValueRatio: valueRatios.length > 0 ? Math.max(...valueRatios) : 0,
    bestQualityPoints: qualityPoints.length > 0 ? Math.max(...qualityPoints) : 0,
    bestSoldCopies: soldCopies.length > 0 ? Math.max(...soldCopies) : 0
  };

  return {
    ...benchmark,
    bestRetentionScore: Math.max(
      0,
      ...categoryWeapons.map((weapon) => resolveRetentionScore(weapon, benchmark))
    )
  };
}

function resolveDemandStrength(weapon, benchmark) {
  return benchmark.bestSoldCopies > 0
    ? Math.log1p(Number(weapon.soldCopies ?? 0)) / Math.log1p(benchmark.bestSoldCopies)
    : 0;
}

function resolveRetentionScore(weapon, benchmark) {
  const demandStrength = resolveDemandStrength(weapon, benchmark);
  const qualityStrength = benchmark.bestQualityPoints > 0
    ? resolveWeaponPointsValue(weapon) / benchmark.bestQualityPoints
    : 0;
  const competitiveStrength = benchmark.bestValueRatio > 0
    ? resolveValuePerPrice(weapon) / benchmark.bestValueRatio
    : 0;

  return (demandStrength + qualityStrength + competitiveStrength) / 3;
}

function isUnderperformingMarketWeapon(weapon, benchmark) {
  return Number(weapon.soldCopies ?? 0) === 0
    || (
      benchmark.bestRetentionScore > 0
      && resolveRetentionScore(weapon, benchmark)
        < benchmark.bestRetentionScore * MARKET_BOT_UNDERPERFORMANCE_SCORE_RATIO
    );
}

function selectWeakestMarketWeapon(categoryWeapons, context, options = {}) {
  const {
    candidatePredicate = () => true,
    minimumAgeMonths = 0
  } = options;
  const benchmark = resolveCategoryBenchmark(categoryWeapons);
  const candidates = categoryWeapons
    .filter((weapon) => (
      resolveMarketWeaponAgeMonths(weapon, context.year, context.month) >= minimumAgeMonths
      && candidatePredicate(weapon)
      && preservesOfferCoverage(categoryWeapons, weapon, context.year, options.replacement)
    ))
    .sort(
      (left, right) =>
        resolveRetentionScore(left, benchmark) - resolveRetentionScore(right, benchmark)
        || resolveMarketWeaponAgeMonths(right, context.year, context.month)
          - resolveMarketWeaponAgeMonths(left, context.year, context.month)
        || Number(left.id) - Number(right.id)
    );

  return candidates[0] ?? null;
}

function selectUnderperformingMarketWeapon(categoryWeapons, context, options = {}) {
  if (categoryWeapons.length <= 1) {
    return null;
  }

  const benchmark = resolveCategoryBenchmark(categoryWeapons);

  return selectWeakestMarketWeapon(categoryWeapons, context, {
    replacement: options.replacement,
    minimumAgeMonths: MARKET_BOT_REPLACEMENT_MIN_AGE_MONTHS,
    candidatePredicate: (weapon) => isUnderperformingMarketWeapon(weapon, benchmark)
  });
}

function selectStaleMarketWeapon(categoryWeapons, context) {
  if (categoryWeapons.length <= 1) {
    return null;
  }

  return selectWeakestMarketWeapon(categoryWeapons, context, {
    candidatePredicate: (weapon) => isStaleRetirementCandidate(weapon, context.year, context.month)
  });
}

export {
  isUnderperformingMarketWeapon,
  isStaleRetirementCandidate,
  resolveCategoryBenchmark,
  resolveDemandStrength,
  resolveMarketWeaponAgeMonths,
  resolveRetentionScore,
  resolveValuePerPrice,
  resolveWeaponPointsValue,
  selectStaleMarketWeapon,
  selectUnderperformingMarketWeapon,
  selectWeakestMarketWeapon
};
