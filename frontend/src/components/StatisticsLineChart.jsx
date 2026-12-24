import { useId, useState } from 'react';
import { computeNiceTicks, formatAxisTick } from '../utils/statisticsAxisUi';
import { statisticsLineDash, statisticsPointsRuns } from '../utils/statisticsDeskUi';
import { groupEventMarks } from '../utils/statisticsEventsUi';
import { moveChartIndex } from '../utils/statisticsChartUi';
import { formatTurnLabel } from '../utils/statisticsUi';
import { EmptyState } from './ui';
import StatisticsEventMarks from './statistics/StatisticsEventMarks';
import StatisticsChartLegend from './StatisticsChartLegend';

const WIDTH = 820;
const HEIGHT = 280;
const PADDING = { left: 84, right: 18, top: 14, bottom: 34 };
const EVENTS_TOP = 34;

const NO_EVENTS = Object.freeze([]);

function resolveRange(lines, turns) {
  let max = 0;
  let min = 0;
  for (const line of lines) {
    for (const turn of turns) {
      const value = line.values.get(turn.turnNumber);
      if (!Number.isFinite(value)) continue;
      max = Math.max(max, value);
      min = Math.min(min, value);
    }
  }
  return { min, max };
}

// Visesserijski linijski grafikon po potezima; lines: [{ key, label, color, values: Map(turn -> vrednost) }].
// REQ-SW-1080: jedinica uz osu, stalna legenda sa vrijednostima i izbor poteza strelicama (fokus na grafikonu).
// events: oznake velikih događaja u traci iznad linija (REQ-SW-1459).
function StatisticsLineChart({ turns, lines, formatValue, unit, label = 'Grafikon kroz vrijeme', emptyText = 'Nema podataka za prikaz.', desk = false, events = NO_EVENTS }) {
  const legendId = useId();
  const [hoverTurnNumber, setHoverTurn] = useState(null);
  const [highlight, setHighlight] = useState(null);
  const selectedKey = lines.some(({ key }) => key === highlight) ? highlight : null;
  if (turns.length === 0 || lines.length === 0) return <EmptyState title="Nema serija" message={emptyText} />;

  const rawRange = resolveRange(lines, turns);
  const { min, max, step, ticks } = computeNiceTicks(rawRange.min, rawRange.max);
  const PAD = events.length ? { ...PADDING, top: EVENTS_TOP } : PADDING;
  const plotWidth = WIDTH - PAD.left - PAD.right;
  const plotHeight = HEIGHT - PAD.top - PAD.bottom;
  const xOf = (index) => PAD.left + (turns.length === 1 ? plotWidth / 2 : (index / (turns.length - 1)) * plotWidth);
  const yOf = (value) => PAD.top + plotHeight - ((value - min) / (max - min)) * plotHeight;
  const marks = groupEventMarks(events, turns, xOf);
  const labelStep = Math.max(1, Math.ceil(turns.length / 8));
  const index = hoverTurnNumber == null ? -1 : turns.findIndex((turn) => turn.turnNumber === hoverTurnNumber);
  const activeIndex = index < 0 ? null : index;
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
    setHoverTurn(next === null ? null : turns[next].turnNumber);
  };
  const title = unit ? `${label} (${unit})` : label;

  return (
    <figure className="stats-chart-figure">
      {unit && !desk ? <p className="stats-chart-unit" aria-hidden="true">{unit}</p> : null}
      <div
        className="stats-chart"
        tabIndex={0}
        role="group"
        aria-label={`${title}. Strelice lijevo i desno biraju potez.`}
        aria-describedby={legendId}
        onKeyDown={handleKeyDown}
        onMouseLeave={() => setHoverTurn(null)}
        onBlur={() => setHoverTurn(null)}
      >
        <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" aria-label={title}>
          {ticks.map((tick) => (
            <g key={tick}>
              <line className="stats-grid-line" x1={PAD.left} x2={WIDTH - PAD.right} y1={yOf(tick)} y2={yOf(tick)} />
              <text className="stats-axis-label" x={PAD.left - 8} y={yOf(tick) + 4} textAnchor="end">{formatAxisTick(tick, { step, unit })}</text>
            </g>
          ))}
          {turns.map((turn, index) => (index % labelStep === 0 || index === turns.length - 1 ? (
            <text key={turn.turnNumber} className="stats-axis-label" x={xOf(index)} y={HEIGHT - 10} textAnchor="middle">
              {formatTurnLabel(turn)}
            </text>
          ) : null))}
          {hoverTurn ? <line className="stats-hover-line" x1={xOf(activeIndex)} x2={xOf(activeIndex)} y1={PAD.top} y2={PAD.top + plotHeight} /> : null}
          {(selectedKey == null ? lines : [...lines.filter(({ key }) => key !== selectedKey), lines.find(({ key }) => key === selectedKey)])
            .map((line) => {
              const points = turns.map((turn, idx) => {
                const value = line.values.get(turn.turnNumber);
                return Number.isFinite(value) ? [xOf(idx), yOf(value)] : null;
              });
              const runs = desk ? statisticsPointsRuns(points) : [points.filter(Boolean)];
              const dim = selectedKey !== null && line.key !== selectedKey;
              return (
                <g key={line.key} className={dim ? 'ks-series-dim' : undefined}>
                  {runs.map((run, idx) => (
                    <polyline key={idx} className="stats-line" points={run.map((point) => point.join(',')).join(' ')} stroke={line.color}
                      strokeDasharray={desk ? statisticsLineDash(lines.indexOf(line)) : undefined} />
                  ))}
                  {points.filter(Boolean).map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r={turns.length > 30 ? 1.5 : 3} fill={line.color} />)}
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
              onMouseEnter={() => setHoverTurn(turn.turnNumber)}
            />
          ))}
        </svg>
        {marks.length ? <StatisticsEventMarks marks={marks} width={WIDTH} height={HEIGHT} top={PAD.top} bottom={PAD.top + plotHeight} /> : null}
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
      <StatisticsChartLegend id={legendId} turns={turns} lines={lines} formatValue={formatValue} turnIndex={activeIndex} desk={desk}
        selectedKey={selectedKey} onSelect={(key) => setHighlight((current) => current === key ? null : key)} />
    </figure>
  );
}

export default StatisticsLineChart;
