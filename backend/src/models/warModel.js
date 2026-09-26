import { resolveWarDurationMonths } from '../combat/warLifecyclePolicy.js';

const warCompletionReasonLabels = {
  peace: 'Mirovni sporazum',
  side_destroyed: 'Potpuno unistenje strane',
  mutual_destruction: 'Obostrano unistenje'
};

const participantExitReasonLabels = {
  peace_agreement: 'Mirovni sporazum',
  war_completed: 'Zavrsetak rata',
  side_destroyed: 'Potpuno unistenje strane'
};

const peaceScopeLabels = {
  partial: 'Delimicni sporazum',
  comprehensive: 'Sveobuhvatni sporazum',
  ceasefire: 'Privremeni prekid vatre'
};

const peaceClauseLabels = {
  general: 'Opsta odredba',
  territory_transfer: 'Korekcija teritorije',
  territory_restoration: 'Ponistavanje teritorijalnih promena',
  reparation: 'Novcana reparacija',
  confederation_withdrawal: 'Istupanje iz konfederacije'
};

function normalizeParticipantRow(row) {
  return {
    id: Number(row.id),
    warId: Number(row.war_id),
    stateId: row.state_id === null ? null : Number(row.state_id),
    stateName: row.state_name_snapshot,
    participantType: row.participant_type,
    side: row.side,
    status: row.status,
    joinedTurnNumber: Number(row.joined_turn_number),
    joinedYear: Number(row.joined_year),
    joinedMonth: Number(row.joined_month),
    exitedTurnNumber: row.exited_turn_number === null ? null : Number(row.exited_turn_number),
    exitedYear: row.exited_year === null ? null : Number(row.exited_year),
    exitedMonth: row.exited_month === null ? null : Number(row.exited_month),
    exitReason: row.exit_reason ?? null,
    exitReasonLabel: row.exit_reason ? participantExitReasonLabels[row.exit_reason] ?? row.exit_reason : null,
    peaceAgreementId: row.peace_agreement_id === null ? null : Number(row.peace_agreement_id)
  };
}

function normalizeWarRow(row, participantRows, currentTurnNumber) {
  const participants = participantRows.map(normalizeParticipantRow);
  const activeParticipants = participants.filter((participant) => participant.status === 'active');
  const endTurnNumber = row.end_turn_number === null ? null : Number(row.end_turn_number);
  const startTurnNumber = Number(row.start_turn_number);
  const durationEndTurn = endTurnNumber ?? currentTurnNumber;
  const durationTurns = Math.max(0, durationEndTurn - startTurnNumber);
  const visibleParticipants = row.status === 'active' ? activeParticipants : participants;

  return {
    id: Number(row.id),
    simulationId: Number(row.simulation_id),
    name: row.name,
    status: row.status,
    sideAName: row.side_a_name,
    sideBName: row.side_b_name,
    sideA: {
      key: 'A',
      name: row.side_a_name,
      participants: visibleParticipants.filter((participant) => participant.side === 'A')
    },
    sideB: {
      key: 'B',
      name: row.side_b_name,
      participants: visibleParticipants.filter((participant) => participant.side === 'B')
    },
    participants,
    participantCount: visibleParticipants.length,
    activeParticipantCount: activeParticipants.length,
    startTurnNumber,
    startYear: Number(row.start_year),
    startMonth: Number(row.start_month),
    endTurnNumber,
    endYear: row.end_year === null ? null : Number(row.end_year),
    endMonth: row.end_month === null ? null : Number(row.end_month),
    completionReason: row.completion_reason ?? null,
    completionReasonLabel: row.completion_reason
      ? warCompletionReasonLabels[row.completion_reason] ?? row.completion_reason
      : null,
    lastBattleTurnNumber: row.last_battle_turn_number === null ? null : Number(row.last_battle_turn_number),
    durationTurns,
    durationMonths: resolveWarDurationMonths(startTurnNumber, durationEndTurn),
    version: Number(row.version),
    createdAt: row.created_at
  };
}

function normalizeTerritoryMovementRow(row) {
  return {
    id: Number(row.id),
    kind: row.movement_kind,
    sequenceNumber: Number(row.movement_sequence),
    fromStateId: Number(row.from_state_id),
    toStateId: Number(row.to_state_id),
    fromStateName: row.from_state_name_snapshot,
    toStateName: row.to_state_name_snapshot,
    amountKm2: Number(row.amount)
  };
}

function normalizePeaceClauseRow(row, territoryMovementRows = []) {
  const amount = row.amount === null ? null : Number(row.amount);
  const type = row.clause_kind ?? row.clause_type;

  return {
    id: Number(row.id),
    sequenceNumber: Number(row.sequence_number),
    type,
    typeLabel: peaceClauseLabels[type] ?? type,
    title: row.title ?? '',
    description: row.description ?? '',
    fromParticipantId: row.from_participant_id === null ? null : Number(row.from_participant_id),
    toParticipantId: row.to_participant_id === null ? null : Number(row.to_participant_id),
    fromStateName: row.from_state_name_snapshot ?? '',
    toStateName: row.to_state_name_snapshot ?? '',
    amount,
    amountKm2: type === 'territory_transfer' ? amount : null,
    totalAmount: type === 'reparation' ? amount : null,
    installmentCount: row.installment_count === null ? null : Number(row.installment_count),
    installmentAmount:
      row.reparation_installment_amount === null ? null : Number(row.reparation_installment_amount),
    remainingAmount: row.remaining_amount === null ? null : Number(row.remaining_amount),
    paidInstallments: row.paid_installments === null ? null : Number(row.paid_installments),
    status: row.reparation_status ?? null,
    confederationParticipantId:
      row.confederation_participant_id === null ? null : Number(row.confederation_participant_id),
    confederationStateName: row.from_state_name_snapshot ?? '',
    memberStateId: row.member_state_id === null ? null : Number(row.member_state_id),
    memberStateName: row.member_state_name_snapshot ?? '',
    territoryMovements: territoryMovementRows.map(normalizeTerritoryMovementRow)
  };
}

function normalizePeaceAgreementRow(row, partyRows, clauseRows = [], territoryMovementsByClauseId = new Map()) {
  const parties = partyRows.map((party) => ({
    id: Number(party.id),
    participantId: Number(party.participant_id),
    side: party.side,
    stateName: party.state_name_snapshot,
    role: party.role
  }));

  const scope = row.agreement_type ?? row.scope;

  return {
    id: Number(row.id),
    warId: Number(row.war_id),
    name: row.name,
    description: row.description ?? '',
    scope,
    scopeLabel: peaceScopeLabels[scope] ?? scope,
    signedTurnNumber: Number(row.signed_turn_number),
    signedYear: Number(row.signed_year),
    signedMonth: Number(row.signed_month),
    ceasefireDurationMonths:
      row.ceasefire_duration_months === null ? null : Number(row.ceasefire_duration_months),
    ceasefireUntilTurnNumber:
      row.ceasefire_until_turn_number === null ? null : Number(row.ceasefire_until_turn_number),
    ceasefireUntilYear: row.ceasefire_until_year === null ? null : Number(row.ceasefire_until_year),
    ceasefireUntilMonth: row.ceasefire_until_month === null ? null : Number(row.ceasefire_until_month),
    endedWar: Boolean(Number(row.ended_war ?? 0)),
    signatories: parties.filter((party) => party.role === 'signatory'),
    exitedParticipants: parties.filter((party) => party.role === 'exit'),
    clauses: clauseRows.map((clause) => normalizePeaceClauseRow(
      clause,
      territoryMovementsByClauseId.get(Number(clause.id)) ?? []
    )),
    createdAt: row.created_at
  };
}

export { normalizePeaceAgreementRow, normalizeParticipantRow, normalizeWarRow, warCompletionReasonLabels };
