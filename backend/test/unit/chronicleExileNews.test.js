import assert from 'node:assert/strict';
import test from 'node:test';
import { neutralizeExileMilitaryEvents, resolveSnapshotExileIds } from '../../src/chronicle/chronicleExileNews.js';
import { renderChronicleStory } from '../../src/chronicle/chronicleTemplates.js';

// Država 3 (Ustanička vlada) nema ćelija mape; njene gradove drže države 1 i 2 (REQ-SW-1160, REQ-SW-1161).
const snapshot = {
  states: { 1: { name: 'Okupator' }, 2: { name: 'Susjed' }, 3: { name: 'Ustanička vlada' }, 4: { name: 'Pripojena' } },
  controlledStateIds: [1, 2],
  unifiedStateIds: [4],
  stateNames: { 1: 'Okupator', 2: 'Susjed', 3: 'Ustanička vlada', 4: 'Pripojena' },
  cities: {
    10: { name: 'Gornji Grad', stateId: 1, occupiedFromStateId: 3, population: 5000 },
    11: { name: 'Donji Grad', stateId: 2, occupiedFromStateId: 3, population: 9000 },
    12: { name: 'Prijestonica', stateId: 1, occupiedFromStateId: null, population: 20000 }
  }
};
const exile = { id: 3, name: 'Ustanička vlada' };
const occupier = { id: 1, name: 'Okupator' };

function event(type, payload, key = `${type}:${payload.state?.id}:7`) {
  return { key, type, category: 'war', importance: 40, payload };
}

function render(item) {
  return renderChronicleStory(item, 99, 7);
}

function mentionsExile(story) {
  const text = `${story.title} ${story.body} ${(story.details ?? []).join(' ')}`;
  return text.includes('Ustanička vlada') || story.links.some((link) => link.kind === 'state' && link.id === 3);
}

test('vlada u egzilu: država bez ćelija mape koja nije pripojena', () => {
  assert.deepEqual([...resolveSnapshotExileIds(snapshot)], [3]);
  assert.equal(resolveSnapshotExileIds({ ...snapshot, controlledStateIds: null }).size, 0);
});

test('jačanje vojske vlade u egzilu postaje jedna neutralna vijest o području', () => {
  const events = neutralizeExileMilitaryEvents([
    event('arsenal_buildup', { state: exile, moves: [{ category: 'infantry', before: 0, after: 50, delta: 50 }] }),
    event('army_formed', { state: exile, previous: 0, value: 1, delta: 1 }),
    event('units_activated', { state: exile, count: 2, units: [{ id: 5, name: 'Gerila', army: { id: 8, name: 'Pokret' } }] }),
    event('army_growth', { state: exile, previous: 100, value: 900, delta: 800, percent: 800 }),
    event('arsenal_buildup', { state: occupier, moves: [{ category: 'infantry', before: 10, after: 40, delta: 30 }] })
  ], snapshot, 7);
  assert.deepEqual(events.map((item) => item.type), ['arsenal_buildup', 'armed_groups_sighted']);
  assert.equal(events[0].payload.state.id, 1);
  const neutral = events[1];
  assert.deepEqual(neutral.payload.hosts, [occupier, { id: 2, name: 'Susjed' }]);
  assert.deepEqual(neutral.payload.cities, ['Donji Grad', 'Gornji Grad']);
  assert.equal(neutral.payload.smuggling, true);
  assert.equal(neutral.payload.groups, true);
  const story = render(neutral);
  assert.equal(mentionsExile(story), false);
  assert.match(`${story.title} ${story.body}`, /(šverc naoružanja|naoružane grupe)/);
  assert.match(story.body, /Okupator i Susjed/);
  assert.deepEqual(story.links.map((link) => link.id), [1, 2]);
});

test('ostale vojne vijesti o vladi u egzilu se ne objavljuju', () => {
  const kept = [
    event('arsenal_losses', { state: exile, moves: [] }),
    event('army_decline', { state: exile, previous: 900, value: 100, delta: -800 }),
    event('army_disbanded', { state: exile, previous: 2, value: 1, delta: -1 }),
    event('category_leader', { category: 'infantry', state: occupier, previous: exile, quantity: 5, points: 5 }, 'category_leader:infantry:7'),
    event('turn_top_growth', { metric: 'armyPoints', state: exile, previous: 1, value: 9, delta: 8 }, 'turn_top_growth:armyPoints:7'),
    event('leader_change', { metric: 'armyPoints', state: exile, previous: occupier, value: 9 }, 'leader_change:armyPoints:7'),
    event('leader_change', { metric: 'budget', state: exile, previous: occupier, value: 9 }, 'leader_change:budget:7'),
    event('uprising', { state: exile, target: occupier, cells: 4, cities: [] }, 'uprising:1')
  ];
  const events = neutralizeExileMilitaryEvents(kept, snapshot, 7);
  assert.deepEqual(events.map((item) => item.key), ['leader_change:budget:7', 'uprising:1']);
});

test('bez okupiranih gradova vijest navodi okupirane teritorije, a bez egzila vijesti ostaju iste', () => {
  const lonely = { ...snapshot, cities: {} };
  const [neutral] = neutralizeExileMilitaryEvents([event('army_formed', { state: exile, previous: 0, value: 1, delta: 1 })], lonely, 7);
  const story = render(neutral);
  assert.equal(neutral.key, 'armed_groups_sighted:okupirano:7');
  assert.match(story.body, /okupiranih teritorija/);
  assert.deepEqual(story.details, []);
  assert.equal(mentionsExile(story), false);
  const events = [event('army_formed', { state: occupier, previous: 0, value: 1, delta: 1 })];
  assert.equal(neutralizeExileMilitaryEvents(events, { ...snapshot, controlledStateIds: [1, 2, 3] }, 7), events);
});
