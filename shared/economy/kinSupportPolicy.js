import { resolveBirthShareInvestmentCost } from './birthSharePolicy.js';
import { UPRISING_NATIONAL_SHARE } from './exilePolicy.js';

// Pomoc sunarodnicima u drugoj drzavi (REQ-SW-649, REQ-SW-650).
const FOREIGN_BIRTH_SHARE_MULTIPLIER = 3;
// Isti prag kao za ustanak vlade u egzilu (REQ-SW-707).
const SPONSORED_UPRISING_SHARE = UPRISING_NATIONAL_SHARE;
const SPONSORED_UPRISING_COST_PER_RESIDENT = 0.5;
const SPONSORED_UPRISING_MIN_COST = 20000;
const EXILE_GOVERNMENT_MIN_FUND = 10000;

function resolveForeignBirthShareCost(current, population, points) {
  return FOREIGN_BIRTH_SHARE_MULTIPLIER * resolveBirthShareInvestmentCost(current, population, points);
}

// Novac za ustanak ide vladi u egzilu; minimum je po stanovniku gradova koji ustaju.
function resolveSponsoredUprisingCost(cities) {
  const population = cities.reduce((sum, city) => sum + Math.max(0, Number(city.population) || 0), 0);
  return Math.max(SPONSORED_UPRISING_MIN_COST, Math.ceil(population * SPONSORED_UPRISING_COST_PER_RESIDENT));
}

export {
  EXILE_GOVERNMENT_MIN_FUND,
  FOREIGN_BIRTH_SHARE_MULTIPLIER,
  SPONSORED_UPRISING_COST_PER_RESIDENT,
  SPONSORED_UPRISING_MIN_COST,
  SPONSORED_UPRISING_SHARE,
  resolveForeignBirthShareCost,
  resolveSponsoredUprisingCost
};
