import { run } from '../config/database.js';
import { conflictError, validationError } from '../services/warErrors.js';

function resolveBoundParticipant(participantRowById, signatoryIds, participantId, label) {
  const participant = participantRowById.get(Number(participantId));

  if (!participant || participant.status !== 'active') {
    throw conflictError(`${label} vise nije aktivan ucesnik rata.`, 'peace_clause_participant_inactive');
  }

  if (!signatoryIds.has(Number(participantId))) {
    throw validationError(`${label} mora biti potpisnik sporazuma.`, 'peace_clause_actor_not_signatory');
  }

  if (participant.state_id === null) {
    throw validationError(`${label} nema drzavni entitet nad kojim se odredba moze izvrsiti.`, 'peace_clause_actor_missing');
  }

  return participant;
}

async function insertPeaceClause(simulationId, agreementId, sequenceNumber, values) {
  const legacyType = values.type === 'territory_restoration' ? 'general' : values.type;
  const result = await run(
    `
      INSERT INTO simulation_war_peace_clauses (
        simulation_id, agreement_id, sequence_number, clause_type, clause_kind, title, description,
        from_participant_id, to_participant_id, from_state_name_snapshot, to_state_name_snapshot,
        amount, installment_count, confederation_participant_id, member_state_id, member_state_name_snapshot,
        map_cells, parameters
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);
    `,
    [
      simulationId, agreementId, sequenceNumber, legacyType, values.type,
      values.title ?? null, values.description ?? null,
      values.fromParticipantId ?? null, values.toParticipantId ?? null,
      values.fromStateName ?? null, values.toStateName ?? null,
      values.amount ?? null, values.installmentCount ?? null,
      values.confederationParticipantId ?? null, values.memberStateId ?? null,
      values.memberStateName ?? null,
      values.mapCells ? JSON.stringify(values.mapCells) : null,
      values.parameters ? JSON.stringify(values.parameters) : null
    ]
  );

  return Number(result.lastID);
}

export { insertPeaceClause, resolveBoundParticipant };
