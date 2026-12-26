import assert from 'node:assert/strict';
import test from 'node:test';
import { all, createEconomySimulation, run, stateIdByName, setStateBudget } from '../helpers/economyTestHarness.js';

const { executeSimulationNextTurn } = await import('../../src/repositories/simulationTurnRepository.js');
const { getSimulationCityRecord } = await import('../../src/services/simulationEconomyService.js');
const cityActions = await import('../../src/services/simulationCityActionService.js');
const universityActions = await import('../../src/services/education/universityActionService.js');
const engineerReads = await import('../../src/services/education/engineerReadService.js');
const { getSimulationStateRecord } = await import('../../src/services/simulationStateEconomyService.js');
const economy = await import('../../../shared/economy/index.js');
const education = await import('../../../shared/education/index.js');

async function setupSever() {
  const simulationId = await createEconomySimulation();
  const severId = await stateIdByName(simulationId, 'Sever');
  await setStateBudget(severId, 100000000);
  const [capital] = await all('SELECT id, name FROM simulation_cities WHERE state_id = ? ORDER BY is_capital DESC, id;', [severId]);
  return { simulationId, severId, capital };
}

async function budgetOf(stateId) {
  const [row] = await all('SELECT starting_budget FROM simulation_states WHERE id = ?;', [stateId]);
  return Number(row.starting_budget);
}

test('univerzitet: gradnja poskupljuje, ulaganje, profil i ime', async () => {
  const { simulationId, severId, capital } = await setupSever();
  const before = await budgetOf(severId);
  const first = await universityActions.buildCityUniversity(simulationId, capital.id, {});
  assert.equal(first.universities.length, 1);
  assert.equal(first.universities[0].name, `Univerzitet u gradu ${capital.name}`);
  assert.equal(first.universityCosts.buildCost, 225000);
  assert.equal(await budgetOf(severId), before - 150000);

  const universityId = first.universities[0].id;
  const invested = await universityActions.investCityUniversity(simulationId, capital.id, universityId, { points: 100 });
  assert.equal(invested.universities[0].level, 2);
  assert.equal(await budgetOf(severId), before - 150000 - 40000);

  const updated = await universityActions.updateCityUniversity(simulationId, capital.id, universityId, { profile: 'development', name: 'Alma Mater' });
  assert.equal(updated.universities[0].profile, 'development');
  assert.equal(updated.universities[0].name, 'Alma Mater');
  assert.equal(updated.universities[0].skillShares.development, 0.5);
  await assert.rejects(
    universityActions.updateCityUniversity(simulationId, capital.id, universityId, { profile: 'mentorstvo' }),
    { code: 'invalid_university_profile' }
  );
});

test('univerziteti sveta: lista sa drzavom, nivoom, odrzavanjem i zbirom', async () => {
  const { simulationId, severId, capital } = await setupSever();
  const record = await universityActions.buildCityUniversity(simulationId, capital.id, { profile: 'productivity' });
  await run('UPDATE simulation_universities SET xp = ? WHERE id = ?;', [economy.resolveFactoryLevelThreshold(4), record.universities[0].id]);
  const { getSimulationUniversitiesRecord } = await import('../../src/services/education/universityWorldService.js');
  const world = await getSimulationUniversitiesRecord(simulationId);
  assert.equal(world.universities.length, 1);
  const [university] = world.universities;
  assert.equal(university.stateId, severId);
  assert.equal(university.level, 4);
  assert.equal(university.profile, 'productivity');
  assert.equal(university.upkeep, education.resolveUniversityUpkeep(4));
  assert.equal(world.summary.count, 1);
  assert.equal(world.summary.upkeepPerTurn, university.upkeep);
  assert.deepEqual(world.states.map((state) => state.id), [severId]);
});

test('potez: odrzavanje, diplomci se zaposle u fabrici i daju efekte, penzija brise inzenjera', async () => {
  const { simulationId, severId, capital } = await setupSever();
  await cityActions.buildCityFactory(simulationId, capital.id, { name: 'Kombinat Test' });
  await run('UPDATE simulation_factories SET xp = ? WHERE city_id = ?;', [economy.resolveFactoryLevelThreshold(5), capital.id]);
  const record = await universityActions.buildCityUniversity(simulationId, capital.id, {});
  const universityXp = economy.resolveFactoryLevelThreshold(20);
  await run('UPDATE simulation_universities SET xp = ? WHERE id = ?;', [universityXp, record.universities[0].id]);

  const budgetBefore = await budgetOf(severId);
  await executeSimulationNextTurn(simulationId);
  const engineers = await all('SELECT * FROM simulation_engineers WHERE simulation_id = ?;', [simulationId]);
  assert.ok(engineers.length >= 2);
  assert.ok(engineers.every((engineer) => Number(engineer.nationality_state_id) === severId));
  assert.ok(engineers.every((engineer) => engineer.factory_id !== null));
  const [turnRow] = await all('SELECT * FROM simulation_education_turns WHERE simulation_id = ? AND state_id = ?;', [simulationId, severId]);
  assert.equal(Number(turnRow.upkeep), education.resolveUniversityUpkeep(20));
  assert.equal(Number(turnRow.graduates), engineers.length);
  assert.ok(budgetBefore !== await budgetOf(severId));

  const city = await getSimulationCityRecord(simulationId, capital.id);
  const factory = city.city.factories[0];
  assert.equal(factory.engineers.length, engineers.length);
  assert.ok(Object.values(factory.engineerEffects.levelSums).reduce((sum, value) => sum + value, 0) > 0);
  assert.equal(city.universities[0].activeGraduates, engineers.length);

  const turn = Number((await all('SELECT turn_number FROM simulations WHERE id = ?;', [simulationId]))[0].turn_number);
  await run('UPDATE simulation_engineers SET graduated_turn = ? WHERE id = ?;', [turn + 1 - 40, engineers[0].id]);
  await executeSimulationNextTurn(simulationId);
  const gone = await all('SELECT id FROM simulation_engineers WHERE id = ?;', [engineers[0].id]);
  assert.equal(gone.length, 0);

  const list = await engineerReads.getSimulationEngineersRecord(simulationId);
  assert.equal(list.summary.total, list.engineers.length);
  assert.ok(list.engineers.every((engineer) => engineer.status === 'employed'));
  const detail = await engineerReads.getSimulationEngineerRecord(simulationId, list.engineers[0].id);
  assert.ok(detail.engineer.contribution > 0);
  assert.ok(detail.engineer.career.length >= 2);

  const state = await getSimulationStateRecord(simulationId, severId);
  assert.equal(state.education.universityCount, 1);
  assert.equal(state.education.engineerCount, list.engineers.length);
});

test('inzenjer razvoja pojeftinjuje ulaganje u fabriku, odrzavanje usporava pad XP-a', async () => {
  const { simulationId, severId, capital } = await setupSever();
  await cityActions.buildCityFactory(simulationId, capital.id, { name: 'Razvojni pogon' });
  const [factory] = await all('SELECT id FROM simulation_factories WHERE city_id = ?;', [capital.id]);
  for (const skill of ['development', 'maintenance']) {
    await run(
      `INSERT INTO simulation_engineers (simulation_id, first_name, last_name, skill, level, xp, nationality_state_id, home_state_id,
         work_state_id, factory_id, graduated_turn, joined_factory_turn, arrived_state_turn)
       VALUES (?, 'Ana', 'Ilić', ?, 10, ?, ?, ?, ?, ?, 0, 0, 0);`,
      [simulationId, skill, education.resolveEngineerLevelThreshold(10), severId, severId, severId, factory.id]
    );
  }
  const city = await getSimulationCityRecord(simulationId, capital.id);
  const presented = city.city.factories[0];
  const discount = education.resolveSkillEffect('development', 10);
  assert.ok(Math.abs(presented.xpPointCost - 300 * (1 - discount)) < 1e-6);
  assert.ok(presented.xpDecay === 0);

  const before = await budgetOf(severId);
  await cityActions.investCityFactory(simulationId, capital.id, factory.id, { points: 100 });
  assert.ok(Math.abs((before - await budgetOf(severId)) - 100 * 300 * (1 - discount)) < 1e-6);
  const after = await getSimulationCityRecord(simulationId, capital.id);
  const maintenance = education.resolveSkillEffect('maintenance', 10);
  assert.ok(Math.abs(after.city.factories[0].xpDecay - 100 * 0.015 * (1 - maintenance)) < 1e-9);
});
