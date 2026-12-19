import { useId, useState } from 'react';
import { moveChartIndex } from '../utils/statisticsChartUi';
import { formatTurnLabel } from '../utils/statisticsUi';
import { EmptyState } from './ui';
import StatisticsChartLegend from './StatisticsChartLegend';

const WIDTH = 820;
const HEIGHT = 280;
const PAD = { left: 84, right: 18, top: 14, bottom: 34 };
const TICKS = 4;

function resolveRange(lines, turns) {
  const values = lines.flatMap((line) => turns.map((turn) => line.values.get(turn.turnNumber)).filter((value) => value !== undefined));
  const max = Math.max(0, ...values);
  const min = Math.min(0, ...values);
  return max === min ? { min, max: min + 1 } : { min, max };
}

// Visesserijski linijski grafikon po potezima; lines: [{ key, label, color, values: Map(turn -> vrednost) }].
// REQ-SW-1080: jedinica uz osu, stalna legenda sa vrijednostima i izbor poteza strelicama (fokus na grafikonu).
function StatisticsLineChart({ turns, lines, formatValue, unit, label = 'Grafikon kroz vrijeme', emptyText = 'Nema podataka za prikaz.' }) {
  const legendId = useId();
  const [hoverIndex, setHoverIndex] = useState(null);
  if (turns.length === 0 || lines.length === 0) return <EmptyState title="Nema serija" message={emptyText} />;

  const { min, max } = resolveRange(lines, turns);
  const plotWidth = WIDTH - PAD.left - PAD.right;
  const plotHeight = HEIGHT - PAD.top - PAD.bottom;
  const xOf = (index) => PAD.left + (turns.length === 1 ? plotWidth / 2 : (index / (turns.length - 1)) * plotWidth);
  const yOf = (value) => PAD.top + plotHeight - ((value - min) / (max - min)) * plotHeight;
  const labelStep = Math.max(1, Math.ceil(turns.length / 8));
  const ticks = Array.from({ length: TICKS + 1 }, (_, index) => min + ((max - min) * index) / TICKS);
  const activeIndex = hoverIndex !== null && hoverIndex < turns.length ? hoverIndex : null;
  const hoverTurn = activeIndex === null ? null : turns[activeIndex];
  const hoverRows = hoverTurn
    ? lines
      .map((line) => ({ ...line, value: line.values.get(hoverTurn.turnNumber) }))
      .filter((line) => line.value !== undefined)
      .sort((left, right) => right.value - left.value)
    : [];
  const handleKeyDown = (event) => {
    const next = moveChartIndex(turns.length, activeIndex, event.key);
    if (next === activeIndex) return;
    event.preventDefault();
    setHoverIndex(next);
  };
  const title = unit ? `${label} (${unit})` : label;

  return (
    <figure className="stats-chart-figure">
      {unit ? <p className="stats-chart-unit" aria-hidden="true">{unit}</p> : null}
      <div
        className="stats-chart"
        tabIndex={0}
        role="group"
        aria-label={`${title}. Strelice lijevo i desno biraju potez.`}
        aria-describedby={legendId}
        onKeyDown={handleKeyDown}
        onMouseLeave={() => setHoverIndex(null)}
        onBlur={() => setHoverIndex(null)}
      >
        <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" aria-label={title}>
          {ticks.map((tick) => (
            <g key={tick}>
              <line className="stats-grid-line" x1={PAD.left} x2={WIDTH - PAD.right} y1={yOf(tick)} y2={yOf(tick)} />
              <text className="stats-axis-label" x={PAD.left - 8} y={yOf(tick) + 4} textAnchor="end">{formatValue(tick)}</text>
            </g>
          ))}
          {turns.map((turn, index) => (index % labelStep === 0 || index === turns.length - 1 ? (
            <text key={turn.turnNumber} className="stats-axis-label" x={xOf(index)} y={HEIGHT - 10} textAnchor="middle">
              {formatTurnLabel(turn)}
            </text>
          ) : null))}
          {hoverTurn ? <line className="stats-hover-line" x1={xOf(activeIndex)} x2={xOf(activeIndex)} y1={PAD.top} y2={PAD.top + plotHeight} /> : null}
          {lines.map((line) => {
            const points = turns
              .map((turn, index) => (line.values.has(turn.turnNumber) ? [xOf(index), yOf(line.values.get(turn.turnNumber))] : null))
              .filter(Boolean);
            return (
              <g key={line.key}>
                <polyline className="stats-line" points={points.map((point) => point.join(',')).join(' ')} stroke={line.color} />
                {points.map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r={turns.length > 30 ? 1.5 : 3} fill={line.color} />)}
              </g>
            );
          })}
          {turns.map((turn, index) => (
            <rect
              key={turn.turnNumber}
              className="stats-hover-zone"
              x={xOf(index) - plotWidth / Math.max(1, turns.length - 1) / 2}
              y={PAD.top}
              width={plotWidth / Math.max(1, turns.length - 1)}
              height={plotHeight}
              onMouseEnter={() => setHoverIndex(index)}
            />
          ))}
        </svg>
        {hoverTurn ? (
          <div className={`stats-tooltip ${activeIndex > turns.length / 2 ? 'left' : ''}`} aria-hidden="true">
            <strong>Potez {hoverTurn.turnNumber} · {formatTurnLabel(hoverTurn)}</strong>
            {hoverRows.map((row) => (
              <span key={row.key}>
                <i style={{ background: row.color }} /> {row.label}: <b>{formatValue(row.value)}</b>
              </span>
            ))}
          </div>
        ) : null}
      </div>
      <StatisticsChartLegend id={legendId} turns={turns} lines={lines} formatValue={formatValue} turnIndex={activeIndex} />
    </figure>
  );
}

export default StatisticsLineChart;
