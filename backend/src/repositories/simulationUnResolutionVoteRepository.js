import { run } from '../config/database.js';
import { findSimulationById } from './simulationRepository.js';
import {
  ensurePendingUnResolution,
  finalizeUnResolution,
  findUnResolution
} from './simulationUnResolutionDecisionRepository.js';
import {
  ensureActiveUnMember,
  ensureSimulationExists,
  findSimulationTimeline,
  normalizeVoteValue
} from './simulationUnSharedRepository.js';
import {
  readUnVoteTally,
  resolutionVoteTarget,
  resolveAutomaticVoteOutcome,
  resolveForcedVoteOutcome,
  writeUnVote
} from './simulationUnVoteTallyRepository.js';

async function voteUnResolution(simulationId, resolutionId, payload) {
  await ensureSimulationExists(simulationId);
  const normalizedVote = normalizeVoteValue(payload.vote);
  const resolutionRow = await findUnResolution(simulationId, resolutionId);
  ensurePendingUnResolution(resolutionRow);
  await ensureActiveUnMember(
    simulationId,
    payload.voterStateId,
    'Samo aktivne clanice UN mogu glasati o rezolucijama.'
  );

  const timelineRow = await findSimulationTimeline(simulationId);

  await run('BEGIN TRANSACTION;');

  try {
    await writeUnVote(resolutionVoteTarget, simulationId, resolutionId, payload.voterStateId, normalizedVote);
    const tally = await readUnVoteTally(resolutionVoteTarget, simulationId, resolutionId);
    const outcome = resolveAutomaticVoteOutcome(tally);

    if (outcome) {
      await finalizeUnResolution(simulationId, resolutionId, outcome, timelineRow);
    }

    await run('COMMIT;');
  } catch (error) {
    await run('ROLLBACK;');
    throw error;
  }

  return findSimulationById(simulationId);
}

async function closeUnResolutionVoting(simulationId, resolutionId) {
  await ensureSimulationExists(simulationId);
  const resolutionRow = await findUnResolution(simulationId, resolutionId);
  ensurePendingUnResolution(resolutionRow);

  const timelineRow = await findSimulationTimeline(simulationId);

  await run('BEGIN TRANSACTION;');

  try {
    const tally = await readUnVoteTally(resolutionVoteTarget, simulationId, resolutionId);
    await finalizeUnResolution(simulationId, resolutionId, resolveForcedVoteOutcome(tally), timelineRow);
    await run('COMMIT;');
  } catch (error) {
    await run('ROLLBACK;');
    throw error;
  }

  return findSimulationById(simulationId);
}

export { closeUnResolutionVoting, voteUnResolution };
