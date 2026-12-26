import assert from 'node:assert/strict';
import test from 'node:test';
import { filterAvailableForces, filterAvailableGroups } from '../../../frontend/src/utils/battleForceSelectionUi.js';

function group(id, type, parentGroupId, overrides = {}) {
  return {
    id, type, parentGroupId, name: `G${id}`, depth: parentGroupId === null ? 0 : 1,
    engagedBattleId: null, engagedBattleName: null, hasEngagedDescendant: false,
    totalQuantity: 5, totalPoints: 10, groundOccupationQuantity: 5, ...overrides
  };
}

test('izbor za bitku prikazuje samo dostupne jedinice, a holding samo radi dostupnih potomaka', () => {
  const groups = [
    group(1, 'holding', null, { hasEngagedDescendant: true }),
    group(2, 'unit', 1, { engagedBattleId: 7, engagedBattleName: 'Bitka' }),
    group(3, 'unit', 1),
    group(4, 'unit', null, { totalQuantity: 0 }),
    group(5, 'holding', null, { hasEngagedDescendant: true }),
    group(6, 'unit', 5, { engagedBattleId: 7, engagedBattleName: 'Bitka' })
  ];

  assert.deepEqual(filterAvailableGroups(groups).map((item) => item.id), [1, 3]);
});

test('vojske i akteri bez dostupnih jedinica se ne prikazuju', () => {
  const forces = [
    { participantId: 1, stateName: 'A', armies: [{ id: 1, name: 'Zauzeta', groups: [group(1, 'unit', null, { engagedBattleId: 3 })] }] },
    { participantId: 2, stateName: 'B', armies: [{ id: 2, name: 'Slobodna', groups: [group(2, 'unit', null)] }] }
  ];

  const available = filterAvailableForces(forces);
  assert.deepEqual(available.map((force) => force.stateName), ['B']);
  assert.deepEqual(available[0].armies.map((army) => army.name), ['Slobodna']);
});
