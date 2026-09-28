import { formatEur, formatPercent, formatPopulation, formatXp } from '../utils/cityEconomyUi';

function CityFactoriesSummary({ summary }) {
  const averageLevel = summary.averageLevel.toLocaleString('sr-RS', { maximumFractionDigits: 1 });

  return (
    <dl className="city-factory-summary">
      <div>
        <dt>Prosecan nivo</dt>
        <dd>{summary.count > 0 ? averageLevel : '-'}</dd>
      </div>
      <div>
        <dt>Zaposleni</dt>
        <dd>
          {formatPopulation(summary.employed)} / {formatPopulation(summary.jobCapacity)}{' '}
          <span className="muted-text">({formatPercent(summary.staffingPercent, 0)})</span>
        </dd>
      </div>
      <div>
        <dt>Profit / potez</dt>
        <dd className="positive">{formatEur(summary.income)}</dd>
      </div>
      <div>
        <dt>Gubitak XP / potez</dt>
        <dd>{summary.xpDecay > 0 ? `-${formatXp(summary.xpDecay)}` : formatXp(0)}</dd>
      </div>
      {summary.atRisk > 0 ? (
        <div className="warn">
          <dt>Blizu pada nivoa</dt>
          <dd>{summary.atRisk}</dd>
        </div>
      ) : null}
    </dl>
  );
}

export default CityFactoriesSummary;
