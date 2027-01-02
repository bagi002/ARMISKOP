import assert from 'node:assert/strict';
import test from 'node:test';

const { factoryPlaces } = await import('../helpers/marketPlaces.js');
const education = await import('../../../shared/education/index.js');
const { computeKnowledgeByState } = await import('../../src/services/education/knowledgeIndexService.js');

test('indeks znanja: univerziteti 10 + 5 po nivou, inzenjeri 1.25 x nivo, po drzavi rada', () => {
  const byState = education.buildKnowledgeByState(
    [{ stateId: 1, level: 2 }],
    [{ workStateId: 1, level: 1 }, { workStateId: 1, level: 3 }, { workStateId: 2, level: 1 }]
  );
  assert.deepEqual(byState.get(1), { index: 25, universityCount: 1, universityLevels: 2, engineerCount: 2, engineerLevels: 4 });
  assert.equal(byState.get(2).index, 1.25);
  assert.equal(education.sumKnowledge([byState.get(1), byState.get(2)]).index, 26.25);
});

test('indeks znanja: inzenjer vrijedi srazmjerno nivou (#350)', () => {
  const points = [2, 10, 12].map(education.resolveEngineerKnowledgePoints);
  assert.deepEqual(points, [2.5, 12.5, 15]);
  assert.equal(points[1] / points[0], 5, 'nivo 10 vrijedi 5 puta vise od nivoa 2');
  // Pri prosjecnom nivou oko 8 ukupan doprinos ostaje kao ranije (2 + nivo = 10).
  assert.equal(education.resolveEngineerKnowledgePoints(8), 10);
  const low = education.buildKnowledgeByState([], Array.from({ length: 4 }, () => ({ workStateId: 1, level: 2 })));
  const high = education.buildKnowledgeByState([], [{ workStateId: 1, level: 10 }]);
  assert.ok(high.get(1).index > low.get(1).index, 'jedan inzenjer nivoa 10 vrijedi vise od cetiri inzenjera nivoa 2');
});

test('indeks znanja: svetski prosek, prag odliva i mnozilac ponude', () => {
  assert.equal(education.resolveWorldKnowledgeAverage([0, 0]), null);
  assert.equal(education.resolveWorldKnowledgeAverage([0, 28]), 14);
  assert.equal(education.resolveKnowledgePull(0, 14), 0.75);
  assert.equal(education.resolveKnowledgePull(28, 14), 1.25);
  assert.equal(education.resolveKnowledgePull(1000, 14), 1.5);
  assert.equal(education.resolveKnowledgePull(5, null), 1);
  assert.equal(education.isKnowledgeDrainRisk(6, 14), true);
  assert.equal(education.isKnowledgeDrainRisk(7, 14), false);
});

test('indeks znanja: univerziteti u okupiranim gradovima se ne racunaju', () => {
  const map = { landCells: [5, 6], officials: [1, 1] };
  const cityById = new Map([[10, { id: 10, cell: 5, stateId: 1 }], [11, { id: 11, cell: 6, stateId: 2 }]]);
  const byState = computeKnowledgeByState({
    universities: [{ cityId: 10, level: 1 }, { cityId: 11, level: 5 }],
    engineers: [],
    cityById,
    map
  });
  assert.equal(byState.get(1).index, 15);
  assert.equal(byState.has(2), false);
});

const engineer = { id: 1, level: 3, skill: 'productivity', graduatedTurn: 1, workStateId: 1, factoryId: 1, arrivedStateTurn: 1 };

test('seljenje: nizak indeks znanja tera inzenjera u obrazovaniju drzavu istog BDP-a', () => {
  const factories = [
    { id: 1, stateId: 1, level: 1, staffingPercent: 0, isOccupied: false },
    { id: 2, stateId: 2, level: 6, staffingPercent: 100, isOccupied: false }
  ];
  const states = [{ id: 1, gdpPerCapita: 10, knowledgeIndex: 0 }, { id: 2, gdpPerCapita: 10, knowledgeIndex: 40 }];
  const base = { engineers: [engineer], places: factoryPlaces(factories), states, worldGdpPerCapita: 10, turnNumber: 6, random: () => 0.05 };
  assert.equal(education.planEngineerMigration(base).length, 0);
  assert.deepEqual(education.planEngineerMigration({ ...base, worldKnowledge: 20 }).map(({ offer, gain, ...move }) => move), [
    { engineerId: 1, fromStateId: 1, toStateId: 2, fromKey: 'factory:1', toKey: 'factory:2' }
  ]);
  assert.equal(education.isHomeAtRisk(states[0], 10, 20), true);
  assert.equal(education.isHomeAtRisk(states[1], 10, 20), false);
});

test('seljenje: od dve jednake ponude bira se drzava sa vecim indeksom znanja', () => {
  const factories = [
    { id: 1, stateId: 1, level: 1, staffingPercent: 0, isOccupied: false },
    { id: 2, stateId: 2, level: 6, staffingPercent: 100, isOccupied: false },
    { id: 3, stateId: 3, level: 6, staffingPercent: 100, isOccupied: false }
  ];
  const states = [
    { id: 1, gdpPerCapita: 1, knowledgeIndex: 10 },
    { id: 2, gdpPerCapita: 10, knowledgeIndex: 5 },
    { id: 3, gdpPerCapita: 10, knowledgeIndex: 45 }
  ];
  const [move] = education.planEngineerMigration({
    engineers: [engineer], places: factoryPlaces(factories), states, worldGdpPerCapita: 7, worldKnowledge: 20, turnNumber: 6, random: () => 0.05
  });
  assert.equal(move.toStateId, 3);
});
