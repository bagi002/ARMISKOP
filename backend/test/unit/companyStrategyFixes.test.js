import assert from 'node:assert/strict';
import test from 'node:test';
import { decideBoard } from '../../src/companies/agent/agentDecisionPolicy.js';
import { resolveOptionUtility } from '../../src/companies/agent/agentGoals.js';
import { buildStrategicOptions } from '../../src/companies/agent/agentStrategicOptions.js';
import { executeProductionTurn } from '../../src/companies/productionSchedulePolicy.js';
import { isEstablishedSuccessor, isLiveSuccessor } from '../../src/companies/successorPolicy.js';

const WEIGHTS = { profit: 0.3, growth: 0.25, safety: 0.15, reliability: 0.1, innovation: 0.2 };
const PARAMS = {
  successorThreshold: 0.55, riskAversion: 1, researchShare: 0.25, categoryEntryThreshold: 0.3, maxCategories: 3, portfolioWidth: 6,
  targetUtilization: 0.85, investmentShare: 0.3, paybackTarget: 12, optimismCorrection: 1
};

function product(overrides = {}) {
  return {
    id: 1, name: 'T-1', category: 'tanks', phase: 'maturity', productionStatus: 'regular', variant: 'base', level: 0.3, sni: 0.7,
    sniParts: { techGap: 0.1 }, price: 1000, unitCost: 700, workPoints: 10, forecast: 1, soldOutTurns: 0, backlogTurns: 0, ...overrides
  };
}

function snapshot(overrides = {}) {
  return {
    turn: 20, company: { id: 1, cash: 500000, status: 'healthy' },
    finance: { developmentFund: 200000, freeCash: 400000, operatingProfit4: 10000 },
    products: [product()], projects: [], harvestedCategories: [], lastCategoryEntryTurn: -99,
    lines: [{ id: 1, category: 'tanks', state: 'active', capacityPoints: 100, createdTurn: -20, investmentValue: 50000 }],
    competencies: [{ category: 'tanks', techLevel: 0.32, hasLines: true }],
    market: { categories: {}, buyersPreferPrice: {} }, ...overrides
  };
}

const byType = (options, type) => options.filter((option) => option.type === type);

test('REQ-SW-198 development utility is finite and chosen by the board', () => {
  const options = buildStrategicOptions(snapshot(), PARAMS, WEIGHTS);
  const development = byType(options, 'START_PRODUCT_DEVELOPMENT');
  assert.ok(development.length > 0);
  assert.ok(development.every((option) => Number.isFinite(option.utility)));
  assert.ok(development.some((option) => option.recommended && option.utility > 0));
  const decision = decideBoard(development, { researchBudget: 0, inCrisis: false, learningEnabled: false });
  assert.ok(decision.actions.some((action) => action.type === 'START_PRODUCT_DEVELOPMENT'));
});

test('REQ-SW-198 invalid utility input yields -1', () => {
  assert.equal(resolveOptionUtility({ benefits: { growth: 0.5 }, weights: WEIGHTS, risk: Number.NaN }), -1);
});

test('REQ-SW-199 research is skipped when tech is already well ahead of products', () => {
  const ahead = snapshot({ competencies: [{ category: 'tanks', techLevel: 0.5, hasLines: true }] });
  assert.equal(byType(buildStrategicOptions(ahead, PARAMS, WEIGHTS), 'ALLOCATE_RESEARCH').length, 0);
  assert.ok(byType(buildStrategicOptions(snapshot(), PARAMS, WEIGHTS), 'ALLOCATE_RESEARCH').length > 0);
  const negative = [{ optionId: 'r', type: 'ALLOCATE_RESEARCH', recommended: true, utility: -0.01, amount: 10 }];
  assert.equal(decideBoard(negative, { researchBudget: 100, inCrisis: false, learningEnabled: false }).actions.length, 0);
});

test('REQ-SW-200 category entry risk grows with cost share of cash', () => {
  const rich = byType(buildStrategicOptions(snapshot({ company: { id: 1, cash: 5e7, status: 'healthy' } }), { ...PARAMS, categoryEntryThreshold: 0 }, WEIGHTS), 'ENTER_CATEGORY');
  const poor = byType(buildStrategicOptions(snapshot({ company: { id: 1, cash: 1000, status: 'healthy' } }), { ...PARAMS, categoryEntryThreshold: 0 }, WEIGHTS), 'ENTER_CATEGORY');
  assert.ok(rich.length > 0 && poor.length === rich.length);
  rich.forEach((option, index) => assert.ok(option.utility > poor[index].utility));
});

test('REQ-SW-201 only an established base variant replaces its predecessor', () => {
  const base = { id: 1 };
  assert.equal(isEstablishedSuccessor({ predecessorId: 1, variant: 'base', phase: 'trial' }, base), false);
  assert.equal(isEstablishedSuccessor({ predecessorId: 1, variant: 'base', phase: 'growth' }, base), true);
  assert.equal(isEstablishedSuccessor({ predecessorId: 1, variant: 'economy', phase: 'growth' }, base), false);
  assert.equal(isLiveSuccessor({ predecessorId: 1, variant: 'base', phase: 'trial' }, base), true);
  assert.equal(isLiveSuccessor({ predecessorId: 1, variant: 'base', phase: 'archived' }, base), false);
});

test('REQ-SW-201 one project per product and no new version while a successor is live', () => {
  const busy = snapshot({ projects: [{ status: 'active', baseProductId: 1, projectType: 'family' }] });
  assert.equal(byType(buildStrategicOptions(busy, PARAMS, WEIGHTS), 'START_PRODUCT_DEVELOPMENT').length, 0);
  const live = snapshot({ products: [product({ liveSuccessor: true })] });
  const types = byType(buildStrategicOptions(live, PARAMS, WEIGHTS), 'START_PRODUCT_DEVELOPMENT').map((option) => option.projectType);
  assert.ok(!types.includes('upgrade') && !types.includes('family'));
});

test('REQ-SW-201 trial batch is funded from committed money before stock', () => {
  const productsById = new Map([[1, { id: 1, family: 'A', category: 'tanks', workPoints: 10, phase: 'trial' }], [2, { id: 2, family: 'B', category: 'tanks', workPoints: 10, phase: 'maturity' }]]);
  const result = executeProductionTurn({
    lines: [{ id: 1, category: 'tanks', availablePoints: 100, currentProductId: 1 }],
    orders: [{ id: 1, productId: 2, remaining: 5, unitCost: 100 }, { id: 2, productId: 1, remaining: 2, unitCost: 100 }],
    productsById, budget: { contract: 200, stock: 0 }
  });
  assert.equal(result.orders.find((order) => order.productId === 1).completedNow, 2);
  assert.equal(result.remainingFunds.contract, 0);
});

test('REQ-SW-202 no new line expansion while one is still being built', () => {
  const shortage = { products: [product({ soldOutTurns: 3 })] };
  assert.equal(byType(buildStrategicOptions(snapshot(shortage), PARAMS, WEIGHTS), 'START_LINE_INVESTMENT').length, 1);
  const building = snapshot({ ...shortage, lines: [...snapshot().lines, { id: 2, category: 'tanks', state: 'building', capacityPoints: 5, createdTurn: 10, investmentValue: 1000 }] });
  assert.equal(byType(buildStrategicOptions(building, PARAMS, WEIGHTS), 'START_LINE_INVESTMENT').length, 0);
});

test('REQ-SW-202 short backlog is not a bottleneck', () => {
  const short = snapshot({ products: [product({ backlogUnits: 30, canProduce: true, leadTimeTurns: 1 })] });
  assert.equal(byType(buildStrategicOptions(short, PARAMS, WEIGHTS), 'START_LINE_INVESTMENT').length, 0);
  const long = snapshot({ products: [product({ backlogUnits: 30, canProduce: true, leadTimeTurns: 4 })] });
  assert.equal(byType(buildStrategicOptions(long, PARAMS, WEIGHTS), 'START_LINE_INVESTMENT').length, 1);
});
