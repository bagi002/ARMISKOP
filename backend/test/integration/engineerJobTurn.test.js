import assert from 'node:assert/strict';
import test from 'node:test';
import { all, createEconomySimulation, run, stateIdByName, setStateBudget } from '../helpers/economyTestHarness.js';

// Potez sa izborom posla, strukom i razlogom (REQ-SW-1590, 1591, 1596, 1597).
const { executeSimulationNextTurn } = await import('../../src/repositories/simulationTurnRepository.js');
const cityActions = await import('../../src/services/simulationCityActionService.js');
const universityActions = await import('../../src/services/education/universityActionService.js');
const universityFocus = await import('../../src/services/education/universityFocusService.js');
const engineerReads = await import('../../src/services/education/engineerReadService.js');
const { ensureEngineerTraitsSchema } = await import('../../src/config/schemas/engineerTraitsSchema.js');
const { applyTurnEducationMutations } = await import('../../src/services/educationTurn/educationTurnService.js');
const { runTrial } = await import('../../src/config/databaseConnection.js');
const economy = await import('../../../shared/economy/index.js');

const rows = (simulationId) => all('SELECT * FROM simulation_engineers WHERE simulation_id = ? ORDER BY id;', [simulationId]);

async function setup() {
  const simulationId = await createEconomySimulation();
  const severId = await stateIdByName(simulationId, 'Sever');
  await setStateBudget(severId, 100000000);
  const [capital] = await all('SELECT id FROM simulation_cities WHERE state_id = ? ORDER BY is_capital DESC, id;', [severId]);
  await cityActions.buildCityFactory(simulationId, capital.id, { name: 'Kombinat' });
  await run('UPDATE simulation_factories SET xp = ? WHERE city_id = ?;', [economy.resolveFactoryLevelThreshold(5), capital.id]);
  const record = await universityActions.buildCityUniversity(simulationId, capital.id, {});
  const universityId = record.universities[0].id;
  await run('UPDATE simulation_universities SET xp = ? WHERE id = ?;', [economy.resolveFactoryLevelThreshold(20), universityId]);
  return { simulationId, severId, capital, universityId };
}

test('diplomci dobijaju struku po usmjerenju, sami se zaposle i dosije kaže zašto', async () => {
  const { simulationId, severId, capital, universityId } = await setup();
  await assert.rejects(universityActions.updateCityUniversity(simulationId, capital.id, universityId, { professionWeights: { alhemija: 5 } }),
    { code: 'invalid_university_professions' });
  const saved = await universityFocus.saveStateUniversityFocus(simulationId, severId, {
    universityIds: [universityId], professionWeights: { medicine: 10 }
  });
  assert.equal(saved.universities[0].professionWeights.medicine, 10);
  assert.equal(saved.universities[0].skillWeights.productivity, 5);

  await executeSimulationNextTurn(simulationId);
  const engineers = await rows(simulationId);
  assert.ok(engineers.length >= 2);
  assert.ok(engineers.every((row) => row.profession === 'medicine' && ['practice', 'science', 'development'].includes(row.preference)));
  assert.ok(engineers.every((row) => row.factory_id !== null && row.workplace_type === null));
  assert.ok(engineers.every((row) => JSON.parse(row.job_note).code === 'hired'));

  const detail = await engineerReads.getSimulationEngineerRecord(simulationId, engineers[0].id);
  assert.equal(detail.engineer.professionLabel, 'Medicina');
  assert.match(detail.engineer.jobExplanation.why, /sam izabrao ovaj posao.*po potezu/);
  assert.match(detail.engineer.jobExplanation.now, /Drugog slobodnog mjesta nema/);
});

test('postojeća partija: dopuna je ponovljiva, ravnomjerna i niko ne gubi posao', async () => {
  const { simulationId } = await setup();
  await executeSimulationNextTurn(simulationId);
  await executeSimulationNextTurn(simulationId);
  const before = await rows(simulationId);
  await run('UPDATE simulation_engineers SET profession = NULL, preference = NULL, job_note = NULL WHERE simulation_id = ?;', [simulationId]);

  await ensureEngineerTraitsSchema(run, all);
  const first = await rows(simulationId);
  await ensureEngineerTraitsSchema(run, all);
  assert.deepEqual(await rows(simulationId), first);
  assert.deepEqual(first.map((row) => row.factory_id), before.map((row) => row.factory_id));
  assert.deepEqual(first.slice(0, 3).map((row) => row.profession), ['industry', 'construction', 'energy']);

  const detail = await engineerReads.getSimulationEngineerRecord(simulationId, first[0].id);
  assert.match(detail.engineer.jobExplanation.why, /radi od ranije/);
  await executeSimulationNextTurn(simulationId);
  const after = new Map((await rows(simulationId)).map((row) => [row.id, row]));
  assert.ok(first.every((row) => after.get(row.id).factory_id === row.factory_id));
});

test('ista partija sa istim sjemenom daje isti ishod', async () => {
  const { simulationId } = await setup();
  await executeSimulationNextTurn(simulationId);
  const snapshot = async () => (await rows(simulationId)).map(({ id, ...row }) => JSON.stringify(row));
  const trial = async () => {
    let result = null;
    await runTrial(async () => {
      await applyTurnEducationMutations(simulationId, 50);
      result = await snapshot();
    });
    return result;
  };
  const first = await trial();
  assert.ok(first.length >= 2);
  assert.deepEqual(await trial(), first);
});
