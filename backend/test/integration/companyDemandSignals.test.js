import assert from 'node:assert/strict';
import test from 'node:test';
import { all, createArmyWithUnit, createSimulation, createState, run } from '../helpers/warBattleTestHarness.js';

const { ensureSimulationCompanies } = await import('../../src/services/companies/companySeedService.js');
const { requestContractOffer } = await import('../../src/services/companies/procurementService.js');
const { counterContractOffer } = await import('../../src/services/companies/procurementCounterService.js');
const { signContractOffer } = await import('../../src/services/companies/procurementSignService.js');
const { loadIndustryContext } = await import('../../src/services/companies/companyContextService.js');
const { getCompanyDetail } = await import('../../src/services/companies/companyReadService.js');
const { processOperations } = await import('../../src/services/procurementTurn/turnOperations.js');
const { buildAgentSnapshot } = await import('../../src/services/companies/companyAgentSnapshot.js');
const { buildStrategicOptions } = await import('../../src/companies/agent/agentStrategicOptions.js');

async function setup() {
  const simulationId = await createSimulation('Potraznja');
  const stateId = await createState(simulationId, 'Kupac', 40000);
  const { armyId, groupId } = await createArmyWithUnit(simulationId, stateId, 'Armija', 'Brigada', []);
  await ensureSimulationCompanies(simulationId);
  const context = await loadIndustryContext(simulationId);
  const product = context.productViews.find((entry) => entry.canProduce && entry.freeStock > 0 && entry.category === 'armored_vehicles');
  return { simulationId, stateId, armyId, groupId, product };
}

const request = (data, quantity) => ({ productId: data.product.id, stateId: data.stateId, armyId: data.armyId,
  groupId: data.groupId, quantity, desired: { deliveryByTurn: 1 } });

test('large requests record private demand; counter retry does not duplicate it or create sales', async () => {
  const data = await setup();
  const first = await requestContractOffer(data.simulationId, request(data, 5000));
  assert.equal(first.status, 'offered', first.message);
  assert.ok(first.variants.every((variant) => variant.quantity < 5000));
  const counter = await counterContractOffer(data.simulationId, first.id, { parameter: 'quantity', value: 4000 });
  const again = await counterContractOffer(data.simulationId, first.id, { parameter: 'quantity', value: 4000 });
  assert.equal(counter.offerVersion, again.offerVersion);
  const rows = await all('SELECT * FROM simulation_company_demand_signals WHERE negotiation_id = ?;', [first.id]);
  assert.equal(rows.length, 2);
  assert.ok(rows[0].stock_shortfall > 0 && rows[0].deadline_shortfall > 0);
  await requestContractOffer(data.simulationId, request(data, 4500));
  const context = await loadIndustryContext(data.simulationId);
  const product = context.productViews.find((entry) => entry.id === data.product.id);
  assert.equal(product.demandSignalCount, 1);
  assert.equal(product.unmetDemand4, 5000 - data.product.freeStock);
  assert.equal(product.ordersLast4, 0);
  const detail = await getCompanyDetail(data.simulationId, product.companyId);
  assert.equal(detail.products.find((entry) => entry.id === product.id).unmetDemand4, product.unmetDemand4);
  assert.ok(context.productViews.filter((entry) => entry.companyId !== product.companyId).every((entry) => entry.unmetDemand4 === 0));
});

test('partial alternative can be signed and the unfilled remainder remains visible to its agent', async () => {
  const data = await setup();
  const offer = await requestContractOffer(data.simulationId, request(data, 5000));
  const variant = offer.variants.find((entry) => entry.batches.every((batch) => batch.fromStock)) ?? offer.variants[0];
  await run('UPDATE simulation_states SET starting_budget = 1000000000 WHERE id = ?;', [data.stateId]);
  const contract = await signContractOffer(data.simulationId, offer.id, { variantId: variant.id, offerVersion: offer.offerVersion });
  assert.equal(contract.quantity, variant.quantity);
  const context = await loadIndustryContext(data.simulationId);
  const product = context.productViews.find((entry) => entry.id === data.product.id);
  assert.equal(product.unmetDemand4, 5000 - variant.quantity);
});

test('demand boosts replenishment and expansion consideration without turning inquiry into sales forecast', async () => {
  const data = await setup();
  await run("UPDATE simulation_company_products SET phase = 'maturity', production_status = 'regular', forecast = 0 WHERE id = ?;", [data.product.id]);
  await run('UPDATE simulation_company_inventory SET quantity_free = 0 WHERE product_id = ?;', [data.product.id]);
  await requestContractOffer(data.simulationId, request(data, 5000));
  let context = await loadIndustryContext(data.simulationId);
  await processOperations(context);
  const orders = await all('SELECT SUM(quantity) AS quantity FROM simulation_company_orders WHERE product_id = ? AND contract_batch_id IS NULL;', [data.product.id]);
  assert.ok(orders[0].quantity > 0, 'upit pokreće dopunu zalihe');
  context = await loadIndustryContext(data.simulationId);
  const product = context.productViews.find((entry) => entry.id === data.product.id);
  assert.equal(product.forecast, 0, 'neobavezujuci upit ne postaje ostvarena prodaja');
  const company = context.companies.find((entry) => entry.id === product.companyId);
  const snapshot = await buildAgentSnapshot(context, company);
  // Uhodane linije: pocetna zabrana rasta novog kapaciteta vise ne vazi.
  snapshot.turn = 8;
  snapshot.lines = snapshot.lines.map((line) => ({ ...line, createdTurn: 0 }));
  const options = buildStrategicOptions(snapshot, snapshot.parameters, company.goals);
  const expansion = options.find((option) => option.type === 'START_LINE_INVESTMENT' && option.category === product.category);
  // Upit od 5000 komada je i nestasica cele kategorije (REQ-SW-226).
  assert.match(expansion?.reason ?? '', /neispunjena tražnja|nestašica na tržištu/);
  snapshot.finance.freeCash = 0;
  const withoutMoney = buildStrategicOptions(snapshot, snapshot.parameters, company.goals)
    .find((option) => option.type === 'START_LINE_INVESTMENT' && option.category === product.category);
  assert.equal(withoutMoney.recommended, false, 'signal ne zaobilazi investicioni budžet');
});
