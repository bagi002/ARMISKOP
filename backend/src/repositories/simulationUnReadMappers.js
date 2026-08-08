function mapVotesByKey(voteRows, keyField) {
  const votesByKey = new Map();

  for (const voteRow of voteRows) {
    const keyValue = Number(voteRow[keyField]);

    if (!votesByKey.has(keyValue)) {
      votesByKey.set(keyValue, []);
    }

    votesByKey.get(keyValue).push({
      voterStateId: Number(voteRow.voter_state_id),
      voterStateName: voteRow.voter_state_name,
      voterIsConfederation: Number(voteRow.voter_state_is_confederation ?? 0) === 1,
      vote: voteRow.vote
    });
  }

  return votesByKey;
}

function countYesVotes(votes = []) {
  return votes.reduce((total, vote) => total + (vote.vote === 'yes' ? 1 : 0), 0);
}

function countNoVotes(votes = []) {
  return votes.reduce((total, vote) => total + (vote.vote === 'no' ? 1 : 0), 0);
}

export { countNoVotes, countYesVotes, mapVotesByKey };
