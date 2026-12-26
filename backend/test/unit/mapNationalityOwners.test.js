import assert from 'node:assert/strict';
import test from 'node:test';

const { buildNationalityAndCityOwners } = await import('../../../frontend/src/utils/mapNationalityOwners.js');

// Minimalna mapa: 4x3 flat heks mreza; svi lokalni indeksi su land.
function makeMap(cols, rows, holders) {
  const landCells = [];
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) landCells.push(r * cols + c);
  }
  return { cols, rows, landCells, holders, officials: [...holders] };
}

test('tezinski Voronoi: veci grad dobija vise celija, bez prelaska drzave', () => {
  const holders = [
    1, 1, 1, 1,
    1, 1, 1, 1,
    2, 2, 2, 2
  ];
  const map = makeMap(4, 3, holders);
  const states = [
    { id: 1, nationalityId: 10 },
    { id: 2, nationalityId: 20 }
  ];
  const cities = [
    { id: 101, stateId: 1, cell: 0, population: 9000, majorityNationalityId: 11 },
    { id: 102, stateId: 1, cell: 3, population: 1000, majorityNationalityId: 12 },
    { id: 201, stateId: 2, cell: 8, population: 5000, majorityNationalityId: 21 }
  ];

  const { nationalityOwners, cityOwners } = buildNationalityAndCityOwners(map, cities, states);

  const countCity = (id) => cityOwners.filter((key) => key === `c${id}`).length;
  assert.ok(countCity(101) > countCity(102), 'veca populacija => veca opstina u istoj drzavi');
  assert.equal(cityOwners.slice(0, 8).every((key) => key === 'c101' || key === 'c102'), true);
  assert.equal(cityOwners.slice(8).every((key) => key === 'c201'), true, 'grad drzave 1 ne boji celije drzave 2');
  assert.equal(nationalityOwners.slice(8).every((key) => key === 'n21'), true);
  assert.ok(nationalityOwners.slice(0, 8).includes('n11'));
});

test('drzava bez gradova pada na titularnu nacionalnost', () => {
  const holders = [1, 1, 1, 1];
  const map = makeMap(2, 2, holders);
  const states = [{ id: 1, nationalityId: 77 }];
  const { nationalityOwners, cityOwners } = buildNationalityAndCityOwners(map, [], states);
  assert.deepEqual(nationalityOwners, ['n77', 'n77', 'n77', 'n77']);
  assert.deepEqual(cityOwners, [null, null, null, null]);
});
