import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildMapLayout,
  buildOwnerPaths,
  collectOwnerNeighbors,
  computeBattleAreas,
  resolveTransferCellCount,
  selectTransferLocals
} from '../../../shared/map/index.js';

const states = [
  { key: 'a', km2: 42000 },
  { key: 'b', km2: 30050 },
  { key: 'c', km2: 18000, groupKey: 'k' },
  { key: 'd', km2: 9000, groupKey: 'k' }
];

function componentCount(domain, keys, key) {
  const seen = new Set();
  let components = 0;
  for (let start = 0; start < domain.count; start += 1) {
    if (keys[start] !== key || seen.has(start)) continue;
    components += 1;
    const stack = [start];
    seen.add(start);
    while (stack.length > 0) {
      const local = stack.pop();
      for (let direction = 0; direction < 6; direction += 1) {
        const neighbor = domain.neighbors[local * 6 + direction];
        if (neighbor >= 0 && keys[neighbor] === key && !seen.has(neighbor)) {
          seen.add(neighbor);
          stack.push(neighbor);
        }
      }
    }
  }
  return components;
}

test('raspored je deterministican, tacne velicine i povezan', () => {
  const first = buildMapLayout({ seed: 'engine', states });
  const second = buildMapLayout({ seed: 'engine', states });
  assert.deepEqual(first.keys, second.keys);
  assert.deepEqual(first.continent.landCells, second.continent.landCells);
  assert.equal(first.continent.landCells.length, 420 + 301 + 180 + 90);

  const counts = new Map();
  first.keys.forEach((key) => counts.set(key, (counts.get(key) ?? 0) + 1));
  assert.deepEqual(Object.fromEntries(counts), { ...Object.fromEntries(first.quotas) });
  states.forEach((state) => assert.equal(componentCount(first.domain, first.keys, state.key), 1));
  assert.ok(collectOwnerNeighbors(first.domain, first.keys).get('c').has('d'));
});

test('granice su zatvorene putanje za svaku drzavu', () => {
  const layout = buildMapLayout({ seed: 'paths', states });
  const index = new Map(states.map((state, order) => [state.key, order]));
  const localByCell = layout.domain.localByCell;
  const paths = buildOwnerPaths(layout.domain.grid, layout.continent.landCells, (cell) => {
    const local = localByCell.get(cell);
    return local === undefined ? -1 : index.get(layout.keys[local]);
  });
  assert.equal(paths.size, states.length);
  paths.forEach((path) => assert.match(path, /^M.*Z$/));
});

test('podrucje bitke je na zemlji odbrane i uredjeno od granice', () => {
  const layout = buildMapLayout({ seed: 'battle', states: [{ key: 'x', km2: 20000 }, { key: 'y', km2: 20000 }] });
  const holders = layout.keys.map((key) => (key === 'x' ? 1 : 2));
  const border = holders.findIndex((holder, local) => holder === 2
    && [0, 1, 2, 3, 4, 5].some((direction) => holders[layout.domain.neighbors[local * 6 + direction]] === 1));
  const areas = computeBattleAreas({
    domain: layout.domain,
    holders,
    attackerStateId: 1,
    defenderStateId: 2,
    anchor: { x: layout.domain.x[border], y: layout.domain.y[border] },
    widthFactor: 1.4,
    targetCellCount: 12,
    backlineCellCount: 12
  });
  assert.equal(areas.target.length, 12);
  assert.ok(areas.target.every((local) => holders[local] === 2));
  assert.ok(areas.backline.every((local) => holders[local] === 1));

  const moved = selectTransferLocals({ domain: layout.domain, holders, fromStateId: 2, toStateId: 1, count: 5, preferredLocals: areas.target });
  assert.deepEqual(moved, areas.target.slice(0, 5));
});

test('broj celija za prenos prati km2 obe drzave', () => {
  assert.equal(resolveTransferCellCount({ fromCells: 50, fromKm2: 4600, toCells: 50, toKm2: 5400 }), 4);
  assert.equal(resolveTransferCellCount({ fromCells: 3, fromKm2: 0, toCells: 10, toKm2: 1300 }), 3);
});
