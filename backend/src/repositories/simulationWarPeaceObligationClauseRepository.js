import { all, run } from '../config/database.js';
import { STATE_EXPENSE } from '../../../shared/economy/stateExpensePolicy.js';
import { recordStateExpense } from './simulationStateExpenseRepository.js';
import { resolveDisarmamentRemoval, resolveObligationEnd } from '../../../shared/peace/peaceClauseCatalog.js';
import { createMapDomain } from '../models/simulationMapModel.js';
import { conflictError, validationError } from '../services/warErrors.js';
import { insertPeaceClause, resolveBoundParticipant } from './simulationWarPeaceClauseSharedRepository.js';
import { findSimulationMap } from './simulationMapRepository.js';
import { STATE_INCOME } from '../../../shared/economy/stateIncomePolicy.js';
import { recordStateIncome } from './simulationStateIncomeLedgerRepository.js';
import { sendSimulationExcessToReserve } from './simulationArmyExcessRepository.js';

function bind(context, participantId, label) {
  return resolveBoundParticipant(context.participantRowById, context.signatoryIds, participantId, label);
}

function stateEntry(participant) {
  return { participantId: Number(participant.id), stateId: Number(participant.state_id), stateName: participant.state_name_snapshot };
}

async function insertObligation(context, clauseId, type, values, until) {
  await run(
    `
      INSERT INTO simulation_peace_obligations (
        simulation_id, war_id, agreement_id, clause_id, obligation_type, first_state_id, second_state_id,
        first_state_name_snapshot, second_state_name_snapshot, weapon_category, max_quantity, percent, map_cells,
        starts_turn_number, until_turn_number, until_year, until_month
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);
    `,
    [
      context.simulationId, context.warId, context.agreementId, clauseId, type,
      values.first?.stateId ?? null, values.second?.stateId ?? null,
      values.first?.stateName ?? null, values.second?.stateName ?? null,
      values.category ?? null, values.maxQuantity ?? null, values.percent ?? null,
      values.mapCells ? JSON.stringify(values.mapCells) : null,
      context.simulation.turnNumber, until.turnNumber, until.year, until.month
    ]
  );
}

async function applyLumpSumClause(context, clause, sequenceNumber) {
  const payer = bind(context, clause.payerParticipantId, 'Platilac');
  const payee = bind(context, clause.payeeParticipantId, 'Primalac isplate');
  const [budgetRow] = await all('SELECT starting_budget FROM simulation_states WHERE id = ?;', [payer.state_id]);
  if (Number(budgetRow?.starting_budget ?? 0) < clause.amount) {
    throw conflictError(`${payer.state_name_snapshot} nema dovoljno budžeta za jednokratnu isplatu.`, 'lump_sum_insufficient_budget');
  }
  await run('UPDATE simulation_states SET starting_budget = starting_budget - ? WHERE id = ?;', [clause.amount, payer.state_id]);
  await run('UPDATE simulation_states SET starting_budget = starting_budget + ? WHERE id = ?;', [clause.amount, payee.state_id]);
  await recordStateExpense(payer.state_id, STATE_EXPENSE.PEACE_PAYMENT, clause.amount);
  await recordStateIncome(payee.state_id, STATE_INCOME.PEACE_PAYMENT, clause.amount);
  await insertPeaceClause(context.simulationId, context.agreementId, sequenceNumber, {
    type: clause.type,
    fromParticipantId: Number(payer.id),
    toParticipantId: Number(payee.id),
    fromStateName: payer.state_name_snapshot,
    toStateName: payee.state_name_snapshot,
    amount: clause.amount,
    parameters: { payer: stateEntry(payer), payee: stateEntry(payee), amount: clause.amount }
  });
}

async function applyTributeClause(context, clause, sequenceNumber) {
  const debtor = bind(context, clause.debtorParticipantId, 'Država koja plaća danak');
  const creditor = bind(context, clause.creditorParticipantId, 'Država koja prima danak');
  const until = resolveObligationEnd(context.simulation, clause.durationMonths);
  const parameters = { debtor: stateEntry(debtor), creditor: stateEntry(creditor), percent: clause.percent, durationMonths: clause.durationMonths, until };
  const clauseId = await insertPeaceClause(context.simulationId, context.agreementId, sequenceNumber, {
    type: clause.type,
    fromParticipantId: Number(debtor.id),
    toParticipantId: Number(creditor.id),
    fromStateName: debtor.state_name_snapshot,
    toStateName: creditor.state_name_snapshot,
    parameters
  });
  await insertObligation(context, clauseId, clause.type, { first: parameters.debtor, second: parameters.creditor, percent: clause.percent }, until);
}

async function applyDisarmamentClause(context, clause, sequenceNumber) {
  const target = bind(context, clause.participantId, 'Država koja se razoružava');
  const stacks = await all(
    `SELECT aws.id, aws.quantity FROM simulation_army_weapon_stacks aws
     INNER JOIN simulation_armies sa ON sa.id = aws.army_id
     WHERE aws.simulation_id = ? AND sa.state_id = ? AND sa.is_allied_deployment = 0 AND aws.category = ? ORDER BY aws.id ASC;`,
    [context.simulationId, target.state_id, clause.category]
  );
  const plan = resolveDisarmamentRemoval(stacks, clause.percent);
  for (const stack of plan.stacks) {
    if (stack.remove <= 0) continue;
    if (stack.remove >= stack.quantity) await run('DELETE FROM simulation_army_weapon_stacks WHERE id = ?;', [stack.id]);
    else await run('UPDATE simulation_army_weapon_stacks SET quantity = quantity - ? WHERE id = ?;', [stack.remove, stack.id]);
  }
  if (clause.category === 'small_arms') await sendSimulationExcessToReserve(context.simulationId);
  await insertPeaceClause(context.simulationId, context.agreementId, sequenceNumber, {
    type: clause.type,
    fromParticipantId: Number(target.id),
    fromStateName: target.state_name_snapshot,
    parameters: { state: stateEntry(target), category: clause.category, percent: clause.percent, totalQuantity: plan.total, removedQuantity: plan.removed }
  });
}

async function applyArmsLimitationClause(context, clause, sequenceNumber) {
  const target = bind(context, clause.participantId, 'Država pod ograničenjem');
  const until = resolveObligationEnd(context.simulation, clause.durationMonths);
  const parameters = { state: stateEntry(target), category: clause.category, maxQuantity: clause.maxQuantity, durationMonths: clause.durationMonths, until };
  const clauseId = await insertPeaceClause(context.simulationId, context.agreementId, sequenceNumber, {
    type: clause.type,
    fromParticipantId: Number(target.id),
    fromStateName: target.state_name_snapshot,
    parameters
  });
  await insertObligation(context, clauseId, clause.type, { first: parameters.state, category: clause.category, maxQuantity: clause.maxQuantity }, until);
}

async function applyNonAggressionClause(context, clause, sequenceNumber) {
  const first = bind(context, clause.firstParticipantId, 'Prva strana pakta');
  const second = bind(context, clause.secondParticipantId, 'Druga strana pakta');
  if (Number(first.state_id) === Number(second.state_id)) {
    throw validationError('Pakt o nenapadanju zahtijeva dvije različite države.', 'invalid_pact_actors');
  }
  const until = resolveObligationEnd(context.simulation, clause.durationMonths);
  const parameters = { first: stateEntry(first), second: stateEntry(second), durationMonths: clause.durationMonths, until };
  const clauseId = await insertPeaceClause(context.simulationId, context.agreementId, sequenceNumber, {
    type: clause.type,
    fromParticipantId: Number(first.id),
    toParticipantId: Number(second.id),
    fromStateName: first.state_name_snapshot,
    toStateName: second.state_name_snapshot,
    parameters
  });
  await insertObligation(context, clauseId, clause.type, { first: parameters.first, second: parameters.second }, until);
}

async function applyDemilitarizedZoneClause(context, clause, sequenceNumber) {
  const map = await findSimulationMap(context.simulationId);
  if (!map) throw validationError('Demilitarizovana zona zahtijeva mapu simulacije.', 'demilitarized_zone_without_map');
  const domain = createMapDomain(map);
  if (clause.mapCells.some((cell) => !domain.localByCell.has(cell))) {
    throw validationError('Demilitarizovana zona sadrži ćeliju van kopna mape.', 'demilitarized_zone_invalid_cell');
  }
  const until = resolveObligationEnd(context.simulation, clause.durationMonths);
  const parameters = { cellCount: clause.mapCells.length, areaKm2: clause.mapCells.length * map.cellKm2, durationMonths: clause.durationMonths, until };
  const clauseId = await insertPeaceClause(context.simulationId, context.agreementId, sequenceNumber, {
    type: clause.type,
    mapCells: clause.mapCells,
    parameters
  });
  await insertObligation(context, clauseId, clause.type, { mapCells: clause.mapCells }, until);
}

const OBLIGATION_CLAUSE_HANDLERS = {
  lump_sum_payment: applyLumpSumClause,
  income_tribute: applyTributeClause,
  disarmament: applyDisarmamentClause,
  arms_limitation: applyArmsLimitationClause,
  non_aggression: applyNonAggressionClause,
  demilitarized_zone: applyDemilitarizedZoneClause
};

export { OBLIGATION_CLAUSE_HANDLERS };
