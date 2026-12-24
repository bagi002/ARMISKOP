import { MAX_BIRTH_SHARE_POINTS_PER_ACTION, UPRISING_NATIONAL_SHARE, resolveForeignBirthShareCost } from '../economy/index.js';

// Vlada u egzilu / ustanicka vlada ulaze u rast svoje nacije u gradovima drzave jurisdikcije (REQ-SW-707).
// Prvo gradovi tik ispod praga ustanka (najblizi prelasku), pa gradovi iznad praga sa najmanjim udjelom rodjenih.
const KIN_GROWTH_BUDGET_SHARE = 0.5;
const KIN_GROWTH_MIN_SHARE = 0.05;

function rankCities(cities, threshold) {
  const below = cities.filter((city) => city.liveShare >= KIN_GROWTH_MIN_SHARE && city.liveShare <= threshold)
    .sort((left, right) => right.liveShare - left.liveShare || right.population - left.population);
  const above = cities.filter((city) => city.liveShare > threshold)
    .sort((left, right) => left.birthPercent - right.birthPercent || right.population - left.population);
  return [...below, ...above].filter((city) => city.birthPercent < 99.9);
}

// Najvise poena za koje je cijena u okviru budzeta (cijena raste sa poenima).
function affordablePoints(city, budget, costFactor) {
  let low = 0;
  let high = MAX_BIRTH_SHARE_POINTS_PER_ACTION;
  while (low < high) {
    const mid = Math.ceil((low + high) / 2);
    const cost = resolveForeignBirthShareCost(city.birthPercent, city.population, mid) * costFactor;
    if (cost <= budget) low = mid;
    else high = mid - 1;
  }
  return low;
}

// cities: [{ id, name, population, liveShare (0..1), birthPercent (0..100) }]; balance: kasa Spoljne obaveze (Issue #269).
// budgetShare: dio kase; ustanicka drzava sa teritorijom ulaze manji dio (REQ-SW-805).
function planExileKinGrowth({
  cities = [], balance = 0, costFactor = 1, threshold = UPRISING_NATIONAL_SHARE, budgetShare = KIN_GROWTH_BUDGET_SHARE
} = {}) {
  const budget = Math.max(0, Number(balance) || 0) * budgetShare;
  if (budget <= 0) return null;
  for (const city of rankCities(cities, threshold)) {
    const points = affordablePoints(city, budget, costFactor);
    if (points > 0) {
      const reason = city.liveShare > threshold
        ? `Rast naše nacije u gradu ${city.name} (već iznad praga ustanka)`
        : `Rast naše nacije u gradu ${city.name}: ${Math.round(city.liveShare * 100)}% ka pragu ustanka ${Math.round(threshold * 100)}%`;
      return { cityId: city.id, points, reason };
    }
  }
  return null;
}

export { KIN_GROWTH_BUDGET_SHARE, planExileKinGrowth };
