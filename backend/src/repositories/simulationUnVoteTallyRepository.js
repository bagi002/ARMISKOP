import { all, run } from '../config/database.js';
import { listActiveUnMembershipRows, resolveMajorityThreshold } from './simulationUnSharedRepository.js';

const membershipVoteTarget = {
  tableName: 'simulation_un_membership_request_votes',
  keyColumn: 'request_id'
};

const resolutionVoteTarget = {
  tableName: 'simulation_un_resolution_votes',
  keyColumn: 'resolution_id'
};

async function writeUnVote(voteTarget, simulationId, recordId, voterStateId, vote) {
  if (vote === 'none') {
    await run(
      `
        DELETE FROM ${voteTarget.tableName}
        WHERE simulation_id = ? AND ${voteTarget.keyColumn} = ? AND voter_state_id = ?;
      `,
      [simulationId, recordId, voterStateId]
    );
    return;
  }

  const updateResult = await run(
    `
      UPDATE ${voteTarget.tableName}
      SET vote = ?
      WHERE simulation_id = ? AND ${voteTarget.keyColumn} = ? AND voter_state_id = ?;
    `,
    [vote, simulationId, recordId, voterStateId]
  );

  if (Number(updateResult.changes ?? 0) > 0) {
    return;
  }

  await run(
    `
      INSERT INTO ${voteTarget.tableName} (
        simulation_id,
        ${voteTarget.keyColumn},
        voter_state_id,
        vote
      )
      VALUES (?, ?, ?, ?);
    `,
    [simulationId, recordId, voterStateId, vote]
  );
}

// Glasovi clanica koje su u medjuvremenu prestale da budu clanice UN se ne
// racunaju u rezultat glasanja.
async function readUnVoteTally(voteTarget, simulationId, recordId) {
  const activeMemberRows = await listActiveUnMembershipRows(simulationId);
  const activeMemberIds = new Set(activeMemberRows.map((row) => Number(row.state_id)));
  const voteRows = await all(
    `
      SELECT voter_state_id, vote
      FROM ${voteTarget.tableName}
      WHERE simulation_id = ? AND ${voteTarget.keyColumn} = ?;
    `,
    [simulationId, recordId]
  );
  const countedVoteRows = voteRows.filter((voteRow) => activeMemberIds.has(Number(voteRow.voter_state_id)));
  const yesVotes = countedVoteRows.filter((voteRow) => voteRow.vote === 'yes').length;
  const noVotes = countedVoteRows.filter((voteRow) => voteRow.vote === 'no').length;
  const memberCount = activeMemberIds.size;
  const majorityThreshold = resolveMajorityThreshold(memberCount);

  return {
    memberCount,
    yesVotes,
    noVotes,
    abstainVotes: Math.max(0, memberCount - yesVotes - noVotes),
    majorityThreshold,
    isMajorityReached: yesVotes >= majorityThreshold,
    isMajorityImpossible: memberCount - noVotes < majorityThreshold,
    isEveryMemberDecided: yesVotes + noVotes >= memberCount && memberCount > 0
  };
}

function resolveAutomaticVoteOutcome(tally) {
  if (tally.isMajorityReached) {
    return 'accepted';
  }

  if (tally.isMajorityImpossible || tally.isEveryMemberDecided) {
    return 'declined';
  }

  return null;
}

function resolveForcedVoteOutcome(tally) {
  return tally.isMajorityReached ? 'accepted' : 'declined';
}

export {
  membershipVoteTarget,
  readUnVoteTally,
  resolutionVoteTarget,
  resolveAutomaticVoteOutcome,
  resolveForcedVoteOutcome,
  writeUnVote
};
