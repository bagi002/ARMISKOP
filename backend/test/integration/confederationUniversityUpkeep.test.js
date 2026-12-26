import assert from 'node:assert/strict';
import test from 'node:test';
import { all, createWorld, run } from '../helpers/unificationTestHarness.js';

const { resolveUniversityUpkeep } = await import('../../../shared/education/index.js');
const { ensureEducationSchema } = await import('../../src/config/schemas/educationSchema.js');
const { executeSimulationNextTurn } = await import('../../src/repositories/simulationTurnRepository.js');
const { listSimulationUniversities } = await import('../../src/repositories/simulationUniversityRepository.js');
const { syncStatePots } = await import('../../src/repositories/simulationStateBudgetPotRepository.js');
const { buildCityUniversity } = await import('../../src/services/education/universityActionService.js');
const { executeMinistryPlan } = await import('../../src/services/government/ministerTurnExecutors.js');
const { buildMinistryInput, loadMinistryContext } = await import('../../src/services/government/ministryPlannerInput.js');
const { getStateFinanceRecord } = await import('../../src/services/stateFinance/stateFinanceService.js');
const { getSimulationStateRecord } = await import('../../src/services/simulationStateEconomyService.js');

const UPKEEP = resolveUniversityUpkeep(1);

// K je konfederacija sa clanicom M; K ima novca, univerzitet je u gradu clanice.
async function setup() {
  const { simulationId, id } = await createWorld();
  for (const stateId of [id.K, id.M]) {
    await run('UPDATE simulation_states SET starting_budget = 50000000 WHERE id = ?;', [stateId]);
    await syncStatePots(stateId);
  }
  const [city] = await all('SELECT id, name FROM simulation_cities WHERE state_id = ? ORDER BY is_capital DESC, id;', [id.M]);
  return { simulationId, id, city };
}

async function forecastUpkeep(simulationId, stateId) {
  const { obligations } = await getStateFinanceRecord(simulationId, stateId);
  return obligations.items.find((entry) => entry.key === 'university_upkeep')?.amount ?? 0;
}

async function plannedUpkeep(simulationId, stateId) {
  return (await buildMinistryInput('education', await loadMinistryContext(simulationId, 'education'), stateId)).upkeep;
}

// Rashodi odrzavanja koje je potez zaista proknjizio, po drzavi.
async function chargedUpkeep(simulationId) {
  const rows = await all(
    "SELECT state_id, SUM(amount) AS total FROM simulation_state_turn_expenses WHERE simulation_id = ? AND category = 'university_upkeep' GROUP BY state_id;",
    [simulationId]
  );
  return new Map(rows.map((row) => [Number(row.state_id), Number(row.total)]));
}

async function assertPayer(simulationId, payerId, otherId) {
  for (const read of [forecastUpkeep, plannedUpkeep]) {
    assert.equal(await read(simulationId, payerId), UPKEEP);
    assert.equal(await read(simulationId, otherId), 0);
  }
}

test('KF gradi univerzitet u gradu clanice: prognoza, obracun i rashod terete KF', async () => {
  const { simulationId, id, city } = await setup();
  const record = await buildCityUniversity(simulationId, city.id, { payer: 'confederation' });
  assert.equal(record.universities[0].upkeepConfederationName, 'K');
  await assertPayer(simulationId, id.K, id.M);
  assert.equal((await getSimulationStateRecord(simulationId, id.K)).education.upkeepPerTurn, UPKEEP);
  assert.equal((await getSimulationStateRecord(simulationId, id.M)).education.upkeepPerTurn, 0);
  await executeSimulationNextTurn(simulationId);
  const charged = await chargedUpkeep(simulationId);
  assert.equal(charged.get(id.K), UPKEEP);
  assert.equal(charged.get(id.M), undefined);
});

test('savezni ministar obrazovanja: univerzitet koji sagradi odrzava KF', async () => {
  const { simulationId, id, city } = await setup();
  const plan = { actions: [{ type: 'build', cityId: city.id, cost: 150000 }], skipped: [] };
  await executeMinistryPlan('education', simulationId, id.K, { cities: [{ ...city, universities: [] }] }, plan, 1);
  await assertPayer(simulationId, id.K, id.M);
});

test('clanica sama gradi: odrzavanje placa clanica', async () => {
  const { simulationId, id, city } = await setup();
  await buildCityUniversity(simulationId, city.id, {});
  await assertPayer(simulationId, id.M, id.K);
});

test('izlazak clanice i promjena vlasnika grada: placa trenutni vlasnik', async () => {
  const { simulationId, id, city } = await setup();
  await buildCityUniversity(simulationId, city.id, { payer: 'confederation' });
  await run('UPDATE simulation_cities SET state_id = ? WHERE id = ?;', [id.A, city.id]);
  assert.equal((await listSimulationUniversities(simulationId))[0].upkeepStateId, id.A);
  await run('UPDATE simulation_cities SET state_id = ? WHERE id = ?;', [id.M, city.id]);
  await run('DELETE FROM simulation_confederation_members WHERE member_state_id = ?;', [id.M]);
  await assertPayer(simulationId, id.M, id.K);
  await executeSimulationNextTurn(simulationId);
  assert.equal((await chargedUpkeep(simulationId)).get(id.M), UPKEEP);
});

test('stara baza bez kolone platioca: univerziteti ostaju, placa vlasnik grada', async () => {
  const { simulationId, id, city } = await setup();
  await buildCityUniversity(simulationId, city.id, {});
  await run('ALTER TABLE simulation_universities DROP COLUMN upkeep_payer_state_id;');
  const columns = async () => (await all('PRAGMA table_info(simulation_universities);')).map((column) => column.name);
  assert.ok(!(await columns()).includes('upkeep_payer_state_id'));
  await ensureEducationSchema(run, all);
  await ensureEducationSchema(run, all);
  assert.ok((await columns()).includes('upkeep_payer_state_id'));
  const [university] = await listSimulationUniversities(simulationId);
  assert.equal(university.upkeepStateId, id.M);
  await assertPayer(simulationId, id.M, id.K);
});
