// REQ-SW-094: snaga kataloske verzije zavisi od tehnoloske epohe, ne od duzine porodice.
const MARKET_BOT_ERA_START_YEAR = 1950;
const MARKET_BOT_ERA_SPAN_YEARS = 80;
const MARKET_BOT_BASE_POWER_FACTOR = 0.2;
const MARKET_BOT_ERA_POWER_WEIGHT = 0.7;
const MARKET_BOT_VERSION_POWER_BONUS = 0.02;
const MARKET_BOT_MIN_STAT_FACTOR = 0.18;
const MARKET_BOT_MAX_STAT_FACTOR = 0.97;

function clamp(value, minimum, maximum) {
  return Math.min(maximum, Math.max(minimum, value));
}

function resolveEraProgress(variantYear) {
  return clamp((Number(variantYear) - MARKET_BOT_ERA_START_YEAR) / MARKET_BOT_ERA_SPAN_YEARS, 0, 1);
}

function resolveVariantPowerFactor(variantYear, versionIndex) {
  return MARKET_BOT_BASE_POWER_FACTOR
    + MARKET_BOT_ERA_POWER_WEIGHT * resolveEraProgress(variantYear)
    + MARKET_BOT_VERSION_POWER_BONUS * Number(versionIndex);
}

function interpolateStat(range, factor) {
  const boundedFactor = clamp(factor, MARKET_BOT_MIN_STAT_FACTOR, MARKET_BOT_MAX_STAT_FACTOR);
  return Math.round(range.min + (range.max - range.min) * boundedFactor);
}

function resolveVariantBaseStats(constraints, profile, variantYear, versionIndex) {
  const powerFactor = resolveVariantPowerFactor(variantYear, versionIndex);

  return {
    attack: interpolateStat(constraints.attack, powerFactor + Number(profile?.attack ?? 0)),
    defense: interpolateStat(constraints.defense, powerFactor + Number(profile?.defense ?? 0)),
    health: interpolateStat(constraints.health, powerFactor + Number(profile?.health ?? 0))
  };
}

export {
  resolveEraProgress,
  resolveVariantBaseStats,
  resolveVariantPowerFactor
};
