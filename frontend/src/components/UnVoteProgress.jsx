function toPercent(value, total) {
  return total > 0 ? Math.max(0, Math.min(100, (value / total) * 100)) : 0;
}

// Slozena traka glasanja (REQ-SW-208): ZA / PROTIV / bez glasa, oznaka praga vecine i poruka koliko jos nedostaje.
function UnVoteProgress({ yesVotes, noVotes, memberCount, majorityThreshold, compact = false }) {
  const yes = Number(yesVotes ?? 0);
  const no = Number(noVotes ?? 0);
  const total = Math.max(Number(memberCount ?? 0), yes + no, Number(majorityThreshold ?? 0), 1);
  const idle = Math.max(0, total - yes - no);
  const missing = Math.max(0, Number(majorityThreshold ?? 0) - yes);
  const statusText = missing === 0 ? 'Vecina postignuta' : `Nedostaje ${missing} glas${missing === 1 ? '' : 'ova'} ZA`;

  return (
    <div className={`un-tally${compact ? ' is-compact' : ''}`}>
      <div className="un-tally-bar" role="img" aria-label={`ZA ${yes}, PROTIV ${no}, bez glasa ${idle}; prag ${majorityThreshold}`}>
        <span className="un-tally-segment is-yes" style={{ width: `${toPercent(yes, total)}%` }} />
        <span className="un-tally-segment is-no" style={{ width: `${toPercent(no, total)}%` }} />
        <span className="un-tally-threshold" style={{ left: `${toPercent(Number(majorityThreshold ?? 0), total)}%` }} />
      </div>
      {compact ? null : (
        <div className="un-tally-legend">
          <span className="is-yes">ZA <strong>{yes}</strong></span>
          <span className="is-no">PROTIV <strong>{no}</strong></span>
          <span className="is-idle">Bez glasa <strong>{idle}</strong></span>
          <span className={`un-tally-status${missing === 0 ? ' is-reached' : ''}`}>{statusText} · prag {majorityThreshold}</span>
        </div>
      )}
    </div>
  );
}

export default UnVoteProgress;
