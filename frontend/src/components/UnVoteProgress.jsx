function resolveProgressPercent(yesVotes, majorityThreshold) {
  if (majorityThreshold <= 0) {
    return 0;
  }

  return Math.max(0, Math.min(100, Math.round((Number(yesVotes ?? 0) / majorityThreshold) * 100)));
}

function UnVoteProgress({ yesVotes, noVotes, memberCount, majorityThreshold }) {
  const countedYesVotes = Number(yesVotes ?? 0);
  const countedNoVotes = Number(noVotes ?? 0);
  const withoutVoteCount = Math.max(0, Number(memberCount ?? 0) - countedYesVotes - countedNoVotes);

  return (
    <div className="un-tally">
      <div className="un-tally-counts">
        <span className="un-tally-yes">ZA {countedYesVotes}</span>
        <span className="un-tally-no">PROTIV {countedNoVotes}</span>
        <span className="un-tally-idle">BEZ GLASA {withoutVoteCount}</span>
        <span className="un-tally-target">Potrebno ZA: {majorityThreshold}</span>
      </div>
      <div className="un-progress-track">
        <span
          className="un-progress-fill"
          style={{ width: `${resolveProgressPercent(countedYesVotes, majorityThreshold)}%` }}
        />
      </div>
    </div>
  );
}

export default UnVoteProgress;
