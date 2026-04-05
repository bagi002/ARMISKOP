import { all, run } from '../config/database.js';
import { findSimulationById } from './simulationRepository.js';
import {
  ensureSimulationExists,
  findSimulationTimeline,
  listActiveUnMembershipRows,
  normalizeVoteValue,
  resolveMajorityThreshold
} from './simulationUnSharedRepository.js';

async function voteUnMembershipRequest(simulationId, requestId, payload) {
  await ensureSimulationExists(simulationId);
  const normalizedVote = normalizeVoteValue(payload.vote);
  const [requestRow] = await all(
    `
      SELECT id, state_id, status
      FROM simulation_un_membership_requests
      WHERE simulation_id = ? AND id = ?;
    `,
    [simulationId, requestId]
  );

  if (!requestRow) {
    throw new Error('UN zahtev za clanstvo nije pronadjen.');
  }

  if (requestRow.status !== 'pending') {
    throw new Error('Glasanje za ovaj UN zahtev je vec zavrseno.');
  }

  const [voterMembershipRow] = await all(
    `
      SELECT id
      FROM simulation_un_memberships
      WHERE simulation_id = ? AND state_id = ?;
    `,
    [simulationId, payload.voterStateId]
  );

  if (!voterMembershipRow) {
    throw new Error('Samo aktivne clanice UN mogu glasati o prijemu novih clanica.');
  }

  const [alreadyVotedRow] = await all(
    `
      SELECT id
      FROM simulation_un_membership_request_votes
      WHERE simulation_id = ? AND request_id = ? AND voter_state_id = ?;
    `,
    [simulationId, requestId, payload.voterStateId]
  );

  if (alreadyVotedRow) {
    throw new Error('Izabrana clanica je vec glasala o ovom zahtevu.');
  }

  const timelineRow = await findSimulationTimeline(simulationId);
  const memberRows = await listActiveUnMembershipRows(simulationId);
  const majorityThreshold = resolveMajorityThreshold(memberRows.length);
  const rejectionThreshold = memberRows.length - majorityThreshold + 1;

  await run('BEGIN TRANSACTION;');

  try {
    await run(
      `
        INSERT INTO simulation_un_membership_request_votes (
          simulation_id,
          request_id,
          voter_state_id,
          vote
        )
        VALUES (?, ?, ?, ?);
      `,
      [simulationId, requestId, payload.voterStateId, normalizedVote]
    );

    const voteRows = await all(
      `
        SELECT vote
        FROM simulation_un_membership_request_votes
        WHERE simulation_id = ? AND request_id = ?;
      `,
      [simulationId, requestId]
    );
    const yesVotes = voteRows.filter((voteRow) => voteRow.vote === 'yes').length;
    const noVotes = voteRows.filter((voteRow) => voteRow.vote === 'no').length;

    if (yesVotes >= majorityThreshold) {
      await run(
        `
          UPDATE simulation_un_membership_requests
          SET status = 'approved', resolved_year = ?, resolved_month = ?
          WHERE simulation_id = ? AND id = ?;
        `,
        [Number(timelineRow?.current_year ?? null), Number(timelineRow?.current_month ?? null), simulationId, requestId]
      );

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
          Number(requestRow.state_id),
          Number(timelineRow?.current_year ?? null),
          Number(timelineRow?.current_month ?? null)
        ]
      );
    } else if (noVotes >= rejectionThreshold) {
      await run(
        `
          UPDATE simulation_un_membership_requests
          SET status = 'rejected', resolved_year = ?, resolved_month = ?
          WHERE simulation_id = ? AND id = ?;
        `,
        [Number(timelineRow?.current_year ?? null), Number(timelineRow?.current_month ?? null), simulationId, requestId]
      );
    }

    await run('COMMIT;');
  } catch (error) {
    await run('ROLLBACK;');
    throw error;
  }

  return findSimulationById(simulationId);
}

export { voteUnMembershipRequest };
