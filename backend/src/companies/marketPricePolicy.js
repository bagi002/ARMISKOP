import { DORMANCY_RULES, PRICE_DEFAULTS } from './companyConstants.js';

// Trzisna korekcija cene (plan 6.3): cilj iz odvojenih faktora, pomak najvise stepLimit po potezu.
function resolvePriceLimits(policy = {}) {
  const floor = Math.max(PRICE_DEFAULTS.hardFloor, Number(policy.totalFloor ?? PRICE_DEFAULTS.totalFloor));
  const ceiling = Math.min(PRICE_DEFAULTS.hardCeiling, Number(policy.totalCeiling ?? PRICE_DEFAULTS.totalCeiling));
  return {
    marketLimit: Math.min(0.15, Math.max(0.05, Number(policy.marketLimit ?? PRICE_DEFAULTS.marketLimit))),
    contractLimit: Math.min(0.1, Math.max(0.05, Number(policy.contractLimit ?? PRICE_DEFAULTS.contractLimit))),
    floor: Math.min(floor, -0.05),
    ceiling: Math.max(ceiling, 0.05),
    step: Math.min(0.03, Math.max(0.01, Number(policy.stepLimit ?? PRICE_DEFAULTS.stepLimit)))
  };
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, Number(value) || 0));
}

function round4(value) {
  return Number(Number(value).toFixed(4));
}

// Signal ponude i traznje P: jedno pravilo po seriji; visak ima prednost nad popularnoscu.
function resolveSupplyDemandSignal(input) {
  const free = Number(input.freeStock || 0);
  const forecast = Number(input.forecast || 0);
  const coverage = forecast > 0 ? free / forecast : (free > 0 ? Infinity : 0);
  const noSaleTurns = Number(input.turnsAvailableNoSale || 0);

  if (input.clearanceDiscount > 0) return { value: -input.clearanceDiscount, reason: 'rasprodaja' };
  if (input.isDormant && free > 0) return { value: -0.12, reason: 'likvidacija zalihe' };
  if (free > 0 && (coverage > 4 || noSaleTurns >= 5)) return { value: -0.06 - Math.min(0.04, Math.max(0, noSaleTurns - 3) * 0.02), reason: 'višak zalihe' };
  if (free > 0 && (coverage > 2 || noSaleTurns >= 2)) return { value: -0.03 - Math.min(0.03, Math.max(0, noSaleTurns - 2) * 0.01), reason: 'višak zalihe' };
  if (Number(input.soldOutTurns || 0) >= 4) return { value: 0.1, reason: 'trajna rasprodatost' };
  if (Number(input.ordersRatio || 0) >= 1.3 && coverage < 1) return { value: 0.06, reason: 'visoka tražnja' };
  if (Number(input.ordersRatio || 0) >= 1.1 || Number(input.soldOutTurns || 0) >= 3) return { value: 0.03, reason: 'visoka tražnja' };
  return { value: 0, reason: 'uravnotežena prodaja' };
}

// Konkurencija: -3% ako bar dve uporedive dostupne ponude imaju >= 5% bolji odnos moci i cene uz ne losiji rok.
function resolveCompetitionSignal(own, comparables) {
  const available = (comparables ?? []).filter((offer) => offer.isAvailable);

  if (available.length === 0) return { value: 0.02, reason: 'nema uporedive alternative' };

  const better = available.filter((offer) => offer.valueForMoney >= own.valueForMoney * 1.05
    && Number(offer.leadTimeTurns) <= Number(own.leadTimeTurns));
  return better.length >= 2 ? { value: -0.03, reason: 'jača konkurencija' } : { value: 0, reason: 'konkurencija neutralna' };
}

// Trosak: odstupanje jedinicnog troska od 70% osnovice za najmanje 10%.
function resolveCostSignal(unitCost, baseValue) {
  const ratio = Number(baseValue) > 0 ? Number(unitCost) / Number(baseValue) : 0.7;
  if (ratio >= 0.77) return { value: 0.02, reason: 'visok trošak' };
  if (ratio <= 0.63) return { value: -0.02, reason: 'efikasna proizvodnja' };
  return { value: 0, reason: 'trošak u okviru reference' };
}

function resolveObsolescenceSignal(input) {
  if (input.isClearance || input.isEconomyOffer) return { value: 0, reason: '' };
  return input.hasBetterReplacement && input.demandFalling
    ? { value: -0.03, reason: 'komercijalna zastarjelost' }
    : { value: 0, reason: '' };
}

function resolveLaunchSignal(ageTurns, strategy) {
  if (Number(ageTurns) > 4 || !strategy || strategy === 'neutral') return { value: 0, reason: '' };
  return strategy === 'penetration' ? { value: -0.03, reason: 'lansirna cijena' } : { value: 0.03, reason: 'premium lansiranje' };
}

// Donja granica ciljne korekcije: likvidacija uspavane ili rasprodajne zalihe sme do ukupne donje granice (REQ-SW-186).
function resolveAdjustmentFloor(limits, liquidation = false) {
  return liquidation ? Math.min(-limits.marketLimit, limits.floor) : -limits.marketLimit;
}

// Kod viska zalihe pozitivni faktori ne ponistavaju popust.
function resolveTargetAdjustment(parts, limits, { liquidation = false } = {}) {
  const others = [parts.competition, parts.cost, parts.obsolescence, parts.launch, parts.stance, parts.liquidity].map((part) => Number(part?.value || 0));
  const supply = Number(parts.supply?.value || 0);
  const total = supply < 0
    ? supply + others.filter((value) => value < 0).reduce((sum, value) => sum + value, 0)
    : supply + others.reduce((sum, value) => sum + value, 0);
  return round4(clamp(total, resolveAdjustmentFloor(limits, liquidation), limits.marketLimit));
}

// Firma u krizi pretvara slobodnu zalihu iznad jednog poteza prognoze u novac (REQ-SW-189).
function resolveLiquiditySignal({ inCrisis, freeStock, forecast }) {
  return inCrisis && Number(freeStock || 0) > Math.ceil(Number(forecast || 0))
    ? { value: -DORMANCY_RULES.crisisLiquidityDiscount, reason: 'potreba za likvidnošću' }
    : { value: 0, reason: '' };
}

function stepTowards(current, target, step) {
  const delta = Number(target) - Number(current);
  return round4(Math.abs(delta) <= step ? target : Number(current) + Math.sign(delta) * step);
}

function describeAdjustment(adjustment, parts) {
  const entries = Object.values(parts ?? {}).filter((part) => part && part.reason && Number(part.value) !== 0);
  entries.sort((left, right) => Math.abs(right.value) - Math.abs(left.value));
  const percent = `${adjustment > 0 ? '+' : ''}${Math.round(adjustment * 1000) / 10}%`;
  return entries.length > 0 ? `${percent}: ${entries[0].reason}` : `${percent}: uravnoteženo tržište`;
}

function resolveTotalAdjustment(marketAdjustment, termsAdjustment, limits) {
  return round4(clamp(Number(marketAdjustment) + Number(termsAdjustment), limits.floor, limits.ceiling));
}

function resolveUnitPrice(baseValue, totalAdjustment) {
  return Number(baseValue) * (1 + Number(totalAdjustment));
}

export {
  describeAdjustment,
  resolveAdjustmentFloor,
  resolveCompetitionSignal,
  resolveCostSignal,
  resolveLaunchSignal,
  resolveLiquiditySignal,
  resolveObsolescenceSignal,
  resolvePriceLimits,
  resolveSupplyDemandSignal,
  resolveTargetAdjustment,
  resolveTotalAdjustment,
  resolveUnitPrice,
  stepTowards
};
