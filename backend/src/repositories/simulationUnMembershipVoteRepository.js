import { run } from '../config/database.js';
import { findSimulationById } from './simulationRepository.js';
import {
  ensurePendingUnMembershipRequest,
  finalizeUnMembershipRequest,
  findUnMembershipRequest
} from './simulationUnMembershipDecisionRepository.js';
import { refreshPendingUnVotes } from './simulationUnPendingVoteRefreshRepository.js';
import {
  ensureActiveUnMember,
  ensureSimulationExists,
  findSimulationTimeline,
  normalizeVoteValue
} from './simulationUnSharedRepository.js';
import {
  membershipVoteTarget,
  readUnVoteTally,
  resolveAutomaticVoteOutcome,
  resolveForcedVoteOutcome,
  writeUnVote
} from './simulationUnVoteTallyRepository.js';

async function voteUnMembershipRequest(simulationId, requestId, payload) {
  await ensureSimulationExists(simulationId);
  const normalizedVote = normalizeVoteValue(payload.vote);
  const requestRow = await findUnMembershipRequest(simulationId, requestId);
  ensurePendingUnMembershipRequest(requestRow);

  if (Number(requestRow.state_id) === Number(payload.voterStateId)) {
    throw new Error('Kandidat ne moze glasati o sopstvenom prijemu u UN.');
  }

  await ensureActiveUnMember(
    simulationId,
    payload.voterStateId,
    'Samo aktivne clanice UN mogu glasati o prijemu novih clanica.'
  );

  const timelineRow = await findSimulationTimeline(simulationId);

  await run('BEGIN TRANSACTION;');

  try {
    await writeUnVote(membershipVoteTarget, simulationId, requestId, payload.voterStateId, normalizedVote);
    const tally = await readUnVoteTally(membershipVoteTarget, simulationId, requestId);
    const outcome = resolveAutomaticVoteOutcome(tally);

    if (outcome) {
      await finalizeUnMembershipRequest(simulationId, requestRow, outcome, timelineRow);

      if (outcome === 'accepted') {
        await refreshPendingUnVotes(simulationId, timelineRow);
      }
    }

    await run('COMMIT;');
  } catch (error) {
    await run('ROLLBACK;');
    throw error;
  }

  return findSimulationById(simulationId);
}

async function closeUnMembershipRequestVoting(simulationId, requestId) {
  await ensureSimulationExists(simulationId);
  const requestRow = await findUnMembershipRequest(simulationId, requestId);
  ensurePendingUnMembershipRequest(requestRow);

  const timelineRow = await findSimulationTimeline(simulationId);

  await run('BEGIN TRANSACTION;');

  try {
    const tally = await readUnVoteTally(membershipVoteTarget, simulationId, requestId);
    await finalizeUnMembershipRequest(simulationId, requestRow, resolveForcedVoteOutcome(tally), timelineRow);
    await run('COMMIT;');
  } catch (error) {
    await run('ROLLBACK;');
    throw error;
  }

  return findSimulationById(simulationId);
}

export { closeUnMembershipRequestVoting, voteUnMembershipRequest };
