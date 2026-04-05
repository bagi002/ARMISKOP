import { all, run } from '../config/database.js';
import { createSimulationArmy } from './simulationArmyRepository.js';
import { findSimulationById } from './simulationRepository.js';
import {
  ensureSimulationExists,
  findSimulationTimeline,
  getStateInSimulation,
  getUnOrganizationInSimulation
} from './simulationUnSharedRepository.js';

async function ensureActiveUnMember(simulationId, stateId) {
  const [membershipRow] = await all(
    `
      SELECT id
      FROM simulation_un_memberships
      WHERE simulation_id = ? AND state_id = ?;
    `,
    [simulationId, stateId]
  );

  if (!membershipRow) {
    throw new Error('Samo aktivna clanica UN moze izvrsiti transfer ka UN budzetu.');
  }
}

async function createUnBudgetTransfer(simulationId, payload) {
  await ensureSimulationExists(simulationId);
  const fromStateRow = await getStateInSimulation(simulationId, payload.fromStateId);

  if (!fromStateRow) {
    throw new Error('Clanica za transfer ka UN nije pronadjena.');
  }

  await ensureActiveUnMember(simulationId, payload.fromStateId);

  const availableBudget = Number(fromStateRow.starting_budget ?? 0);

  if (availableBudget < payload.amount) {
    throw new Error('Clanica nema dovoljno budzeta za transfer ka UN.');
  }

  const timelineRow = await findSimulationTimeline(simulationId);
  const unOrganizationRow = await getUnOrganizationInSimulation(simulationId);

  await run('BEGIN TRANSACTION;');

  try {
    await run(
      `
        UPDATE simulation_states
        SET starting_budget = starting_budget - ?
        WHERE simulation_id = ? AND id = ?;
      `,
      [payload.amount, simulationId, payload.fromStateId]
    );

    await run(
      `
        UPDATE simulation_un_organizations
        SET treasury_budget = treasury_budget + ?
        WHERE simulation_id = ?;
      `,
      [payload.amount, simulationId]
    );

    await run(
      `
        UPDATE simulation_states
        SET starting_budget = (
          SELECT treasury_budget
          FROM simulation_un_organizations
          WHERE simulation_id = ?
        )
        WHERE simulation_id = ? AND id = ?;
      `,
      [simulationId, simulationId, Number(unOrganizationRow.un_state_id)]
    );

    await run(
      `
        INSERT INTO simulation_un_budget_transfers (
          simulation_id,
          from_state_id,
          amount,
          transfer_type,
          transfer_year,
          transfer_month
        )
        VALUES (?, ?, ?, 'manual', ?, ?);
      `,
      [
        simulationId,
        payload.fromStateId,
        payload.amount,
        Number(timelineRow?.current_year ?? null),
        Number(timelineRow?.current_month ?? null)
      ]
    );

    await run('COMMIT;');
  } catch (error) {
    await run('ROLLBACK;');
    throw error;
  }

  return findSimulationById(simulationId);
}

async function createUnArmy(simulationId, payload) {
  await ensureSimulationExists(simulationId);
  const unOrganizationRow = await getUnOrganizationInSimulation(simulationId);

  return createSimulationArmy(simulationId, {
    name: payload.name,
    stateId: Number(unOrganizationRow.un_state_id)
  });
}

export { createUnArmy, createUnBudgetTransfer };
