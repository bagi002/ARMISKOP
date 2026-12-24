import { ensureUnAllowedByConfederation } from './confederation/confederationRulesGuard.js';
import { all, run } from '../config/database.js';
import { findSimulationById } from './simulationRepository.js';
import { admitUnMember } from './simulationUnMembershipDecisionRepository.js';
import { refreshPendingUnVotes } from './simulationUnPendingVoteRefreshRepository.js';
import {
  ensureSimulationExists,
  findActiveUnMembership,
  findSimulationTimeline,
  getStateInSimulation,
  listActiveUnMembershipRows
} from './simulationUnSharedRepository.js';

import { ensureUnTerritorialStanding } from './un/unTerritorialStandingRepository.js';

const AUTOMATIC_ADMISSION_MEMBER_LIMIT = 2;

async function createUnMembershipRequest(simulationId, payload) {
  await ensureSimulationExists(simulationId);
  const candidateStateRow = await getStateInSimulation(simulationId, payload.stateId);

  if (!candidateStateRow) {
    throw new Error('Kandidat za UN nije pronađen u ovoj simulaciji.');
  }

  if (await findActiveUnMembership(simulationId, payload.stateId)) {
    throw new Error('Izabrani kandidat je već članica UN.');
  }
  // Pravila konfederacije: republika bez prava na UN ne moze traziti clanstvo (REQ-SW-611).
  await ensureUnAllowedByConfederation(simulationId, Number(payload.stateId));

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
    throw new Error('Za ovog kandidata već postoji aktivan zahtjev za ulazak u UN.');
  }

  const timelineRow = await findSimulationTimeline(simulationId);
  const memberRows = await listActiveUnMembershipRows(simulationId);
  const shouldAutoApprove = memberRows.length <= AUTOMATIC_ADMISSION_MEMBER_LIMIT;
  const requestedYear = timelineRow?.current_year === undefined ? null : Number(timelineRow.current_year);
  const requestedMonth = timelineRow?.current_month === undefined ? null : Number(timelineRow.current_month);

  await run('BEGIN TRANSACTION;');

  try {
    await ensureUnTerritorialStanding(simulationId, payload.stateId);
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
        requestedYear,
        requestedMonth,
        shouldAutoApprove ? requestedYear : null,
        shouldAutoApprove ? requestedMonth : null
      ]
    );

    if (shouldAutoApprove) {
      await admitUnMember(simulationId, payload.stateId, timelineRow);
      await refreshPendingUnVotes(simulationId, timelineRow);
    }

    await run('COMMIT;');
  } catch (error) {
    await run('ROLLBACK;');
    throw error;
  }

  return findSimulationById(simulationId);
}

export { AUTOMATIC_ADMISSION_MEMBER_LIMIT, createUnMembershipRequest };
