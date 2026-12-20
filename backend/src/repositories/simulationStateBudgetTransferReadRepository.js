import { all } from '../config/database.js';

async function listSimulationStateBudgetTransferRows(simulationId, stateId = null) {
  return all(
    `
      SELECT
        sbt.id,
        sbt.simulation_id,
        sbt.from_state_id,
        from_state.name AS from_state_name,
        sbt.to_state_id,
        to_state.name AS to_state_name,
        sbt.transfer_mode,
        sbt.principal_amount,
        sbt.interest_percent,
        sbt.installment_count,
        sbt.installment_amount,
        sbt.remaining_amount,
        sbt.paid_installments,
        sbt.status,
        sbt.created_at
      FROM simulation_state_budget_transfers sbt
      INNER JOIN simulation_states AS from_state
        ON from_state.id = sbt.from_state_id
      INNER JOIN simulation_states AS to_state
        ON to_state.id = sbt.to_state_id
      WHERE sbt.simulation_id = ?
        ${stateId === null ? '' : 'AND (sbt.from_state_id = ? OR sbt.to_state_id = ?)'}
      ORDER BY datetime(sbt.created_at) DESC, sbt.id DESC;
    `,
    stateId === null ? [simulationId] : [simulationId, stateId, stateId]
  );
}

export { listSimulationStateBudgetTransferRows };
