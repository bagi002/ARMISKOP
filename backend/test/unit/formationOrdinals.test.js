import test from 'node:test';
import assert from 'node:assert/strict';
import { planArmyGroupNames } from '../../../shared/weapons/unitNamingPolicy.js';

function node(id, parentId, type, extra = {}) {
  return { id, parentId, type, unitType: type === 'unit' ? 'infantry' : null, personnel: type === 'unit' ? 500 : 0, isDefault: false, ordinal: null, ...extra };
}

// Brigada sa dva bataljona ispod nadredjene.
function brigade(id, parentId, ordinal) {
  return [node(id, parentId, 'holding', { ordinal }), node(id * 10 + 1, id, 'unit', { ordinal: 1 }), node(id * 10 + 2, id, 'unit', { ordinal: 2 })];
}

test('nova divizija dobija najmanji slobodan broj divizija, ne broj iza brigada (#254)', () => {
  const nodes = [
    node(1, null, 'holding', { branchKind: 'ground' }),
    ...[1, 2, 3, 4, 5, 6].flatMap((ordinal) => brigade(10 + ordinal, 1, ordinal)),
    node(30, 1, 'holding')
  ];
  // Dvije brigade prelaze u novu diviziju.
  nodes.find((entry) => entry.id === 11).parentId = 30;
  nodes.find((entry) => entry.id === 12).parentId = 30;
  const plan = planArmyGroupNames(nodes);
  assert.equal(plan.get('30').templateName, '1. pjesadijska divizija');
  assert.equal(plan.get('13').templateName, '3. pjesadijska brigada');
});

test('zbijanje cuva redoslijed i uredne brojeve (#254)', () => {
  const nodes = [
    node(1, null, 'holding', { branchKind: 'ground' }),
    ...brigade(11, 1, 3), ...brigade(12, 1, 7), ...brigade(13, 1, 5)
  ];
  const auto = new Set([11, 12, 13]);
  const plan = planArmyGroupNames(nodes, { compactNode: (entry) => auto.has(entry.id) });
  assert.deepEqual([11, 13, 12].map((id) => plan.get(String(id)).ordinal), [1, 2, 3]);
  const tidy = planArmyGroupNames(nodes.map((entry) => (auto.has(entry.id) ? { ...entry, ordinal: { 11: 1, 13: 2, 12: 3 }[entry.id] } : entry)),
    { compactNode: (entry) => auto.has(entry.id) });
  assert.deepEqual([11, 13, 12].map((id) => tidy.get(String(id)).ordinal), [1, 2, 3]);
});
