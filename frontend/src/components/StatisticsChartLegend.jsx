import { formatTurnLabel } from '../utils/statisticsUi';
import { legendRows } from '../utils/statisticsChartUi';

// Stalna legenda grafikona (REQ-SW-1080): boja, naziv i vrijednost svake serije za izabrani ili posljednji potez.
function StatisticsChartLegend({ id, turns, lines, formatValue, turnIndex }) {
  const turn = turns[turnIndex ?? turns.length - 1];
  const rows = legendRows(lines, turns, turnIndex);
  return (
    <figcaption id={id} className="stats-legend" aria-live="polite">
      <span className="stats-legend-turn">
        {turnIndex === null ? 'Posljednji potez' : 'Izabrani potez'}: {turn ? `${turn.turnNumber} · ${formatTurnLabel(turn)}` : '—'}
      </span>
      <ul className="stats-legend-list">
        {rows.map((row) => (
          <li key={row.key}>
            <i style={{ background: row.color }} aria-hidden="true" />
            <span className="stats-legend-label">{row.label}</span>
            <b>{row.value === undefined ? '—' : formatValue(row.value)}</b>
          </li>
        ))}
      </ul>
    </figcaption>
  );
}

export default StatisticsChartLegend;
