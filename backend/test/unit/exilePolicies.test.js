import assert from 'node:assert/strict';
import test from 'node:test';
import {
  isOccupationPenaltyApplied,
  resolveNationalShare,
  resolveUprisingRadius,
  splitDiasporaTax
} from '../../../shared/economy/index.js';
import { collectUprisingLocals, validateRestorationSelection } from '../../../shared/map/index.js';
import { resolveTerritorialDefeat } from '../../src/combat/warLifecyclePolicy.js';

// Linija od 5 celija: 0-1-2-3-4 (svaka ima suseda levo i desno).
function lineDomain(count) {
  const neighbors = new Array(count * 6).fill(-1);
  for (let local = 0; local < count; local += 1) {
    if (local > 0) neighbors[local * 6] = local - 1;
    if (local < count - 1) neighbors[local * 6 + 1] = local + 1;
  }
  return { count, neighbors };
}

test('kazna okupacije ne vazi kada je vise od 50% stanovnika nacionalnosti okupatora', () => {
  const composition = new Map([[1, 510], [2, 490]]);
  assert.ok(Math.abs(resolveNationalShare(composition, 1) - 0.51) < 1e-9);
  assert.equal(isOccupationPenaltyApplied(true, resolveNationalShare(composition, 1)), false);
  assert.equal(isOccupationPenaltyApplied(true, 0.5), true);
  assert.equal(isOccupationPenaltyApplied(false, 0), false);
});

test('porez dijaspore: 20% poreza srazmerno udelu nacionalnosti vlade u egzilu', () => {
  const split = splitDiasporaTax(1000, new Map([[1, 700], [109, 300]]), new Map([[109, [9]]]));
  assert.ok(Math.abs(split.diasporaTax - 60) < 1e-9);
  assert.ok(Math.abs(split.hostTaxIncome - 940) < 1e-9);
  assert.deepEqual(split.shares.map((share) => share.stateId), [9]);
  const shared = splitDiasporaTax(1000, new Map([[109, 1000]]), new Map([[109, [8, 9]]]));
  assert.deepEqual(shared.shares, [{ stateId: 8, amount: 100 }, { stateId: 9, amount: 100 }]);
  assert.equal(splitDiasporaTax(1000, new Map([[1, 10]]), new Map([[109, [9]]])).diasporaTax, 0);
});

test('poluprecnik ustanka zavisi od broja stanovnika i ogranicen je na 3 prstena', () => {
  assert.equal(resolveUprisingRadius(5000), 1);
  assert.equal(resolveUprisingRadius(40000), 2);
  assert.equal(resolveUprisingRadius(5000000), 3);
});

test('kruzna teritorija ustanka siri se samo kroz celije cilja i ne preko blokiranih', () => {
  const domain = lineDomain(5);
  const holders = [7, 7, 7, 8, 7];
  assert.deepEqual(collectUprisingLocals({ domain, holders, targetStateId: 7, centerLocal: 1, radius: 3 }), [0, 1, 2]);
  assert.deepEqual(collectUprisingLocals({ domain, holders, targetStateId: 7, centerLocal: 1, radius: 3, blocked: new Set([2]) }), [0, 1]);
  assert.deepEqual(collectUprisingLocals({ domain, holders, targetStateId: 7, centerLocal: 3, radius: 1 }), []);
});

test('obnova drzave trazi povezane celije davaoca', () => {
  const domain = lineDomain(5);
  const holders = [7, 7, 7, 8, 7];
  assert.equal(validateRestorationSelection({ domain, holders, fromStateId: 7, locals: [0, 1] }), null);
  assert.equal(validateRestorationSelection({ domain, holders, fromStateId: 7, locals: [0, 2] }), 'disconnected');
  assert.equal(validateRestorationSelection({ domain, holders, fromStateId: 7, locals: [3] }), 'not_donor');
});

test('rat se zavrsava kada strana ne drzi nijednu celiju', () => {
  assert.deepEqual(resolveTerritorialDefeat({ sideAHeldCells: 0, sideBHeldCells: 4 }), { completionReason: 'territory_lost', victoriousSide: 'B' });
  assert.deepEqual(resolveTerritorialDefeat({ sideAHeldCells: 2, sideBHeldCells: 4 }), { completionReason: null, victoriousSide: null });
  assert.equal(resolveTerritorialDefeat({ sideAHeldCells: 0, sideBHeldCells: 0 }).victoriousSide, null);
});
