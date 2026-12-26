import assert from 'node:assert/strict';
import test from 'node:test';
import {
  resolveBaselineDemand,
  resolveCategoryShareDemand,
  resolvePlanningDemand,
  resolveStockTarget
} from '../../src/companies/productionPlanPolicy.js';

test('a model from a demanded category plans stock even without its own orders', () => {
  const share = resolveCategoryShareDemand({ ordersLast4: 80, offersCount: 5 });
  assert.equal(share, 4);
  assert.equal(resolveCategoryShareDemand({ ordersLast4: 80, offersCount: 5, closedShare: 0.5 }), 2);
  const planning = resolvePlanningDemand({ forecast: 0.3, categoryShare: share, baseline: 1 });
  assert.equal(planning, 4);
  assert.equal(resolveStockTarget({ forecast: planning, stockTargetTurns: 1.5 }), 6);
});

test('baseline stock covers one turn of line output split among the company models in the category', () => {
  assert.equal(resolveBaselineDemand({ phase: 'maturity', canProduce: true, unitsPerTurn: 6, siblingCount: 2 }), 3);
  assert.equal(resolveBaselineDemand({ phase: 'trial', canProduce: true, unitsPerTurn: 6, siblingCount: 1 }), 0);
  assert.equal(resolveBaselineDemand({ phase: 'decline', canProduce: true, unitsPerTurn: 6, siblingCount: 1 }), 0);
  assert.equal(resolveBaselineDemand({ phase: 'growth', canProduce: false, unitsPerTurn: 6, siblingCount: 1 }), 0);
});

test('unmet demand signal is added on top of the planning base', () => {
  assert.equal(resolvePlanningDemand({ forecast: 2, categoryShare: 1, baseline: 1.5, demandBoost: 0.5 }), 2.5);
});
