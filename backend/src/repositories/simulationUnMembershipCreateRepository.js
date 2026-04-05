import { all, run } from '../config/database.js';
import { findSimulationById } from './simulationRepository.js';
import {
  ensureSimulationExists,
  findSimulationTimeline,
  getStateInSimulation,
  listActiveUnMembershipRows
} from './simulationUnSharedRepository.js';

async function createUnMembershipRequest(simulationId, payload) {
  await ensureSimulationExists(simulationId);
  const candidateStateRow = await getStateInSimulation(simulationId, payload.stateId);

  if (!candidateStateRow) {
    throw new Error('Kandidat za UN nije pronadjen u ovoj simulaciji.');
  }

  const [membershipRow] = await all(
    `
      SELECT id
      FROM simulation_un_memberships
      WHERE simulation_id = ? AND state_id = ?;
    `,
    [simulationId, payload.stateId]
  );

  if (membershipRow) {
    throw new Error('Izabrani kandidat je vec clanica UN.');
  }

  const [pendingRequestRow] = await all(
    `
      SELECT id
      FROM simulation_un_membership_requests
      WHERE simulation_id = ? AND state_id = ? AND status = 'pending'
      LIMIT 1;
    `,
    [simulationId, payload.stateId]
  );

  if (pendingRequestRow) {
    throw new Error('Za ovog kandidata vec postoji aktivan zahtev za ulazak u UN.');
  }

  const timelineRow = await findSimulationTimeline(simulationId);
  const memberRows = await listActiveUnMembershipRows(simulationId);
  const shouldAutoApprove = memberRows.length <= 2;

  await run('BEGIN TRANSACTION;');

  try {
    await run(
      `
        INSERT INTO simulation_un_membership_requests (
          simulation_id,
          state_id,
          status,
          requested_year,
          requested_month,
          resolved_year,
          resolved_month
        )
        VALUES (?, ?, ?, ?, ?, ?, ?);
      `,
      [
        simulationId,
        payload.stateId,
        shouldAutoApprove ? 'approved' : 'pending',
        Number(timelineRow?.current_year ?? null),
        Number(timelineRow?.current_month ?? null),
        shouldAutoApprove ? Number(timelineRow?.current_year ?? null) : null,
        shouldAutoApprove ? Number(timelineRow?.current_month ?? null) : null
      ]
    );

    if (shouldAutoApprove) {
      await run(
        `
          INSERT INTO simulation_un_memberships (
            simulation_id,
            state_id,
            joined_year,
            joined_month
          )
          VALUES (?, ?, ?, ?);
        `,
        [
          simulationId,
          payload.stateId,
          Number(timelineRow?.current_year ?? null),
          Number(timelineRow?.current_month ?? null)
        ]
      );
    }

    await run('COMMIT;');
  } catch (error) {
    await run('ROLLBACK;');
    throw error;
  }

  return findSimulationById(simulationId);
}

export { createUnMembershipRequest };
