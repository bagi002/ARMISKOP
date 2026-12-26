import assert from 'node:assert/strict';
import test from 'node:test';
import {
  clauseTypeOptions,
  createEmptyClauseDraft,
  normalizePeaceClausePayload,
  resolvePeaceAgreementConsequences,
  validatePeaceClauseDraft
} from '../../../frontend/src/utils/peaceAgreementUi.js';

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

test('modal traži članicu konfederacije i podržava ponistavanje teritorijalnih promjena', () => {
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

  assert.match(validatePeaceClauseDraft(territory, participants), /članicu/);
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

test('svaka vrsta odredbe ima parametre, a opsta odredba više ne postoji', () => {
  assert.equal(clauseTypeOptions.some((option) => option.value === 'general'), false);
  assert.equal(clauseTypeOptions.every((option) => option.effect && option.group), true);
  clauseTypeOptions
    .filter((option) => option.value !== 'territory_restoration')
    .forEach((option) => assert.notEqual(validatePeaceClauseDraft(createEmptyClauseDraft(option.value)), '', option.value));

  const pact = { ...createEmptyClauseDraft('non_aggression'), firstParticipantId: '1', secondParticipantId: '2', durationMonths: '5' };
  assert.match(validatePeaceClauseDraft(pact), /koracima od 3/);
  pact.durationMonths = '12';
  assert.equal(validatePeaceClauseDraft(pact), '');
  assert.deepEqual(normalizePeaceClausePayload(pact), { type: 'non_aggression', firstParticipantId: 1, secondParticipantId: 2, durationMonths: 12 });

  const limitation = { ...createEmptyClauseDraft('arms_limitation'), participantId: '2', maxQuantity: '0' };
  assert.equal(validatePeaceClauseDraft(limitation), '');
  assert.deepEqual(normalizePeaceClausePayload(limitation), { type: 'arms_limitation', participantId: 2, category: 'tanks', maxQuantity: 0, durationMonths: 24 });

  const zone = { ...createEmptyClauseDraft('demilitarized_zone'), mapLocals: [4, 5] };
  assert.deepEqual(normalizePeaceClausePayload(zone, { toCells: (locals) => locals.map((local) => local * 10) }),
    { type: 'demilitarized_zone', mapCells: [40, 50], durationMonths: 24 });

  const consequences = resolvePeaceAgreementConsequences({
    draft: { scope: 'comprehensive' },
    activeParticipants: [{ id: 1, side: 'A' }, { id: 2, side: 'B' }],
    sides: { A: { participants: [] }, B: { participants: [] } },
    activeBattles: [],
    signatoryIds: [1],
    exitingIds: [],
    clauses: [normalizePeaceClausePayload(limitation)]
  });
  assert.equal(consequences.clausesHaveSigningActors, false);
});
