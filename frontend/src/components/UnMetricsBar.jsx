import { formatRoundedCurrency } from '../utils/displayNumber';

function UnMetricsBar({ metrics }) {
  return (
    <div className="un-metric-row">
      <span>
        Clanice: <strong>{metrics.memberCount}</strong>
      </span>
      <span>
        Prag vecine: <strong>{metrics.majorityThreshold}</strong>
      </span>
      <span>
        Trezor: <strong>{formatRoundedCurrency(metrics.treasuryBudget)}</strong>
      </span>
      <span className={metrics.openVoteCount > 0 ? 'is-active' : ''}>
        Otvorena glasanja: <strong>{metrics.openVoteCount}</strong>
      </span>
      <span>
        Rezolucije na snazi: <strong>{metrics.enforcedResolutionCount}</strong>
      </span>
      <span className={metrics.violationCount > 0 ? 'is-alert' : ''}>
        Prekrsaji: <strong>{metrics.violationCount}</strong>
      </span>
    </div>
  );
}

export default UnMetricsBar;
