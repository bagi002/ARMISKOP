import { buildSparkline } from '../../utils/stateTrendsUi';

const METRIC_RISK_NOTE = Object.freeze({
  employment: 'Visoka nezaposlenost',
  knowledgeIndex: 'Ispod praga odliva (50%)',
  gdpPerCapita: 'Ispod praga odliva (75%)'
});

function resolveMetricRisk(key, { unemploymentPercent, knowledgeRisk, gdpRisk }) {
  if (key === 'employment' && Number(unemploymentPercent) > 25) return METRIC_RISK_NOTE.employment;
  if (key === 'knowledgeIndex' && knowledgeRisk) return METRIC_RISK_NOTE.knowledgeIndex;
  if (key === 'gdpPerCapita' && gdpRisk) return METRIC_RISK_NOTE.gdpPerCapita;
  return '';
}

function MetricSparkline({ values, direction }) {
  const line = buildSparkline(values, 64, 22);
  if (!line) return null;
  const tone = direction === 'up' ? ' is-up' : direction === 'down' ? ' is-down' : '';
  return (
    <svg className={`ks-people-spark${tone}`} viewBox="0 0 64 22" aria-hidden="true">
      <polyline points={line.points} fill="none" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={line.last[0]} cy={line.last[1]} r="2.2" />
    </svg>
  );
}

// Gornja traka od četiri pokazatelja sa mini grafikonom trenda, smjerom i znakom rizika (REQ-SW-1333).
function StatePeopleMetrics({ trends, unemploymentPercent, knowledgeRisk, gdpRisk }) {
  return (
    <dl className="ks-plate ks-people-metrics" aria-label="Pokazatelji stanovništva i obrazovanja">
      {trends.map((trend) => {
        const riskNote = resolveMetricRisk(trend.key, { unemploymentPercent, knowledgeRisk, gdpRisk });
        const dirClass = trend.direction === 'up' ? 'is-up' : trend.direction === 'down' ? 'is-down' : '';
        return (
          <div key={trend.key} className={`ks-people-metric${riskNote ? ' is-risk' : ''}`}>
            <div className="ks-people-metric-top">
              <dt>{trend.label}</dt>
              {riskNote ? <span className="ks-people-risk-tag">! {riskNote}</span> : null}
            </div>
            <dd>
              <div className="ks-people-metric-row">
                <strong>{trend.value}</strong>
                <MetricSparkline values={trend.points} direction={trend.direction} />
              </div>
              <small className={dirClass}>{trend.hint}</small>
            </dd>
          </div>
        );
      })}
    </dl>
  );
}

export default StatePeopleMetrics;
