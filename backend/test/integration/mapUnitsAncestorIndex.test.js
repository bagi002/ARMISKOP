import assert from 'node:assert/strict';
import test from 'node:test';
import { indexUnitsByAncestor } from '../../src/services/movement/mapUnitsService.js';

// Issue #619: jedinice ispod svake formacije za mapu se računaju jednim prolazom kroz pretke.
const group = (id, parentId, type = 'holding') => ({ id, parent_group_id: parentId, group_type: type });

test('formacija dobija svoje jedinice sa svih nivoa ispod, redom jedinica', () => {
  const rows = [
    group(1, null), group(2, 1), group(3, 1), group(4, 2),
    group(10, 4, 'unit'), group(11, 3, 'unit'), group(12, 2, 'unit'), group(13, null, 'unit')
  ];
  const units = rows.filter((row) => row.group_type === 'unit');
  const byAncestor = indexUnitsByAncestor(rows, units);
  const ids = (key) => (byAncestor.get(key) ?? []).map((unit) => unit.id);
  assert.deepEqual(ids(1), [10, 11, 12]);
  assert.deepEqual(ids(2), [10, 12]);
  assert.deepEqual(ids(3), [11]);
  assert.deepEqual(ids(4), [10]);
  assert.equal(byAncestor.has(13), false, 'jedinica nema svoje jedinice');
  assert.deepEqual(indexUnitsByAncestor(rows, units.filter((unit) => unit.id !== 12)).get(2).map((unit) => unit.id), [10],
    'skrivena jedinica (rezerva) se ne broji');
});

test('velika vojska se indeksira brzo, a pokvaren lanac roditelja ne zaglavi', () => {
  const rows = [];
  for (let army = 1; army <= 40; army += 1) {
    rows.push(group(army, null));
    for (let brigade = 0; brigade < 10; brigade += 1) {
      const brigadeId = 1000 + army * 10 + brigade;
      rows.push(group(brigadeId, army));
      for (let unit = 0; unit < 6; unit += 1) rows.push(group(100000 + brigadeId * 10 + unit, brigadeId, 'unit'));
    }
  }
  const units = rows.filter((row) => row.group_type === 'unit');
  const started = performance.now();
  const byAncestor = indexUnitsByAncestor(rows, units);
  assert.ok(performance.now() - started < 500, `${rows.length} grupa mora proći ispod pola sekunde`);
  assert.equal(byAncestor.get(1).length, 60);

  const loop = [group(1, 2), group(2, 1), group(3, 1, 'unit')];
  assert.deepEqual(indexUnitsByAncestor(loop, [loop[2]]).get(2).map((unit) => unit.id), [3]);
});
