import assert from 'node:assert/strict';
import test from 'node:test';
import { all, createArmyWithUnit, createSimulation, createState, run } from '../helpers/warBattleTestHarness.js';

const { ensureSimulationCompanies } = await import('../../src/services/companies/companySeedService.js');
const { getMarketOffers } = await import('../../src/services/companies/marketOfferReadService.js');
const { requestContractOffer } = await import('../../src/services/companies/procurementService.js');
const { signContractOffer } = await import('../../src/services/companies/procurementSignService.js');
const { UN_PAYMENT_PROBABILITY, resolveBuyerClass, resolveGuaranteedProbability } = await import('../../src/companies/buyerRiskPolicy.js');

// REQ-SW-206: UN vojska kupuje ugovorom i placa iz UN trezora.
async function unSetup() {
  const simulationId = await createSimulation('UN nabavka');
  await createState(simulationId, 'Clanica', 40000);
  const [org] = await all('SELECT un_state_id FROM simulation_un_organizations WHERE simulation_id = ?;', [simulationId]);
  const unStateId = Number(org.un_state_id);
  await run('UPDATE simulation_states SET starting_budget = 5000000 WHERE id = ?;', [unStateId]);
  const { armyId } = await createArmyWithUnit(simulationId, unStateId, 'UN snage', 'Mirovni bataljon', []);
  await ensureSimulationCompanies(simulationId);
  return { simulationId, unStateId, armyId };
}

test('UN vojska dobija ponudu, potpisuje ugovor i placa iz UN trezora', async () => {
  const { simulationId, unStateId, armyId } = await unSetup();
  const market = await getMarketOffers(simulationId, { stateId: unStateId });
  assert.equal(market.buyer?.id, unStateId);
  assert.ok(!market.buyers.some((buyer) => buyer.id === unStateId), 'UN nije u listi drzava kupaca na marketu');
  const offer = market.offers.find((entry) => entry.freeStock >= 2);

  const negotiation = await requestContractOffer(simulationId, { productId: offer.id, quantity: 2, stateId: unStateId, armyId });
  assert.equal(negotiation.status, 'offered', negotiation.message);
  const variant = negotiation.variants.find((entry) => entry.key === 'stock_now') ?? negotiation.variants[0];
  const contract = await signContractOffer(simulationId, negotiation.id, { variantId: variant.id, offerVersion: negotiation.offerVersion });
  assert.equal(contract.stateId, unStateId);

  const [treasury] = await all('SELECT treasury_budget FROM simulation_un_organizations WHERE simulation_id = ?;', [simulationId]);
  const [state] = await all('SELECT starting_budget FROM simulation_states WHERE id = ?;', [unStateId]);
  const payNow = Number(variant.payments?.[0]?.amount ?? 0);
  assert.ok(Math.abs(Number(state.starting_budget) - (5000000 - payNow)) < 0.01);
  assert.ok(Math.abs(Number(treasury.treasury_budget) - Number(state.starting_budget)) < 0.01, 'ogledalo UN trezora prati uplatu');
});

test('UN je kupac klase A: i sa malim trezorom dobija ponudu na rate, ne samo unaprijed', async () => {
  const { simulationId, unStateId, armyId } = await unSetup();
  await run('UPDATE simulation_states SET starting_budget = 1000 WHERE id = ?;', [unStateId]);
  const { offers } = await getMarketOffers(simulationId, { stateId: unStateId });
  const offer = offers.find((entry) => entry.canProduce) ?? offers[0];
  const negotiation = await requestContractOffer(simulationId, { productId: offer.id, quantity: offer.freeStock + 4, stateId: unStateId, armyId });
  assert.equal(negotiation.status, 'offered', negotiation.message);
  assert.ok(negotiation.variants.some((variant) => Number(variant.advanceShare) < 1), 'klasa A ne trazi 100% unaprijed');
});

test('politika rizika: UN uvek klasa A i visoka pouzdanost placanja', () => {
  assert.equal(resolveBuyerClass(0.5, 5, 2, { guaranteed: true }), 'A');
  assert.equal(resolveBuyerClass(0.5, 5, 0), 'D');
  assert.equal(resolveGuaranteedProbability({ isUnEntity: true }, 0.6), UN_PAYMENT_PROBABILITY);
  assert.equal(resolveGuaranteedProbability({ isUnEntity: false }, 0.6), 0.6);
});
