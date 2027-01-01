import assert from 'node:assert/strict';
import test from 'node:test';
import { all, createWorld, run } from '../helpers/unificationTestHarness.js';

// Savezna ulaganja ostaju kad u istom potezu ulaže i članica (REQ-SW-1519, Issue #1162).
const { defaultSkillWeights, UNIVERSITY_GENERAL_PROFILE } = await import('../../../shared/education/index.js');
const { insertFactory } = await import('../../src/repositories/simulationCityRepository.js');
const { insertUniversity } = await import('../../src/repositories/simulationUniversityRepository.js');
const { listMinistryReports, saveMinistryDirective } = await import('../../src/repositories/simulationMinistryDirectiveRepository.js');
const { syncStatePots } = await import('../../src/repositories/simulationStateBudgetPotRepository.js');
const { applyMinisterTurns } = await import('../../src/services/government/ministerTurnService.js');

const ASSETS = {
  industry: { sql: 'SELECT SUM(xp) AS total FROM simulation_factories WHERE simulation_id = ?;', gain: (action) => action.xp ?? 0 },
  infrastructure: { sql: 'SELECT SUM(infrastructure) AS total FROM simulation_cities WHERE simulation_id = ?;', gain: (action) => action.points ?? 0 },
  education: { sql: 'SELECT SUM(xp) AS total FROM simulation_universities WHERE simulation_id = ?;', gain: (action) => action.xp ?? 0 }
};

// K je konfederacija, M njena članica; obje imaju novac i ministra sa mandatom nad istim gradom.
async function setup(ministry) {
  const { simulationId, id } = await createWorld();
  const [city] = await all('SELECT id FROM simulation_cities WHERE state_id = ? ORDER BY is_capital DESC, id;', [id.M]);
  await run('UPDATE simulation_cities SET population = 200000, infrastructure = 20 WHERE state_id = ?;', [id.M]);
  await insertFactory(simulationId, city.id, { name: 'Zajednička', turnNumber: 1 });
  await insertUniversity(simulationId, city.id, {
    name: 'Zajednički', skillWeights: defaultSkillWeights(UNIVERSITY_GENERAL_PROFILE), turnNumber: 1, builderStateId: id.M
  });
  for (const stateId of [id.K, id.M]) {
    await run('UPDATE simulation_states SET starting_budget = 3000000 WHERE id = ?;', [stateId]);
    await syncStatePots(stateId);
    await saveMinistryDirective({ simulationId, stateId, ministry, directive: { enabled: true }, turnNumber: 0 });
  }
  return { simulationId, id };
}

for (const [ministry, { sql, gain }] of Object.entries(ASSETS)) {
  test(`${ministry}: zbir saveznog i republičkog ulaganja ostaje u gradu`, async () => {
    const { simulationId, id } = await setup(ministry);
    const total = async () => Number((await all(sql, [simulationId]))[0].total);
    const before = await total();
    await applyMinisterTurns(simulationId, 1);
    const gains = [];
    for (const stateId of [id.K, id.M]) {
      const [report] = await listMinistryReports(stateId, ministry);
      gains.push(report.actions.filter((action) => action.type !== 'birth_share').reduce((sum, action) => sum + gain(action), 0));
    }
    assert.ok(gains[0] > 0, 'savezni ministar ulaže');
    assert.ok(gains[1] > 0, 'republički ministar ulaže');
    assert.ok(Math.abs((await total()) - before - gains[0] - gains[1]) < 1e-6, `${before} + ${gains} ≠ ${await total()}`);
  });
}
