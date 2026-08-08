import { all } from '../config/database.js';
import { finalizeUnMembershipRequest } from './simulationUnMembershipDecisionRepository.js';
import { finalizeUnResolution } from './simulationUnResolutionDecisionRepository.js';
import { listActiveUnMembershipRows } from './simulationUnSharedRepository.js';
import {
  membershipVoteTarget,
  readUnVoteTally,
  resolutionVoteTarget,
  resolveAutomaticVoteOutcome
} from './simulationUnVoteTallyRepository.js';

// Promena sastava skupstine menja prag vecine, pa se posle svake promene
// clanstva otvorena glasanja ponovo procenjuju po novom sastavu.
async function refreshPendingUnVotes(simulationId, timelineRow) {
  const activeMemberRows = await listActiveUnMembershipRows(simulationId);

  if (activeMemberRows.length === 0) {
    return;
  }

  const pendingRequestRows = await all(
    `
      SELECT id, state_id, status
      FROM simulation_un_membership_requests
      WHERE simulation_id = ? AND status = 'pending'
      ORDER BY id ASC;
    `,
    [simulationId]
  );

  for (const requestRow of pendingRequestRows) {
    const tally = await readUnVoteTally(membershipVoteTarget, simulationId, Number(requestRow.id));
    const outcome = resolveAutomaticVoteOutcome(tally);

    if (outcome) {
      await finalizeUnMembershipRequest(simulationId, requestRow, outcome, timelineRow);
    }
  }

  const pendingResolutionRows = await all(
    `
      SELECT id
      FROM simulation_un_resolutions
      WHERE simulation_id = ? AND status = 'pending'
      ORDER BY id ASC;
    `,
    [simulationId]
  );

  for (const resolutionRow of pendingResolutionRows) {
    const tally = await readUnVoteTally(resolutionVoteTarget, simulationId, Number(resolutionRow.id));
    const outcome = resolveAutomaticVoteOutcome(tally);

    if (outcome) {
      await finalizeUnResolution(simulationId, Number(resolutionRow.id), outcome, timelineRow);
    }
  }
}

export { refreshPendingUnVotes };
