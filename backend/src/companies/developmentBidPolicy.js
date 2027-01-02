import { CAPACITY_RULES } from './companyConstants.js';
import { compactSchedule, planProductionSchedule } from './leadTimePolicy.js';
import { resolveReferenceProduct } from './productCostPolicy.js';
import { resolveBaseValue, resolveDesignStats, resolveProductLevel, resolveWorkPoints } from './productDesignPolicy.js';
import { describeUnmetCriteria, designSpecialModel, meetsTenderCriteria, resolveReachStats } from './specialModelPolicy.js';
import { resolveProjectCost, resolveProjectTurns } from './successorPolicy.js';
import { resolveCategoryEntry } from './technologyPolicy.js';

// Ponude sa razvojem na tenderu: nova linija firme koja tek ulazi u kategoriju (REQ-SW-288) i poseban model
// firme koja kategoriju vec proizvodi (REQ-SW-1485).
const DEVELOPMENT_BID = Object.freeze({
  pricePremium: 0.2,
  amortizedEntryShare: 0.5,
  minAdvanceOfEntry: 0.3,
  ownCashShare: 0.5,
  maxAdvanceShare: 0.6,
  // Prvi potez posle projekta je postavljanje linije i proba; serije krecu potez kasnije.
  rampTurns: 2
});

function decline(reason) {
  return { ok: false, reason };
}

function declineUnreachable(tender, techLevel) {
  return decline(`ni poseban model ne bi ispunio uslove: ${describeUnmetCriteria({ category: tender.category, ...resolveReachStats(tender.category, techLevel) }, tender)}`);
}

// Cijena pokriva osnovicu (sa penalom preko granice), dodatak za narudzbu i dio razvoja; avans pokriva dio troska.
function priceDevelopmentBid({ tender, stats, cash, projectCost }) {
  const baseValue = resolveBaseValue({ category: tender.category, ...stats });
  const unitPrice = Math.round(baseValue * (1 + DEVELOPMENT_BID.pricePremium) + (projectCost * DEVELOPMENT_BID.amortizedEntryShare) / tender.quantity);
  const totalValue = unitPrice * tender.quantity;
  const wanted = Math.max(projectCost * DEVELOPMENT_BID.minAdvanceOfEntry, projectCost - Number(cash || 0) * DEVELOPMENT_BID.ownCashShare);
  const advanceAmount = Math.round(Math.min(wanted, totalValue * DEVELOPMENT_BID.maxAdvanceShare));
  if (Number(cash || 0) + advanceAmount < projectCost) return null;
  return { unitPrice, totalValue, advanceAmount, advanceShare: Number((advanceAmount / totalValue).toFixed(4)) };
}

function toBid({ tender, stats, pricing, firstDeliveryTurn, lastDeliveryTurn, details }) {
  return {
    ok: true,
    bid: {
      kind: 'development', quantity: tender.quantity, ...pricing, firstDeliveryTurn, lastDeliveryTurn,
      attack: stats.attack, defense: stats.defense, health: stats.health, details
    }
  };
}

function designDetails(design) {
  return {
    level: design.level, mix: design.mix, position: design.position,
    overLimitShare: design.overLimitShare, overLimitSurcharge: design.overLimitSurcharge
  };
}

// Obican prvi model firme koja ulazi u kategoriju; ako ne ispunjava uslove, firma cilja uslove tendera uz skuplji razvoj.
function designEntryModel(tender, entryLevel) {
  const level = resolveProductLevel(entryLevel, 'standard');
  const stats = resolveDesignStats(tender.category, level, 'balanced');
  if (meetsTenderCriteria({ category: tender.category, ...stats }, tender)) {
    return { level, mix: 'balanced', position: 'standard', stats, costMultiplier: 1, extraTurns: 0, overLimitShare: 0, overLimitSurcharge: 0 };
  }
  return designSpecialModel(tender, entryLevel);
}

// Firma bez proizvodnje u kategoriji nudi razvoj: veca cena i avans koji pokriva deo troska ulaska.
// costFactor: zavodi za raketnu tehniku države naručioca snižavaju trošak razvoja (REQ-SW-1724).
function resolveDevelopmentBid({ tender, competencies, cash, turn, costFactor = 1 }) {
  const entry = resolveCategoryEntry(competencies, tender.category);
  const design = designEntryModel(tender, entry.level);
  if (!design) return declineUnreachable(tender, entry.level);

  const { stats } = design;
  const reference = resolveReferenceProduct(tender.category);
  const effortCost = design.costMultiplier > 1 ? resolveProjectCost('special', tender.category, design.costMultiplier - 1) : 0;
  const developmentCost = resolveProjectCost('category', tender.category, entry.costMultiplier) + effortCost;
  // Linija (moduli) nije razvoj, pa je zavodi ne pojeftinjuju.
  const entryCost = developmentCost * costFactor + reference.moduleInvestment * CAPACITY_RULES.entryModuleShare;
  const projectTurns = resolveProjectTurns('category', entry.costMultiplier) + design.extraTurns;
  const linePoints = reference.modulePoints * CAPACITY_RULES.entryModuleShare;
  const unitsPerTurn = Math.max(1, Math.floor(linePoints / Math.max(1, resolveWorkPoints({ category: tender.category, ...stats }))));
  const firstDeliveryTurn = turn + projectTurns + DEVELOPMENT_BID.rampTurns;
  const lastDeliveryTurn = firstDeliveryTurn + Math.ceil(tender.quantity / unitsPerTurn) - 1;
  if (tender.deadlineTurn && lastDeliveryTurn > tender.deadlineTurn) return decline(`razvoj i proizvodnja traju ${lastDeliveryTurn - turn} poteza`);

  const pricing = priceDevelopmentBid({ tender, stats, cash, projectCost: entryCost });
  if (!pricing) return decline('ni uz avans nema dovoljno novca za ulazak u kategoriju');
  return toBid({
    tender, stats, pricing, firstDeliveryTurn, lastDeliveryTurn,
    details: {
      mode: 'entry', entryCost: Math.round(entryCost), projectTurns, unitsPerTurn, entryLevel: entry.level,
      sourceCategory: entry.sourceCategory, costMultiplier: entry.costMultiplier, ...designDetails(design)
    }
  });
}

// Firma koja vec proizvodi kategoriju razvija model po uslovima tendera na svojim linijama, iza potpisanih ugovora.
function resolveSpecialModelBid({ tender, techLevel, cash, turn, freeTimeline, costFactor = 1 }) {
  const design = designSpecialModel(tender, techLevel);
  if (!design) return declineUnreachable(tender, techLevel);

  const projectCost = resolveProjectCost('special', tender.category, design.costMultiplier) * costFactor;
  const projectTurns = resolveProjectTurns('special') + design.extraTurns;
  const { schedule, unscheduled } = planProductionSchedule({
    freeTimeline, workPoints: resolveWorkPoints(design.stats), quantity: tender.quantity, needsSetup: true, currentTurn: turn, startOffset: projectTurns
  });
  if (unscheduled > 0) return decline(`poseban model može, ali linije stižu da naprave najviše ${tender.quantity - unscheduled} kom.`);
  const batches = compactSchedule(schedule);
  const lastDeliveryTurn = batches[batches.length - 1].turn;
  if (tender.deadlineTurn && lastDeliveryTurn > tender.deadlineTurn) return decline(`razvoj posebnog modela i proizvodnja traju ${lastDeliveryTurn - turn} poteza`);

  const pricing = priceDevelopmentBid({ tender, stats: design.stats, cash, projectCost });
  if (!pricing) return decline('ni uz avans nema dovoljno novca za razvoj posebnog modela');
  return toBid({
    tender, stats: design.stats, pricing, firstDeliveryTurn: batches[0].turn, lastDeliveryTurn,
    details: {
      mode: 'special', entryCost: Math.round(projectCost), projectTurns, techLevel,
      // Rok serije se racuna od kraja razvoja, pa kasniji izbor ponude pomjera sve serije.
      batches: batches.map((batch) => ({ offset: batch.turn - turn - projectTurns, quantity: batch.quantity })), ...designDetails(design)
    }
  });
}

export { DEVELOPMENT_BID, resolveDevelopmentBid, resolveSpecialModelBid };
