import test from 'node:test';
import assert from 'node:assert/strict';
import { buildStrategicOptions } from '../../src/companies/agent/agentStrategicOptions.js';
import { resolveBottleneck, resolveContractCoverage, resolveExpansionScale, summarizeCategoryLoad } from '../../src/companies/agent/capacityBottleneck.js';
import { resolveDeliverableUnits, resolveMarketShortage, resolveUnmetDemand } from '../../src/companies/marketShortagePolicy.js';

const PARAMS = { targetUtilization: 0.8, investmentShare: 0.4, paybackTarget: 10, optimismCorrection: 1.125, riskAversion: 3, successorThreshold: 0.55 };
const WEIGHTS = { profit: 0.2083, growth: 0.3333, safety: 0.125, reliability: 0.125, innovation: 0.2083 };

function tank(id, overrides = {}) {
  return {
    id, name: `T-${id}`, category: 'tanks', phase: 'maturity', productionStatus: 'regular', canProduce: true, workPoints: 240,
    backlogUnits: 10, leadTimeTurns: null, unitsPerTurn: 3.4, forecast: 0.7, demandBoost: 0, unmetDemand4: 0, soldOutTurns: 0,
    price: 19400, unitCost: 12400, sni: 0, ...overrides
  };
}

// Jedna linija od 828 poena dele cetiri modela; zajedno pune ceo horizont (kao Atlas u simulaciji 25).
function snapshot(overrides = {}) {
  return {
    turn: 34, company: { id: 8, status: 'active', cash: 900000 }, finance: { freeCash: 900000, developmentFund: 0 },
    lines: [{ id: 1, category: 'tanks', capacityPoints: 828, state: 'active', createdTurn: -8 }],
    products: [tank(1), tank(2, { phase: 'clearance', canProduce: false, backlogUnits: 34, workPoints: 196 }), tank(3), tank(4, { backlogUnits: 7 })],
    market: { categories: { tanks: { ordersLast4: 61, ordersPrev4: 65 } } },
    projects: [], competencies: [], harvestedCategories: [], lastCategoryEntryTurn: 34, parameters: PARAMS,
    ...overrides
  };
}

test('REQ-SW-225: full capacity (lead time null) with shared-line backlog is a bottleneck', () => {
  const snap = snapshot();
  const load = summarizeCategoryLoad(snap, 'tanks');
  assert.equal(load.saturated, true);
  assert.ok(load.backlogTurns > 10, 'backlog of all models on the shared line');
  const products = snap.products.filter((product) => product.phase !== 'clearance');
  const found = resolveBottleneck(snap, 'tanks', products, load, PARAMS);
  assert.ok(found, 'saturation is not read as zero waiting');
  assert.match(found.reason, /kapacitet pun/);
});

test('REQ-SW-225: rejected inquiries replace order growth when capacity chokes sales', () => {
  const quiet = snapshot({ products: [tank(1, { backlogUnits: 0, forecast: 3.2, leadTimeTurns: 0 })] });
  const load = summarizeCategoryLoad(quiet, 'tanks');
  assert.equal(resolveBottleneck(quiet, 'tanks', quiet.products, load, PARAMS), null);
  const withSignals = { ...load, unmetDemand: 40 };
  assert.ok(resolveBottleneck(quiet, 'tanks', quiet.products, withSignals, PARAMS));
});

test('REQ-SW-225: contract-covered expansion is low risk even for a risk-averse company', () => {
  const option = buildStrategicOptions(snapshot(), PARAMS, WEIGHTS).find((entry) => entry.type === 'START_LINE_INVESTMENT');
  assert.ok(option, 'expansion is offered');
  assert.equal(option.contractCoverage, 1);
  assert.equal(option.recommended, true);
  assert.ok(option.utility > 0, `utility ${option.utility} passes the board filter`);
});

test('REQ-SW-225: coverage counts only work beyond two turns of existing capacity', () => {
  const load = { backlogWork: 2000, operatingPoints: 800, buildingPoints: 0 };
  assert.equal(resolveContractCoverage(load, 100), 1);
  assert.equal(resolveContractCoverage({ ...load, backlogWork: 1600 }, 100), 0);
  assert.equal(resolveContractCoverage({ ...load, backlogWork: 1800 }, 100), 0.5);
});

test('REQ-SW-225: severe backlog allows a second parallel build and a larger line', () => {
  assert.deepEqual(resolveExpansionScale({ backlogTurns: 3, buildingCount: 0 }), { allowed: true, addShare: 0.25 });
  assert.equal(resolveExpansionScale({ backlogTurns: 3, buildingCount: 1 }).allowed, false);
  assert.deepEqual(resolveExpansionScale({ backlogTurns: 12, buildingCount: 1 }), { allowed: true, addShare: 0.5 });
  assert.equal(resolveExpansionScale({ backlogTurns: 12, buildingCount: 2 }).allowed, false);
});

test('REQ-SW-226: market-wide shortage counts one free capacity per company and the largest request per buyer', () => {
  const products = [
    { companyId: 1, available: true, freeStock: 2, producibleUnits: 4 },
    { companyId: 1, available: true, freeStock: 0, producibleUnits: 4 },
    { companyId: 2, available: true, freeStock: 0, producibleUnits: 40 },
    { companyId: 3, available: false, freeStock: 0, producibleUnits: 99 }
  ];
  assert.equal(resolveDeliverableUnits(products), 46);
  const signals = [
    { productId: 1, stateId: 7, turn: 10, shortfall: 60 },
    { productId: 2, stateId: 7, turn: 10, shortfall: 50 },
    { productId: 1, stateId: 8, turn: 9, shortfall: 20 },
    { productId: 9, stateId: 8, turn: 9, shortfall: 500 }
  ];
  assert.equal(resolveUnmetDemand(signals, new Set([1, 2]), 7), 80);
  const tanks = resolveMarketShortage({ deliverableUnits: 46, ordersLast4: 61, unmetDemand4: 80 });
  assert.equal(tanks.shortage, true);
  assert.equal(tanks.severe, true);
  assert.equal(resolveMarketShortage({ deliverableUnits: 400, ordersLast4: 60, unmetDemand4: 0 }).shortage, false);
  assert.equal(resolveMarketShortage({ deliverableUnits: 0, ordersLast4: 2, unmetDemand4: 0 }).shortage, false, 'too little demand to call it a shortage');
});

test('REQ-SW-226: market shortage is a bottleneck immediately, without own backlog or order growth', () => {
  const market = { deliverableUnits: 46, demand4: 141, coverTurns: 1.3, shortage: true, severe: true };
  const snap = snapshot({
    products: [tank(1, { backlogUnits: 0, leadTimeTurns: 2, forecast: 0.5 })],
    market: { categories: { tanks: { ordersLast4: 61, ordersPrev4: 65, supply: market } } }
  });
  const load = summarizeCategoryLoad(snap, 'tanks');
  const found = resolveBottleneck(snap, 'tanks', snap.products, load, PARAMS);
  assert.match(found.reason, /nestašica na tržištu/);
  assert.equal(resolveContractCoverage(load, 200), 0.75);
  assert.deepEqual(resolveExpansionScale({ ...load, buildingCount: 1 }), { allowed: true, addShare: 0.5 });
  const option = buildStrategicOptions(snap, PARAMS, WEIGHTS).find((entry) => entry.type === 'START_LINE_INVESTMENT');
  assert.ok(option?.utility > 0, 'risk-averse company still expands into a market shortage');
});
