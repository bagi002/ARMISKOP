const MARKET_CATEGORY_VALUES = ['small_arms', 'armored_vehicles', 'artillery', 'tanks', 'pvo', 'helicopters', 'aircraft'];

function resolveMajorityThreshold(memberCount) {
  const normalizedMemberCount = Number(memberCount);
  const safeMemberCount = Number.isInteger(normalizedMemberCount) && normalizedMemberCount > 0 ? normalizedMemberCount : 1;
  return Math.floor(safeMemberCount / 2) + 1;
}

function normalizeVoteValue(vote) {
  if (vote !== 'yes' && vote !== 'no' && vote !== 'none') {
    throw new Error('Glas mora biti "yes", "no" ili "none".');
  }

  return vote;
}

export { MARKET_CATEGORY_VALUES, normalizeVoteValue, resolveMajorityThreshold };
