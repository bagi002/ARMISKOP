import { resolveSeriesValue, statisticsLineDash } from '../utils/statisticsDeskUi';
import { formatTurnLabel } from '../utils/statisticsUi';
import { legendRows } from '../utils/statisticsChartUi';

// Stalna legenda grafikona (REQ-SW-1080): boja, naziv i vrijednost svake serije za izabrani ili posljednji potez.
function StatisticsChartLegend({ id, turns, lines, formatValue, turnIndex, desk = false, selectedKey, onSelect }) {
  const turn = turns[turnIndex ?? turns.length - 1];
  const rows = legendRows(lines, turns, desk ? (turnIndex ?? turns.length - 1) : turnIndex);
  return (
    <figcaption id={id} className="stats-legend" aria-live="polite">
      <span className="stats-legend-turn">
        {turnIndex === null ? 'Posljednji potez' : 'Izabrani potez'}: {turn ? `${turn.turnNumber} · ${formatTurnLabel(turn)}` : '—'}
      </span>
      <ul className="stats-legend-list">
        {rows.map((row, index) => (
          <li key={row.key}>
            {desk ? (
              <button type="button" className="ks-statistics-series" aria-pressed={selectedKey === row.key} onClick={() => onSelect(row.key)}>
                <svg viewBox="0 0 22 8" aria-hidden="true">
                  <line x1="0" x2="22" y1="4" y2="4" stroke={row.color} strokeWidth="3" strokeDasharray={statisticsLineDash(index)} />
                </svg>
                <span className="stats-legend-label">{row.label}</span>
                <b>{resolveSeriesValue(lines[index], row.value, formatValue)}</b>
              </button>
            ) : (
              <>
                <i style={{ background: row.color }} aria-hidden="true" />
                <span className="stats-legend-label">{row.label}</span>
                <b>{row.value === undefined ? '—' : formatValue(row.value)}</b>
              </>
            )}
          </li>
        ))}
      </ul>
    </figcaption>
  );
}

export default StatisticsChartLegend;
