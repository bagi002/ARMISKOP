import { formatPercent } from '../../utils/statisticsOverviewUi';

// Kartice pregleda: ko vodi po svakom pokazatelju i ko je najvise porastao od prethodnog poteza (REQ-SW-500).
function StatisticsLeaderCards({ leaders, onOpenState }) {
  return (
    <div className="stats-leaders">
      {leaders.map(({ metric, leader, mover }) => (
        <article key={metric.key} className="stats-leader-card">
          <span className="stats-control-label">{metric.label}</span>
          {leader ? (
            <button type="button" className="stats-leader-name" onClick={() => onOpenState(leader.id, metric.key)}>
              <i style={{ background: leader.color }} />
              {leader.label}
            </button>
          ) : <span className="muted-text">Nema podataka</span>}
          {leader ? <strong className="stats-leader-value">{metric.format(leader.values[metric.key].current)}</strong> : null}
          {mover ? (
            <span className="stats-leader-mover">
              {metric.lowerIsBetter ? 'Najveci pad' : 'Najveci rast'}: {mover.label} <b className="positive">{formatPercent(mover.values[metric.key].changePct)}</b>
            </span>
          ) : <span className="stats-leader-mover muted-text">{metric.lowerIsBetter ? 'Bez pada' : 'Bez rasta'} u poslednjem potezu</span>}
        </article>
      ))}
    </div>
  );
}

export default StatisticsLeaderCards;
