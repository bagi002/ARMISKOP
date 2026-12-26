import assert from 'node:assert/strict';
import test from 'node:test';
import { all, createEconomySimulation, run, stateIdByName, setStateBudget } from '../helpers/economyTestHarness.js';

const { executeSimulationNextTurn } = await import('../../src/repositories/simulationTurnRepository.js');
const universityActions = await import('../../src/services/education/universityActionService.js');
const economy = await import('../../../shared/economy/index.js');
const education = await import('../../../shared/education/index.js');

async function setupCapital() {
  const simulationId = await createEconomySimulation();
  const severId = await stateIdByName(simulationId, 'Sever');
  await setStateBudget(severId, 100000000);
  const [capital] = await all('SELECT id FROM simulation_cities WHERE state_id = ? ORDER BY is_capital DESC, id;', [severId]);
  return { simulationId, capital };
}

test('usmerenje: stari profil u tezine, udeli, izveden profil i izbor vestine', () => {
  assert.deepEqual(education.defaultSkillWeights('general'), { rationalization: 5, productivity: 5, development: 5, maintenance: 5 });
  assert.equal(education.resolveSkillShares(education.defaultSkillWeights('development')).development, 0.5);
  const weights = { rationalization: 0, productivity: 8, development: 2, maintenance: 0 };
  assert.deepEqual(education.resolveSkillShares(weights), { rationalization: 0, productivity: 0.8, development: 0.2, maintenance: 0 });
  assert.equal(education.deriveProfileFromWeights(weights), 'productivity');
  assert.equal(education.deriveProfileFromWeights({ rationalization: 4, productivity: 4, development: 1, maintenance: 0 }), 'general');
  assert.deepEqual(education.normalizeSkillWeights('{"productivity":0}', 'maintenance'), education.defaultSkillWeights('maintenance'));
  assert.deepEqual(education.normalizeSkillWeights(null, 'general'), education.defaultSkillWeights('general'));
  for (let index = 0; index < 20; index += 1) {
    const skill = education.rollGraduateSkillByWeights(weights, () => index / 20);
    assert.ok(skill === 'productivity' || skill === 'development');
  }
});

test('usmerenje: gradnja sa tezinama, izmena posle osnivanja i validacija', async () => {
  const { simulationId, capital } = await setupCapital();
  const built = await universityActions.buildCityUniversity(simulationId, capital.id, {
    skillWeights: { rationalization: 0, productivity: 10, development: 0, maintenance: 0 }
  });
  const [university] = built.universities;
  assert.equal(university.profile, 'productivity');
  assert.equal(university.skillShares.productivity, 1);

  const updated = await universityActions.updateCityUniversity(simulationId, capital.id, university.id, {
    skillWeights: { rationalization: 3, productivity: 3, development: 0, maintenance: 0 }
  });
  assert.equal(updated.universities[0].profile, 'general');
  assert.equal(updated.universities[0].skillShares.rationalization, 0.5);
  assert.deepEqual(updated.universities[0].skillWeights, { rationalization: 3, productivity: 3, development: 0, maintenance: 0 });

  const preset = await universityActions.updateCityUniversity(simulationId, capital.id, university.id, { profile: 'maintenance' });
  assert.deepEqual(preset.universities[0].skillWeights, education.defaultSkillWeights('maintenance'));

  await assert.rejects(
    universityActions.updateCityUniversity(simulationId, capital.id, university.id, { skillWeights: { productivity: 0 } }),
    { code: 'university_weights_empty' }
  );
  await assert.rejects(
    universityActions.updateCityUniversity(simulationId, capital.id, university.id, { skillWeights: { productivity: 11 } }),
    { code: 'invalid_university_weights' }
  );
  await assert.rejects(
    universityActions.updateCityUniversity(simulationId, capital.id, university.id, { skillWeights: { mentorstvo: 5 } }),
    { code: 'invalid_university_weights' }
  );
});

test('usmerenje: potez daje diplomce samo izabranih vestina', async () => {
  const { simulationId, capital } = await setupCapital();
  const built = await universityActions.buildCityUniversity(simulationId, capital.id, {});
  const universityId = built.universities[0].id;
  await universityActions.updateCityUniversity(simulationId, capital.id, universityId, {
    skillWeights: { rationalization: 0, productivity: 0, development: 7, maintenance: 0 }
  });
  await run('UPDATE simulation_universities SET xp = ? WHERE id = ?;', [economy.resolveFactoryLevelThreshold(25), universityId]);
  await executeSimulationNextTurn(simulationId);
  const engineers = await all('SELECT skill FROM simulation_engineers WHERE simulation_id = ?;', [simulationId]);
  assert.ok(engineers.length >= 2);
  assert.ok(engineers.every((engineer) => engineer.skill === 'development'));
});
