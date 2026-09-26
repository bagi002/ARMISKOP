import assert from 'node:assert/strict';
import test from 'node:test';
import {
  clauseTypeOptions,
  createEmptyClauseDraft,
  normalizePeaceClausePayload,
  resolvePeaceAgreementConsequences,
  validatePeaceClauseDraft
} from '../../frontend/src/utils/peaceAgreementUi.js';

test('modal mira validira odredbe i potpisnike sa obe strane', () => {
  const participants = [
    { id: 1, side: 'A', status: 'active', stateName: 'Alfa' },
    { id: 2, side: 'B', status: 'active', stateName: 'Beta' }
  ];
  const clause = {
    type: 'reparation',
    debtorParticipantId: '2',
    creditorParticipantId: '1',
    totalAmount: '1200',
    installmentCount: '3'
  };

  assert.equal(validatePeaceClauseDraft(createEmptyClauseDraft('reparation')).length > 0, true);
  assert.deepEqual(normalizePeaceClausePayload(clause), {
    type: 'reparation',
    debtorParticipantId: 2,
    creditorParticipantId: 1,
    totalAmount: 1200,
    installmentCount: 3
  });

  const consequences = resolvePeaceAgreementConsequences({
    draft: { scope: 'ceasefire', ceasefireDurationMonths: 6 },
    activeParticipants: participants,
    sides: { A: { participants: [participants[0]] }, B: { participants: [participants[1]] } },
    activeBattles: [{ id: 9, attackerParticipantId: 1, defenderParticipantId: 2 }],
    signatoryIds: [1, 2],
    exitingIds: [],
    clauses: [normalizePeaceClausePayload(clause)]
  });

  assert.equal(consequences.hasBothSideSignatories, true);
  assert.equal(consequences.clausesHaveSigningActors, true);
  assert.equal(consequences.affectedBattles.length, 1);
  assert.equal(consequences.willEndWar, false);
});

test('modal trazi clanicu konfederacije i podrzava ponistavanje teritorijalnih promena', () => {
  const participants = [
    { id: 1, participantType: 'state', stateId: 11, stateName: 'Alfa' },
    { id: 2, participantType: 'confederation', stateId: 22, stateName: 'Federacija' }
  ];
  const territory = {
    ...createEmptyClauseDraft('territory_transfer'),
    fromParticipantId: '1',
    toParticipantId: '2',
    amountKm2: '40'
  };

  assert.match(validatePeaceClauseDraft(territory, participants), /clanicu/);
  territory.toTerritorialStateId = '23';
  assert.equal(validatePeaceClauseDraft(territory, participants), '');
  assert.deepEqual(normalizePeaceClausePayload(territory), {
    type: 'territory_transfer',
    fromParticipantId: 1,
    toParticipantId: 2,
    fromTerritorialStateId: null,
    toTerritorialStateId: 23,
    amountKm2: 40
  });

  const restoration = createEmptyClauseDraft('territory_restoration');
  assert.equal(clauseTypeOptions.some((option) => option.value === restoration.type), true);
  assert.deepEqual(normalizePeaceClausePayload(restoration), { type: 'territory_restoration' });
  assert.match(validatePeaceClauseDraft(restoration, participants, [restoration]), /samo jednu/);
});
