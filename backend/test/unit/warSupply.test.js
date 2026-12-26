import assert from 'node:assert/strict';
import test from 'node:test';
import { executeProductionTurn } from '../../src/companies/productionSchedulePolicy.js';
import { selectUrgentBatches } from '../../src/companies/warSupplyPolicy.js';

// REQ-SW-774: drzava u ratu bez pusaka ima prednost u proizvodnji do 1000 pusaka.
const contract = (stateId, ...batches) => ({ stateId, batches: batches.map(([id, quantity, dueTurn, status = 'pending']) => ({ id, quantity, dueTurn, status })) });

test('hitne su najranije serije drzave u ratu dok ne skupi 1000 pusaka', () => {
  const contracts = [contract(1, [10, 600, 9], [11, 600, 7], [12, 600, 8, 'delivered']), contract(1, [13, 500, 12]), contract(2, [20, 500, 5])];
  assert.deepEqual([...selectUrgentBatches(contracts, new Map([[1, 0]]))], [11, 10]);
  assert.deepEqual([...selectUrgentBatches(contracts, new Map([[1, 500]]))], [11]);
  assert.equal(selectUrgentBatches(contracts, new Map([[1, 1000]])).size, 0);
  assert.equal(selectUrgentBatches(contracts, new Map()).size, 0);
});

test('hitna serija ide ispred ugovora sa ranijim rokom', () => {
  const order = (id, dueTurn, urgent) => ({ id, productId: 1, remaining: 10, carriedWork: 0, unitCost: 1, contractBatchId: id, dueTurn, urgent });
  const run = (urgent) => executeProductionTurn({
    lines: [{ id: 1, category: 'small_arms', availablePoints: 100, currentProductId: 1 }],
    orders: [order(1, 2, false), order(2, 9, urgent)],
    productsById: new Map([[1, { id: 1, family: 'a', category: 'small_arms', workPoints: 10 }]]),
    budget: { contract: 1000, stock: 0 }
  }).orders.find((entry) => entry.id === 2).completedNow;
  assert.equal(run(false), 0);
  assert.equal(run(true), 10);
});
