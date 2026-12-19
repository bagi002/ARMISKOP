// Tekst za hover trake glasanja (REQ-SW-551): ko je glasao ZA / PROTIV.
function listVoters(votes, vote) {
  return (votes ?? [])
    .filter((entry) => entry.vote === vote)
    .map((entry) => entry.voterStateName ?? `Država ${entry.voterStateId}`)
    .sort((left, right) => left.localeCompare(right, 'sr'));
}

function formatVoteTooltip(votes, { yesVotes = 0, noVotes = 0 } = {}) {
  const yes = listVoters(votes, 'yes');
  const no = listVoters(votes, 'no');
  const parts = [];
  parts.push(yes.length ? `ZA (${yesVotes || yes.length}): ${yes.join(', ')}` : `ZA (${yesVotes || 0}): —`);
  parts.push(no.length ? `PROTIV (${noVotes || no.length}): ${no.join(', ')}` : `PROTIV (${noVotes || 0}): —`);
  return parts.join('\n');
}

export { formatVoteTooltip, listVoters };
