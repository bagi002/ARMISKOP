import { resolveTone } from '../../utils/uiKit';

// Statisticka plocica: oznaka u mono fontu, vrijednost u Oswald fontu, opcioni trend (REQ-SW-571).
function StatTile({ label, value, hint, trend, tone = 'neutral' }) {
  const hintClass = trend === 'up' ? ' is-up' : trend === 'down' ? ' is-down' : '';
  return (
    <div className={`ui-stat tone-${resolveTone(tone)}`}>
      <span className="ui-stat-label">{label}</span>
      <span className="ui-stat-value">{value}</span>
      {hint ? <span className={`ui-stat-hint${hintClass}`}>{hint}</span> : null}
    </div>
  );
}

export default StatTile;
