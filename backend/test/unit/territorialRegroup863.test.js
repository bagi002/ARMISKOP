import assert from 'node:assert/strict';
import test from 'node:test';
import { planTerritorialRegroup, rangeKm } from '../../../shared/military/territorialRegroupPlanner.js';

// Prijedlog pregrupisavanja po teritoriji (REQ-SW-1362, Issue #863).
const at = (id, formationId, x, y, extra = {}) => ({ id, formationId, pool: 'ground', x, y, locked: false, ...extra });
const brigades = [{ id: 1, pool: 'ground' }, { id: 2, pool: 'ground' }];
const plan = (members, formations = brigades, options) => planTerritorialRegroup(members, formations, options);

test('dva ukrstena bataljona se zamijene, a velicine brigada ostaju iste', () => {
  const result = plan([at(11, 1, 0, 0), at(12, 1, 10, 0), at(13, 1, 300, 0), at(21, 2, 310, 0), at(22, 2, 320, 0), at(23, 2, 5, 5)]);
  assert.deepEqual(result.moves.sort((a, b) => a.memberId - b.memberId), [{ memberId: 13, fromId: 1, toId: 2 }, { memberId: 23, fromId: 2, toId: 1 }]);
  const first = result.formations.find((entry) => entry.id === 1);
  assert.equal(Math.round(first.rangeBefore), 300);
  assert.ok(first.rangeAfter < 12);
  assert.deepEqual(result.formations.map((entry) => entry.sizeAfter), [3, 3]);
});

test('zbijene brigade nemaju prijedlog, ni kada bi dobit bila sitna', () => {
  assert.deepEqual(plan([at(11, 1, 0, 0), at(12, 1, 20, 0), at(21, 2, 200, 0), at(22, 2, 220, 0)]).moves, []);
  assert.deepEqual(plan([at(11, 1, 0, 0), at(12, 1, 18, 0), at(21, 2, 20, 0), at(22, 2, 2, 0)]).moves, []);
});

test('brigada ostaje u granicama 2-4 podredjena', () => {
  const full = [at(21, 2, 300, 0), at(22, 2, 305, 0), at(23, 2, 310, 0), at(24, 2, 315, 0)];
  assert.deepEqual(plan([at(11, 1, 0, 0), at(12, 1, 5, 0), at(13, 1, 302, 0), ...full]).moves, [], 'puna brigada ne prima petog');
  assert.deepEqual(plan([at(11, 1, 0, 0), at(12, 1, 300, 0), at(21, 2, 305, 0), at(22, 2, 310, 0)]).moves, [], 'brigada ne pada ispod dva');
  assert.deepEqual(plan([at(11, 1, 0, 0), at(12, 1, 5, 0), at(13, 1, 302, 0), ...full.slice(0, 3)]).moves, [{ memberId: 13, fromId: 1, toId: 2 }]);
});

test('zakljucana jedinica i drugi rod se ne premjestaju', () => {
  const crossed = (extra) => [at(11, 1, 0, 0), at(12, 1, 10, 0), at(13, 1, 300, 0, extra), at(21, 2, 310, 0), at(22, 2, 320, 0)];
  assert.equal(plan(crossed({})).moves.length, 1);
  assert.deepEqual(plan(crossed({ locked: true })).moves, []);
  assert.deepEqual(plan(crossed({ pool: 'air' })).moves, []);
  assert.deepEqual(plan(crossed({}), [{ id: 1, pool: 'ground' }, { id: 2, pool: 'air' }]).moves, []);
});

test('jedinica se ne predlaze za formaciju od koje bi bila dalje', () => {
  // Zbir rasipanja pada kad daleka jedinica napusti malu brigadu, ali joj je druga brigada jos dalja.
  const result = plan([at(11, 1, 0, 0), at(12, 1, 0, 60), at(13, 1, 150, 30), at(21, 2, 290, 0), at(22, 2, 290, 60)]);
  assert.deepEqual(result.moves, []);
});

test('velika vojska se planira brzo i rasipanje se nikad ne povecava', () => {
  const formations = Array.from({ length: 30 }, (_, index) => ({ id: index + 1, pool: 'ground' }));
  const members = Array.from({ length: 100 }, (_, index) => at(1000 + index, (index % 30) + 1, (index * 137) % 500, (index * 71) % 400));
  const started = performance.now();
  const result = plan(members, formations);
  assert.ok(performance.now() - started < 1500);
  assert.ok(result.moves.length > 0);
  const total = (key) => result.formations.reduce((sum, entry) => sum + entry[key], 0);
  assert.ok(total('rangeAfter') < total('rangeBefore'));
  assert.equal(rangeKm([]), 0);
});
