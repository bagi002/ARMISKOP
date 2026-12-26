import assert from 'node:assert/strict';
import test from 'node:test';
import { validateBoardDecision } from '../../src/companies/agent/agentActionValidator.js';
import { decideBoard } from '../../src/companies/agent/agentDecisionPolicy.js';
import { canAdjustParameter, resolveParameterAdjustments } from '../../src/companies/agent/parameterAdaptationPolicy.js';
import { buildExperimentCandidates } from '../../src/companies/agent/policyExperimentPolicy.js';
import { clampParameterValue } from '../../src/companies/agentParameterCatalog.js';
import { judgeExperiment } from '../../src/companies/agent/policyExperimentPolicy.js';
import { resolveAcceptance, updateAcceptance, updateOptimism } from '../../src/companies/agent/estimateLearning.js';
import { resolveBuyerClass, resolveClassTerms } from '../../src/companies/buyerRiskPolicy.js';
import { resolvePaybackTurns } from '../../src/companies/capacityPolicy.js';
import { composeContractPackages } from '../../src/companies/contractOfferComposer.js';
import { updateDemandForecast } from '../../src/companies/demandForecastPolicy.js';
import { resolveLifecyclePhase } from '../../src/companies/lifecyclePolicy.js';
import { resolvePriceLimits, resolveTargetAdjustment, stepTowards } from '../../src/companies/marketPricePolicy.js';
import { listFamilies, pickFamily, resolveVariantName, resolveVersionName } from '../../src/companies/names/nameRegistry.js';
import { resolveReferenceProduct, resolveUnitCost } from '../../src/companies/productCostPolicy.js';
import { resolveDesignStats, validateStatsWithinCategory } from '../../src/companies/productDesignPolicy.js';
import { executeProductionTurn } from '../../src/companies/productionSchedulePolicy.js';
import { applyTechGain, resolveUpgradeGain } from '../../src/companies/technologyPolicy.js';

const limits = resolvePriceLimits({});

test('reference products and costs match the plan (Dodatak A, 7.10)', () => {
  const tanks = resolveReferenceProduct('tanks');
  assert.equal(Math.round(tanks.baseValue), 21570);
  assert.equal(Math.round(tanks.unitCost), 15099);
  assert.equal(Math.round(resolveUnitCost({ category: 'tanks', attack: 95, defense: 110, health: 120 })), 18365);
});

test('designed stats always stay within category limits', () => {
  for (const category of ['tanks', 'aircraft', 'pvo', 'armored_vehicles', 'artillery', 'helicopters']) {
    for (const level of [0, 0.2, 0.45, 0.9, 1]) {
      for (const mix of ['balanced', 'attack', 'defense']) {
        assert.equal(validateStatsWithinCategory(category, resolveDesignStats(category, level, mix)), null);
      }
    }
  }
});

test('real designations: versions, variants and generated families without Mk', () => {
  const t72 = listFamilies('tanks', 'eastern').find((family) => family.root === 'T-72');
  assert.deepEqual([0, 1, 2, 3, 4].map((index) => resolveVersionName(t72, index, 'eastern', 'tanks')), ['T-72', 'T-72A', 'T-72B', 'T-72B3', 'T-72M']);
  assert.equal(resolveVariantName('M1A2 Abrams', 'economy'), 'M1A2E Abrams');
  assert.equal(resolveVariantName('Leopard 2A4', 'specialized'), 'Leopard 2A4S');
  const used = new Set(listFamilies('tanks', 'eastern').map((family) => family.root));
  assert.equal(pickFamily('tanks', 'eastern', used).root, 'T-94');
  const allNames = ['tanks', 'aircraft', 'pvo', 'armored_vehicles', 'artillery', 'helicopters']
    .flatMap((category) => ['eastern', 'western', 'european'].flatMap((style) => listFamilies(category, style).flatMap((family) => family.versions)));
  assert.ok(allNames.every((name) => !/\bMk/.test(name)), 'nijedan naziv ne koristi Mk');
});

test('contract packages reproduce the plan example (534.000; prepaid discount by financing turns)', () => {
  const packages = composeContractPackages({
    currentTurn: 10, quantity: 20, product: { baseValue: 26700, marketAdjustment: 0 }, stock: { freeQuantity: 8, unitBaseValue: 26700 },
    limits, buyerTerms: { minAdvance: 0.3, maxInstallments: 4, maxTermTurns: 12, prepayOnly: false }, preferredAdvance: 0.3,
    loyaltyDiscount: 0, negotiatedDiscount: 0, desired: {},
    planProduction: () => ({ schedule: [{ turn: 11, quantity: 6 }, { turn: 12, quantity: 6 }], unscheduled: 0 })
  });
  const standard = packages.find((pkg) => pkg.key === 'mixed_standard');
  assert.equal(Math.round(standard.totalValue), 534000);
  assert.deepEqual(standard.payments.map((payment) => Math.round(payment.amount)), [309720, 112140, 112140]);
  // 100% unaprijed: -(1 - 0,3) x potezi do roka x 2% -> -1,4% za seriju za 1 potez i -2,8% za 2 poteza (REQ-SW-191).
  assert.equal(Math.round(packages.find((pkg) => pkg.key === 'mixed_prepaid').totalValue), 527272);
});

test('price floor never goes below -19% and moves at most 2 pp per turn', () => {
  const extreme = resolvePriceLimits({ totalFloor: -0.5, totalCeiling: 0.9 });
  assert.equal(extreme.floor, -0.19);
  assert.equal(extreme.ceiling, 0.3);
  assert.equal(stepTowards(0, -0.1, limits.step), -0.02);
  const target = resolveTargetAdjustment({ supply: { value: -0.06 }, competition: { value: 0.02 }, cost: { value: 0.02 } }, limits);
  assert.equal(target, -0.06, 'pozitivni faktori ne ponistavaju popust za visak');
});

test('payback follows preparation, ramp-up and full operation (plan 10.8)', () => {
  assert.equal(resolvePaybackTurns({ investment: 56000, unitsPerTurn: 4, unitMargin: 3000, maintenancePerTurn: 1120 }), 8);
  assert.equal(resolvePaybackTurns({ investment: 56000, unitsPerTurn: 4, unitMargin: 3000, maintenancePerTurn: 1120, demandShare: 0.75 }), 10);
});

test('production spends work on contracts first and carries partial work', () => {
  const productsById = new Map([[1, { id: 1, family: 'T-72', category: 'tanks', workPoints: 300 }], [2, { id: 2, family: 'T-72', category: 'tanks', workPoints: 300 }]]);
  const result = executeProductionTurn({
    lines: [{ id: 1, category: 'tanks', availablePoints: 1000, currentProductId: 1 }],
    orders: [
      { id: 1, productId: 2, remaining: 5, carriedWork: 0, unitCost: 100, contractBatchId: null },
      { id: 2, productId: 1, remaining: 2, carriedWork: 0, unitCost: 100, contractBatchId: 7, dueTurn: 3 }
    ],
    productsById,
    budget: { contract: 10000, stock: 10000 }
  });
  assert.equal(result.orders.find((order) => order.id === 2).completedNow, 2);
  assert.equal(result.orders.find((order) => order.id === 1).completedNow, 1);
  assert.ok(result.orders.find((order) => order.id === 1).carriedWork > 0);
});

test('buyer classes raise advance requirements', () => {
  assert.equal(resolveBuyerClass(0.95, 0.2), 'A');
  assert.equal(resolveBuyerClass(0.82, 0.2), 'B');
  assert.equal(resolveClassTerms('B', 0.3).minAdvance, 0.4);
  assert.equal(resolveClassTerms('D', 0.3).prepayOnly, true);
});

test('learning: forecast censoring, acceptance window, optimism bounds and tech cap', () => {
  assert.equal(updateDemandForecast(8, 0, 0.25), 6);
  assert.equal(updateDemandForecast(8, 2, 0.25, { censored: true }), 8);
  let estimate = null;
  for (let index = 0; index < 40; index += 1) estimate = updateAcceptance(estimate, index % 2 === 0);
  assert.equal(estimate.samples, 32);
  assert.equal(resolveAcceptance(estimate).probability, 0.5);
  assert.equal(updateOptimism(0.61, 0), 0.4575);
  let competency = { category: 'tanks', techLevel: 0.45, peakLevel: 0.45, gains: [] };
  for (let turn = 1; turn <= 4; turn += 1) competency = applyTechGain(competency, resolveUpgradeGain(competency.techLevel), turn);
  assert.ok(competency.techLevel <= 0.45 + 0.12 + 1e-9);
});

test('experiment verdict keeps only measurable improvements', () => {
  const experiment = { baseline: 100, baselineScore: 0.5 };
  assert.equal(judgeExperiment({ experiment, metricAfter: 110, scoreAfter: 0.5, onTimeRate: 1, disturbed: false }).verdict, 'kept');
  assert.equal(judgeExperiment({ experiment, metricAfter: 102, scoreAfter: 0.5, onTimeRate: 1, disturbed: false }).verdict, 'reverted');
  assert.equal(judgeExperiment({ experiment, metricAfter: 200, scoreAfter: 0.5, onTimeRate: 1, disturbed: true }).verdict, 'unreliable');
});

test('validator accepts only offered options within range and one capital project', () => {
  const options = [
    { optionId: 'price:1', type: 'SET_TARGET_ADJUSTMENT', min: -0.05, max: 0.03, recommended: -0.01 },
    { optionId: 'invest:tanks', type: 'START_LINE_INVESTMENT', investment: 100, affordable: true },
    { optionId: 'dev:1:upgrade', type: 'START_PRODUCT_DEVELOPMENT', cost: 50 }
  ];
  const result = validateBoardDecision({ actions: [
    { type: 'SET_TARGET_ADJUSTMENT', optionId: 'price:1', value: 0.2, reason: '' },
    { type: 'START_LINE_INVESTMENT', optionId: 'invest:tanks', value: null, reason: '' },
    { type: 'START_PRODUCT_DEVELOPMENT', optionId: 'dev:1:upgrade', value: null, reason: '' },
    { type: 'ENTER_CATEGORY', optionId: 'enter:pvo', value: null, reason: '' }
  ] }, options, { capitalBudget: 1000, researchBudget: 0, isAnnualReview: false });
  assert.deepEqual(result.results.map((entry) => entry.status), ['rejected', 'approved', 'rejected', 'rejected']);
});

test('falling forecast means decline only while the product loses share in a stable category', () => {
  const base = { phase: 'maturity', currentTurn: 20, launchedTurn: 2, forecastTrend: -4, techGap: 0, productionStatus: 'regular' };
  assert.equal(resolveLifecyclePhase({ ...base, losingShare: false }), 'maturity');
  assert.equal(resolveLifecyclePhase({ ...base, losingShare: true }), 'decline');
  assert.equal(resolveLifecyclePhase({ ...base, phase: 'decline', losingShare: false, hasSignedContract: true }), 'maturity');
  assert.equal(resolveLifecyclePhase({ ...base, phase: 'decline', losingShare: false, hasSignedContract: false }), 'decline');
  assert.equal(resolveLifecyclePhase({ ...base, techGap: 0.12, losingShare: false }), 'decline');
});

test('market behaviour corrects agent parameters one step at a time', () => {
  const base = {
    closed: 0, signed: 0, rejected: 0, offerRejectRate: 0, avgMarginRate: 0.1,
    soldOutShare: 0, overstockShare: 0, shareNow: 0.3, shareBefore: 0.3, holdingCostShare: 0, paymentProblems: 0
  };
  const params = { minContractMargin: 0.08, preferredAdvance: 0.3, minimumAdvance: 0.25 };
  const byKey = (list) => Object.fromEntries(list.map((entry) => [entry.key, entry.direction]));
  assert.deepEqual(byKey(resolveParameterAdjustments({ ...base, closed: 5, signed: 1 }, params)), { concessionRate: 1, minContractMargin: -1, preferredAdvance: -1 });
  assert.deepEqual(byKey(resolveParameterAdjustments({ ...base, closed: 5, signed: 5, avgMarginRate: 0.12 }, params)), { concessionRate: -1, minContractMargin: 1 });
  assert.deepEqual(byKey(resolveParameterAdjustments({ ...base, soldOutShare: 0.5 }, params)), { priceAggressiveness: 1, stockTargetTurns: 1 });
  assert.deepEqual(byKey(resolveParameterAdjustments({ ...base, overstockShare: 0.5, shareNow: 0.1 }, params)), { priceAggressiveness: -1, stockTargetTurns: -1 });
  assert.deepEqual(byKey(resolveParameterAdjustments({ ...base, closed: 2, signed: 0, paymentProblems: 1 }, params)), { preferredAdvance: 1 });
  assert.deepEqual(byKey(resolveParameterAdjustments({ ...base, paymentProblems: 2 }, params)), { preferredAdvance: 1, minimumAdvance: 1 });
});

test('commercial learning respects margin ceiling and offerRejectRate', () => {
  const base = {
    closed: 5, signed: 5, rejected: 0, offerRejectRate: 0, avgMarginRate: 0.2,
    soldOutShare: 0, overstockShare: 0, shareNow: 0.3, shareBefore: 0.3, holdingCostShare: 0, paymentProblems: 0
  };
  const byKey = (list) => Object.fromEntries(list.map((entry) => [entry.key, entry.direction]));
  assert.equal(byKey(resolveParameterAdjustments(base, { minContractMargin: 0.24 })).minContractMargin, -1);
  assert.equal(byKey(resolveParameterAdjustments({
    ...base, closed: 4, signed: 4, rejected: 4, offerRejectRate: 0.5, avgMarginRate: 0.1
  }, { minContractMargin: 0.12 })).minContractMargin, -1);
  const atCeiling = byKey(resolveParameterAdjustments(base, { minContractMargin: 0.15 }));
  assert.equal(atCeiling.minContractMargin, undefined);
  assert.equal(atCeiling.priceAggressiveness, 1);
  assert.equal(atCeiling.concessionRate, -1);
});

test('parameters move every turn after a settle period, only inside logical bounds', () => {
  const row = { key: 'concessionRate', source: 'learning', updatedTurn: 10, cooldownUntil: null };
  assert.deepEqual([10, 11, 12].map((turn) => canAdjustParameter(row, turn)), [false, false, true]);
  assert.equal(canAdjustParameter({ ...row, source: 'initial' }, 10), true);
  assert.equal(canAdjustParameter(row, 12, new Set(['concessionRate'])), false);
  assert.equal(canAdjustParameter({ ...row, cooldownUntil: 14 }, 12), false);
  assert.equal(clampParameterValue('priceAggressiveness', 4.75), 4.75);
  assert.equal(clampParameterValue('priceAggressiveness', 9), 5);
  assert.equal(clampParameterValue('minContractMargin', -0.1), 0);
});

test('a reverted experiment step makes the next try go the opposite way', () => {
  const rows = [{ key: 'priceAggressiveness', value: 0.5, source: 'experiment', updatedTurn: 2, cooldownUntil: 6 }];
  const history = [{ paramKey: 'priceAggressiveness', status: 'reverted', oldValue: 0.5, newValue: 0.75 }];
  const [candidate] = buildExperimentCandidates(rows, 'profit', 8, history);
  assert.equal(candidate.key, 'priceAggressiveness');
  assert.equal(candidate.direction, -1);
  assert.equal(buildExperimentCandidates(rows, 'profit', 8, [{ ...history[0], status: 'kept' }])[0].direction, 1);
  assert.equal(buildExperimentCandidates(rows, 'profit', 5, history).length, 0, 'pauza posle vracenog koraka');
});

test('rules agent starts the suggested experiment only when learning is enabled', () => {
  const options = [{ optionId: 'experiment:concessionRate', type: 'START_POLICY_EXPERIMENT', recommended: true, label: 'Popustljivost',
    currentValue: 0.3, allowedValues: [0.25, 0.35], suggestedDirection: 1, reason: 'najslabiji cilj: growth', utility: 0.01 }];
  const on = decideBoard(options, { researchBudget: 0, inCrisis: false, learningEnabled: true });
  assert.deepEqual(on.actions.map((action) => [action.type, action.value]), [['START_POLICY_EXPERIMENT', 0.35]]);
  assert.equal(decideBoard(options, { researchBudget: 0, inCrisis: false, learningEnabled: false }).actions.length, 0);
});
