const clauseTypeOptions = [
  { value: 'general', label: 'Opsta odredba' },
  { value: 'territory_transfer', label: 'Korekcija teritorije' },
  { value: 'territory_restoration', label: 'Ponisti teritorijalne promene u ovom ratu' },
  { value: 'reparation', label: 'Novcana reparacija' },
  { value: 'confederation_withdrawal', label: 'Istupanje iz konfederacije' }
];

function createEmptyClauseDraft(type = 'general') {
  if (type === 'territory_transfer') {
    return {
      type,
      fromParticipantId: '',
      toParticipantId: '',
      fromTerritorialStateId: '',
      toTerritorialStateId: '',
      amountKm2: ''
    };
  }
  if (type === 'territory_restoration') return { type };
  if (type === 'reparation') {
    return { type, debtorParticipantId: '', creditorParticipantId: '', totalAmount: '', installmentCount: '' };
  }
  if (type === 'confederation_withdrawal') {
    return { type, confederationParticipantId: '', memberStateId: '' };
  }
  return { type: 'general', title: '', description: '' };
}

function validatePeaceClauseDraft(clause, participants = [], existingClauses = []) {
  if (clause.type === 'general') {
    return clause.title.trim() && clause.description.trim() ? '' : 'Unesi naslov i tekst opste odredbe.';
  }
  if (clause.type === 'territory_transfer') {
    if (!clause.fromParticipantId || !clause.toParticipantId || Number(clause.fromParticipantId) === Number(clause.toParticipantId)) {
      return 'Izaberi dva razlicita ucesnika.';
    }
    const from = participants.find((item) => Number(item.id) === Number(clause.fromParticipantId));
    const to = participants.find((item) => Number(item.id) === Number(clause.toParticipantId));
    if (from?.participantType === 'confederation' && !clause.fromTerritorialStateId) {
      return 'Izaberi clanicu koja daje teritoriju za konfederaciju.';
    }
    if (to?.participantType === 'confederation' && !clause.toTerritorialStateId) {
      return 'Izaberi clanicu koja prima teritoriju za konfederaciju.';
    }
    return Number(clause.amountKm2) > 0 ? '' : 'Unesi pozitivan broj km2.';
  }
  if (clause.type === 'territory_restoration') {
    return existingClauses.some((item) => item.type === clause.type)
      ? 'Sporazum moze imati samo jednu odredbu o ponistavanju teritorijalnih promena.'
      : '';
  }
  if (clause.type === 'reparation') {
    if (!clause.debtorParticipantId || !clause.creditorParticipantId || Number(clause.debtorParticipantId) === Number(clause.creditorParticipantId)) {
      return 'Izaberi razlicitog duznika i poverioca.';
    }
    if (Number(clause.totalAmount) <= 0) return 'Unesi pozitivan iznos reparacije.';
    return Number.isInteger(Number(clause.installmentCount)) && Number(clause.installmentCount) > 0 && Number(clause.installmentCount) <= 120
      ? ''
      : 'Broj rata mora biti izmedju 1 i 120.';
  }
  return clause.confederationParticipantId && clause.memberStateId
    ? ''
    : 'Izaberi konfederaciju i clanicu koja istupa.';
}

function normalizePeaceClausePayload(clause) {
  if (clause.type === 'general') return { type: clause.type, title: clause.title.trim(), description: clause.description.trim() };
  if (clause.type === 'territory_transfer') {
    return {
      type: clause.type,
      fromParticipantId: Number(clause.fromParticipantId),
      toParticipantId: Number(clause.toParticipantId),
      fromTerritorialStateId: clause.fromTerritorialStateId ? Number(clause.fromTerritorialStateId) : null,
      toTerritorialStateId: clause.toTerritorialStateId ? Number(clause.toTerritorialStateId) : null,
      amountKm2: Number(clause.amountKm2)
    };
  }
  if (clause.type === 'territory_restoration') return { type: clause.type };
  if (clause.type === 'reparation') {
    return {
      type: clause.type,
      debtorParticipantId: Number(clause.debtorParticipantId),
      creditorParticipantId: Number(clause.creditorParticipantId),
      totalAmount: Number(clause.totalAmount),
      installmentCount: Number(clause.installmentCount)
    };
  }
  return {
    type: clause.type,
    confederationParticipantId: Number(clause.confederationParticipantId),
    memberStateId: Number(clause.memberStateId)
  };
}

function resolveParticipantName(participants, participantId) {
  return participants.find((participant) => Number(participant.id) === Number(participantId))?.stateName ?? `#${participantId}`;
}

function resolvePeaceAgreementConsequences({ draft, activeParticipants, sides, activeBattles, signatoryIds, exitingIds, clauses }) {
  const isCeasefire = draft.scope === 'ceasefire';
  const effectiveExitingIds = isCeasefire
    ? []
    : draft.scope === 'comprehensive'
      ? activeParticipants.map((participant) => participant.id)
      : exitingIds;
  const exitingSet = new Set(effectiveExitingIds.map(Number));
  const affectedBattles = draft.scope === 'comprehensive' || isCeasefire
    ? activeBattles
    : activeBattles.filter(
        (battle) => exitingSet.has(battle.attackerParticipantId) || exitingSet.has(battle.defenderParticipantId)
      );
  const remainingBySide = Object.fromEntries(
    ['A', 'B'].map((side) => [side, sides[side].participants.filter((participant) =>
      participant.status === 'active' && !exitingSet.has(participant.id)).length])
  );
  const signatorySet = new Set(signatoryIds.map(Number));
  const hasBothSideSignatories = ['A', 'B'].every((side) =>
    activeParticipants.some((participant) => participant.side === side && signatorySet.has(participant.id))
  );
  const clauseParticipantIds = (clause) => {
    if (clause.type === 'territory_transfer') return [clause.fromParticipantId, clause.toParticipantId];
    if (clause.type === 'reparation') return [clause.debtorParticipantId, clause.creditorParticipantId];
    return clause.type === 'confederation_withdrawal' ? [clause.confederationParticipantId] : [];
  };
  const clausesHaveSigningActors = clauses.every((clause) =>
    clauseParticipantIds(clause).every((participantId) => signatorySet.has(Number(participantId)))
  );
  const willEndWar = !isCeasefire &&
    (draft.scope === 'comprehensive' || remainingBySide.A === 0 || remainingBySide.B === 0);
  const hasValidConsequence = isCeasefire
    ? Number(draft.ceasefireDurationMonths) >= 3 && Number(draft.ceasefireDurationMonths) % 3 === 0
    : effectiveExitingIds.length > 0;

  return { isCeasefire, effectiveExitingIds, affectedBattles, remainingBySide, hasBothSideSignatories,
    clausesHaveSigningActors, willEndWar, hasValidConsequence };
}

export {
  clauseTypeOptions,
  createEmptyClauseDraft,
  normalizePeaceClausePayload,
  resolvePeaceAgreementConsequences,
  resolveParticipantName,
  validatePeaceClauseDraft
};
