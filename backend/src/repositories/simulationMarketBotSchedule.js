import {
  MARKET_BOT_RELEASE_INTERVAL_MONTHS,
  MARKET_BOT_UPGRADE_INTERVAL_MONTHS
} from './simulationMarketBotPolicy.js';

function monthsBetween(fromYear, fromMonth, toYear, toMonth) {
  return (toYear - fromYear) * 12 + (toMonth - fromMonth);
}

function isFamilyUpgradeDue(latest, year, month) {
  return monthsBetween(latest.listedYear, latest.listedMonth, year, month)
    >= MARKET_BOT_UPGRADE_INTERVAL_MONTHS;
}

function isRegularReleaseDue(settings, year, month) {
  if (settings.lastReleaseYear === null || settings.lastReleaseMonth === null) {
    return true;
  }

  return monthsBetween(settings.lastReleaseYear, settings.lastReleaseMonth, year, month)
    >= MARKET_BOT_RELEASE_INTERVAL_MONTHS;
}

export { isFamilyUpgradeDue, isRegularReleaseDue, monthsBetween };
