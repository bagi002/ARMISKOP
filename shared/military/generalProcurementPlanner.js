import { WEAPON_CATEGORY_ORDER } from '../weapons/unitFormationPolicy.js';
import { activeUnits } from './generalLogisticsPlanner.js';
import { HEAVY_UNIT_TYPES, sumReserveSoldierNeeds } from './generalReserveNeeds.js';

const MAX_TENDER_QUANTITY = 5000;

// Modernizacija i kupovina (REQ-SW-397). army.offers: { kategorija: { productId, name, price, points, maxQuantity } }
// (najvise poena po cijeni); army.stacks[].quote: { unitCost, pointsGain } ili null kada je nivo 3.
function pricePerPoint(offer) {
  return offer && offer.points > 0 ? offer.price / offer.points : null;
}

function planModernize(army, params) {
  let budget = Math.max(0, army.spendable) * params.budgetSharePercent / 100;
  const candidates = army.stacks.map((stack) => {
    const offerPpp = pricePerPoint(army.offers[stack.category]);
    if (!stack.quote || stack.quote.pointsGain <= 0 || offerPpp === null || stack.inTransit) return null;
    const ppp = stack.quote.unitCost / stack.quote.pointsGain;
    return ppp <= params.priceFactor * offerPpp ? { stack, ppp, ratio: ppp / offerPpp } : null;
  }).filter(Boolean).sort((left, right) => left.ratio - right.ratio);
  const actions = [];
  const skipped = [];
  let unaffordable = 0;
  for (const { stack, ratio } of candidates) {
    const quantity = Math.min(stack.quantity, Math.floor(budget / stack.quote.unitCost));
    if (quantity <= 0) {
      unaffordable += 1;
      continue;
    }
    const cost = quantity * stack.quote.unitCost;
    budget -= cost;
    actions.push({
      stackId: stack.id, quantity, cost, name: stack.name, level: stack.modernizationLevel,
      reason: `${stack.name} x${quantity}: cijena po poenu ${Math.round(ratio * 100)}% novog`
    });
  }
  if (unaffordable > 0) skipped.push(`${unaffordable} isplativih modernizacija ceka budzet (raspolozivo ${Math.round(Math.max(0, army.spendable))})`);
  return { actions, skipped };
}

// Potreba po kategoriji: manjak formacijske tablice aktivnih jedinica; puske dobijaju i vojnike koje trazi tesko
// naoruzanje iz Rezerve (nove jedinice, REQ-SW-397), a nove jedinice po sastavu vojske (army.forceWeapons,
// REQ-SW-463, REQ-SW-498) traze naoruzanje svog roda.
function resolveFormationNeeds(army) {
  const needs = Object.fromEntries(WEAPON_CATEGORY_ORDER.map((category) => [category, 0]));
  activeUnits(army).forEach((group) => {
    if (!group.capacity) return;
    WEAPON_CATEGORY_ORDER.forEach((category) => {
      needs[category] += Math.max(0, (group.capacity[category] ?? 0) - (group.counts[category] ?? 0));
    });
  });
  needs.small_arms += sumReserveSoldierNeeds(army.reserveCounts);
  if (army.forceWeapons) WEAPON_CATEGORY_ORDER.forEach((category) => { needs[category] += army.forceWeapons[category] ?? 0; });
  else needs.small_arms += army.forceRifles ?? 0;
  return needs;
}

// Potreba umanjena za Rezervu i neisporucene ugovore.
function resolveFormationGaps(army, { includePending = true } = {}) {
  const gaps = resolveFormationNeeds(army);
  WEAPON_CATEGORY_ORDER.forEach((category) => {
    const pending = includePending ? army.pendingByCategory[category] ?? 0 : 0;
    gaps[category] = Math.max(0, gaps[category] - (army.reserveCounts[category] ?? 0) - pending);
  });
  return gaps;
}

// Otkaz ugovora cije serije kasne bar lateTurns poteza (REQ-SW-449); otkazana kolicina se kupuje sledeceg poteza.
function planCancelLate(army, params) {
  if (!params.cancelLate) return [];
  return (army.lateContracts ?? []).filter((contract) => contract.lateTurns >= params.lateTurns).map((contract) => ({
    kind: 'cancel', contractId: contract.contractId, name: contract.name,
    reason: `Otkaz ugovora ${contract.name} (${contract.category}): serija kasni ${contract.lateTurns} poteza`
  }));
}

// Tender (REQ-SW-448) kada market nema ponudu ili ne moze isporuciti cijeli manjak; jedan otvoren tender po kategoriji.
function planTender(army, params, category, rest, budget) {
  if (!params.useTenders || rest < params.tenderMinQuantity || budget <= 0) return null;
  if ((army.openTenderCategories ?? []).includes(category)) return null;
  const quantity = Math.min(rest, params.maxQuantityPerOrder, MAX_TENDER_QUANTITY);
  return {
    kind: 'tender', category, quantity, deadlineInTurns: params.tenderDeadlineTurns, name: `Tender ${category}`,
    reason: `Tender ${category} x${quantity} (market ne pokriva manjak ${rest}), rok ${params.tenderDeadlineTurns} poteza`
  };
}

// Kljucno naoruzanje planiranih rodova (army.forceUnits, REQ-SW-498) kupuje se prvo, inace ga puske i oklop
// uvijek pretekne u budzetu i RV/PVO nikad ne nastanu.
function resolveBuyOrder(army) {
  const first = (army.forceUnits ?? []).map((unitType) => HEAVY_UNIT_TYPES.find((entry) => entry.unitType === unitType)?.category)
    .filter(Boolean);
  return [...new Set([...first, ...WEAPON_CATEGORY_ORDER])];
}

function planBuy(army, params) {
  let budget = Math.max(0, army.spendable) * params.budgetSharePercent / 100;
  const gaps = resolveFormationGaps(army);
  const actions = planCancelLate(army, params);
  const skipped = [];
  for (const category of resolveBuyOrder(army)) {
    if (gaps[category] <= 0) continue;
    const offer = army.offers[category];
    const quantity = offer ? Math.min(gaps[category], offer.maxQuantity, params.maxQuantityPerOrder, Math.floor(budget / offer.price)) : 0;
    if (quantity > 0) {
      budget -= quantity * offer.price;
      actions.push({
        kind: 'buy', category, productId: offer.productId, quantity, estimate: quantity * offer.price, name: offer.name,
        reason: `${offer.name} x${quantity} za manjak ${gaps[category]} (${category})`
      });
    }
    const supply = offer ? Math.min(gaps[category], offer.maxQuantity, params.maxQuantityPerOrder) : 0;
    const tender = planTender(army, params, category, gaps[category] - supply, budget);
    if (tender) actions.push(tender);
    else if (!offer) skipped.push(`${category}: nema ponude na marketu`);
    else if (quantity <= 0) skipped.push(`${offer.name}: nema budzeta (manjak ${gaps[category]})`);
  }
  return { actions, skipped };
}

export { planBuy, planModernize, pricePerPoint, resolveFormationGaps, resolveFormationNeeds };
