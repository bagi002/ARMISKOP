import assert from 'node:assert/strict';
import test from 'node:test';
import { all, run } from '../helpers/economyTestHarness.js';
import { createSimulationRecord } from '../helpers/nationalityTestFactory.js';

const { ensureStatisticsSchema } = await import('../../src/config/schemas/statisticsSchema.js');
const { getSimulationStateRecord } = await import('../../src/services/simulationStateEconomyService.js');
const { getSimulationStatisticsRecord } = await import('../../src/services/simulationStatisticsService.js');
const { loadStateProfiles } = await import('../../src/services/diplomacy/stateProfileService.js');
const { executeSimulationNextTurn } = await import('../../src/repositories/simulationTurnRepository.js');

// REQ-SW-1508 (Issue #1138): BDP konfederacije je zbir cijelih BDP-ova članica.
async function createConfederation() {
  const { id } = await createSimulationRecord({
    name: 'BDP KF', startYear: 2030, map: { seed: 'kf-bdp', anchors: {}, cityNames: {} },
    states: [{
      name: 'Savez', type: 'confederation', startingBudgetEur: 100000, memberStates: [
        { name: 'Planina', startingBudgetEur: 100000, territoryKm2: 20000, contributionPercent: 70 },
        { name: 'Ravnica', startingBudgetEur: 100000, territoryKm2: 15000, contributionPercent: 20 }
      ]
    }, { name: 'Sused', type: 'standard', startingBudgetEur: 1000, territoryKm2: 9000 }]
  });
  const rows = await all('SELECT id, name FROM simulation_states WHERE simulation_id = ?;', [id]);
  return { simulationId: Number(id), ids: Object.fromEntries(rows.map((row) => [row.name, Number(row.id)])) };
}
const near = (actual, expected, message) => assert.ok(Math.abs(actual - expected) < 1e-6 * Math.max(1, Math.abs(expected)), `${message}: ${actual} i ${expected}`);

test('BDP konfederacije je isti u zapisu države, obrazovanju, statistici i profilu', async () => {
  const { simulationId, ids } = await createConfederation();
  const [union, first, second] = await Promise.all([ids.Savez, ids.Planina, ids.Ravnica].map((stateId) => getSimulationStateRecord(simulationId, stateId)));
  const total = first.state.turnIncome + second.state.turnIncome;
  assert.ok(union.state.turnIncome < total, 'prihod konfederacije ostaju doprinosi');
  near(union.state.gdpPerCapita, total / union.state.population, 'zapis države');
  near(union.education.gdp.gdpPerCapita, union.state.gdpPerCapita, 'obrazovanje');

  await executeSimulationNextTurn(simulationId);
  const rows = await all('SELECT state_id, income, gdp, population FROM simulation_state_turn_stats WHERE simulation_id = ? AND turn_number = 0;', [simulationId]);
  const row = (stateId) => rows.find((entry) => Number(entry.state_id) === stateId);
  near(row(ids.Savez).gdp, row(ids.Planina).income + row(ids.Ravnica).income, 'snimak poteza');
  assert.ok(row(ids.Savez).income < row(ids.Savez).gdp);
  const expected = row(ids.Savez).gdp / row(ids.Savez).population;
  const { states } = await getSimulationStatisticsRecord(simulationId);
  near(states.find((state) => state.id === ids.Savez).series[0].gdpPerCapita, expected, 'statistika');
  near((await loadStateProfiles(simulationId)).get(ids.Savez).gdpPerCapita, expected, 'profil');
});

test('raniji potezi: BDP konfederacije se upisuje samo kad se članstvo poklapa', async () => {
  const { simulationId, ids } = await createConfederation();
  const insert = (stateId, turn, population, income) => run(
    'INSERT INTO simulation_state_turn_stats (simulation_id, state_id, turn_number, year, month, population, income) VALUES (?, ?, ?, 2030, 1, ?, ?);',
    [simulationId, stateId, turn, population, income]
  );
  for (const turn of [101, 102]) { await insert(ids.Planina, turn, 100, 1000); await insert(ids.Ravnica, turn, 50, 400); }
  await insert(ids.Savez, 101, 150, 780);
  await insert(ids.Savez, 102, 400, 2000);
  await run('ALTER TABLE simulation_state_turn_stats DROP COLUMN gdp;');
  await ensureStatisticsSchema(run, all);
  const rows = await all('SELECT state_id, turn_number, gdp FROM simulation_state_turn_stats WHERE simulation_id = ? AND turn_number > 100 ORDER BY turn_number, state_id;', [simulationId]);
  const gdp = (stateId, turn) => rows.find((row) => Number(row.state_id) === stateId && Number(row.turn_number) === turn).gdp;
  assert.deepEqual([gdp(ids.Planina, 101), gdp(ids.Ravnica, 101), gdp(ids.Savez, 101)], [1000, 400, 1400]);
  assert.equal(gdp(ids.Savez, 102), null, 'tada je u njoj bila još neka članica');
});
