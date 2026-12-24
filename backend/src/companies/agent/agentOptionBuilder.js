import { buildProactiveCandidates } from '../proactiveOfferPolicy.js';
import { GOAL_LABELS } from '../companyProfiles.js';
import { resolveWeakestGoal } from './agentGoals.js';
import { buildExperimentCandidates } from './policyExperimentPolicy.js';
import { buildStrategicOptions } from './agentStrategicOptions.js';

// Sve opcije sjednice uprave jedne firme; agent (pravila) bira samo iz ove liste (plan 9.6, 9.7).
function priceOptions(snapshot) {
  const limit = snapshot.policy.limits.marketLimit;
  // Blagi poticaj rasta kad firma cesto odbija ponude ili ima slobodan kapacitet (REQ-SW-692).
  const pressureBoost = snapshot.commercialPressure ? 0.04 : 0;
  return snapshot.products.filter((product) => product.phase !== 'archived').map((product) => ({
    optionId: `price:${product.id}`,
    type: 'SET_TARGET_ADJUSTMENT',
    productId: product.id,
    productName: product.name,
    current: product.marketAdjustment,
    recommended: product.recommendedAdjustment,
    min: Number(Math.max(product.adjustmentFloor ?? -limit, product.recommendedAdjustment - 0.04).toFixed(4)),
    max: Number(Math.min(limit, product.recommendedAdjustment + 0.04).toFixed(4)),
    utility: pressureBoost,
    benefits: pressureBoost > 0 ? { growth: pressureBoost } : undefined,
    reason: pressureBoost > 0
      ? `${product.adjustmentReason}; komercijalni pritisak (odbijanja/iskorištenost)`
      : product.adjustmentReason
  }));
}

function productionOptions(snapshot) {
  return snapshot.products
    .filter((product) => product.productionStatus !== 'stopped' && product.phase !== 'trial'
      && (product.phase === 'decline' || product.portfolioClass === 'weak'))
    .map((product) => ({
      optionId: `stop:${product.id}`,
      type: 'STOP_NEW_PRODUCTION',
      productId: product.id,
      productName: product.name,
      recommended: Boolean(product.stopRecommended),
      utility: product.stopRecommended ? 0.05 : -0.02,
      reason: product.stopRecommended ? 'nova proizvodnja nije isplativa ili nasljednik preuzima prodaju' : 'proizvod u opadanju'
    }));
}

// U krizi firma nudi samo robu sa slobodne zalihe, bez nove proizvodnje (REQ-SW-189).
function proactiveOptions(snapshot, { stockOnly = false } = {}) {
  const products = snapshot.products
    .filter((product) => product.salesStatus !== 'withdrawn' && product.phase !== 'trial' && (!stockOnly || product.freeStock > 0))
    .map((product) => ({
      ...product,
      excessStock: Math.max(0, product.freeStock - Math.ceil(product.forecast * 1.5)),
      availableQuantity: stockOnly || product.phase === 'clearance' || product.dormant ? product.freeStock : Math.max(product.freeStock, 4)
    }));
  const pressureBoost = snapshot.commercialPressure ? 0.03 : 0;
  return buildProactiveCandidates({
    products, states: snapshot.buyers, currentTurn: snapshot.turn, openCount: snapshot.openProactiveOffers
  }).map((candidate, index) => ({
    optionId: `offer:${candidate.stateId}:${candidate.productId}`,
    type: 'SEND_PROACTIVE_OFFER',
    ...candidate,
    stateName: snapshot.buyers.find((buyer) => buyer.id === candidate.stateId)?.name ?? '',
    productName: snapshot.products.find((product) => product.id === candidate.productId)?.name ?? '',
    recommended: index === 0 || Boolean(snapshot.commercialPressure && index < 2),
    utility: 0.02 * candidate.score + pressureBoost,
    benefits: pressureBoost > 0 ? { growth: pressureBoost } : undefined
  }));
}

function experimentOptions(snapshot) {
  // Eksperimenti idu jedan za drugim: novi pocinje cim prethodni dobije presudu.
  if (snapshot.runningExperiment) return [];
  const weakest = resolveWeakestGoal(snapshot.kpis, snapshot.company.goals);
  return buildExperimentCandidates(snapshot.parameterRows, weakest, snapshot.turn, snapshot.experimentHistory).map((candidate) => ({
    optionId: `experiment:${candidate.key}`,
    type: 'START_POLICY_EXPERIMENT',
    paramKey: candidate.key,
    label: candidate.label,
    currentValue: candidate.currentValue,
    allowedValues: candidate.allowedValues,
    suggestedDirection: candidate.direction,
    recommended: candidate.suggested,
    utility: candidate.suggested ? 0.01 : 0,
    reason: candidate.suggested ? `najslabiji cilj: ${GOAL_LABELS[weakest] ?? weakest}` : 'dozvoljen eksperiment'
  }));
}

function buildBoardOptions(snapshot) {
  const params = snapshot.parameters;
  const weights = snapshot.company.goals;
  const inCrisis = snapshot.company.status === 'crisis';
  const strategic = buildStrategicOptions(snapshot, params, weights)
    .filter((option) => !inCrisis || option.type === 'SELL_LINE');

  return [
    ...priceOptions(snapshot),
    ...productionOptions(snapshot),
    ...strategic,
    ...proactiveOptions(snapshot, { stockOnly: inCrisis }),
    ...experimentOptions(snapshot)
  ];
}

export { buildBoardOptions };
