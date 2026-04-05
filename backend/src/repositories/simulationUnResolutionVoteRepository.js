import { all, run } from '../config/database.js';
import { findSimulationById } from './simulationRepository.js';
import {
  ensureSimulationExists,
  findSimulationTimeline,
  listActiveUnMembershipRows,
  normalizeVoteValue,
  resolveMajorityThreshold
} from './simulationUnSharedRepository.js';

async function ensureActiveMember(simulationId, stateId, errorMessage) {
  const [membershipRow] = await all(
    `
      SELECT id
      FROM simulation_un_memberships
      WHERE simulation_id = ? AND state_id = ?;
    `,
    [simulationId, stateId]
  );

  if (!membershipRow) {
    throw new Error(errorMessage);
  }
}

async function voteUnResolution(simulationId, resolutionId, payload) {
  await ensureSimulationExists(simulationId);
  const normalizedVote = normalizeVoteValue(payload.vote);
  const [resolutionRow] = await all(
    `
      SELECT id, status
      FROM simulation_un_resolutions
      WHERE simulation_id = ? AND id = ?;
    `,
    [simulationId, resolutionId]
  );

  if (!resolutionRow) {
    throw new Error('UN rezolucija nije pronadjena.');
  }

  if (resolutionRow.status !== 'pending') {
    throw new Error('Glasanje za ovu UN rezoluciju je vec zavrseno.');
  }

  await ensureActiveMember(simulationId, payload.voterStateId, 'Samo aktivne clanice UN mogu glasati o rezolucijama.');

  const [alreadyVotedRow] = await all(
    `
      SELECT id
      FROM simulation_un_resolution_votes
      WHERE simulation_id = ? AND resolution_id = ? AND voter_state_id = ?;
    `,
    [simulationId, resolutionId, payload.voterStateId]
  );

  if (alreadyVotedRow) {
    throw new Error('Izabrana clanica je vec glasala o ovoj rezoluciji.');
  }

  const timelineRow = await findSimulationTimeline(simulationId);
  const memberRows = await listActiveUnMembershipRows(simulationId);
  const majorityThreshold = resolveMajorityThreshold(memberRows.length);
  const rejectionThreshold = memberRows.length - majorityThreshold + 1;

  await run('BEGIN TRANSACTION;');

  try {
    await run(
      `
        INSERT INTO simulation_un_resolution_votes (
          simulation_id,
          resolution_id,
          voter_state_id,
          vote
        )
        VALUES (?, ?, ?, ?);
      `,
      [simulationId, resolutionId, payload.voterStateId, normalizedVote]
    );

    const voteRows = await all(
      `
        SELECT vote
        FROM simulation_un_resolution_votes
        WHERE simulation_id = ? AND resolution_id = ?;
      `,
      [simulationId, resolutionId]
    );
    const yesVotes = voteRows.filter((voteRow) => voteRow.vote === 'yes').length;
    const noVotes = voteRows.filter((voteRow) => voteRow.vote === 'no').length;

    if (yesVotes >= majorityThreshold) {
      await run(
        `
          UPDATE simulation_un_resolutions
          SET status = 'adopted', decided_year = ?, decided_month = ?
          WHERE simulation_id = ? AND id = ?;
        `,
        [Number(timelineRow?.current_year ?? null), Number(timelineRow?.current_month ?? null), simulationId, resolutionId]
      );
    } else if (noVotes >= rejectionThreshold) {
      await run(
        `
          UPDATE simulation_un_resolutions
          SET status = 'rejected', decided_year = ?, decided_month = ?
          WHERE simulation_id = ? AND id = ?;
        `,
        [Number(timelineRow?.current_year ?? null), Number(timelineRow?.current_month ?? null), simulationId, resolutionId]
      );
    }

    await run('COMMIT;');
  } catch (error) {
    await run('ROLLBACK;');
    throw error;
  }

  return findSimulationById(simulationId);
}

export { voteUnResolution };
