import assert from 'node:assert/strict';
import test from 'node:test';
import { createArmyWithUnit, createSimulation, createState, run } from '../helpers/warBattleTestHarness.js';

const { ensureSimulationCompanies } = await import('../../src/services/companies/companySeedService.js');
const { cancelContractNegotiation, requestContractOffer } = await import('../../src/services/companies/procurementService.js');
const { signContractOffer } = await import('../../src/services/companies/procurementSignService.js');
const { getMarketOffers } = await import('../../src/services/companies/marketOfferReadService.js');
const { buildNegotiationHoldIndex, resolveNegotiationHold } = await import('../../src/companies/negotiationHoldPolicy.js');

// REQ-SW-235: otvoren pregovor rezervise robu i kapacitet kao potpisana narudzba.
const variants = [
  { id: 'a', batches: [{ fromStock: true, quantity: 4, dueTurn: 1 }, { fromStock: false, quantity: 2, dueTurn: 3 }] },
  { id: 'b', batches: [{ fromStock: false, quantity: 5, dueTurn: 2 }, { fromStock: false, quantity: 3, dueTurn: 4 }] }
];

test('rezervacija pokriva najvise robe sa stanja i najzahtevniju proizvodnju', () => {
  const hold = resolveNegotiationHold({ id: 1, stateId: 2, companyId: 3, productId: 4, variants });
  assert.equal(hold.stockQuantity, 4);
  assert.deepEqual(hold.productionBatches, [{ dueTurn: 2, quantity: 5 }, { dueTurn: 4, quantity: 3 }]);
});

test('pregovor ne rezervise za sebe, a proaktivna ponuda tek posle kontraponude', () => {
  const negotiations = [
    { id: 1, stateId: 2, companyId: 3, productId: 4, origin: 'gm', round: 1, variants },
    { id: 2, stateId: 5, companyId: 3, productId: 4, origin: 'proactive', round: 1, variants },
    { id: 3, stateId: 6, companyId: 3, productId: 4, origin: 'proactive', round: 2, variants }
  ];
  const index = buildNegotiationHoldIndex(negotiations, { excludeNegotiationId: 1 });
  assert.deepEqual(index.holds.map((hold) => hold.negotiationId), [3]);
  assert.equal(index.heldStockByProduct.get(4), 4);
  assert.equal(index.heldUnitsByProduct.get(4), 12);
  assert.equal(index.holdOrders.length, 2);
});

async function setupTwoBuyers() {
  const simulationId = await createSimulation('Paralelni pregovori');
  const firstId = await createState(simulationId, 'Prva', 400000);
  const secondId = await createState(simulationId, 'Druga', 400000);
  const first = await createArmyWithUnit(simulationId, firstId, 'Armija A', 'Brigada A', []);
  const second = await createArmyWithUnit(simulationId, secondId, 'Armija B', 'Brigada B', []);
  await run("INSERT INTO simulation_market_weapons (simulation_id, name, category, attack, defense, health, price) VALUES (?, 'Stari', 'tanks', 50, 60, 80, 1);", [simulationId]);
  await ensureSimulationCompanies(simulationId);
  const { offers } = await getMarketOffers(simulationId, { stateId: firstId });
  const product = offers.find((entry) => entry.freeStock >= 2);
  return { simulationId, firstId, secondId, firstArmy: first.armyId, secondArmy: second.armyId, product };
}

function stockFromVariants(negotiation) {
  return Math.max(0, ...negotiation.variants.map((variant) => variant.batches.filter((batch) => batch.fromStock).reduce((sum, batch) => sum + batch.quantity, 0)));
}

test('druga drzava ne dobija zalihu rezervisanu u tudjem otvorenom pregovoru, a prva potpisuje bez greske', async () => {
  const { simulationId, firstId, secondId, firstArmy, secondArmy, product } = await setupTwoBuyers();
  const stock = product.freeStock;
  const first = await requestContractOffer(simulationId, { productId: product.id, quantity: stock, stateId: firstId, armyId: firstArmy });
  const held = stockFromVariants(first);
  assert.ok(held > 0);

  const { offers } = await getMarketOffers(simulationId, { stateId: secondId });
  const seen = offers.find((entry) => entry.id === product.id);
  assert.equal(seen.freeStock, stock - held);
  assert.equal(seen.heldStock, held);

  const second = await requestContractOffer(simulationId, { productId: product.id, quantity: stock, stateId: secondId, armyId: secondArmy });
  assert.ok(stockFromVariants(second) <= stock - held);
  if (second.status === 'offered') {
    const variant = second.variants[0];
    await signContractOffer(simulationId, second.id, { variantId: variant.id, offerVersion: second.offerVersion });
  }

  const stockVariant = first.variants.find((variant) => variant.batches.some((batch) => batch.fromStock));
  const contract = await signContractOffer(simulationId, first.id, { variantId: stockVariant.id, offerVersion: first.offerVersion });
  assert.equal(contract.status === 'active' || contract.status === 'completed', true);
});

test('prekid pregovora oslobadja rezervisanu zalihu', async () => {
  const { simulationId, firstId, secondId, firstArmy, product } = await setupTwoBuyers();
  const first = await requestContractOffer(simulationId, { productId: product.id, quantity: product.freeStock, stateId: firstId, armyId: firstArmy });
  await cancelContractNegotiation(simulationId, first.id);
  const { offers } = await getMarketOffers(simulationId, { stateId: secondId });
  const seen = offers.find((entry) => entry.id === product.id);
  assert.equal(seen.freeStock, product.freeStock);
  assert.equal(seen.heldStock, 0);
});
