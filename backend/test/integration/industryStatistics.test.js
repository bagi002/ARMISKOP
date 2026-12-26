import assert from 'node:assert/strict';
import test from 'node:test';
import { all, createArmyWithUnit, createSimulation, createState, executeSimulationNextTurn } from '../helpers/warBattleTestHarness.js';

const { ensureSimulationCompanies } = await import('../../src/services/companies/companySeedService.js');
const { requestContractOffer } = await import('../../src/services/companies/procurementService.js');
const { signContractOffer } = await import('../../src/services/companies/procurementSignService.js');
const { getMarketOffers } = await import('../../src/services/companies/marketOfferReadService.js');
const { getIndustryStatisticsRecord } = await import('../../src/services/industryStatisticsService.js');
const { buildMarketSeries } = await import('../../src/models/industryMarketSeriesModel.js');
const { buildCompanySeries } = await import('../../src/models/industryCompanySeriesModel.js');
const { indexEventTotals } = await import('../../src/models/industrySeriesShared.js');

const categories = [{ key: 'tanks', label: 'Tenkovi' }, { key: 'pvo', label: 'PVO' }];
const companies = [{ id: 1, name: 'A', status: 'healthy' }, { id: 2, name: 'B', status: 'healthy' }];
const turns = [1, 2, 3].map((turnNumber) => ({ turnNumber, year: 1970, month: turnNumber }));
const eventIndex = indexEventTotals([
  { turn: 1, company_id: 1, category: 'tanks', event_type: 'order', quantity: 3, value: 300 },
  { turn: 2, company_id: 2, category: 'tanks', event_type: 'order', quantity: 1, value: 150 },
  { turn: 2, company_id: 2, category: 'pvo', event_type: 'order', quantity: 2, value: 400 },
  { turn: 3, company_id: 1, category: 'tanks', event_type: 'delivery', quantity: 3, value: 300 }
]);

test('serije trzista: tokovi po potezu, ukupno i HHI poslednja 4 poteza', () => {
  const market = buildMarketSeries({ turns, categories, companies, eventIndex, marketStats: [
    { turn_number: 2, category: 'tanks', offer_count: 3, company_count: 2, avg_price: 120, min_price: 90, stock_units: 5, capacity_units: 2, backlog_units: 1 }
  ] });
  const total = market.find((entry) => entry.key === 'all');
  const tanks = market.find((entry) => entry.key === 'tanks');
  assert.deepEqual(total.series.map((point) => point.orderUnits), [3, 3, 0]);
  assert.equal(total.series[1].orderValue, 550);
  assert.equal(total.series[1].avgOrderPrice, null, 'ukupno nema prosecnu cenu jer mesa kategorije');
  assert.equal(tanks.series[1].avgOrderPrice, 150);
  assert.equal(tanks.series[0].hhi, 1);
  assert.equal(tanks.series[1].hhi, 0.75 ** 2 + 0.25 ** 2);
  assert.equal(tanks.series[2].deliveredUnits, 3);
  assert.equal(tanks.series[1].avgPrice, 120);
  assert.equal(tanks.series[0].avgPrice, null, 'potez bez snimka nema cenu ponude');
});

test('serije kompanija: prihod bez finansiranja, udeo na trzistu i po kategoriji', () => {
  const series = buildCompanySeries({ turns, categories, companies, eventIndex, companyStats: [
    { turn_number: 3, company_id: 1, cash: 900, stock_units: 4, on_time_rate: 1 }
  ], ledgerRows: [
    { turn: 0, company_id: 1, entry_type: 'initial_capital', total: 500 },
    { turn: 2, company_id: 1, entry_type: 'production', total: -100 },
    { turn: 3, company_id: 1, entry_type: 'sale', total: 300 },
    { turn: 3, company_id: 1, entry_type: 'maintenance', total: -40 },
    { turn: 3, company_id: 1, entry_type: 'credit_draw', total: 1000 },
    { turn: 3, company_id: 1, entry_type: 'credit_repay', total: -400 }
  ] });
  const [first, second] = series;
  assert.equal(first.series[2].revenue, 300);
  assert.equal(first.series[2].expenses, 40);
  assert.equal(first.series[2].netFlow, 260, 'kredit nije poslovni tok');
  assert.deepEqual(first.series.map((point) => point.cash), [500, 400, 1260], 'novac = zbir knjige zakljucno sa potezom, i pre prvog prikazanog poteza');
  assert.deepEqual(first.series.map((point) => point.creditDrawn), [0, 0, 600]);
  assert.equal(first.series[1].expensesByGroup.production, 100);
  assert.equal(first.series[2].expensesByGroup.operations, 40);
  assert.equal(second.series[2].cash, 0);
  assert.equal(first.series[1].marketShare, 300 / 850);
  assert.equal(second.series[1].shareByCategory.pvo, 1);
  assert.equal(second.series[1].ordersByCategory.tanks, 1);
  assert.equal(first.series[1].shareByCategory.tanks, 0.75);
});

test('statistika industrije: snimak kompanija i trzista na kraju poteza, porudzbine iz ugovora', async () => {
  const simulationId = await createSimulation('Statistika industrije');
  const stateId = await createState(simulationId, 'Kupac', 40000);
  const { armyId, groupId } = await createArmyWithUnit(simulationId, stateId, 'Armija', 'Brigada', []);
  await ensureSimulationCompanies(simulationId);

  let record = await getIndustryStatisticsRecord(simulationId);
  assert.deepEqual(record.turns, []);
  assert.equal(record.companies.length, 7);
  assert.equal(record.market.categories.length, 8);

  const { offers } = await getMarketOffers(simulationId, { stateId });
  const offer = offers.find((entry) => entry.freeStock >= 2);
  const negotiation = await requestContractOffer(simulationId, { productId: offer.id, quantity: 2, stateId, armyId, groupId });
  const variant = negotiation.variants.find((entry) => entry.key === 'stock_now');
  await signContractOffer(simulationId, negotiation.id, { variantId: variant.id, offerVersion: negotiation.offerVersion });
  await executeSimulationNextTurn(simulationId);

  record = await getIndustryStatisticsRecord(simulationId);
  assert.deepEqual(record.turns.map((turn) => turn.turnNumber), [0]);
  const company = record.companies.find((entry) => entry.id === offer.companyId);
  assert.equal(company.series[0].orderUnits, 2);
  assert.ok(company.series[0].cash > 0);
  assert.equal(company.series[0].marketShare, 1);
  const category = record.market.categories.find((entry) => entry.key === offer.category);
  assert.equal(category.series[0].orderUnits, 2);
  assert.ok(category.series[0].offerCount > 0);
  const [snapshots] = await all('SELECT COUNT(*) AS count FROM simulation_company_turn_stats WHERE simulation_id = ?;', [simulationId]);
  assert.equal(Number(snapshots.count), 7);
});
