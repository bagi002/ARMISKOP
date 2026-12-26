import assert from 'node:assert/strict';
import test from 'node:test';
import { all, createSimulation, run } from '../helpers/warBattleTestHarness.js';
import { resolveLifecyclePhase } from '../../src/companies/lifecyclePolicy.js';
import { resolvePaybackTurns } from '../../src/companies/capacityPolicy.js';
import { buildCapacityTimeline } from '../../src/companies/leadTimePolicy.js';
import { executeProductionTurn } from '../../src/companies/productionSchedulePolicy.js';
import { updateDemandForecast } from '../../src/companies/demandForecastPolicy.js';
import { decideBoard } from '../../src/companies/agent/agentDecisionPolicy.js';

const { ensureSimulationCompanies } = await import('../../src/services/companies/companySeedService.js');
const { planStockOrders, resolveAnnualPlanInput } = await import('../../src/services/procurementTurn/turnStockPlanning.js');
const { insertOrder, markLineSold } = await import('../../src/repositories/simulationCompanyAssetRepository.js');

const base = { phase: 'maturity', currentTurn: 20, launchedTurn: 2, forecastTrend: 0, techGap: 0, productionStatus: 'regular', losingShare: false };

test('lifecycle: no lines means clearance, failed trial stays in decline, long dormant products retire', () => {
  assert.equal(resolveLifecyclePhase({ ...base, hasLines: false }), 'clearance');
  assert.equal(resolveLifecyclePhase({ ...base, phase: 'decline', hasSignedContract: false }), 'decline');
  assert.equal(resolveLifecyclePhase({ ...base, phase: 'decline', dormant: true, successorLaunched: true }), 'clearance');
  assert.equal(resolveLifecyclePhase({ ...base, phase: 'decline', dormant: true, turnsWithoutOrders: 16, dormantTurns: 8 }), 'clearance');
  assert.equal(resolveLifecyclePhase({ ...base, phase: 'decline', dormant: true, turnsWithoutOrders: 10, dormantTurns: 8 }), 'decline');
});

test('lifecycle: a seeded tech gap of exactly 0.1 does not start a product in decline', () => {
  assert.equal(resolveLifecyclePhase({ ...base, techGap: 0.2 - 0.1 }), 'maturity');
  assert.equal(resolveLifecyclePhase({ ...base, techGap: 0.35 - 0.25 }), 'maturity');
  assert.equal(resolveLifecyclePhase({ ...base, techGap: 0.12 }), 'decline');
});

test('payback never assumes selling more than the new line produces', () => {
  const args = { investment: 1000, unitsPerTurn: 2, unitMargin: 100, maintenancePerTurn: 0 };
  assert.equal(resolvePaybackTurns({ ...args, demandShare: 1.5 }), resolvePaybackTurns({ ...args, demandShare: 1 }));
});

test('lead time counts a mothballed line only when it is the only line in the category', () => {
  const active = { state: 'active', capacityPoints: 10 };
  const mothballed = { state: 'mothballed', capacityPoints: 30 };
  assert.deepEqual(buildCapacityTimeline([active, mothballed], 0, 3), [10, 10, 10]);
  assert.deepEqual(buildCapacityTimeline([mothballed], 0, 3), [0, 0, 30]);
});

test('a line does not switch product for a sliver of capacity', () => {
  const productsById = new Map([[1, { id: 1, family: 'a', category: 'tanks', workPoints: 10 }], [2, { id: 2, family: 'b', category: 'tanks', workPoints: 10 }]]);
  const result = executeProductionTurn({
    lines: [{ id: 1, category: 'tanks', availablePoints: 100, currentProductId: 1 }],
    orders: [{ id: 1, productId: 1, remaining: 9, carriedWork: 0, unitCost: 1, contractBatchId: 5, dueTurn: 1 }, { id: 2, productId: 2, remaining: 5, carriedWork: 0, unitCost: 1, contractBatchId: 6, dueTurn: 2 }],
    productsById, budget: { contract: 1000, stock: 0 }
  });
  assert.equal(result.setups.length, 0);
  assert.equal(result.lines[0].currentProductId, 1);
});

test('forecast speed uses the full parameter range and the annual plan uses only signed orders', () => {
  assert.equal(updateDemandForecast(0, 10, 0.8), 8);
  assert.deepEqual(resolveAnnualPlanInput({ ordersLast4: 8, unitsPerTurn: 4 }), { yearlyOrders: 8, utilization: 0.5 });
});

test('a line used to finance a category entry is not also sold on its own', () => {
  const options = [
    { type: 'SELL_LINE', optionId: 'sell_line:7', lineId: 7, recommended: true, reason: 'x' },
    { type: 'ENTER_CATEGORY', optionId: 'enter:pvo', recommended: true, utility: 5, salvageLines: [{ lineId: 7, salvage: 100 }], reason: 'y' }
  ];
  const { actions } = decideBoard(options, { researchBudget: 0, learningEnabled: false });
  assert.equal(actions.filter((action) => action.type === 'SELL_LINE').length, 0);
  assert.equal(actions.filter((action) => action.type === 'ENTER_CATEGORY').length, 1);
});

test('trial order survives stock planning and started stock is trimmed when production halts', async () => {
  const simulationId = await createSimulation('Probna serija');
  await ensureSimulationCompanies(simulationId);
  const [product] = await all('SELECT id, company_id FROM simulation_company_products WHERE simulation_id = ? LIMIT 1;', [simulationId]);
  const company = { id: Number(product.company_id), status: 'healthy' };
  const context = { simulationId, timeline: { turn: 0 } };
  const view = { id: Number(product.id), companyId: company.id, freeStock: 0, unitCost: 10 };

  const trialId = await insertOrder({ simulationId, companyId: company.id, productId: view.id, quantity: 4, unitCost: 10, createdTurn: 0 });
  await planStockOrders(context, company, view, { phase: 'trial', productionStatus: 'trial', target: 0, profitable: true, startedStock: 0 });
  assert.equal((await all('SELECT status FROM simulation_company_orders WHERE id = ?;', [trialId]))[0].status, 'open');

  await run('UPDATE simulation_company_orders SET quantity = 10, completed = 2, carried_work = 5 WHERE id = ?;', [trialId]);
  await planStockOrders(context, company, view, { phase: 'maturity', productionStatus: 'paused', target: 5, profitable: true, startedStock: 8 });
  const [trimmed] = await all('SELECT quantity, status FROM simulation_company_orders WHERE id = ?;', [trialId]);
  assert.deepEqual({ quantity: trimmed.quantity, status: trimmed.status }, { quantity: 3, status: 'open' });
});

test('a line can be sold only once', async () => {
  const simulationId = await createSimulation('Prodaja linije');
  await ensureSimulationCompanies(simulationId);
  const [line] = await all('SELECT l.id FROM simulation_company_lines l WHERE l.simulation_id = ? LIMIT 1;', [simulationId]);
  assert.equal(await markLineSold(line.id), true);
  assert.equal(await markLineSold(line.id), false);
});
