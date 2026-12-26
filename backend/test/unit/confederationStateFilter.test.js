import assert from 'node:assert/strict';
import test from 'node:test';
import { matchesStateFilter, resolveStateFilterIds, stateFilterLabel } from '../../../frontend/src/utils/stateFilterUi.js';

const states = [
  { id: 1, name: 'SFRJ', isConfederation: true, memberIds: [2, 3] },
  { id: 2, name: 'SR Srbija' },
  { id: 3, name: 'SR Hrvatska' },
  { id: 4, name: 'Grcka' }
];

test('izbor konfederacije u filteru obuhvata nju i sve clanice', () => {
  const ids = resolveStateFilterIds(states, '1');
  assert.ok(matchesStateFilter(ids, 2));
  assert.ok(matchesStateFilter(ids, null, 3));
  assert.ok(!matchesStateFilter(ids, 4));
  assert.ok(matchesStateFilter(resolveStateFilterIds(states, ''), 4), 'bez filtera prolazi sve');
  assert.ok(!matchesStateFilter(resolveStateFilterIds(states, '2'), 3), 'clanica filtrira samo sebe');
  assert.equal(stateFilterLabel(states[0]), 'SFRJ (konfederacija)');
});
