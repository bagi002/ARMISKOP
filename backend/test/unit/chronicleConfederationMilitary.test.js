import test from 'node:test';
import assert from 'node:assert/strict';
import { attachConfederationMilitary } from '../../src/services/chronicle/chronicleMilitaryPowers.js';
import { detectChronicleChanges } from '../../src/chronicle/chronicleDetectors.js';

function memberState(name, armyPoints) {
  return { name, budget: 1000, territory: 10, population: 5000, armyPoints, armyCount: 0, arsenal: {} };
}

function buildStates() {
  return { 2: memberState('Srbija', 50), 3: memberState('Hrvatska', 0), 5: memberState('Grcka', 740) };
}

const rowsById = new Map([[1, { name: 'SFRJ', is_un_entity: 0 }], [2, { name: 'Srbija' }], [3, { name: 'Hrvatska' }], [5, { name: 'Grcka' }]]);
const snapshots = [
  { stateId: 1, isConfederation: true, memberIds: [2, 3], armyPoints: 2159, categories: { small_arms: { quantity: 2500, points: 2159 } } },
  { stateId: 2, isConfederation: false, armyPoints: 50 },
  { stateId: 5, isConfederation: false, armyPoints: 740 }
];

test('konfederacija ulazi u hroniku kao jedna vojna sila bez dvostrukog brojanja', () => {
  const states = buildStates();
  const world = attachConfederationMilitary(states, snapshots, rowsById, new Map([[1, 1], [5, 1]]));
  assert.equal(states[1].armyPoints, 2159);
  assert.equal(states[1].armyCount, 1);
  assert.equal(states[1].population, null);
  assert.equal(states[2].armyPoints, 0);
  assert.equal(world, 2159 + 740);
});

test('vodstvo po vojnoj moci pripada konfederaciji, ne slabijoj drzavi', () => {
  const prevStates = buildStates();
  attachConfederationMilitary(prevStates, snapshots, rowsById, new Map());
  prevStates[1].armyPoints = 500;
  const nextStates = buildStates();
  attachConfederationMilitary(nextStates, snapshots, rowsById, new Map());
  const snapshot = (states) => ({ states, cities: {}, world: {}, stateNames: {} });
  const events = detectChronicleChanges(snapshot(prevStates), snapshot(nextStates), 11);
  const leader = events.find((event) => event.type === 'leader_change' && event.payload.metric === 'armyPoints');
  assert.equal(leader.payload.state.name, 'SFRJ');
  assert.equal(leader.payload.previous.name, 'Grcka');
  assert.ok(!events.some((event) => event.type === 'leader_change' && event.payload.metric === 'population' && event.payload.state.name === 'SFRJ'));
});
