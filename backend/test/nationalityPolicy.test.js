import assert from 'node:assert/strict';
import test from 'node:test';
import {
  WORLD_MIGRATION_MAX_RATE,
  planWorldMigration,
  reconcileComposition,
  resolveNationalityTurn,
  resolveWorldEmigrationRate,
  resolveWorldUnemploymentPercent
} from '../../shared/economy/index.js';

const sumMap = (composition) => [...composition.values()].reduce((sum, count) => sum + count, 0);

test('svetska selidba: prosek 40% - grad sa 41% gotovo 0, grad sa 100% tacno 0.5%', () => {
  assert.equal(resolveWorldEmigrationRate(40, 40), 0);
  assert.ok(resolveWorldEmigrationRate(41, 40) < 0.0001);
  assert.equal(resolveWorldEmigrationRate(100, 40), WORLD_MIGRATION_MAX_RATE);
  assert.equal(resolveWorldEmigrationRate(30, 40), 0);
});

test('svetska selidba: prosek je ponderisan, iseljeni idu u gradove ispod proseka po (A - u)', () => {
  const cities = [
    { population: 100000, unemployed: 100000 },
    { population: 100000, unemployed: 60000 },
    { population: 100000, unemployed: 0 },
    { population: 100000, unemployed: 0 },
    { population: 100000, unemployed: 20000 }
  ];
  assert.equal(resolveWorldUnemploymentPercent(cities), 36);
  const { averagePercent, groups: [group] } = planWorldMigration(cities);
  assert.equal(averagePercent, 36);
  assert.deepEqual(group.sources, [{ index: 0, count: 500 }, { index: 1, count: Math.floor(100000 * 0.005 * 24 / 64) }]);
  assert.deepEqual(group.destinations.map((entry) => entry.index), [2, 3, 4]);
  assert.ok(group.destinations[0].weight > group.destinations[2].weight);
});

test('nacionalnost: selidba cuva nacionalnost i broj iseljenih jednak je broju useljenih', () => {
  const compositions = [new Map([[1, 9000], [2, 1000]]), new Map([[3, 5000]]), new Map([[3, 5000]])];
  const channel = [{ sources: [{ index: 0, count: 1000 }], destinations: [{ index: 1, weight: 3 }, { index: 2, weight: 1 }] }];
  const { compositions: next, flows: [flow] } = resolveNationalityTurn({
    compositions, deaths: [0, 0, 0], births: [0, 0, 0], birthNationalities: [1, 3, 3], channels: [channel]
  });
  assert.deepEqual(flow.emigrants, [1000, 0, 0]);
  assert.deepEqual(flow.immigrants, [0, 750, 250]);
  assert.equal(next[0].get(1), 8100);
  assert.equal(next[0].get(2), 900);
  assert.equal(next[1].get(1) + next[2].get(1), 900);
  assert.equal(next[1].get(2) + next[2].get(2), 100);
  assert.equal(next.reduce((sum, composition) => sum + sumMap(composition), 0), 20000);
});

test('nacionalnost: umrli srazmerno sastavu, rodjeni kao nacionalnost zvanicnog vlasnika', () => {
  const { compositions: [city] } = resolveNationalityTurn({
    compositions: [new Map([[1, 600], [2, 400]])], deaths: [10], births: [50], birthNationalities: [2], channels: []
  });
  assert.equal(city.get(1), 594);
  assert.equal(city.get(2), 446);
});

test('nacionalnost: usaglasavanje dodaje visak domacoj, a manjak oduzima srazmerno', () => {
  assert.deepEqual([...reconcileComposition(new Map(), 500, 7)], [[7, 500]]);
  assert.deepEqual([...reconcileComposition(new Map([[1, 100]]), 150, 2)].sort(), [[1, 100], [2, 50]]);
  const shrunk = reconcileComposition(new Map([[1, 300], [2, 100]]), 200, 1);
  assert.equal(sumMap(shrunk), 200);
  assert.equal(shrunk.get(1), 150);
});
