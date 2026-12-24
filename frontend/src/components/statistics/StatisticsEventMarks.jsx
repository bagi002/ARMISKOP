import { useState } from 'react';

const RADIUS = 10;

function MarkShape({ kind, x, y }) {
  if (kind === 'war') return <rect x={x - RADIUS + 1} y={y - RADIUS + 1} width={2 * RADIUS - 2} height={2 * RADIUS - 2} />;
  if (kind === 'independence') return <polygon points={`${x},${y - RADIUS - 2} ${x + RADIUS + 2},${y} ${x},${y + RADIUS + 2} ${x - RADIUS - 2},${y}`} />;
  return <circle cx={x} cy={y} r={RADIUS} />;
}

// Oznake događaja iznad grafikona (REQ-SW-1459) na posebnom sloju iste veličine, pa crtanje linija ostaje slika.
// Prelaz mišem ili fokus pokazuje šta se desilo, a čitač ekrana to dobija iz naziva oznake.
function StatisticsEventMarks({ marks, width, height, top, bottom }) {
  const [activeKey, setActiveKey] = useState(null);
  const active = marks.find((mark) => mark.key === activeKey) ?? null;
  return (
    <>
      <svg className="stats-events" viewBox={`0 0 ${width} ${height}`} role="group" aria-label="Događaji">
        {marks.map((mark) => (
          <g key={mark.key} className={`stats-event is-${mark.kind}`} role="img" tabIndex={0} aria-label={mark.label}
            onMouseEnter={() => setActiveKey(mark.key)} onMouseLeave={() => setActiveKey(null)}
            onFocus={() => setActiveKey(mark.key)} onBlur={() => setActiveKey(null)}>
            <line x1={mark.x} x2={mark.x} y1={top} y2={bottom} />
            <MarkShape kind={mark.kind} x={mark.x} y={top - RADIUS - 2} />
            <text x={mark.x} y={top - RADIUS + 2} textAnchor="middle">{mark.text}</text>
          </g>
        ))}
      </svg>
      {active ? (
        <div className={`stats-tooltip stats-event-tooltip${active.x > width / 2 ? ' left' : ''}`} aria-hidden="true">
          {active.entries.map((entry) => <span key={entry.key}><b>{entry.date}</b> {entry.text}</span>)}
        </div>
      ) : null}
    </>
  );
}

export default StatisticsEventMarks;
