import test from 'node:test';
import assert from 'node:assert/strict';
import { planArmyGroupNames } from '../../../shared/weapons/unitNamingPolicy.js';
import { findDepthViolations } from '../../../shared/weapons/armyHierarchyPolicy.js';
import { planBranches } from '../../../shared/military/generalBranchPlanner.js';
import { resolveFreeBlocks } from '../../../shared/military/generalBlocks.js';

function node(id, parentId, type, extra = {}) {
  return { id, parentId, type, unitType: type === 'unit' ? 'infantry' : null, personnel: type === 'unit' ? 500 : 0, isDefault: false, ordinal: null, ...extra };
}

test('vid vojske ne ulazi u nazive ni u nivoe', () => {
  const withBranch = [
    node(1, null, 'holding', { branchKind: 'ground' }), node(2, 1, 'holding'), node(3, 2, 'unit'), node(4, 2, 'unit')
  ];
  const withoutBranch = [node(2, null, 'holding'), node(3, 2, 'unit'), node(4, 2, 'unit')];
  const plan = planArmyGroupNames(withBranch);
  assert.equal(plan.get('1'), undefined);
  assert.equal(plan.get('2').templateName, planArmyGroupNames(withoutBranch).get('2').templateName);
  assert.equal(plan.get('2').templateName, '1. pjesadijska brigada');
  const deep = [node(1, null, 'holding', { branchKind: 'ground' }), node(2, 1, 'holding'), node(3, 2, 'holding'), node(4, 3, 'holding'), node(5, 4, 'unit')];
  assert.equal(findDepthViolations(deep).size, 0, 'vid ne trosi nivo (najvise 4 ispod vojske)');
});

test('general pravi KoV i RV i PVO i premjesta grupe sa vrha u njihov vid', () => {
  const army = {
    groups: [
      { id: 10, parentId: null, type: 'unit', isDefault: true, name: 'Rezerva' },
      { id: 11, parentId: null, type: 'unit', unitType: 'infantry', personnel: 500, name: '1. pjesadijski bataljon' },
      { id: 12, parentId: null, type: 'unit', unitType: 'aviation', personnel: 200, name: '2. vazduhoplovni bataljon' },
      { id: 13, parentId: null, type: 'holding', name: '1. brigada' },
      { id: 14, parentId: 13, type: 'unit', unitType: 'air_defense', personnel: 300, name: '11. bataljon PVO' }
    ]
  };
  const actions = planBranches(army);
  assert.deepEqual(actions.filter((action) => action.kind === 'branch_create').map((action) => action.name), ['KoV', 'RV i PVO']);
  const assigned = Object.fromEntries(actions.filter((action) => action.kind === 'branch_assign').map((action) => [action.groupId, action.branchKind]));
  assert.deepEqual(assigned, { 11: 'ground', 12: 'air', 13: 'air' });
  const done = { groups: [{ id: 1, parentId: null, type: 'holding', branchKind: 'ground', name: 'KoV' }, { id: 2, parentId: null, type: 'holding', branchKind: 'air', name: 'RV i PVO' }] };
  assert.equal(planBranches(done).length, 0);
});

// REQ-SW-531: nove / zaboravljene jedinice na vrhu idu u KoV ili RV i PVO i kada vidovi vec postoje.
test('postojeći vidovi primaju orfan jedinice sa vrha (helikopter u RV, oklop u KoV)', () => {
  const army = {
    groups: [
      { id: 1, parentId: null, type: 'holding', branchKind: 'ground', name: 'KoV' },
      { id: 2, parentId: null, type: 'holding', branchKind: 'air', name: 'RV i PVO' },
      { id: 592, parentId: null, type: 'unit', unitType: 'helicopter', personnel: 300, name: '1. helikopterska eskadrila' },
      { id: 593, parentId: null, type: 'unit', unitType: 'armored', personnel: 380, name: '2. oklopni bataljon' }
    ]
  };
  const assigned = Object.fromEntries(
    planBranches(army).filter((action) => action.kind === 'branch_assign').map((action) => [action.groupId, action.branchKind])
  );
  assert.deepEqual(assigned, { 592: 'air', 593: 'ground' });
});

test('vid vojske nikada nije blok za kretanje', () => {
  const unit = (id, parentId) => ({ id, parentId, cell: 5, strength: 100, zone: 'active', phase: null, engagedBattleId: null, order: null, baseBound: false });
  const world = {
    armyUnits: [unit(3, 1), unit(4, 1)],
    armyGroups: [{ id: 1, parentId: null, type: 'holding', isDefault: false, isBranch: true }, { id: 3, parentId: 1, type: 'unit' }, { id: 4, parentId: 1, type: 'unit' }]
  };
  assert.deepEqual(resolveFreeBlocks(world).map((block) => block.id), [3, 4]);
});
