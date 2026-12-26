import test from 'node:test';
import assert from 'node:assert/strict';
import {
  resolveBlocStateIds,
  resolveSuperiority,
  sameConfederationBloc,
  targetDefendersOf
} from '../../../shared/government/index.js';

// REQ-SW-1122: napad na republiku racuna snagu SFRJ; clanice iste KF nisu mete.

const SFRJ = 1155;
const SRBIJA = 1160;
const HRVATSKA = 1161;
const BIH = 1162;
const MADJARSKA = 1166;

const confederationOf = new Map([
  [SRBIJA, SFRJ],
  [HRVATSKA, SFRJ],
  [BIH, SFRJ]
]);
const membersOf = new Map([[SFRJ, [SRBIJA, HRVATSKA, BIH]]]);

test('blok mete ukljucuje konfederaciju i sve clanice', () => {
  assert.deepEqual(resolveBlocStateIds(confederationOf, membersOf, SRBIJA).sort((a, b) => a - b), [SFRJ, SRBIJA, HRVATSKA, BIH].sort((a, b) => a - b));
  assert.deepEqual(resolveBlocStateIds(confederationOf, membersOf, SFRJ).sort((a, b) => a - b), [SFRJ, SRBIJA, HRVATSKA, BIH].sort((a, b) => a - b));
  assert.deepEqual(resolveBlocStateIds(confederationOf, membersOf, MADJARSKA), [MADJARSKA]);
});

test('clanice iste KF i KF↔clanica dijele blok', () => {
  assert.equal(sameConfederationBloc(confederationOf, HRVATSKA, BIH), true);
  assert.equal(sameConfederationBloc(confederationOf, SRBIJA, SFRJ), true);
  assert.equal(sameConfederationBloc(confederationOf, MADJARSKA, SRBIJA), false);
});

test('Madjarska prema SR Srbija nema nadmoc kada je SFRJ jaca', () => {
  const world = {
    stateId: MADJARSKA,
    allies: new Set(),
    ownStates: new Set([MADJARSKA]),
    enemies: new Set(),
    treaties: [],
    grid: null
  };
  const context = {
    confederationOf,
    membersOf,
    armyPoints: new Map([
      [MADJARSKA, 200],
      [SRBIJA, 0],
      [SFRJ, 800],
      [HRVATSKA, 0],
      [BIH, 0]
    ]),
    units: []
  };
  const withoutBloc = {
    ...context,
    confederationOf: new Map(),
    membersOf: new Map()
  };
  // Stari bug: republika 0 poena → lazna nadmoc 2x.
  assert.equal(resolveSuperiority(world, withoutBloc, SRBIJA).value, 2);
  const fixed = resolveSuperiority(world, context, SRBIJA);
  assert.ok(fixed.value < 1, `ocekivana slabost prema SFRJ, dobijeno ${fixed.value}`);
  assert.equal(fixed.allies, 3);
  assert.deepEqual(targetDefendersOf(world, context, SRBIJA).sort((a, b) => a - b), [SFRJ, HRVATSKA, BIH].sort((a, b) => a - b));
});
