import { all, run } from '../config/database.js';
import { conflictError, validationError } from '../services/warErrors.js';
import {
  insertPeaceClause,
  resolveBoundParticipant
} from './simulationWarPeaceClauseSharedRepository.js';
import {
  applyTerritoryRestorationClause,
  applyTerritoryTransferClause
} from './simulationWarPeaceTerritoryRepository.js';
import { OBLIGATION_CLAUSE_HANDLERS } from './simulationWarPeaceObligationClauseRepository.js';
import { applyStateRestorationClause } from './simulationWarPeaceStateRestorationRepository.js';
import { assignConfederationTerritory } from './confederation/confederationRepublicRepository.js';
import { repatriateEngineersOnConfederationExit } from '../services/confederation/confederationEngineerRepatriation.js';
import { withTechnologyTransfer } from './science/technologyOwnershipRepository.js';

async function applyReparationClause(context, clause, sequenceNumber) {
  const debtor = resolveBoundParticipant(context.participantRowById, context.signatoryIds, clause.debtorParticipantId, 'Dužnik reparacije');
  const creditor = resolveBoundParticipant(context.participantRowById, context.signatoryIds, clause.creditorParticipantId, 'Povjerilac reparacije');

  if (Number(debtor.id) === Number(creditor.id)) {
    throw validationError('Dužnik i povjerilac reparacije moraju biti različiti.', 'invalid_reparation_actors');
  }

  const clauseId = await insertPeaceClause(context.simulationId, context.agreementId, sequenceNumber, {
    type: clause.type,
    fromParticipantId: Number(debtor.id),
    toParticipantId: Number(creditor.id),
    fromStateName: debtor.state_name_snapshot,
    toStateName: creditor.state_name_snapshot,
    amount: clause.totalAmount,
    installmentCount: clause.installmentCount
  });
  const installmentAmount = clause.totalAmount / clause.installmentCount;

  await run(
    `
      INSERT INTO simulation_war_peace_reparations (
        simulation_id, agreement_id, clause_id, debtor_state_id, creditor_state_id,
        debtor_name_snapshot, creditor_name_snapshot, total_amount, installment_count,
        installment_amount, remaining_amount
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);
    `,
    [context.simulationId, context.agreementId, clauseId, debtor.state_id, creditor.state_id,
      debtor.state_name_snapshot, creditor.state_name_snapshot, clause.totalAmount,
      clause.installmentCount, installmentAmount, clause.totalAmount]
  );
}

async function applyConfederationClause(context, clause, sequenceNumber) {
  const confederation = resolveBoundParticipant(
    context.participantRowById,
    context.signatoryIds,
    clause.confederationParticipantId,
    'Konfederacija'
  );

  if (confederation.participant_type !== 'confederation') {
    throw validationError('Izabrani potpisnik nije konfederacija.', 'peace_clause_not_confederation');
  }

  const [membership] = await all(
    `SELECT member.name FROM simulation_confederation_members membership
     INNER JOIN simulation_states member ON member.id = membership.member_state_id
     WHERE membership.simulation_id = ? AND membership.confederation_state_id = ? AND membership.member_state_id = ?;`,
    [context.simulationId, confederation.state_id, clause.memberStateId]
  );
  const [activeBattle] = await all(
    `SELECT id FROM simulation_battles WHERE simulation_id = ? AND status = 'active'
     AND (attacker_state_id = ? OR defender_state_id = ?) LIMIT 1;`,
    [context.simulationId, clause.memberStateId, clause.memberStateId]
  );

  if (!membership) throw conflictError('Država više nije članica izabrane konfederacije.', 'membership_changed');
  if (activeBattle) throw conflictError('Članica je teritorijalni nosilac aktivne bitke.', 'member_has_active_battle');

  await run('DELETE FROM simulation_confederation_members WHERE simulation_id = ? AND confederation_state_id = ? AND member_state_id = ?;',
    [context.simulationId, confederation.state_id, clause.memberStateId]);
  // REQ-SW-819: clanica oslobodjena mirom vise ne dijeli trziste rada sa konfederacijom.
  const [turn] = await all('SELECT turn_number FROM simulations WHERE id = ?;', [context.simulationId]);
  await repatriateEngineersOnConfederationExit(context.simulationId, {
    leavingStateId: clause.memberStateId, confederationStateId: confederation.state_id, turnNumber: Number(turn?.turn_number) || 0
  });
  await insertPeaceClause(context.simulationId, context.agreementId, sequenceNumber, {
    type: clause.type,
    confederationParticipantId: Number(confederation.id),
    fromStateName: confederation.state_name_snapshot,
    memberStateId: clause.memberStateId,
    memberStateName: membership.name
  });
  // Ako je ostala jedna clanica van rata: zakazi raspad za +5 poteza (REQ-SW-667).
  const { scheduleConfederationCollapseIfSingleton } = await import(
    '../services/confederation/confederationCollapseService.js'
  );
  await scheduleConfederationCollapseIfSingleton(context.simulationId, Number(confederation.state_id));
}

async function applyConfederationTerritoryAssignClause(context, clause, sequenceNumber) {
  const confederation = resolveBoundParticipant(
    context.participantRowById,
    context.signatoryIds,
    clause.confederationParticipantId,
    'Konfederacija'
  );
  if (confederation.participant_type !== 'confederation') {
    throw validationError('Izabrani potpisnik nije konfederacija.', 'peace_clause_not_confederation');
  }
  const receiver = resolveBoundParticipant(
    context.participantRowById,
    context.signatoryIds,
    clause.toParticipantId,
    'Primaoc federalne teritorije'
  );
  const toStateId = clause.toStateId ?? Number(receiver.state_id);
  const result = await assignConfederationTerritory(context.simulationId, {
    confederationStateId: Number(confederation.state_id),
    toStateId,
    cellIds: clause.mapCells,
    recognize: clause.recognize !== false
  });
  await insertPeaceClause(context.simulationId, context.agreementId, sequenceNumber, {
    type: clause.type,
    confederationParticipantId: Number(confederation.id),
    toParticipantId: Number(receiver.id),
    fromStateName: confederation.state_name_snapshot,
    toStateName: receiver.state_name_snapshot,
    mapCells: clause.mapCells,
    parameters: { toStateId, cellCount: result.cellCount, km2: result.km2 }
  });
}

function applyPeaceClauses(context, clauses) {
  // Oslobađanje članice i obnova države prenose tehnologiju (REQ-SW-1681, 1684).
  return withTechnologyTransfer(context.simulationId, () => applyClauses(context, clauses));
}

async function applyClauses(context, clauses) {
  for (const [index, clause] of clauses.entries()) {
    const sequenceNumber = index + 1;
    if (OBLIGATION_CLAUSE_HANDLERS[clause.type]) {
      await OBLIGATION_CLAUSE_HANDLERS[clause.type](context, clause, sequenceNumber);
    } else if (clause.type === 'territory_transfer') {
      await applyTerritoryTransferClause(context, clause, sequenceNumber);
    } else if (clause.type === 'territory_restoration') {
      await applyTerritoryRestorationClause(context, sequenceNumber);
    } else if (clause.type === 'state_restoration') {
      await applyStateRestorationClause(context, clause, sequenceNumber);
    } else if (clause.type === 'confederation_territory_assign') {
      await applyConfederationTerritoryAssignClause(context, clause, sequenceNumber);
    } else if (clause.type === 'reparation') {
      await applyReparationClause(context, clause, sequenceNumber);
    } else {
      await applyConfederationClause(context, clause, sequenceNumber);
    }
  }
}

export { applyPeaceClauses };
