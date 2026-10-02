import assert from 'node:assert/strict';
import test from 'node:test';
import { all, createArmyWithUnit, createSimulation, createState, executeSimulationNextTurn, run } from './warBattleTestHarness.js';

const { ensureSimulationCompanies } = await import('../src/services/companies/companySeedService.js');
const { requestContractOffer } = await import('../src/services/companies/procurementService.js');
const { signContractOffer } = await import('../src/services/companies/procurementSignService.js');
const { allocateContract, parseHoldingDistribution } = await import('../src/services/companies/contractAllocationService.js');
const { findArmyDefaultGroupId } = await import('../src/repositories/simulationArmyStructureShared.js');

// REQ-SW-205: raspored u jedinice bira se tek posle potpisa ugovora.
async function signWithoutUnit() {
  const simulationId = await createSimulation('Raspored');
  const stateId = await createState(simulationId, 'Kupac', 40000);
  const { armyId, groupId } = await createArmyWithUnit(simulationId, stateId, 'Armija', 'Brigada', []);
  await run("INSERT INTO simulation_market_weapons (simulation_id, name, category, attack, defense, health, price) VALUES (?, 'Stari', 'tanks', 50, 60, 80, 1);", [simulationId]);
  await ensureSimulationCompanies(simulationId);
  const { getMarketOffers } = await import('../src/services/companies/marketOfferReadService.js');
  const { offers } = await getMarketOffers(simulationId, { stateId });
  const offer = offers.find((entry) => entry.freeStock >= 2);
  const negotiation = await requestContractOffer(simulationId, { productId: offer.id, quantity: 2, stateId, armyId });
  const variant = negotiation.variants.find((entry) => entry.key === 'stock_now');
  const contract = await signContractOffer(simulationId, negotiation.id, { variantId: variant.id, offerVersion: negotiation.offerVersion });
  return { simulationId, stateId, armyId, groupId, contract };
}

async function groupQuantity(groupId) {
  const [row] = await all('SELECT COALESCE(SUM(quantity), 0) AS total FROM simulation_army_weapon_stacks WHERE group_id = ?;', [groupId]);
  return Number(row.total);
}

test('ugovor bez jedinice ceka raspored i ne predaje robu pri potpisu', async () => {
  const { armyId, contract } = await signWithoutUnit();
  assert.equal(contract.allocationPending, true);
  assert.equal(contract.status, 'active');
  assert.ok(contract.batches.every((batch) => batch.status !== 'delivered'));
  const [stack] = await all('SELECT COALESCE(SUM(quantity), 0) AS total FROM simulation_army_weapon_stacks WHERE army_id = ?;', [armyId]);
  assert.equal(Number(stack.total), 0);
});

test('raspored posle potpisa predaje dospelu robu u izabranu jedinicu i zatvara izbor', async () => {
  const { simulationId, groupId, contract } = await signWithoutUnit();
  const allocated = await allocateContract(simulationId, contract.id, { groupId });
  assert.equal(allocated.allocationPending, false);
  assert.equal(allocated.groupId, groupId);
  assert.equal(allocated.status, 'completed');
  assert.equal(await groupQuantity(groupId), 2);
  await assert.rejects(() => allocateContract(simulationId, contract.id, { groupId }), /zavrsen|vec odredjen/);
});

test('raspored odbija jedinicu druge vojske', async () => {
  const { simulationId, stateId, contract } = await signWithoutUnit();
  const other = await createArmyWithUnit(simulationId, stateId, 'Druga', 'Strana brigada', []);
  await assert.rejects(() => allocateContract(simulationId, contract.id, { groupId: other.groupId }), /Grupa ne pripada/);
});

test('bez rasporeda roba u sledecem potezu ide u Rezervu bez penala za firmu', async () => {
  const { simulationId, armyId, contract } = await signWithoutUnit();
  await executeSimulationNextTurn(simulationId);
  const [row] = await all('SELECT status, allocation_pending, penalties_total AS penalties FROM simulation_procurement_contracts WHERE id = ?;', [contract.id]);
  assert.equal(row.status, 'completed');
  assert.equal(Number(row.allocation_pending), 0);
  assert.equal(Number(row.penalties ?? 0), 0);
  assert.equal(await groupQuantity(await findArmyDefaultGroupId(simulationId, armyId)), 2);
});

test('rucna raspodela se normalizuje i odbija neispravne stavke', () => {
  assert.equal(parseHoldingDistribution(undefined), null);
  assert.deepEqual(parseHoldingDistribution([{ groupId: '4', quantity: '3' }, { groupId: 5, quantity: 0 }]), [{ groupId: 4, quantity: 3 }]);
  assert.throws(() => parseHoldingDistribution([{ groupId: 4, quantity: -1 }]), /neispravnu/);
  assert.throws(() => parseHoldingDistribution('x'), /lista/);
});
