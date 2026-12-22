import { all, run } from '../config/database.js';
import { findSimulationById } from './simulationRepository.js';
import { refreshPendingUnVotes } from './simulationUnPendingVoteRefreshRepository.js';
import {
  ensureActiveUnMember,
  ensureSimulationExists,
  findSimulationTimeline,
  getStateInSimulation,
  logUnMembershipEvent
} from './simulationUnSharedRepository.js';

import { finalizeUnMembershipRequest } from './simulationUnMembershipDecisionRepository.js';
import { listStatesBlockedFromUn } from './un/unTerritorialStandingRepository.js';

const MEMBERSHIP_EXIT_MODES = ['withdrawal', 'expulsion'];

function normalizeMembershipExitMode(mode) {
  const normalizedMode = String(mode ?? 'withdrawal').trim();

  if (!MEMBERSHIP_EXIT_MODES.includes(normalizedMode)) {
    throw new Error('Nacin prestanka clanstva mora biti "withdrawal" ili "expulsion".');
  }

  return normalizedMode;
}

async function ensureExpulsionResolutionExists(simulationId, stateId) {
  const [resolutionRow] = await all(
    `
      SELECT id
      FROM simulation_un_resolutions
      WHERE simulation_id = ?
        AND status = 'adopted'
        AND resolution_type = 'policy'
        AND is_revoked = 0
        AND EXISTS (
          SELECT 1
          FROM simulation_un_resolution_rules rule
          WHERE rule.simulation_id = simulation_un_resolutions.simulation_id
            AND rule.resolution_id = simulation_un_resolutions.id
            AND rule.target_scope = 'state'
            AND rule.target_state_id = ?
        )
      LIMIT 1;
    `,
    [simulationId, stateId]
  );

  if (!resolutionRow) {
    throw new Error('Isključenje članice je moguće samo uz usvojenu i važeću rezoluciju sa pravilom ciljanim na tu članicu.');
  }
}

async function clearPendingUnVotesOfState(simulationId, stateId) {
  await run(
    `
      DELETE FROM simulation_un_membership_request_votes
      WHERE simulation_id = ?
        AND voter_state_id = ?
        AND request_id IN (
          SELECT id
          FROM simulation_un_membership_requests
          WHERE simulation_id = ? AND status = 'pending'
        );
    `,
    [simulationId, stateId, simulationId]
  );

  await run(
    `
      DELETE FROM simulation_un_resolution_votes
      WHERE simulation_id = ?
        AND voter_state_id = ?
        AND resolution_id IN (
          SELECT id
          FROM simulation_un_resolutions
          WHERE simulation_id = ? AND status = 'pending'
        );
    `,
    [simulationId, stateId, simulationId]
  );
}

// Pozivalac upravlja transakcijom i provjerava ovlašćenja.
async function removeUnMembership(simulationId, stateId, exitMode, timelineRow) {
  const result = await run(
    'DELETE FROM simulation_un_memberships WHERE simulation_id = ? AND state_id = ?;',
    [simulationId, stateId]
  );
  if (!result.changes) return;
  await clearPendingUnVotesOfState(simulationId, stateId);
  await logUnMembershipEvent(simulationId, stateId, exitMode, timelineRow);
  await refreshPendingUnVotes(simulationId, timelineRow);
}

async function reconcileUnTerritorialStanding(simulationId, timelineRow) {
  const blocked = await listStatesBlockedFromUn(simulationId);
  const requests = await all(
    "SELECT id, state_id FROM simulation_un_membership_requests WHERE simulation_id = ? AND status = 'pending';",
    [simulationId]
  );
  for (const request of requests) {
    if (blocked.has(Number(request.state_id))) await finalizeUnMembershipRequest(simulationId, request, 'rejected', timelineRow);
  }
  const members = await all('SELECT state_id FROM simulation_un_memberships WHERE simulation_id = ?;', [simulationId]);
  for (const member of members) {
    if (blocked.has(Number(member.state_id))) await removeUnMembership(simulationId, Number(member.state_id), 'expulsion', timelineRow);
  }
}

async function endUnMembership(simulationId, stateId, payload) {
  await ensureSimulationExists(simulationId);
  const exitMode = normalizeMembershipExitMode(payload?.mode);
  const memberStateRow = await getStateInSimulation(simulationId, stateId);

  if (!memberStateRow) {
    throw new Error('Clanica UN nije pronadjena u ovoj simulaciji.');
  }

  await ensureActiveUnMember(simulationId, stateId, 'Izabrana drzava nije aktivna clanica UN.');

  const timelineRow = await findSimulationTimeline(simulationId);

  await run('BEGIN TRANSACTION;');

  try {
    if (exitMode === 'expulsion') {
      await ensureExpulsionResolutionExists(simulationId, stateId);
    }

    await removeUnMembership(simulationId, stateId, exitMode, timelineRow);
    await run('COMMIT;');
  } catch (error) {
    await run('ROLLBACK;');
    throw error;
  }

  return findSimulationById(simulationId);
}

export {
  MEMBERSHIP_EXIT_MODES,
  endUnMembership,
  ensureExpulsionResolutionExists,
  reconcileUnTerritorialStanding,
  removeUnMembership
};
