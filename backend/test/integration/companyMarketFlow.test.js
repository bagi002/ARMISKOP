import assert from 'node:assert/strict';
import test from 'node:test';
import { all, createArmyWithUnit, createSimulation, createState, executeSimulationNextTurn, run } from '../helpers/warBattleTestHarness.js';

const { ensureSimulationCompanies } = await import('../../src/services/companies/companySeedService.js');
const { requestContractOffer } = await import('../../src/services/companies/procurementService.js');
const { counterContractOffer } = await import('../../src/services/companies/procurementCounterService.js');
const { signContractOffer } = await import('../../src/services/companies/procurementSignService.js');
const { cancelContractRemainder } = await import('../../src/services/companies/contractService.js');
const { getMarketOffers } = await import('../../src/services/companies/marketOfferReadService.js');
const { runCompanyBoardMeeting } = await import('../../src/services/companies/companyBoardService.js');
const { getCompanyDetail, getIndustryOverview } = await import('../../src/services/companies/companyReadService.js');
const { editCompany } = await import('../../src/services/companies/companyEditService.js');
const { splitManualDistribution } = await import('../../src/repositories/simulationProcurementDeliveryRepository.js');

async function setup() {
  const simulationId = await createSimulation('Kompanije');
  const stateId = await createState(simulationId, 'Kupac', 40000);
  const { armyId, groupId } = await createArmyWithUnit(simulationId, stateId, 'Armija', 'Brigada', []);
  await run("INSERT INTO simulation_market_weapons (simulation_id, name, category, attack, defense, health, price) VALUES (?, 'Stari', 'tanks', 50, 60, 80, 1);", [simulationId]);
  await ensureSimulationCompanies(simulationId);
  return { simulationId, stateId, armyId, groupId };
}

async function contractMoney(contractId) {
  const [row] = await all('SELECT paid_total, refunded_total, delivered_value, escrow, retained_total FROM simulation_procurement_contracts WHERE id = ?;', [contractId]);
  return row;
}

function assertMoneyInvariant(money) {
  assert.ok(Math.abs(money.paid_total - money.refunded_total - money.delivered_value - money.escrow - money.retained_total) < 0.01);
}

test('seed creates exactly seven companies with unique real designations and archives the legacy catalog', async () => {
  const { simulationId } = await setup();
  await ensureSimulationCompanies(simulationId);
  const companies = await all('SELECT * FROM simulation_companies WHERE simulation_id = ?;', [simulationId]);
  assert.equal(companies.length, 7);
  const products = await all('SELECT family, name, category FROM simulation_company_products WHERE simulation_id = ?;', [simulationId]);
  assert.ok(products.length >= 7);
  assert.equal(new Set(products.map((product) => product.family)).size, products.length);
  const rifleProducts = products.filter((product) => product.category === 'small_arms');
  assert.ok(rifleProducts.length >= 2, 'Vektor i Orion moraju seedovati puske na startu');
  const [legacy] = await all('SELECT is_withdrawn FROM simulation_market_weapons WHERE simulation_id = ?;', [simulationId]);
  assert.equal(legacy.is_withdrawn, 1);
  const overview = await getIndustryOverview(simulationId);
  assert.equal(overview.companies.length, 7);
});

test('existing companies without rifle lines get small_arms backfilled from profiles', async () => {
  const simulationId = await createSimulation('Backfill puske');
  await createState(simulationId, 'Kupac', 40000);
  await ensureSimulationCompanies(simulationId);
  await run("DELETE FROM simulation_company_inventory WHERE simulation_id = ? AND product_id IN (SELECT id FROM simulation_company_products WHERE simulation_id = ? AND category = 'small_arms');", [simulationId, simulationId]);
  await run("DELETE FROM simulation_company_products WHERE simulation_id = ? AND category = 'small_arms';", [simulationId]);
  await run("DELETE FROM simulation_company_lines WHERE simulation_id = ? AND category = 'small_arms';", [simulationId]);
  await run("DELETE FROM simulation_company_competencies WHERE company_id IN (SELECT id FROM simulation_companies WHERE simulation_id = ?) AND category = 'small_arms';", [simulationId]);
  const before = await all("SELECT id FROM simulation_company_products WHERE simulation_id = ? AND category = 'small_arms';", [simulationId]);
  assert.equal(before.length, 0);
  await ensureSimulationCompanies(simulationId);
  const after = await all("SELECT id FROM simulation_company_products WHERE simulation_id = ? AND category = 'small_arms';", [simulationId]);
  assert.ok(after.length >= 2, 'backfill mora vratiti puske Vektoru i Orionu');
});

test('stock purchase goes through a contract, delivers at signing and moves escrow to the company once', async () => {
  const { simulationId, stateId, armyId, groupId } = await setup();
  const { offers } = await getMarketOffers(simulationId, { stateId });
  const offer = offers.find((entry) => entry.freeStock >= 2);
  const [before] = await all('SELECT cash FROM simulation_companies WHERE id = ?;', [offer.companyId]);
  const negotiation = await requestContractOffer(simulationId, { productId: offer.id, quantity: 2, stateId, armyId, groupId });
  assert.equal(negotiation.status, 'offered');
  const variant = negotiation.variants.find((entry) => entry.key === 'stock_now');
  assert.ok(variant, 'roba sa stanja mora biti ponudjena');
  const contract = await signContractOffer(simulationId, negotiation.id, { variantId: variant.id, offerVersion: negotiation.offerVersion });
  assert.equal(contract.status, 'completed');
  const again = await signContractOffer(simulationId, negotiation.id, { variantId: variant.id, offerVersion: negotiation.offerVersion });
  assert.equal(again.id, contract.id, 'ponovljen potpis je idempotentan');
  const [stack] = await all('SELECT SUM(quantity) AS total FROM simulation_army_weapon_stacks WHERE army_id = ?;', [armyId]);
  assert.equal(Number(stack.total), 2);
  const [after] = await all('SELECT cash FROM simulation_companies WHERE id = ?;', [offer.companyId]);
  assert.ok(Math.abs(after.cash - before.cash - variant.totalValue) < 0.01);
  assertMoneyInvariant(await contractMoney(contract.id));
});

test('production contract survives turns, keeps the money invariant and can be cancelled with refund', async () => {
  const { simulationId, stateId, armyId, groupId } = await setup();
  const { offers } = await getMarketOffers(simulationId, { stateId });
  const offer = offers.find((entry) => entry.canProduce && entry.category === 'armored_vehicles') ?? offers.find((entry) => entry.canProduce);
  const quantity = offer.freeStock + 6;
  let negotiation = await requestContractOffer(simulationId, { productId: offer.id, quantity, stateId, armyId, groupId });
  assert.equal(negotiation.status, 'offered', negotiation.message);
  const previousVariants = negotiation.variants;
  negotiation = await counterContractOffer(simulationId, negotiation.id, { parameter: 'requestedDiscount', value: 0.05 });
  assert.equal(negotiation.round, 2);
  assert.equal(negotiation.status, 'offered');
  assert.equal(negotiation.lastCounter.parameter, 'requestedDiscount');
  if (negotiation.lastCounter.accepted) assert.equal(negotiation.discount, 0.05);
  else assert.deepEqual(negotiation.variants, previousVariants, 'odbijena kontraponuda ostavlja prethodnu ponudu');
  const variant = negotiation.variants.find((entry) => entry.batches.some((batch) => !batch.fromStock));
  const [cashBefore] = await all('SELECT cash FROM simulation_companies WHERE id = ?;', [offer.companyId]);
  const contract = await signContractOffer(simulationId, negotiation.id, { variantId: variant.id, offerVersion: negotiation.offerVersion });
  assert.equal(contract.batches.length, variant.batches.length);
  const [cashAfter] = await all('SELECT cash FROM simulation_companies WHERE id = ?;', [offer.companyId]);
  assert.ok(Math.abs(cashAfter.cash - cashBefore.cash - variant.payNow) < 0.01, 'uplata pri potpisu odmah je na racunu firme');
  assertMoneyInvariant(await contractMoney(contract.id));

  await executeSimulationNextTurn(simulationId);
  await executeSimulationNextTurn(simulationId);
  assertMoneyInvariant(await contractMoney(contract.id));

  const [state] = await all('SELECT starting_budget FROM simulation_states WHERE id = ?;', [stateId]);
  const current = (await all('SELECT status FROM simulation_procurement_contracts WHERE id = ?;', [contract.id]))[0].status;
  if (!['completed', 'cancelled'].includes(current)) {
    const cancelled = await cancelContractRemainder(simulationId, contract.id);
    assert.equal(cancelled.status, 'cancelled');
    const [afterState] = await all('SELECT starting_budget FROM simulation_states WHERE id = ?;', [stateId]);
    assert.ok(afterState.starting_budget >= state.starting_budget);
    const finalMoney = await contractMoney(contract.id);
    assert.ok(Math.abs(finalMoney.escrow) < 0.01);
    assertMoneyInvariant(finalMoney);
  }
});

test('board meeting decides by company rules once per turn and logs decisions', async () => {
  const { simulationId } = await setup();
  await executeSimulationNextTurn(simulationId);
  const first = await runCompanyBoardMeeting(simulationId);
  assert.equal(first.length, 7);
  assert.ok(first.every((entry) => entry.actions > 0));
  const second = await runCompanyBoardMeeting(simulationId);
  assert.equal(second.length, 0, 'sjednica se ne ponavlja u istom potezu');
  const [company] = await all('SELECT id FROM simulation_companies WHERE simulation_id = ? LIMIT 1;', [simulationId]);
  const detail = await getCompanyDetail(simulationId, company.id);
  assert.ok(detail.decisions.some((decision) => decision.actionType === 'SET_TARGET_ADJUSTMENT'));
  assert.ok(detail.decisions.some((decision) => decision.actionType === 'BOARD_SUMMARY'));
  assert.equal(detail.parameters.length > 20, true);
});

test('mission is exposed as rule inputs and GM goal weights are validated and normalized', async () => {
  const { simulationId } = await setup();
  const [company] = await all("SELECT id FROM simulation_companies WHERE simulation_id = ? AND profile_code = 'C01';", [simulationId]);
  const detail = await getCompanyDetail(simulationId, company.id);
  assert.equal(detail.company.missionText, undefined, 'tekst misije ne postoji');
  assert.equal(detail.mission.primaryCategory, 'tanks');
  assert.deepEqual(detail.mission.tilt.map((entry) => entry.key), ['targetUtilization']);
  assert.ok(detail.mission.goalLevers.profit.every((lever) => lever.label && [1, -1].includes(lever.direction)));
  assert.ok(Object.keys(detail.company.goals).includes(detail.company.weakestGoal));

  await assert.rejects(() => editCompany(simulationId, company.id, 'goals', { goals: { profit: 0, growth: 0 } }), /Bar jedan cilj/);
  const updated = await editCompany(simulationId, company.id, 'goals', { goals: { profit: 0.9, growth: 0.3, safety: 0.3, reliability: 0, innovation: 0 } });
  assert.deepEqual(updated.company.goals, { profit: 0.5, growth: 0.25, safety: 0.25, reliability: 0, innovation: 0 });
  assert.ok(updated.decisions.some((decision) => decision.actionType === 'GM_GOALS' && decision.source === 'gm'));
});

test('manual holding distribution is split across production lots without changing unit totals', () => {
  const chunks = splitManualDistribution([{ groupId: 1, quantity: 3 }, { groupId: 2, quantity: 2 }, { groupId: 3, quantity: 0 }], [{ quantity: 4 }, { quantity: 1 }]);
  assert.deepEqual(chunks, [[{ groupId: 1, quantity: 3 }, { groupId: 2, quantity: 1 }], [{ groupId: 2, quantity: 1 }]]);
});

test('konfederacija je kupac na Marketu i dobija ponudu za svoju vojsku', async () => {
  const { simulationId, stateId, armyId, groupId } = await setup();
  await run('UPDATE simulation_states SET is_confederation = 1 WHERE id = ?;', [stateId]);
  await run("UPDATE simulation_army_groups SET name = 'Rezerva', is_default = 1 WHERE id = ?;", [groupId]);
  const publicMarket = await getMarketOffers(simulationId);
  assert.ok(publicMarket.buyers.some(({ id }) => id === stateId));
  const market = await getMarketOffers(simulationId, { stateId });
  assert.equal(market.buyer.id, stateId);
  const product = market.offers.find(({ freeStock }) => freeStock > 0);
  const negotiation = await requestContractOffer(simulationId, { productId: product.id, quantity: 1, stateId, armyId });
  assert.equal(negotiation.status, 'offered', negotiation.message);
  assert.equal(negotiation.armyId, armyId);
  const stock = negotiation.variants.find(({ key }) => key === 'stock_now');
  assert.ok(stock);
  const contract = await signContractOffer(simulationId, negotiation.id, { variantId: stock.id, offerVersion: negotiation.offerVersion });
  assert.equal(contract.status, 'completed');
  assert.equal(contract.armyId, armyId);
  const [delivery] = await all(`SELECT g.is_default, s.quantity FROM simulation_army_weapon_stacks s
    JOIN simulation_army_groups g ON g.id = s.group_id WHERE s.army_id = ?`, [armyId]);
  assert.equal(delivery.is_default, 1);
  assert.equal(delivery.quantity, 1);
});
