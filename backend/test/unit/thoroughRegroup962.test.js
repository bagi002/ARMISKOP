import assert from 'node:assert/strict';
import test from 'node:test';
import { planTerritorialRegroup, spreadKm } from '../../../shared/military/territorialRegroupPlanner.js';
import { planThoroughRegroup } from '../../../shared/military/thoroughRegroupPlanner.js';

// Novi sastav po blizini (REQ-SW-1376, Issue #962).
const at = (id, formationId, x, y, extra = {}) => ({ id, formationId, pool: 'ground', x, y, locked: false, ...extra });
const formationsOf = (...ids) => ids.map((id) => ({ id, pool: 'ground' }));
const apply = (members, moves) => {
  const target = new Map(moves.map((move) => [move.memberId, move.toId]));
  return members.map((member) => ({ ...member, formationId: target.get(member.id) ?? member.formationId }));
};
const total = (members, formations) => formations.reduce((sum, { id }) => sum + spreadKm(members.filter((member) => member.formationId === id)), 0);

// Tri mjesta po tri bataljona; svaka brigada ima po jedan na svakom mjestu.
const mixed = [0, 1, 2].flatMap((place) => [0, 1, 2].map((slot) => at(place * 10 + slot, slot + 1, place * 300 + slot, place * 40)));

test('potpuno izmiješana vojska dobija zbijene brigade iste veličine', () => {
  const formations = formationsOf(1, 2, 3);
  const { moves } = planThoroughRegroup(mixed, formations);
  const after = apply(mixed, moves);
  assert.ok(total(after, formations) < 20);
  assert.deepEqual(formations.map(({ id }) => after.filter((member) => member.formationId === id).length), [3, 3, 3]);
  assert.equal(moves.length, 6, 'svaka brigada zadržava jedan svoj bataljon');
});

test('prijedlog je uvijek isti i nije lošiji od malih izmjena', () => {
  const formations = formationsOf(1, 2, 3, 4, 5, 6);
  const members = Array.from({ length: 20 }, (_, index) => at(100 + index, (index % 6) + 1, (index * 137) % 500, (index * 71) % 400));
  const first = planThoroughRegroup(members, formations);
  assert.deepEqual(planThoroughRegroup(members, formations), first);
  const light = planTerritorialRegroup(members, formations);
  assert.ok(total(apply(members, first.moves), formations) <= total(apply(members, light.moves), formations) + 1);
  for (const { id } of formations) {
    const size = apply(members, first.moves).filter((member) => member.formationId === id).length;
    assert.ok(size >= 2 && size <= 4, `formacija ${id}: ${size}`);
  }
});

test('zbijena vojska, zaključana jedinica i drugi rod ostaju gdje jesu', () => {
  assert.deepEqual(planThoroughRegroup([at(1, 1, 0, 0), at(2, 1, 10, 0), at(3, 2, 300, 0), at(4, 2, 310, 0)], formationsOf(1, 2)).moves, []);
  assert.deepEqual(planThoroughRegroup([], []).moves, []);
  const locked = mixed.map((member) => ({ ...member, locked: true }));
  assert.deepEqual(planThoroughRegroup(locked, formationsOf(1, 2, 3)).moves, []);
  const air = mixed.map((member) => (member.formationId === 1 ? { ...member, pool: 'air' } : member));
  const { moves } = planThoroughRegroup(air, [{ id: 1, pool: 'air' }, ...formationsOf(2, 3)]);
  assert.ok(moves.every((move) => move.fromId !== 1 && move.toId !== 1));
});

test('sto jedinica se planira brzo', () => {
  const members = Array.from({ length: 100 }, (_, index) => at(1000 + index, (index % 30) + 1, (index * 137) % 500, (index * 71) % 400));
  const started = performance.now();
  assert.ok(planThoroughRegroup(members, formationsOf(...Array.from({ length: 30 }, (_, index) => index + 1))).moves.length > 0);
  assert.ok(performance.now() - started < 1500);
});
