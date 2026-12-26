import assert from 'node:assert/strict';
import test from 'node:test';
import { allocateLargestRemainder, buildPeaceTerritorialPlan } from '../../../shared/map/index.js';

const L = 30; // Lakonija, strana A
const K = 10; // Konkordija, strana A
const C = 20; // Carstvo, strana B

// Lanac celija 0..11: svaka celija granici sa prethodnom i sledecom.
function chainDomain(count) {
  const neighbors = new Array(count * 6).fill(-1);
  for (let local = 0; local < count; local += 1) {
    neighbors[local * 6] = local > 0 ? local - 1 : -1;
    neighbors[local * 6 + 1] = local < count - 1 ? local + 1 : -1;
  }
  return { count, neighbors, cells: Array.from({ length: count }, (_, local) => 100 + local) };
}

// 0: L; 1: K drzi zemlju L (saveznik); 2-5: C drzi zemlju L; 6-7: C; 8-9: K drzi zemlju C; 10-11: K.
const holders = [L, K, C, C, C, C, C, C, K, K, K, K];
const officials = [L, L, L, L, L, L, C, C, C, C, K, K];
const sideByState = new Map([[L, 'A'], [K, 'A'], [C, 'B']]);
const base = { domain: chainDomain(12), holders, officials, sideByState, isStillOpposed: () => false };

test('razgranicenje razmenom vraca isti broj celija sa obe strane, od granice zvanicne drzave', () => {
  const plan = buildPeaceTerritorialPlan({ ...base, principle: 'exchange' });

  assert.deepEqual(plan.allyReturns.map((zone) => [zone.key, zone.returnLocals]), [[`${K}>${L}`, [1]]]);
  assert.deepEqual(plan.exchange, { heldBySide: { A: 2, B: 4 }, exchangedCells: 2 });
  const byKey = Object.fromEntries(plan.zones.map((zone) => [zone.key, zone]));
  assert.deepEqual(byKey[`${C}>${L}`].returnLocals, [2, 3]);
  assert.deepEqual(byKey[`${C}>${L}`].annexLocals, [4, 5]);
  assert.deepEqual(byKey[`${K}>${C}`].returnLocals, [8, 9]);
  assert.deepEqual(plan.holders, [L, L, L, L, C, C, C, C, C, C, K, K]);
  assert.deepEqual(plan.officials, [L, L, L, L, C, C, C, C, C, C, K, K]);
});

test('udeo vracanja zone izuzima je iz razmene', () => {
  const plan = buildPeaceTerritorialPlan({
    ...base, principle: 'exchange', decisions: [{ holderStateId: C, officialStateId: L, returnShare: 0.25 }]
  });
  const byKey = Object.fromEntries(plan.zones.map((zone) => [zone.key, zone]));
  assert.deepEqual(byKey[`${C}>${L}`].returnLocals, [2]);
  assert.equal(byKey[`${C}>${L}`].isOverride, true);
  assert.deepEqual(byKey[`${K}>${C}`].returnLocals, []);
});

test('rezervisane celije i zone aktivnih protivnika se ne poravnavaju', () => {
  const plan = buildPeaceTerritorialPlan({
    ...base,
    principle: 'status_quo_ante',
    reserved: new Set([5]),
    isStillOpposed: (holder, official) => holder === K && official === C
  });
  assert.deepEqual(plan.zones.map((zone) => [zone.key, zone.returnLocals]), [[`${C}>${L}`, [2, 3, 4]]]);
  assert.equal(plan.holders[5], C);
});

test('najveci ostatak raspodeljuje tacan zbir bez prekoracenja tezina', () => {
  assert.deepEqual(allocateLargestRemainder(5, [3, 3, 1]), [2, 2, 1]);
  assert.deepEqual(allocateLargestRemainder(10, [2, 3]), [2, 3]);
  assert.deepEqual(allocateLargestRemainder(0, [4]), [0]);
});

test('rucno razgranicenje: zona bez odluke ostaje nerasporedjena, rucni spisak raspodeljuje celije', () => {
  const pending = buildPeaceTerritorialPlan({ ...base, principle: 'manual' });
  const zoneOf = (plan, key) => plan.zones.find((zone) => zone.key === key);
  assert.deepEqual(zoneOf(pending, `${C}>${L}`).unassignedLocals, [2, 3, 4, 5]);
  assert.equal(pending.holders[3], C);
  assert.equal(pending.officials[3], L);
  assert.equal(pending.holders[1], L);

  const painted = buildPeaceTerritorialPlan({
    ...base,
    principle: 'manual',
    decisions: [{ holderStateId: C, officialStateId: L, returnCells: [104, 105], keepCells: [102] }]
  });
  const zone = zoneOf(painted, `${C}>${L}`);
  assert.deepEqual([zone.returnLocals, zone.annexLocals, zone.unassignedLocals], [[4, 5], [2], [3]]);

  const server = buildPeaceTerritorialPlan({ ...base, principle: 'manual', unassignedAs: 'annex' });
  assert.deepEqual(zoneOf(server, `${C}>${L}`).annexLocals, [2, 3, 4, 5]);
  assert.equal(server.officials[3], C);
});
