import { formatPercent } from '../../utils/statisticsOverviewUi';
import { StatTile } from '../ui';

// Ko vodi: StatTile po pokazatelju + najveci rast (REQ-SW-500, REQ-SW-631).
function StatisticsLeaderCards({ leaders, onOpenState }) {
  return (
    <div className="stats-leaders">
      {leaders.map(({ metric, leader, mover }) => {
        const hint = mover
          ? `${metric.lowerIsBetter ? 'Najveći pad' : 'Najveći rast'}: ${mover.label} ${formatPercent(mover.values[metric.key].changePct)}`
          : `${metric.lowerIsBetter ? 'Bez pada' : 'Bez rasta'} u posljednjem potezu`;
        if (!leader) {
          return <StatTile key={metric.key} label={metric.label} value="—" hint="Nema podataka" />;
        }
        return (
          <button
            key={metric.key}
            type="button"
            className="stats-leader-tile"
            onClick={() => onOpenState(leader.id, metric.key)}
            title={`Otvori grafikon: ${leader.label}`}
          >
            <span className="stats-leader-swatch" style={{ background: leader.color }} aria-hidden="true" />
            <StatTile
              label={metric.label}
              value={metric.format(leader.values[metric.key].current)}
              hint={`${leader.label} · ${hint}`}
              tone={mover && (metric.lowerIsBetter ? mover.values[metric.key].changePct < 0 : mover.values[metric.key].changePct > 0) ? 'green' : 'neutral'}
            />
          </button>
        );
      })}
    </div>
  );
}

export default StatisticsLeaderCards;
