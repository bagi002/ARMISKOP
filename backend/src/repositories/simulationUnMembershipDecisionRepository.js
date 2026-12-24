import { all, run } from '../config/database.js';
import { logUnMembershipEvent } from './simulationUnSharedRepository.js';

import { ensureUnTerritorialStanding, listStatesBlockedFromUn } from './un/unTerritorialStandingRepository.js';

async function findUnMembershipRequest(simulationId, requestId) {
  const [requestRow] = await all(
    `
      SELECT id, state_id, status
      FROM simulation_un_membership_requests
      WHERE simulation_id = ? AND id = ?;
    `,
    [simulationId, requestId]
  );

  if (!requestRow) {
    throw new Error('UN zahtjev za članstvo nije pronađen.');
  }

  return requestRow;
}

function ensurePendingUnMembershipRequest(requestRow) {
  if (requestRow.status !== 'pending') {
    throw new Error('Glasanje za ovaj UN zahtjev je već završeno.');
  }
}

async function markUnMembershipRequestResolved(simulationId, requestId, status, timelineRow) {
  await run(
    `
      UPDATE simulation_un_membership_requests
      SET status = ?, resolved_year = ?, resolved_month = ?
      WHERE simulation_id = ? AND id = ?;
    `,
    [
      status,
      timelineRow?.current_year === undefined ? null : Number(timelineRow.current_year),
      timelineRow?.current_month === undefined ? null : Number(timelineRow.current_month),
      simulationId,
      requestId
    ]
  );
}

async function admitUnMember(simulationId, stateId, timelineRow) {
  await ensureUnTerritorialStanding(simulationId, stateId);
  await run(
    `
      INSERT OR IGNORE INTO simulation_un_memberships (
        simulation_id,
        state_id,
        joined_year,
        joined_month
      )
      VALUES (?, ?, ?, ?);
    `,
    [
      simulationId,
      stateId,
      timelineRow?.current_year === undefined ? null : Number(timelineRow.current_year),
      timelineRow?.current_month === undefined ? null : Number(timelineRow.current_month)
    ]
  );

  await logUnMembershipEvent(simulationId, stateId, 'joined', timelineRow);
}

async function finalizeUnMembershipRequest(simulationId, requestRow, outcome, timelineRow) {
  if (outcome === 'accepted' && !(await listStatesBlockedFromUn(simulationId)).has(Number(requestRow.state_id))) {
    await markUnMembershipRequestResolved(simulationId, Number(requestRow.id), 'approved', timelineRow);
    await admitUnMember(simulationId, Number(requestRow.state_id), timelineRow);
    return;
  }

  await markUnMembershipRequestResolved(simulationId, Number(requestRow.id), 'rejected', timelineRow);
  await logUnMembershipEvent(simulationId, Number(requestRow.state_id), 'admission_rejected', timelineRow);
}

export {
  admitUnMember,
  ensurePendingUnMembershipRequest,
  finalizeUnMembershipRequest,
  findUnMembershipRequest
};
