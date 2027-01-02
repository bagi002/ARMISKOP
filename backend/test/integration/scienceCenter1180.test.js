import assert from 'node:assert/strict';
import test from 'node:test';
import { all, createWorld, run } from '../helpers/unificationTestHarness.js';

const { ensureScienceSchema } = await import('../../src/config/schemas/scienceSchema.js');
const { executeSimulationNextTurn } = await import('../../src/repositories/simulationTurnRepository.js');
const { listSimulationFactories } = await import('../../src/repositories/simulationCityRepository.js');
const { saveTechnology, loadTechnology } = await import('../../src/repositories/science/technologyRepository.js');
const { syncStatePots } = await import('../../src/repositories/simulationStateBudgetPotRepository.js');
const { buildCityUniversity } = await import('../../src/services/education/universityActionService.js');
const { buildScienceCenter, investScienceCenter, updateScienceCenter } = await import('../../src/services/science/scienceCenterActionService.js');
const { buildCityFactory } = await import('../../src/services/simulationCityActionService.js');

async function setup() {
  const { simulationId, id } = await createWorld();
  for (const stateId of [id.K, id.M]) {
    await run('UPDATE simulation_states SET starting_budget = 50000000 WHERE id = ?;', [stateId]);
    await syncStatePots(stateId);
  }
  const [city] = await all('SELECT id FROM simulation_cities WHERE state_id = ? ORDER BY is_capital DESC, id;', [id.M]);
  const record = await buildCityUniversity(simulationId, city.id, {});
  return { simulationId, id, city, universityId: record.universities[0].id };
}

const spent = async (stateId) => Number((await all(
  "SELECT COALESCE(SUM(amount), 0) AS total FROM simulation_state_turn_expenses WHERE state_id = ? AND category = 'science_center_investment';",
  [stateId]
))[0].total);

test('centar: jedan po univerzitetu, 80.000 EUR iz Obrazovanja, 400 EUR po poenu, do nivoa univerziteta', async () => {
  const { simulationId, id, city, universityId } = await setup();
  const built = await buildScienceCenter(simulationId, city.id, universityId, {});
  const [center] = built.science.centers;
  assert.deepEqual([center.level, center.places, center.branch], [1, 3, 'industry']);
  assert.equal(await spent(id.M), 80000);
  await assert.rejects(buildScienceCenter(simulationId, city.id, universityId, {}), /već ima naučni centar/);
  await investScienceCenter(simulationId, city.id, center.id, { points: 50 });
  assert.equal(await spent(id.M), 100000);
  await assert.rejects(investScienceCenter(simulationId, city.id, center.id, { points: 100 }), /ne može preći nivo univerziteta/);
  await assert.rejects(updateScienceCenter(simulationId, city.id, center.id, { branch: 'alchemy' }), /Nepoznata grana/);
  const changed = await updateScienceCenter(simulationId, city.id, center.id, { branch: 'computing' });
  assert.equal(changed.science.centers[0].branch, 'computing');
});

test('potez: centar gubi 1,5 % XP-a, a znanje 1 % i nivo diže profit fabrika', async () => {
  const { simulationId, id, city, universityId } = await setup();
  await buildCityFactory(simulationId, city.id, {});
  const record = await buildScienceCenter(simulationId, city.id, universityId, {});
  await investScienceCenter(simulationId, city.id, record.science.centers[0].id, { points: 40 });
  // Članica dijeli tehnologiju sa konfederacijom, pa se upisuje na konfederaciju.
  await saveTechnology(simulationId, id.K, 'industry', { points: 100000, level: 5 });
  const [factory] = await listSimulationFactories(simulationId);
  assert.ok(Math.abs(factory.technologyFactor - 1.175) < 1e-9);
  await executeSimulationNextTurn(simulationId);
  const [center] = await all('SELECT xp FROM simulation_science_centers WHERE simulation_id = ?;', [simulationId]);
  assert.equal(Number(center.xp.toFixed(6)), 39.4);
  assert.equal((await loadTechnology(simulationId)).get(id.K).industry.points, 99000);
});

test('dopuna šeme je ponovljiva, a stara partija kreće od nivoa 0', async () => {
  const { simulationId } = await setup();
  await run('DROP TABLE simulation_science_centers;');
  await run('DROP TABLE simulation_technology;');
  await ensureScienceSchema(run);
  await ensureScienceSchema(run);
  await executeSimulationNextTurn(simulationId);
  assert.equal((await loadTechnology(simulationId)).size, 0);
});

const { resolveEngineerLevelThreshold, resolveResearcherPoints } = await import('../../../shared/education/index.js');
const { insertEngineer, findSimulationEngineer } = await import('../../src/repositories/simulationEngineerRepository.js');
const { getStateFinanceRecord } = await import('../../src/services/stateFinance/stateFinanceService.js');
const { getSimulationEngineerRecord } = await import('../../src/services/education/engineerReadService.js');

function researcher(stateId, overrides = {}) {
  return {
    firstName: 'Ana', lastName: 'Test', skill: 'productivity', perkKey: null, perkXp: 0, level: 6, xp: resolveEngineerLevelThreshold(6),
    profession: 'industry', preference: 'science', nationalityId: null, homeStateId: stateId, workStateId: stateId,
    universityId: null, universityName: 'U', graduatedTurn: 0, arrivedStateTurn: 0, unemployedSince: 0, factoryId: null,
    joinedFactoryTurn: null, migrations: 0, career: [], ...overrides
  };
}

const equipment = async (stateId) => Number((await all(
  "SELECT COALESCE(SUM(amount), 0) AS total FROM simulation_state_turn_expenses WHERE state_id = ? AND category = 'science_equipment';", [stateId]
))[0].total);

test('inženjer sam dolazi u centar, istražuje, a oprema se naplati kako je najavljeno', async () => {
  const { simulationId, id, city, universityId } = await setup();
  const record = await buildScienceCenter(simulationId, city.id, universityId, {});
  const centerId = record.science.centers[0].id;
  const engineerId = await insertEngineer(simulationId, researcher(id.M));
  // Prvi potez: zapošljava se na tržištu. Tehnologija se još ne mijenja.
  await executeSimulationNextTurn(simulationId);
  const hired = await findSimulationEngineer(simulationId, engineerId);
  assert.deepEqual([hired.workplaceType, hired.workplaceId], ['science', centerId]);
  const shown = await getSimulationEngineerRecord(simulationId, engineerId);
  assert.equal(shown.engineer.status, 'employed');
  assert.match(shown.engineer.centerName, /Naučni centar/);
  const { obligations } = await getStateFinanceRecord(simulationId, id.M);
  assert.equal(obligations.items.find((entry) => entry.key === 'science_equipment')?.amount, 300);
  const before = await equipment(id.M);
  await executeSimulationNextTurn(simulationId);
  assert.equal(await equipment(id.M) - before, 300);
  // Članica i konfederacija dijele tehnologiju.
  const points = (await loadTechnology(simulationId)).get(id.K).industry.points;
  // Pri zapošljavanju je na nivou 6 izabrao perk centra; Istraživač daje 25 % više poena (REQ-SW-1660).
  const { workPerks } = await findSimulationEngineer(simulationId, engineerId);
  assert.ok(['researcher', 'mentor'].includes(workPerks[0]?.key));
  const expected = resolveResearcherPoints({ workPerks }, 6 ** 0.75);
  assert.ok(Math.abs(points - expected) < 1e-6, `poeni ${points}`);
});

test('grad prelazi drugoj državi: centar ide s njim i potez ne pada', async () => {
  const { simulationId, id, city, universityId } = await setup();
  await buildScienceCenter(simulationId, city.id, universityId, {});
  await insertEngineer(simulationId, researcher(id.M));
  await executeSimulationNextTurn(simulationId);
  await run('UPDATE simulation_cities SET state_id = ? WHERE id = ?;', [id.A, city.id]);
  await run('DELETE FROM simulation_confederation_members WHERE simulation_id = ?;', [simulationId]);
  await executeSimulationNextTurn(simulationId);
  await executeSimulationNextTurn(simulationId);
});
