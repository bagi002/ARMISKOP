import assert from 'node:assert/strict';
import test from 'node:test';
import {
  requiresTerritorialActor,
  resolveConflictStep,
  resolveLeadingCandidates,
  resolveTerritorialOptions,
  resolveTerritorialStateId,
  validateBattleStep
} from '../../frontend/src/utils/battleWizardUi.js';

function buildFederationSides() {
  return {
    A: {
      participants: [
        { id: 1, side: 'A', status: 'active', participantType: 'confederation', stateId: 46, stateName: 'SFRJ' }
      ]
    },
    B: {
      participants: [
        { id: 2, side: 'B', status: 'active', participantType: 'state', stateId: 53, stateName: 'Slovenija' }
      ]
    }
  };
}

const federationMembers = {
  46: [
    { stateId: 49, name: 'Srbija', territories: 88346 },
    { stateId: 53, name: 'Slovenija', territories: 20261 }
  ]
};

test('konfederacija je ponudjena kao vodeci akter bitke', () => {
  const candidates = resolveLeadingCandidates(buildFederationSides());

  assert.deepEqual(candidates.A.map((entry) => entry.stateName), ['SFRJ']);
  assert.deepEqual(candidates.B.map((entry) => entry.stateName), ['Slovenija']);
});

test('clanica koja ratuje protiv konfederacije je oznacena kao nedostupna', () => {
  const options = resolveTerritorialOptions(buildFederationSides(), federationMembers, 1);

  assert.deepEqual(
    options.map((option) => [option.name, option.isEnemy]),
    [
      ['Srbija', false],
      ['Slovenija', true]
    ]
  );
  assert.equal(requiresTerritorialActor(buildFederationSides(), 1), true);
  assert.equal(requiresTerritorialActor(buildFederationSides(), 2), false);
});

test('wizard trazi teritorijalnog nosioca i odbija neprijateljsku clanicu', () => {
  const sides = buildFederationSides();
  const baseDraft = { name: 'Rat u Sloveniji', attackerParticipantId: 1, defenderParticipantId: 2 };

  assert.match(validateBattleStep(1, { ...baseDraft, attackerTerritorialStateId: '' }, { sides }), /izaberi clanicu/);
  assert.match(
    validateBattleStep(1, { ...baseDraft, attackerTerritorialStateId: 53 }, { sides }),
    /ne moze nositi njenu teritoriju/
  );
  assert.equal(validateBattleStep(1, { ...baseDraft, attackerTerritorialStateId: 49 }, { sides }), '');
});

test('obicna drzava je sama svoj teritorijalni nosilac', () => {
  const sides = buildFederationSides();
  const draft = { attackerParticipantId: 1, defenderParticipantId: 2, attackerTerritorialStateId: 49 };

  assert.equal(resolveTerritorialStateId(sides, draft, 'attacker'), 49);
  assert.equal(resolveTerritorialStateId(sides, draft, 'defender'), 53);
});

test('teritorijalni konflikt sa servera vraca korisnika na prvi korak', () => {
  assert.equal(resolveConflictStep('territorial_actor_required'), 1);
  assert.equal(resolveConflictStep('territorial_actor_is_enemy'), 1);
  assert.equal(resolveConflictStep('territorial_actor_not_member'), 1);
});
