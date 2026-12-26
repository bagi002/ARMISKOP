import assert from 'node:assert/strict';
import test from 'node:test';
import { all, createArmyWithUnit, createSimulation, createState, run } from '../helpers/warBattleTestHarness.js';

const { ensureSimulationCompanies } = await import('../../src/services/companies/companySeedService.js');
const { requestContractOffer } = await import('../../src/services/companies/procurementService.js');
const { signContractOffer } = await import('../../src/services/companies/procurementSignService.js');
const { allocateContract, parseHoldingDistribution } = await import('../../src/services/companies/contractAllocationService.js');
const { findArmyDefaultGroupId } = await import('../../src/repositories/simulationArmyStructureShared.js');

// REQ-SW-205: bez izbora jedinice oprema ide u Rezervu; rucni raspored ostaje za stare ugovore na cekanju.
async function ensureReserve(simulationId, armyId) {
  const existing = await findArmyDefaultGroupId(simulationId, armyId);
  const [row] = await all(
    'SELECT id, is_default FROM simulation_army_groups WHERE simulation_id = ? AND army_id = ? AND is_default = 1 LIMIT 1;',
    [simulationId, armyId]
  );
  if (row) return Number(row.id);
  const inserted = await run(
    "INSERT INTO simulation_army_groups (simulation_id, army_id, parent_group_id, group_type, name, is_default) VALUES (?, ?, NULL, 'unit', 'Rezerva', 1);",
    [simulationId, armyId]
  );
  return Number(inserted.lastID ?? existing);
}

async function signWithoutUnit() {
  const simulationId = await createSimulation('Raspored');
  const stateId = await createState(simulationId, 'Kupac', 40000);
  const { armyId, groupId } = await createArmyWithUnit(simulationId, stateId, 'Armija', 'Brigada', []);
  const reserveId = await ensureReserve(simulationId, armyId);
  await run("INSERT INTO simulation_market_weapons (simulation_id, name, category, attack, defense, health, price) VALUES (?, 'Stari', 'tanks', 50, 60, 80, 1);", [simulationId]);
  await ensureSimulationCompanies(simulationId);
  const { getMarketOffers } = await import('../../src/services/companies/marketOfferReadService.js');
  const { offers } = await getMarketOffers(simulationId, { stateId });
  const offer = offers.find((entry) => entry.freeStock >= 2);
  const negotiation = await requestContractOffer(simulationId, { productId: offer.id, quantity: 2, stateId, armyId });
  const variant = negotiation.variants.find((entry) => entry.key === 'stock_now');
  const contract = await signContractOffer(simulationId, negotiation.id, { variantId: variant.id, offerVersion: negotiation.offerVersion });
  return { simulationId, stateId, armyId, groupId, reserveId, contract };
}

async function groupQuantity(groupId) {
  const [row] = await all('SELECT COALESCE(SUM(quantity), 0) AS total FROM simulation_army_weapon_stacks WHERE group_id = ?;', [groupId]);
  return Number(row.total);
}

test('ugovor bez jedinice ide u Rezervu i predaje robu pri potpisu', async () => {
  const { reserveId, contract } = await signWithoutUnit();
  assert.equal(contract.allocationPending, false);
  assert.equal(contract.groupId, reserveId);
  assert.equal(contract.status, 'completed');
  assert.equal(await groupQuantity(reserveId), 2);
});

test('eksplicitna jedinica se ignorise: oprema uvijek ide u Rezervu (#366)', async () => {
  const simulationId = await createSimulation('Raspored-jedinica');
  const stateId = await createState(simulationId, 'Kupac', 40000);
  const { armyId, groupId } = await createArmyWithUnit(simulationId, stateId, 'Armija', 'Brigada', []);
  const reserveId = await ensureReserve(simulationId, armyId);
  await run("INSERT INTO simulation_market_weapons (simulation_id, name, category, attack, defense, health, price) VALUES (?, 'Stari', 'tanks', 50, 60, 80, 1);", [simulationId]);
  await ensureSimulationCompanies(simulationId);
  const { getMarketOffers } = await import('../../src/services/companies/marketOfferReadService.js');
  const { offers } = await getMarketOffers(simulationId, { stateId });
  const offer = offers.find((entry) => entry.freeStock >= 2);
  const negotiation = await requestContractOffer(simulationId, {
    productId: offer.id, quantity: 2, stateId, armyId, groupId
  });
  const variant = negotiation.variants.find((entry) => entry.key === 'stock_now');
  const contract = await signContractOffer(simulationId, negotiation.id, {
    variantId: variant.id, offerVersion: negotiation.offerVersion, groupId
  });
  assert.equal(contract.groupId, reserveId);
  assert.equal(await groupQuantity(groupId), 0);
  assert.equal(await groupQuantity(reserveId), 2);
});

test('legacy allocate odbija jedinicu druge vojske i svaku jedinicu mimo Rezerve', async () => {
  const simulationId = await createSimulation('Raspored-legacy');
  const stateId = await createState(simulationId, 'Kupac', 40000);
  const { armyId, groupId: ownUnitId } = await createArmyWithUnit(simulationId, stateId, 'Armija', 'Brigada', []);
  await ensureReserve(simulationId, armyId);
  await run("INSERT INTO simulation_market_weapons (simulation_id, name, category, attack, defense, health, price) VALUES (?, 'Stari', 'tanks', 50, 60, 80, 1);", [simulationId]);
  await ensureSimulationCompanies(simulationId);
  const { getMarketOffers } = await import('../../src/services/companies/marketOfferReadService.js');
  const { offers } = await getMarketOffers(simulationId, { stateId });
  const offer = offers.find((entry) => entry.freeStock >= 2);
  const negotiation = await requestContractOffer(simulationId, { productId: offer.id, quantity: 2, stateId, armyId });
  const variant = negotiation.variants.find((entry) => entry.key === 'stock_now');
  const signed = await signContractOffer(simulationId, negotiation.id, { variantId: variant.id, offerVersion: negotiation.offerVersion });
  // Vrati ugovor u stanje "ceka raspored" (bez predatih serija) radi provere API-ja.
  await run(
    'UPDATE simulation_procurement_contracts SET allocation_pending = 1, group_id = NULL, status = ? WHERE id = ?;',
    ['active', signed.id]
  );
  await run("UPDATE simulation_procurement_batches SET status = 'ready' WHERE contract_id = ?;", [signed.id]);
  await run('DELETE FROM simulation_army_weapon_stacks WHERE army_id = ?;', [armyId]);
  const other = await createArmyWithUnit(simulationId, stateId, 'Druga', 'Strana brigada', []);
  await assert.rejects(() => allocateContract(simulationId, signed.id, { groupId: other.groupId }), /Grupa ne pripada/);
  await assert.rejects(() => allocateContract(simulationId, signed.id, { groupId: ownUnitId }), /isključivo u Rezervu/);
});

test('rucna raspodela se normalizuje i odbija neispravne stavke', () => {
  assert.equal(parseHoldingDistribution(undefined), null);
  assert.deepEqual(parseHoldingDistribution([{ groupId: '4', quantity: '3' }, { groupId: 5, quantity: 0 }]), [{ groupId: 4, quantity: 3 }]);
  assert.throws(() => parseHoldingDistribution([{ groupId: 4, quantity: -1 }]), /neispravnu/);
  assert.throws(() => parseHoldingDistribution('x'), /lista/);
});
