import assert from 'node:assert/strict';
import test from 'node:test';
import { createHexGrid } from '../../../shared/map/hexGrid.js';
import { resolveArmsRace } from '../../../shared/military/index.js';
import { ARMS_RIVAL, resolveRivalTarget } from '../../../shared/military/armsRivalPolicy.js';

// Issue #367 (REQ-SW-886): drzava prati jaku susjednu silu slicne velicine, postepeno.
function rivalWorld({ ownCells = 9, rivalCells = 10, own = 26_500, rival = 38_800, relation = 0 } = {}) {
  return {
    stateId: 1, ownStates: new Set([1]), grid: createHexGrid(4, 1), holderByCell: new Map([[0, 1], [1, 1], [2, 5], [3, 5]]),
    relations: { allies: {} }, confederationOf: new Map([[5, 9]]), cellCounts: new Map([[1, ownCells], [5, rivalCells]]),
    stateArmyCount: 1, relationOf: () => relation,
    units: [{ stateId: 1, strength: own, personnel: 0, categories: {} }, { stateId: 9, strength: rival, personnel: 0, categories: {} }]
  };
}

const strengthOf = (world) => resolveArmsRace(world).find((entry) => entry.key === 'strength');

test('Rumunija prema SFRJ: cilj je udio snage rivala srazmjerno velicini', () => {
  const entry = strengthOf(rivalWorld());
  assert.equal(entry.rival.rivalId, 9);
  assert.ok(Math.abs(entry.target - 38_800 * ARMS_RIVAL.share * 0.9) < 1);
  assert.ok(entry.gap > 0);
});

test('neprijateljski rival trazi vise, ali jedan korak najvise +20%', () => {
  const hostile = strengthOf(rivalWorld({ relation: -30, own: 34_000, ownCells: 10 }));
  assert.ok(Math.abs(hostile.target - 38_800 * ARMS_RIVAL.hostileShare) < 1);
  const far = resolveRivalTarget(rivalWorld({ relation: -30 }), new Set([9]), 10, 10_000);
  assert.equal(far.target, 12_000);
});

test('mala drzava ne juri mnogo vecu, a prijateljska sila nije rival', () => {
  assert.equal(strengthOf(rivalWorld({ ownCells: 2, rivalCells: 10 })).rival, undefined);
  assert.equal(strengthOf(rivalWorld({ relation: 50 })).rival, undefined);
});

test('jaca drzava nema rivala medju slabijim susjedima', () => {
  const world = rivalWorld({ own: 38_800, rival: 26_500 });
  assert.equal(resolveRivalTarget(world, new Set([9]), 9, 38_800), null);
});
