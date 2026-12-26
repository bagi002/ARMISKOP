import assert from 'node:assert/strict';
import test from 'node:test';
import { evaluatePackage } from '../../src/companies/dealEvaluationPolicy.js';
import { createArmyWithUnit, createSimulation, createState, removeTemporaryDatabase, run } from '../helpers/warBattleTestHarness.js';

const { ensureSimulationCompanies } = await import('../../src/services/companies/companySeedService.js');
const { requestContractOffer } = await import('../../src/services/companies/procurementService.js');
const { getMarketOffers } = await import('../../src/services/companies/marketOfferReadService.js');

test.after(removeTemporaryDatabase);

// REQ-SW-162: postojeca linija — priprema je cekanje, ne setupCost koji unisti marzu.
test('EV: puni setupCost bi ubio marzu; bez njega (postojeca linija) paket prolazi', () => {
  const pkg = {
    key: 'production',
    advanceShare: 1,
    totalValue: 12000,
    lastDeliveryTurn: 14,
    requestedQuantity: 12,
    batches: [{ quantity: 12, unitPrice: 1000, atSigning: true, fromStock: false }],
    payments: [{ dueTurn: 10, amount: 12000, kind: 'signing' }]
  };
  const base = {
    paymentProbability: 1,
    unitCost: 700,
    marketPrice: 1000,
    currentTurn: 10,
    forecast: 0,
    freeStock: 0,
    minContractMargin: 0.08,
    ownFree: 50000,
    creditRoom: 0
  };
  const crushed = evaluatePackage(pkg, { ...base, setupCost: 12500 });
  const waiting = evaluatePackage(pkg, { ...base, setupCost: 0 });
  assert.equal(crushed.acceptable, false);
  assert.ok(waiting.acceptable);
  assert.equal(waiting.parts.setup, 0);
});

test('ponuda bez zalihe na seed modelu nije PRICE zbog pripreme linije', async () => {
  const simulationId = await createSimulation('Narudzbe-setup');
  const stateId = await createState(simulationId, 'Kupac', 500000);
  const { armyId } = await createArmyWithUnit(simulationId, stateId, 'Vojska', 'Rezerva', []);
  await ensureSimulationCompanies(simulationId);
  await run('UPDATE simulation_company_inventory SET quantity_free = 0 WHERE simulation_id = ?;', [simulationId]);
  const { offers } = await getMarketOffers(simulationId, { stateId });
  const offer = offers.find((entry) => entry.canProduce && entry.maxOrderQuantity >= 5);
  assert.ok(offer, 'ocekujem proizvod koji moze da proizvede');
  const quantity = Math.min(12, offer.maxOrderQuantity);
  const negotiation = await requestContractOffer(simulationId, {
    productId: offer.id,
    quantity,
    stateId,
    armyId
  });
  assert.equal(
    negotiation.status,
    'offered',
    negotiation.reason ?? negotiation.rejectionCode ?? JSON.stringify(negotiation)
  );
  assert.ok((negotiation.variants?.length ?? 0) > 0);
});
