import {
  applyCondition,
  resolveConditionFactor,
  resolveElapsedMonths,
  MARKET_OBSOLESCENCE_PROFILE
} from './weaponAgingPolicy.js';

const TURN_MONTHS = 3;
const MODERNIZATION_MULTIPLIER = 1.2;
const MAX_MARKET_FIT_ERROR = Math.log(1.1);

// Stara pravila (pre weapon-aging-v2): godisnji procenti primenjivani na svaki tromesecni potez.
function legacyArmyFactor(ageYears) {
  if (ageYears > 20) return 0.75;
  if (ageYears > 10) return 0.9;
  return 0.95;
}

function legacyMarketFactor(ageYears) {
  if (ageYears > 20) return 0.9;
  if (ageYears > 10) return 0.95;
  return 0.975;
}

function toIndex(date) {
  return Number(date.year) * 12 + (Number(date.month) - 1);
}

function fromIndex(index) {
  return { year: Math.floor(index / 12), month: (index % 12) + 1 };
}

// Datumi poteza simulacije: pocetni datum pa svaki sledeci na 3 meseca, do tekuceg.
function listTurnDates(simulation) {
  const currentIndex = toIndex({ year: simulation.current_year, month: simulation.current_month });
  const turnNumber = Math.max(0, Number(simulation.turn_number) || 0);
  return Array.from({ length: turnNumber + 1 }, (_, turn) => fromIndex(currentIndex - (turnNumber - turn) * TURN_MONTHS));
}

function legacyProduct(turnDates, afterDate, untilDate, originYear, factorOf) {
  const afterIndex = toIndex(afterDate);
  const untilIndex = untilDate ? toIndex(untilDate) : Infinity;
  return turnDates
    .filter((date) => toIndex(date) > afterIndex && toIndex(date) <= untilIndex)
    .reduce((product, date) => product * factorOf(date.year - originYear), 1);
}

function divideStats(row, divisor) {
  return {
    attack: Number(row.attack) / divisor,
    defense: Number(row.defense) / divisor,
    health: Number(row.health) / divisor
  };
}

function resolveMarketListing(row) {
  return { year: Number(row.listed_year), month: Number(row.listed_month ?? 1) || 1 };
}

function resolveMarketWithdrawal(row) {
  return Number(row.is_withdrawn) === 1 && row.withdrawn_year !== null && row.withdrawn_year !== undefined
    ? { year: Number(row.withdrawn_year), month: Number(row.withdrawn_month ?? 1) || 1 }
    : null;
}

function reconstructMarketOriginal(marketRow, turnDates) {
  const listing = resolveMarketListing(marketRow);
  const product = legacyProduct(turnDates, listing, resolveMarketWithdrawal(marketRow), listing.year, legacyMarketFactor);
  return divideStats(marketRow, product);
}

function marketLegacyAttackAt(marketRow, marketOriginal, turnDates, date) {
  const listing = resolveMarketListing(marketRow);
  const withdrawal = resolveMarketWithdrawal(marketRow);
  const until = withdrawal && toIndex(withdrawal) < toIndex(date) ? withdrawal : date;
  return marketOriginal.attack * legacyProduct(turnDates, listing, until, listing.year, legacyMarketFactor);
}

function fitPurchaseDate(stackRow, candidates, turnDates, market) {
  const levelMultiplier = MODERNIZATION_MULTIPLIER ** (Number(stackRow.modernization_level) || 0);
  let best = null;

  for (const candidate of candidates) {
    const armyProduct = legacyProduct(turnDates, candidate, null, Number(stackRow.purchase_year), legacyArmyFactor);
    const predicted = marketLegacyAttackAt(market.row, market.original, turnDates, candidate) * levelMultiplier * armyProduct;
    const error = Math.abs(Math.log(predicted / Number(stackRow.attack)));

    if (Number.isFinite(error) && (!best || error < best.error)) {
      best = { date: candidate, error };
    }
  }

  return best && best.error <= MAX_MARKET_FIT_ERROR ? best.date : null;
}

// Bazni parametri stacka po novim pravilima i najverovatniji datum kupovine po starim pravilima.
function reconstructArmyStack(stackRow, turnDates, market = null) {
  if (stackRow.purchase_year === null || stackRow.purchase_year === undefined) {
    return null;
  }

  const purchaseYear = Number(stackRow.purchase_year);
  const candidates = turnDates.filter((date) => date.year === purchaseYear);
  const fallbackDate = candidates[Math.floor(candidates.length / 2)] ?? { year: purchaseYear, month: 1 };
  const fittedDate = market ? fitPurchaseDate(stackRow, candidates, turnDates, market) : null;
  const purchaseDate = fittedDate ?? fallbackDate;

  if (fittedDate) {
    const listing = resolveMarketListing(market.row);
    const marketCondition = resolveConditionFactor(
      resolveElapsedMonths(listing.year, listing.month, purchaseDate.year, purchaseDate.month),
      MARKET_OBSOLESCENCE_PROFILE
    );
    const levelMultiplier = MODERNIZATION_MULTIPLIER ** (Number(stackRow.modernization_level) || 0);
    return { purchaseDate, baseStats: applyCondition(market.original, marketCondition * levelMultiplier) };
  }

  const armyProduct = legacyProduct(turnDates, purchaseDate, null, purchaseYear, legacyArmyFactor);
  return { purchaseDate, baseStats: applyCondition(divideStats(stackRow, armyProduct), 1) };
}

export { listTurnDates, reconstructArmyStack, reconstructMarketOriginal };
