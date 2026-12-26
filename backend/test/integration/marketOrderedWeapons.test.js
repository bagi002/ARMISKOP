import assert from 'node:assert/strict';
import test from 'node:test';
import { all, createSimulation, createState, run } from '../helpers/warBattleTestHarness.js';

const { ensureSimulationCompanies } = await import('../../src/services/companies/companySeedService.js');
const { insertContract } = await import('../../src/repositories/simulationProcurementContractRepository.js');
const { loadOrderedWeaponsByCategory } = await import('../../src/repositories/procurement/orderedWeaponsRepository.js');
const { getMarketOverview } = await import('../../src/services/companies/marketOfferReadService.js');

// REQ-SW-800 (Issue #162): ukupno naruceno po tipu = neisporucene serije aktivnih ugovora.
let negotiationSeq = 1;

async function productOf(simulationId, category) {
  const [row] = await all('SELECT id, company_id FROM simulation_company_products WHERE simulation_id = ? AND category = ? ORDER BY id LIMIT 1;', [simulationId, category]);
  assert.ok(row, `nema proizvoda ${category}`);
  return { productId: Number(row.id), companyId: Number(row.company_id) };
}

// batches: [[kolicina, status]]
async function addContract(simulationId, stateId, category, batches, status = 'active') {
  const product = await productOf(simulationId, category);
  const quantity = batches.reduce((sum, [amount]) => sum + amount, 0);
  const { contractId, batchIds } = await insertContract({
    simulationId, ...product, negotiationId: 900000 + negotiationSeq++, stateId, quantity, totalValue: quantity * 10, signedTurn: 0,
    batches: batches.map(([amount], index) => ({ seq: index + 1, dueTurn: index + 2, quantity: amount, unitPrice: 10 })),
    installments: []
  });
  for (const [index, [, batchStatus]] of batches.entries()) {
    await run('UPDATE simulation_procurement_batches SET status = ? WHERE id = ?;', [batchStatus, batchIds[index]]);
  }
  await run('UPDATE simulation_procurement_contracts SET status = ? WHERE id = ?;', [status, contractId]);
}

async function scenario() {
  const simulationId = await createSimulation('Naruceno');
  const buyer = await createState(simulationId, 'Kupac', 100);
  const other = await createState(simulationId, 'Drugi', 100);
  await run("INSERT INTO simulation_market_weapons (simulation_id, name, category, attack, defense, health, price) VALUES (?, 'Stari', 'tanks', 50, 60, 80, 1);", [simulationId]);
  await ensureSimulationCompanies(simulationId);
  await addContract(simulationId, buyer, 'tanks', [[4, 'delivered'], [6, 'pending'], [3, 'ready']]);
  await addContract(simulationId, buyer, 'tanks', [[5, 'pending']], 'paused_payment');
  await addContract(simulationId, buyer, 'tanks', [[7, 'cancelled']], 'cancelled');
  await addContract(simulationId, buyer, 'tanks', [[8, 'delivered']], 'completed');
  await addContract(simulationId, other, 'tanks', [[10, 'pending']]);
  await addContract(simulationId, other, 'small_arms', [[100, 'pending']]);
  return { simulationId, buyer, other };
}

test('naruceno broji samo neisporucene serije aktivnih ugovora, po drzavi i za cijelo trziste', async () => {
  const { simulationId, buyer } = await scenario();
  const state = await loadOrderedWeaponsByCategory(simulationId, buyer);
  assert.deepEqual(state, { tanks: { quantity: 14, value: 140, contracts: 2 } });
  const market = await loadOrderedWeaponsByCategory(simulationId);
  assert.deepEqual(market.tanks, { quantity: 24, value: 240, contracts: 3 });
  assert.deepEqual(market.small_arms, { quantity: 100, value: 1000, contracts: 1 });
});

test('pregled trzista uz izabranu drzavu vraca naruceno po tipu za drzavu i cijelo trziste', async () => {
  const { simulationId, buyer } = await scenario();
  const overview = await getMarketOverview(simulationId, { stateId: String(buyer) });
  assert.deepEqual(overview.orderedFor, { id: buyer, name: 'Kupac' });
  const byCategory = Object.fromEntries(overview.categories.map((stats) => [stats.category, stats]));
  assert.equal(byCategory.tanks.orderedState.quantity, 14);
  assert.equal(byCategory.tanks.orderedMarket.quantity, 24);
  assert.equal(byCategory.small_arms.orderedState.quantity, 0);
  assert.equal(byCategory.small_arms.orderedMarket.quantity, 100);
  assert.deepEqual(byCategory.aircraft.orderedMarket, { quantity: 0, value: 0, contracts: 0 });

  const anonymous = await getMarketOverview(simulationId);
  assert.equal(anonymous.orderedFor, null);
  assert.ok(anonymous.categories.every((stats) => stats.orderedState === null));
  assert.equal(anonymous.categories.find((stats) => stats.category === 'tanks').orderedMarket.quantity, 24);
});
