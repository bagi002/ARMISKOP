import assert from 'node:assert/strict';
import test from 'node:test';
import { lineSaleReason, resolvePivotSalvage } from '../../src/companies/agent/agentAssetOptions.js';
import { resolveCreditMovement, resolvePeriodInterest, resolveProductionFunding } from '../../src/companies/companyFinancePolicy.js';
import { resolveLifecyclePhase } from '../../src/companies/lifecyclePolicy.js';
import {
  resolveLiquiditySignal,
  resolvePriceLimits,
  resolveSupplyDemandSignal,
  resolveTargetAdjustment
} from '../../src/companies/marketPricePolicy.js';
import { resolveHarvestedCategories } from '../../src/companies/portfolioPolicy.js';

const limits = resolvePriceLimits({});

test('production keeps the operating reserve and draws credit only for this turn of contract work (REQ-SW-185)', () => {
  const short = resolveProductionFunding({ cash: 10000, creditRoom: 50000, contractWorkNow: 20000, contractReserve: 30000, operatingReserve: 3000, dueDebt: 0, allowStock: true });
  assert.deepEqual(short, { draw: 13000, contract: 20000, stock: 0 });

  const rich = resolveProductionFunding({ cash: 100000, creditRoom: 50000, contractWorkNow: 20000, contractReserve: 30000, operatingReserve: 3000, dueDebt: 0, allowStock: true });
  assert.equal(rich.draw, 0);
  assert.equal(rich.contract, 97000);
  assert.equal(rich.stock, 67000);
  assert.ok(rich.stock + 20000 <= rich.contract);

  const limited = resolveProductionFunding({ cash: 5000, creditRoom: 4000, contractWorkNow: 20000, contractReserve: 0, operatingReserve: 3000, dueDebt: 1000, allowStock: true });
  assert.deepEqual(limited, { draw: 4000, contract: 5000, stock: 0 });

  const crisis = resolveProductionFunding({ cash: 100000, creditRoom: 0, contractWorkNow: 0, contractReserve: 0, operatingReserve: 3000, dueDebt: 0, allowStock: false });
  assert.equal(crisis.stock, 0);
});

test('forced repayment above the credit limit never pushes cash below zero', () => {
  assert.equal(resolveCreditMovement({ cash: 1000, operatingReserve: 500, drawn: 60000, limit: 40000, contractNeed: 0 }).repay, 1000);
  assert.equal(resolveCreditMovement({ cash: -400, operatingReserve: 500, drawn: 60000, limit: 40000, contractNeed: 0 }).repay, 0);
  assert.equal(resolveCreditMovement({ cash: 90000, operatingReserve: 500, drawn: 60000, limit: 40000, contractNeed: 0 }).repay, 60000);
});

test('interest covers the opening balance and half of the credit drawn during the turn', () => {
  assert.equal(resolvePeriodInterest({ openingDrawn: 10000, drawnInTurn: 2000 }), 220);
  assert.ok(Math.abs(resolvePeriodInterest({ openingDrawn: 0, drawnInTurn: 7371 }) - 73.71) < 1e-9);
});

test('a product without orders for 8 turns is in decline until it gets an order (REQ-SW-186)', () => {
  const base = { phase: 'maturity', currentTurn: 20, launchedTurn: 2, forecastTrend: 0, techGap: 0, productionStatus: 'paused', losingShare: false };
  assert.equal(resolveLifecyclePhase({ ...base, dormant: true }), 'decline');
  assert.equal(resolveLifecyclePhase({ ...base, phase: 'decline', dormant: true }), 'decline');
  assert.equal(resolveLifecyclePhase({ ...base, phase: 'decline', dormant: false, hasSignedContract: true }), 'maturity');
});

test('dormant stock is liquidated down to the total price floor, crisis adds a liquidity discount', () => {
  const supply = resolveSupplyDemandSignal({ freeStock: 6, forecast: 0, turnsAvailableNoSale: 9, isDormant: true });
  assert.equal(supply.reason, 'likvidacija zalihe');
  const parts = { supply, competition: { value: -0.03 } };
  assert.equal(resolveTargetAdjustment(parts, limits), -limits.marketLimit);
  assert.equal(resolveTargetAdjustment(parts, limits, { liquidation: true }), limits.floor);
  assert.equal(resolveLiquiditySignal({ inCrisis: true, freeStock: 5, forecast: 2 }).value, -0.03);
  assert.equal(resolveLiquiditySignal({ inCrisis: true, freeStock: 2, forecast: 2 }).value, 0);
  assert.equal(resolveLiquiditySignal({ inCrisis: false, freeStock: 9, forecast: 0 }).value, 0);
});

test('a category is harvested only without share, contract work, projects and live products', () => {
  const categories = { pvo: { shares: {} }, artillery: { shares: { 7: 0.4 } }, aircraft: { shares: { 7: 0.02 } } };
  const products = [
    { id: 1, category: 'pvo', phase: 'decline', dormant: true },
    { id: 2, category: 'artillery', phase: 'maturity', dormant: false },
    { id: 3, category: 'aircraft', phase: 'decline', dormant: true }
  ];
  const lines = [{ category: 'pvo', state: 'mothballed' }, { category: 'artillery', state: 'active' }, { category: 'aircraft', state: 'idle' }];
  const harvested = resolveHarvestedCategories({ companyId: 7, categories, products, lines, contractOrders: [], projects: [] });
  assert.deepEqual([...harvested].sort(), ['aircraft', 'pvo']);

  const withWork = resolveHarvestedCategories({ companyId: 7, categories, products, lines, contractOrders: [{ productId: 3 }], projects: [{ status: 'active', category: 'pvo' }] });
  assert.deepEqual([...withWork], []);
});

test('mothballed lines are sold after 8 idle turns in harvest, at once in crisis, never the last live line', () => {
  const line = { idleTurns: 5 };
  assert.equal(lineSaleReason(line, { redundant: false, harvested: true, inCrisis: false }), null);
  assert.equal(lineSaleReason({ idleTurns: 8 }, { redundant: false, harvested: true, inCrisis: false }), 'kategorija u žetvi');
  assert.equal(lineSaleReason(line, { redundant: false, harvested: true, inCrisis: true }), 'krizni režim');
  assert.equal(lineSaleReason({ idleTurns: 30 }, { redundant: false, harvested: false, inCrisis: true }), null);
  assert.equal(lineSaleReason({ idleTurns: 12 }, { redundant: true, harvested: false, inCrisis: false }), 'višak kapaciteta u kategoriji');
});

test('category entry may be funded by selling only as many harvested lines as needed (REQ-SW-188)', () => {
  const snapshot = {
    harvestedCategories: ['aircraft'],
    lines: [
      { id: 1, category: 'aircraft', state: 'idle', investmentValue: 60000 },
      { id: 2, category: 'aircraft', state: 'mothballed', investmentValue: 20000 },
      { id: 3, category: 'helicopters', state: 'idle', investmentValue: 90000 }
    ]
  };
  const pivot = resolvePivotSalvage(snapshot, 10000);
  assert.deepEqual(pivot.lines.map((entry) => entry.lineId), [1]);
  assert.equal(pivot.covered, 18000);
  assert.equal(pivot.available, 24000);
  assert.deepEqual(resolvePivotSalvage(snapshot, 0).lines, []);
});
