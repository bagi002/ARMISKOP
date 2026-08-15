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

function normalizePeaceAgreementRow(row, partyRows) {
  const parties = partyRows.map((party) => ({
    id: Number(party.id),
    participantId: Number(party.participant_id),
    side: party.side,
    stateName: party.state_name_snapshot,
    role: party.role
  }));

  return {
    id: Number(row.id),
    warId: Number(row.war_id),
    name: row.name,
    description: row.description ?? '',
    scope: row.scope,
    scopeLabel: row.scope === 'comprehensive' ? 'Sveobuhvatni sporazum' : 'Delimicni sporazum',
    signedTurnNumber: Number(row.signed_turn_number),
    signedYear: Number(row.signed_year),
    signedMonth: Number(row.signed_month),
    endedWar: Boolean(Number(row.ended_war ?? 0)),
    signatories: parties.filter((party) => party.role === 'signatory'),
    exitedParticipants: parties.filter((party) => party.role === 'exit'),
    createdAt: row.created_at
  };
}

export { normalizePeaceAgreementRow, normalizeParticipantRow, normalizeWarRow, warCompletionReasonLabels };
