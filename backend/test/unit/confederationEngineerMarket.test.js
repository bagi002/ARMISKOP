import assert from 'node:assert/strict';
import test from 'node:test';

const { factoryPlaces } = await import('../helpers/marketPlaces.js');
const education = await import('../../../shared/education/index.js');

// Konfederacija 10 sa clanicama 1 i 2; drzava 3 je samostalna (REQ-SW-512).
const scopeOf = (stateId) => ([1, 2].includes(stateId) ? 10 : stateId);
const engineer = (id, workStateId, extra = {}) => ({
  id, level: 3, skill: 'productivity', graduatedTurn: 1, workStateId, homeStateId: workStateId,
  nationalityId: 100 + workStateId, factoryId: null, joinedFactoryTurn: null, ...extra
});

test('konfederacija: diplomac iz clanice dobija posao u fabrici druge clanice', () => {
  const factories = [{ id: 7, stateId: 2, level: 4, staffingPercent: 100, isOccupied: false }];
  const result = education.runJobMarketRound({ engineers: [engineer(1, 1)], places: factoryPlaces(factories), turnNumber: 2, random: () => 0, scopeOf });
  assert.deepEqual(result.changes.map(({ engineerId, fromKey, toKey, toStateId }) => ({ engineerId, fromKey, toKey, toStateId })),
    [{ engineerId: 1, fromKey: null, toKey: 'factory:7', toStateId: 2 }]);
  assert.equal(result.engineers[0].workStateId, 2);
});

test('konfederacija: bez scopeOf trziste ostaje na nivou drzave', () => {
  const factories = [{ id: 7, stateId: 2, level: 4, staffingPercent: 100, isOccupied: false }];
  const result = education.runJobMarketRound({ engineers: [engineer(1, 1)], places: factoryPlaces(factories), turnNumber: 2, random: () => 0 });
  assert.equal(result.changes.length, 0);
});

test('konfederacija: nema zaposljavanja van konfederacije', () => {
  const factories = [{ id: 8, stateId: 3, level: 9, staffingPercent: 100, isOccupied: false }];
  const result = education.runJobMarketRound({ engineers: [engineer(1, 1)], places: factoryPlaces(factories), turnNumber: 2, random: () => 0, scopeOf });
  assert.equal(result.changes.length, 0);
});

test('konfederacija: grad presao u drugu clanicu ne prekida posao', () => {
  const placeByKey = new Map([['factory:7', { id: 7, stateId: 2 }]]);
  const [kept] = education.resolveForcedJobLoss([engineer(1, 1, { factoryId: 7 })], placeByKey, scopeOf);
  assert.equal(kept.lostJob, false);
  assert.equal(kept.workStateId, 2);
});

test('konfederacija: seljenje u drugu clanicu nije emigracija', () => {
  const factories = [
    { id: 1, stateId: 1, level: 1, staffingPercent: 0, isOccupied: false },
    { id: 2, stateId: 2, level: 9, staffingPercent: 100, isOccupied: false }
  ];
  const states = [{ id: 1, name: 'A', gdpPerCapita: 1 }, { id: 2, name: 'B', gdpPerCapita: 10 }];
  const migrant = engineer(1, 1, { factoryId: 1, arrivedStateTurn: 1 });
  const input = { engineers: [migrant], places: factoryPlaces(factories), states, worldGdpPerCapita: 5, turnNumber: 6, random: () => 0 };
  assert.equal(education.planEngineerMigration(input).length, 1);
  assert.equal(education.planEngineerMigration({ ...input, scopeOf }).length, 0);
});
