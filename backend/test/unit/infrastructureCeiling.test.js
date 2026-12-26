import assert from 'node:assert/strict';
import test from 'node:test';
import {
  INFRASTRUCTURE_DIRECTIVE_POLICY, RATIONAL_MAX_LEVEL, RATIONAL_RAISE_LEVEL, planMinistry,
  resolveInfrastructureTargets, summarizeInfrastructureLevels
} from '../../../shared/government/index.js';
import { decayInfrastructure } from '../../../shared/economy/index.js';

// Issue #111 / REQ-SW-759: ministar ulaze u infrastrukturu samo do racionalne granice.
const city = (id, infrastructure, population = 20000) => ({
  id, name: `Grad ${id}`, population, infrastructure, unemploymentPercent: 10, isOccupied: false, ownSharePercent: 100, costFactor: 1
});
const mandate = (style, targets = {}) => {
  const base = INFRASTRUCTURE_DIRECTIVE_POLICY.applyStyle(INFRASTRUCTURE_DIRECTIVE_POLICY.defaultDirective(), style);
  return { ...base, enabled: true, goals: base.goals.map((goal) => ({ ...goal, threshold: targets[goal.key] ?? goal.threshold })) };
};
const plan = (cities, directive, pot = 1e8) => planMinistry('infrastructure', { pot, cities }, directive);

test('ciljevi premijera ne prate prosjek preko racionalne granice', () => {
  const levels = { count: 5, min: 180, avg: 240, max: 290 };
  ['balanced', 'builder'].forEach((style) => {
    assert.deepEqual(resolveInfrastructureTargets(levels, style), { raise_low: RATIONAL_RAISE_LEVEL, births: RATIONAL_MAX_LEVEL });
  });
});

test('bogata drzava kroz 200 poteza staje na granici umjesto da raste bez kraja', () => {
  let cities = [city(1, 50), city(2, 90, 100000), city(3, 250)];
  for (let turn = 0; turn < 200; turn += 1) {
    const targets = resolveInfrastructureTargets(summarizeInfrastructureLevels(cities), 'builder');
    const result = plan(cities, mandate('builder', targets));
    const points = new Map();
    result.actions.forEach((action) => points.set(action.cityId, (points.get(action.cityId) ?? 0) + action.points));
    cities = cities.map((entry) => ({
      ...entry, infrastructure: decayInfrastructure(entry.infrastructure + (points.get(entry.id) ?? 0))
    }));
  }
  cities.forEach((entry) => assert.ok(Math.abs(entry.infrastructure - RATIONAL_MAX_LEVEL) < 0.5, `${entry.name}: ${entry.infrastructure}`));
  assert.equal(plan(cities, mandate('builder')).saturated, true);
});

test('grad iznad granice se ne odrzava; ispod granice se cuva tacno nivo', () => {
  const result = plan([city(1, 240), city(2, 100)], { ...mandate('keeper'), investSurplus: false });
  assert.deepEqual(result.actions.map((action) => action.cityId), [2]);
  assert.ok(Math.abs(decayInfrastructure(result.actions[0].levelAfter) - 100) < 1e-6);
  assert.ok(result.skipped.some((entry) => entry.text.includes('granice 150')));
  assert.equal(result.saturated, false);
});

test('rucno podesen visi cilj pomjera granicu, a iskljucen cilj ne', () => {
  assert.ok(plan([city(1, 200)], mandate('builder', { births: 300 })).spent > 0);
  assert.equal(plan([city(1, 200)], mandate('balanced', { births: 300 })).spent, 0);
});
