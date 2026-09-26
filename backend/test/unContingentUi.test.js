import assert from 'node:assert/strict';
import test from 'node:test';
import {
  resolveSideForcesForParticipant,
  resolveUnForcesAvailableForBattleSide
} from '../../frontend/src/utils/battleParticipantUi.js';
import { resolveConflictStep, validateBattleStep } from '../../frontend/src/utils/battleWizardUi.js';

function unitGroup(id) {
  return {
    id,
    armyId: id,
    parentGroupId: null,
    type: 'unit',
    name: `Jedinica ${id}`,
    depth: 0,
    totalQuantity: 5,
    totalPoints: 200,
    groundOccupationQuantity: 5,
    engagedBattleId: null,
    engagedBattleName: null,
    hasEngagedDescendant: false
  };
}

function force(participantId, stateName, groupId, extra = {}) {
  return { participantId, stateId: groupId, stateName, participantType: 'state', armies: [{ id: groupId, name: 'Vojska', groups: [unitGroup(groupId)] }], ...extra };
}

const sides = {
  A: { participants: [{ id: 1, side: 'A', status: 'active', stateName: 'Sever' }] },
  B: { participants: [{ id: 2, side: 'B', status: 'active', stateName: 'Jug' }] }
};
const forces = [force(1, 'Sever', 11), force(2, 'Jug', 22), force(null, 'UN', 33, { isUnContingent: true, participantType: 'un' })];

test('UN snage su ponudjene objema stranama, ali ne kao ucesnik rata', () => {
  const attackerForces = resolveSideForcesForParticipant(sides, forces, 1);
  const defenderForces = resolveSideForcesForParticipant(sides, forces, 2);

  assert.deepEqual(attackerForces.map((entry) => entry.stateName), ['Sever', 'UN']);
  assert.deepEqual(defenderForces.map((entry) => entry.stateName), ['Jug', 'UN']);
  assert.deepEqual(
    resolveSideForcesForParticipant(sides, forces, 1, { includeUnForces: false }).map((entry) => entry.stateName),
    ['Sever']
  );
});

test('pojacanje nudi UN snage samo strani koju UN vec podrzava', () => {
  assert.equal(resolveUnForcesAvailableForBattleSide({ unContingentSide: null }, 'defender'), true);
  assert.equal(resolveUnForcesAvailableForBattleSide({ unContingentSide: 'attacker' }, 'attacker'), true);
  assert.equal(resolveUnForcesAvailableForBattleSide({ unContingentSide: 'attacker' }, 'defender'), false);
});

test('wizard blokira UN jedinice na obe strane iste bitke', () => {
  const draft = { attackerParticipantId: 1, defenderParticipantId: 2, attackerGroupIds: [11, 33], defenderGroupIds: [22] };
  const context = { sides, forces, availabilityByStateId: new Map() };

  assert.equal(validateBattleStep(3, draft, context), '');
  assert.match(validateBattleStep(3, { ...draft, defenderGroupIds: [22, 33] }, context), /samo jednu stranu/);
  assert.equal(resolveConflictStep('un_contingent_both_sides'), 3);
});
