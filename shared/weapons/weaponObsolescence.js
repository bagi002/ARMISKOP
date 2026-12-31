import { resolveWeaponUnitPoints } from './weaponPoints.js';

// Zastarjelo naoružanje (REQ-SW-1511): komad danas vrijedi manje od ovog dijela prosjeka ponude iste kategorije na tržištu.
// Gledaju se trenutni poeni, pa modernizacija komad vraća u red, a jače ponude na tržištu vremenom pomjeraju granicu.
const OUTDATED_MARKET_SHARE = 0.6;

// { kategorija: prosjek poena jedne ponude }; kategorije bez ponude nema.
function averageMarketPoints(offers) {
  const byCategory = new Map();
  for (const offer of offers) {
    const points = resolveWeaponUnitPoints(offer);
    if (!(points > 0)) continue;
    const sum = byCategory.get(offer.category) ?? { points: 0, count: 0 };
    byCategory.set(offer.category, { points: sum.points + points, count: sum.count + 1 });
  }
  return Object.fromEntries([...byCategory].map(([category, { points, count }]) => [category, points / count]));
}

// Bez ponude u kategoriji nema poređenja, pa ni granice.
function resolveOutdatedLimit(category, marketPoints) {
  const average = Number(marketPoints?.[category]);
  return average > 0 ? average * OUTDATED_MARKET_SHARE : null;
}

function isWeaponOutdated(stack, marketPoints) {
  const limit = resolveOutdatedLimit(stack.category, marketPoints);
  return limit !== null && Number(stack.unitPoints ?? resolveWeaponUnitPoints(stack)) < limit;
}

export { OUTDATED_MARKET_SHARE, averageMarketPoints, isWeaponOutdated, resolveOutdatedLimit };
