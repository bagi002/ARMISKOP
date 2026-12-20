import { formatChronicleDelta, formatChronicleNumber } from '../../utils/chronicleUi';

// Berzanska traka svetske statistike sa promenom u odnosu na prethodno izdanje.
function ChronicleStatsBar({ stats }) {
  if (!stats?.length) return null;
  return (
    <dl className="paper-ticker" aria-label="Svijet u brojkama">
      {stats.map((stat) => {
        const delta = formatChronicleDelta(stat.delta);
        return (
          <div key={stat.key} className="paper-ticker-item">
            <dt>{stat.label}</dt>
            <dd>
              {formatChronicleNumber(stat.value)}
              {delta ? (
                <span className={`paper-delta ${stat.delta > 0 ? 'up' : 'down'}`}>
                  {stat.delta > 0 ? '▲' : '▼'} {delta}
                </span>
              ) : null}
            </dd>
          </div>
        );
      })}
    </dl>
  );
}

export default ChronicleStatsBar;
