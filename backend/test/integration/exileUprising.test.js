import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveCityIncome } from '../../../shared/economy/index.js';
import { all, createEconomySimulation, createUprisingPatron, run, stateIdByName } from '../helpers/economyTestHarness.js';

const { findSimulationMap, saveMapOwnership } = await import('../../src/repositories/simulationMapRepository.js');
const { loadStateTurnIncomes } = await import('../../src/repositories/simulationStateIncomeRepository.js');
const { syncSimulationCitiesInTransaction } = await import('../../src/repositories/simulationCitySeedRepository.js');
const { getSimulationStateRecord } = await import('../../src/services/simulationStateEconomyService.js');
const { nationalityOf } = await import('../helpers/nationalityTestFactory.js');
const { answerPendingDecision } = await import('../../src/services/government/pendingDecisionService.js');
const { getUprisingOptionsRecord, launchUprisingRecord } = await import('../../src/services/simulationUprisingService.js');
const { resolveTerritorialDefeats } = await import('../../src/repositories/simulationWarTerritorialDefeatRepository.js');

async function setup() {
  const simulationId = await createEconomySimulation();
  return { simulationId, severId: await stateIdByName(simulationId, 'Sever'), jugId: await stateIdByName(simulationId, 'Jug') };
}

// Sever stvarno drzi sve celije Juga (bez promene zvanicne granice): Jug postaje vlada u egzilu.
async function occupyAll(simulationId, fromStateId, toStateId) {
  const map = await findSimulationMap(simulationId);
  map.holders = map.holders.map((holder) => (holder === fromStateId ? toStateId : holder));
  await saveMapOwnership(map);
  await syncSimulationCitiesInTransaction(simulationId);
}

async function listCities(stateId) {
  return (await all('SELECT id, population, is_capital FROM simulation_cities WHERE state_id = ?;', [stateId]))
    .map((row) => ({ id: Number(row.id), population: Number(row.population), isCapital: Number(row.is_capital) === 1 }));
}

test('vlada u egzilu dobija 20% poreza svojih drzavljana, a okupirana teritorija ne donosi prihod', async () => {
  const { simulationId, severId, jugId } = await setup();
  const jugCities = await listCities(jugId);
  await occupyAll(simulationId, jugId, severId);

  const incomes = (await loadStateTurnIncomes(simulationId)).incomes;
  const expected = jugCities.reduce((sum, city) => sum + resolveCityIncome(city.population, []).taxIncome * 0.3 * 0.2, 0);
  assert.ok(Math.abs(incomes.get(jugId).diasporaIncome - expected) < 1e-6);
  assert.equal(incomes.get(jugId).territoryIncome, 0);
  assert.equal(incomes.get(jugId).taxIncome, 0);

  const record = await getSimulationStateRecord(simulationId, jugId);
  assert.equal(record.state.isExile, true);
  assert.ok(Math.abs(record.state.turnIncomeBreakdown.diasporaIncome - expected) < 1e-6);
});

test('okupator bez kazne kada je vecina stanovnika grada njegove nacionalnosti', async () => {
  const { simulationId, severId, jugId } = await setup();
  const [city] = await listCities(jugId);
  await occupyAll(simulationId, jugId, severId);
  await run('UPDATE simulation_city_population_nationalities SET nationality_id = ? WHERE city_id = ?;', [await nationalityOf(severId), city.id]);

  const sever = await getSimulationStateRecord(simulationId, severId);
  const presented = sever.cities.find((entry) => entry.id === city.id);
  assert.equal(presented.isOccupied, true);
  assert.equal(presented.occupationPenaltyExempt, true);
  assert.equal(presented.occupationPenalty, 0);
});

test('osvojena drzava u egzilu sama pokrece ustanak bez odobrenja; posle gubitka teritorije rat se zavrsava', async () => {
  const { simulationId, severId, jugId } = await setup();
  const jugCities = await listCities(jugId);
  await occupyAll(simulationId, jugId, severId);

  const options = await getUprisingOptionsRecord(simulationId, jugId);
  assert.equal(options.isExile, true);
  assert.equal(options.patron, null);
  assert.equal(options.canLaunch, true);
  assert.equal(options.targets[0].stateId, severId);
  assert.equal((await getUprisingOptionsRecord(simulationId, severId)).canLaunch, false);

  const launched = await launchUprisingRecord(simulationId, jugId, { targetStateId: severId });
  assert.ok(launched.warId > 0);
  const [{ war_id: warId, city_ids: cityIds, cell_count: cellCount }] = await all(
    'SELECT war_id, city_ids, cell_count FROM simulation_uprisings WHERE simulation_id = ?;', [simulationId]
  );
  assert.equal(warId, launched.warId);
  assert.ok(cellCount >= JSON.parse(cityIds).length);
  const freed = await listCities(jugId);
  assert.equal(freed.length, JSON.parse(cityIds).length);
  assert.ok(freed.length > 0 && freed.length <= jugCities.length);
  const largest = [...freed].sort((left, right) => right.population - left.population)[0];
  assert.equal(freed.find((city) => city.isCapital)?.id, largest.id);
  await assert.rejects(launchUprisingRecord(simulationId, jugId, { targetStateId: severId }), { code: 'uprising_not_allowed' });

  await occupyAll(simulationId, jugId, severId);
  const simulation = { turnNumber: 1, currentYear: 2030, currentMonth: 4 };
  const ended = await resolveTerritorialDefeats(simulationId, simulation);
  assert.deepEqual(ended.map((entry) => [entry.warId, entry.victoriousSide]), [[warId, 'B']]);
  const [war] = await all('SELECT status, completion_reason FROM simulation_wars WHERE id = ?;', [warId]);
  assert.deepEqual({ ...war }, { status: 'completed', completion_reason: 'territory_lost' });
  const map = await findSimulationMap(simulationId);
  assert.equal(map.officials.includes(jugId), false);
  assert.equal((await getUprisingOptionsRecord(simulationId, jugId)).canLaunch, true);
});

test('sponzorisana vlada u egzilu trazi odobrenje maticne drzave za ustanak', async () => {
  const { simulationId, severId, jugId } = await setup();
  await occupyAll(simulationId, jugId, severId);
  const patronId = await createUprisingPatron(simulationId, jugId, severId);

  const { decisionId } = await launchUprisingRecord(simulationId, jugId, { targetStateId: severId });
  const duplicate = await launchUprisingRecord(simulationId, jugId, { targetStateId: severId });
  assert.equal(duplicate.decisionId, decisionId);
  assert.equal((await getUprisingOptionsRecord(simulationId, jugId)).approvalPending, true);
  assert.deepEqual(await all('SELECT id FROM simulation_wars WHERE simulation_id = ?;', [simulationId]), []);
  await assert.rejects(answerPendingDecision(simulationId, severId, decisionId, 'confirm'), { code: 'pending_decision_not_found' });
  await answerPendingDecision(simulationId, patronId, decisionId, 'reject');
  assert.deepEqual(await all('SELECT id FROM simulation_wars WHERE simulation_id = ?;', [simulationId]), []);
  const second = await launchUprisingRecord(simulationId, jugId, { targetStateId: severId });
  await answerPendingDecision(simulationId, patronId, second.decisionId, 'confirm');
  const [{ war_id: warId }] = await all('SELECT war_id FROM simulation_uprisings WHERE simulation_id = ?;', [simulationId]);
  assert.ok(warId > 0);
});
