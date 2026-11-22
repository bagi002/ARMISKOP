import { buildSparkline } from '../../../utils/stateTrendsUi';

const WIDTH = 96;
const HEIGHT = 28;

function Sparkline({ values, direction }) {
  const line = buildSparkline(values, WIDTH, HEIGHT);
  if (!line || values.length < 2) return <span className="so-spark is-empty" aria-hidden="true" />;
  return (
    <svg className={`so-spark${direction ? ` is-${direction}` : ''}`} viewBox={`0 0 ${WIDTH} ${HEIGHT}`} preserveAspectRatio="none" aria-hidden="true">
      <polyline points={line.points} fill="none" vectorEffect="non-scaling-stroke" />
      <circle cx={line.last[0]} cy={line.last[1]} r="2.6" />
    </svg>
  );
}

// Pet pokazatelja sa trendom (REQ-SW-622): vrijednost, razlika prema proslom potezu i linija posljednjih poteza;
// klik otvara sekciju pokazatelja.
function StateTrendTiles({ trends, onOpenSection }) {
  return (
    <section className="so-trends" aria-label="Pokazatelji drzave">
      {trends.map((trend) => (
        <button key={trend.key} type="button" className={`so-trend${trend.direction ? ` is-${trend.direction}` : ''}`}
          onClick={() => onOpenSection(trend.section)} title={`Otvori: ${trend.label}`}>
          <span className="so-trend-label">{trend.label}</span>
          <strong className="so-trend-value">{trend.value}</strong>
          <Sparkline values={trend.points} direction={trend.direction} />
          <span className="so-trend-hint">{trend.hint}</span>
        </button>
      ))}
    </section>
  );
}

export default StateTrendTiles;
