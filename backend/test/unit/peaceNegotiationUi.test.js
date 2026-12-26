import test from 'node:test';
import assert from 'node:assert/strict';
import {
  bodyToPeaceForm, buildRoundSteps, describeRoundTerms, describeRoundWaiting, sortNegotiations
} from '../../../frontend/src/utils/peaceNegotiationUi.js';

// REQ-SW-609: pregovor o miru u UI-ju.
const BODY = {
  name: 'Primirje', description: '', scope: 'partial', signatoryParticipantIds: [1, 2], exitingParticipantIds: [2],
  ceasefireDurationMonths: null, territorialPrinciple: 'uti_possidetis', occupationDecisions: [{ zone: 1 }], clauses: [{ type: 'reparation' }]
};

test('uslovi runde popunjavaju carobnjak za kontra-ponudu', () => {
  const form = bodyToPeaceForm(BODY);
  assert.deepEqual(form.draft, { name: 'Primirje', description: '', scope: 'partial', ceasefireDurationMonths: 6, territorialPrinciple: 'uti_possidetis' });
  assert.deepEqual([form.signatoryIds, form.exitingIds], [[1, 2], [2]]);
  assert.equal(form.clauses.length, 1);
  assert.equal(form.occupationDecisions.length, 1);
  assert.equal(bodyToPeaceForm(null), null);
});

test('koraci pregovora, opis uslova i ko jos odgovara', () => {
  const negotiation = {
    rounds: [
      { id: 1, roundNumber: 1, senderStateName: 'Alfa', body: BODY, status: 'countered', note: null },
      { id: 2, roundNumber: 2, senderStateName: 'Beta', body: { name: 'Kontra', scope: 'ceasefire', ceasefireDurationMonths: 12, clauses: [] }, status: 'pending' }
    ]
  };
  const steps = buildRoundSteps(negotiation, (id) => ({ 2: 'Beta' }[id]));
  assert.deepEqual(steps.map((step) => step.title), ['Runda 1: Alfa nudi', 'Runda 2: Beta šalje kontra-ponudu']);
  assert.equal(steps[1].isCurrent, true);
  assert.equal(steps[0].statusLabel, 'Kontra-ponuda');
  assert.match(describeRoundTerms(BODY, (id) => ({ 2: 'Beta' }[id])), /iz rata izlazi: Beta/);
  assert.match(describeRoundTerms(negotiation.rounds[1].body), /Prekid vatre · traje 12 mjeseci/);
  const waiting = describeRoundWaiting(
    { requiredPlayerIds: [5, 6], approvedPlayerIds: [5], requiredAiStates: [{ name: 'Gama', approved: false }] },
    [{ id: 6, name: 'Boris' }]
  );
  assert.deepEqual(waiting, { players: ['Boris'], aiStates: ['Gama'] });
  assert.deepEqual(sortNegotiations([{ id: 1, status: 'rejected' }, { id: 2, status: 'open' }, { id: 3, status: 'accepted' }]).map((entry) => entry.id), [2, 3, 1]);
});
