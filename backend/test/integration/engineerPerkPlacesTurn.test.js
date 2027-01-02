import assert from 'node:assert/strict';
import test from 'node:test';
import { all, createEconomySimulation, run, stateIdByName, setStateBudget } from '../helpers/economyTestHarness.js';

const { executeSimulationNextTurn } = await import('../../src/repositories/simulationTurnRepository.js');
const universityActions = await import('../../src/services/education/universityActionService.js');
const { insertEngineer, listSimulationEngineers } = await import('../../src/repositories/simulationEngineerRepository.js');
const { insertScienceCenter } = await import('../../src/repositories/science/scienceCenterRepository.js');
const { loadScienceContext } = await import('../../src/services/science/scienceContext.js');
const education = await import('../../../shared/education/index.js');
const science = await import('../../../shared/science/index.js');

async function setup() {
  const simulationId = await createEconomySimulation();
  const stateId = await stateIdByName(simulationId, 'Sever');
  await setStateBudget(stateId, 100000000);
  const [capital] = await all('SELECT id FROM simulation_cities WHERE state_id = ? ORDER BY is_capital DESC, id;', [stateId]);
  const record = await universityActions.buildCityUniversity(simulationId, capital.id, {});
  const universityId = record.universities[0].id;
  await run('UPDATE simulation_universities SET xp = ? WHERE id = ?;', [200000, universityId]);
  const centerId = await insertScienceCenter(simulationId, capital.id, { universityId, branch: 'industry', turnNumber: 0 });
  await run('UPDATE simulation_science_centers SET xp = 0 WHERE id = ?;', [centerId]);
  const add = async (level, key) => {
    const id = await insertEngineer(simulationId, {
      firstName: 'Test', lastName: key, skill: 'productivity', profession: 'industry', preference: 'science', level,
      xp: education.resolveEngineerLevelThreshold(level), homeStateId: stateId, workStateId: stateId, universityId,
      universityName: 'U', graduatedTurn: 0, arrivedStateTurn: 0, unemployedSince: null
    });
    await run(
      `UPDATE simulation_engineers SET workplace_type = 'science', workplace_id = ?, joined_factory_turn = 0, work_perks = ?
       WHERE id = ?;`, [centerId, JSON.stringify([{ key, level: 5, turn: 0 }]), id]
    );
    return id;
  };
  // Centar nivoa 1 ima tri mjesta i puna su, pa diplomci ostaju bez posla i ne stiču iskustvo u istom potezu.
  return { simulationId, centerId, ids: [await add(6, 'researcher'), await add(6, 'mentor'), await add(6, 'designer')] };
}

test('REQ-SW-1661: istraživač daje više poena, a mentor diplomcima više iskustva', async () => {
  const { simulationId, centerId, ids } = await setup();
  const context = await loadScienceContext(simulationId);
  const [center] = context.centers.filter((entry) => entry.id === centerId);
  assert.ok(Math.abs(center.research - science.resolveResearchPoints(6) * 3.25) < 1e-9);

  await executeSimulationNextTurn(simulationId);
  const graduates = (await listSimulationEngineers(simulationId)).filter((entry) => !ids.includes(entry.id));
  assert.ok(graduates.length > 0);
  const mentored = new Set(Array.from({ length: 200 }, (_, level) => education.resolveEngineerLevelThreshold(level + 1) * 1.1));
  for (const graduate of graduates) {
    assert.equal(graduate.workplaceType ?? null, null);
    assert.ok([...mentored].some((xp) => Math.abs(xp - graduate.xp) < 1e-6), `XP ${graduate.xp}`);
    assert.equal(graduate.level, education.resolveEngineerLevel(graduate.xp));
  }
  assert.ok(graduates.some((graduate) => graduate.xp > 0));
});
