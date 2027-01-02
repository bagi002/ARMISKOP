import assert from 'node:assert/strict';
import test from 'node:test';
import { listScienceProjects, resolveIncomingResearchers } from '../../../shared/government/scienceMinisterPolicy.js';
import { planEducationMinister } from '../../../shared/government/educationMinisterPlanner.js';
import { EDUCATION_DIRECTIVE_POLICY } from '../../../shared/government/educationDirectivePolicy.js';
import { listTechnologyChanges } from '../../src/services/science/technologyChanges.js';

const science = (overrides = {}) => ({ wage: 3000, factoryWage: 800, waiting: 0, engineers: 30, ...overrides });
const city = (overrides = {}) => ({
  id: 1, name: 'Grad', stateId: 1, population: 100000, isOccupied: false, ownSharePercent: 100,
  universities: [{ id: 5, name: 'U', level: 3, xp: 300 }], centers: [], science: science(), ...overrides
});

test('ministar nudi centar samo kad će ga neko uzeti i kad se isplati', () => {
  assert.equal(listScienceProjects([city()])[0].type, 'build');
  assert.deepEqual(listScienceProjects([city({ science: science({ engineers: 0 }) })]), []);
  assert.deepEqual(listScienceProjects([city({ science: science({ wage: 800 }) })]), []);
  const empty = city({ centers: [{ id: 2, universityId: 5, name: 'C', xp: 0, universityLevel: 3, places: 3, researchers: 0 }], science: science({ engineers: 2 }) });
  assert.equal(resolveIncomingResearchers([empty]), 0);
  assert.deepEqual(listScienceProjects([empty]), []);
});

test('mandat ministra gradi najviše jedan centar po potezu, i u ranije sačuvanom mandatu', () => {
  const directive = EDUCATION_DIRECTIVE_POLICY.normalize({ enabled: true, style: 'balanced', goals: [{ key: 'keep_level', enabled: true }] });
  assert.ok(directive.goals.find((goal) => goal.key === 'science_centers').enabled);
  const cities = [city(), city({ id: 2, universities: [{ id: 6, name: 'V', level: 1, xp: 0 }] })];
  const plan = planEducationMinister({ cities, pot: 200000, directive });
  assert.equal(plan.actions.filter((action) => action.type === 'build_center').length, 1);
});

test('izvještaj poteza javlja nov i izgubljen nivo', () => {
  assert.deepEqual(listTechnologyChanges({ industry: 2, computing: 1 }, { industry: 3 }).map((entry) => [entry.key, entry.before, entry.after]),
    [['industry', 2, 3], ['computing', 1, 0]]);
  assert.deepEqual(listTechnologyChanges(undefined, { industry: 3 }), []);
});
