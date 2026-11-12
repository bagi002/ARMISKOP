import { CAPACITY_RULES } from './companyConstants.js';
import { resolveReferenceProduct } from './productCostPolicy.js';
import { resolveCombatPoints, resolveDesignStats, resolveProductLevel, resolveWorkPoints } from './productDesignPolicy.js';
import { resolveProjectCost, resolveProjectTurns } from './successorPolicy.js';
import { resolveCategoryEntry } from './technologyPolicy.js';
import { resolveWeaponPrice } from '../models/weaponPricingPolicy.js';

// Ponude na tenderu (REQ-SW-288, REQ-SW-289): kriterijumi, ponuda sa razvojem i ocena ponuda.
const DEVELOPMENT_BID = Object.freeze({
  pricePremium: 0.2,
  amortizedEntryShare: 0.5,
  minAdvanceOfEntry: 0.3,
  ownCashShare: 0.5,
  maxAdvanceShare: 0.6,
  // Prvi potez posle projekta je postavljanje linije i proba; serije krecu potez kasnije.
  rampTurns: 2
});
const SCORE_WEIGHTS = Object.freeze({ price: 0.55, speed: 0.2, quality: 0.15, advance: 0.1 });

function isMissing(value) {
  return value === null || value === undefined;
}

// Minimalni napad, odbrana, zdravlje i borbeni poeni po komadu (REQ-SW-296).
function meetsTenderCriteria(stats, tender) {
  const statsOk = [['attack', tender.minAttack], ['defense', tender.minDefense], ['health', tender.minHealth]]
    .every(([key, minimum]) => isMissing(minimum) || Number(stats[key] ?? 0) >= Number(minimum));
  return statsOk && (isMissing(tender.minPoints) || resolveCombatPoints({ ...stats, category: tender.category }) >= Number(tender.minPoints));
}

function decline(reason) {
  return { ok: false, reason };
}

// Firma bez proizvodnje u kategoriji nudi razvoj: veca cena i avans koji pokriva deo troska ulaska.
function resolveDevelopmentBid({ tender, competencies, cash, turn }) {
  const entry = resolveCategoryEntry(competencies, tender.category);
  const stats = resolveDesignStats(tender.category, resolveProductLevel(entry.level, 'standard'), 'balanced');
  if (!meetsTenderCriteria(stats, tender)) return decline('model koji moze da razvije ne ispunjava trazene statistike');

  const reference = resolveReferenceProduct(tender.category);
  const entryCost = resolveProjectCost('category', tender.category, entry.costMultiplier) + reference.moduleInvestment * CAPACITY_RULES.entryModuleShare;
  const projectTurns = resolveProjectTurns('category', entry.costMultiplier);
  const linePoints = reference.modulePoints * CAPACITY_RULES.entryModuleShare;
  const unitsPerTurn = Math.max(1, Math.floor(linePoints / Math.max(1, resolveWorkPoints({ category: tender.category, ...stats }))));
  const firstDeliveryTurn = turn + projectTurns + DEVELOPMENT_BID.rampTurns;
  const lastDeliveryTurn = firstDeliveryTurn + Math.ceil(tender.quantity / unitsPerTurn) - 1;
  if (tender.deadlineTurn && lastDeliveryTurn > tender.deadlineTurn) return decline(`razvoj i proizvodnja traju ${lastDeliveryTurn - turn} poteza`);

  const baseValue = resolveWeaponPrice({ category: tender.category, ...stats });
  const unitPrice = Math.round(baseValue * (1 + DEVELOPMENT_BID.pricePremium) + (entryCost * DEVELOPMENT_BID.amortizedEntryShare) / tender.quantity);
  const totalValue = unitPrice * tender.quantity;
  const wanted = Math.max(entryCost * DEVELOPMENT_BID.minAdvanceOfEntry, entryCost - Number(cash || 0) * DEVELOPMENT_BID.ownCashShare);
  const advanceAmount = Math.round(Math.min(wanted, totalValue * DEVELOPMENT_BID.maxAdvanceShare));
  if (Number(cash || 0) + advanceAmount < entryCost) return decline('ni uz avans nema dovoljno novca za ulazak u kategoriju');

  return {
    ok: true,
    bid: {
      kind: 'development', quantity: tender.quantity, unitPrice, totalValue, advanceAmount,
      advanceShare: Number((advanceAmount / totalValue).toFixed(4)), firstDeliveryTurn, lastDeliveryTurn, ...stats,
      details: { entryCost: Math.round(entryCost), projectTurns, unitsPerTurn, entryLevel: entry.level, sourceCategory: entry.sourceCategory, costMultiplier: entry.costMultiplier }
    }
  };
}

function statsSum(bid) {
  return Number(bid.attack ?? 0) + Number(bid.defense ?? 0) + Number(bid.health ?? 0);
}

// Ocena: 0,55 cena po komadu + 0,2 brzina poslednje isporuke + 0,15 kvalitet (u odnosu na najbolju ponudu)
// + 0,1 za manji avans; ponuda za manju kolicinu od trazene dobija srazmerno manju ocenu (REQ-SW-300).
function unitPriceOf(bid) {
  return Number(bid.totalValue) / Math.max(1, Number(bid.quantity));
}

function scoreTenderBids(bids, turn, requestedQuantity = null) {
  const valid = bids.filter((bid) => bid.status === 'offered');
  if (valid.length === 0) return bids;
  const cheapest = Math.min(...valid.map(unitPriceOf));
  const fastest = Math.min(...valid.map((bid) => Math.max(1, bid.lastDeliveryTurn - turn + 1)));
  const best = Math.max(1, ...valid.map(statsSum));
  return bids.map((bid) => {
    if (bid.status !== 'offered') return bid;
    const coverage = requestedQuantity ? Math.min(1, Number(bid.quantity) / Number(requestedQuantity)) : 1;
    const score = SCORE_WEIGHTS.price * (cheapest / Math.max(1, unitPriceOf(bid)))
      + SCORE_WEIGHTS.speed * (fastest / Math.max(1, bid.lastDeliveryTurn - turn + 1))
      + SCORE_WEIGHTS.quality * (statsSum(bid) / best)
      + SCORE_WEIGHTS.advance * (1 - Math.min(1, Number(bid.advanceShare ?? 0)));
    return { ...bid, score: Number((score * coverage).toFixed(4)) };
  });
}

export { DEVELOPMENT_BID, meetsTenderCriteria, resolveDevelopmentBid, scoreTenderBids };
