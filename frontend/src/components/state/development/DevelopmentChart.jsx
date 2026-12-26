import { useState } from 'react';

function PointDetails({ point }) {
  const side = point.x > 60 ? { right: `${100 - point.x}%` } : { left: `${point.x}%` };
  return (
    <div className={`ks-dev-tip${point.x > 60 ? ' is-left' : ''}`} style={side} aria-hidden="true">
      <strong>{point.text}</strong>
      <span>{point.date} · potez {point.turn}{point.change ? ` · ${point.change}` : ''}</span>
      {point.events.map((event) => <span key={event.key} className={`is-${event.kind}`}>{event.title}</span>)}
    </div>
  );
}

// Grafikon razvoja (REQ-SW-1424): linija jednog pokazatelja, oznake događaja i opis poteza pod pokazivačem ili strelicama.
// Osa i natpisi su HTML preko SVG linije, pa se tekst ne razvlači sa pločom. Isti podaci su u tabeli za čitač ekrana.
function DevelopmentChart({ chart }) {
  const [active, setActive] = useState(null);
  const { points } = chart;
  const point = active === null ? null : points[Math.min(active, points.length - 1)];
  const onMove = (event) => {
    const box = event.currentTarget.getBoundingClientRect();
    setActive(Math.max(0, Math.min(points.length - 1, Math.round(((event.clientX - box.left) / box.width) * (points.length - 1)))));
  };
  const onKeyDown = (event) => {
    const last = points.length - 1;
    const target = { ArrowLeft: Math.max(0, (active ?? last + 1) - 1), ArrowRight: Math.min(last, (active ?? last - 1) + 1), Home: 0, End: last }[event.key];
    if (target === undefined) return;
    event.preventDefault();
    setActive(target);
  };
  return (
    <div className="ks-dev-chart">
      <div className="ks-dev-y" aria-hidden="true">{chart.yTicks.map((tick) => <span key={tick.key} style={{ top: `${tick.y}%` }}>{tick.text}</span>)}</div>
      <div className="ks-dev-plot" role="img" tabIndex={0} aria-label={`${chart.label} kroz ${points.length} poteza. ${chart.summary} Strelice lijevo i desno biraju potez.`}
        onPointerMove={onMove} onPointerLeave={() => setActive(null)} onBlur={() => setActive(null)} onFocus={() => setActive(points.length - 1)} onKeyDown={onKeyDown}>
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          {chart.yTicks.map((tick) => <line key={tick.key} className="ks-dev-grid" x1="0" x2="100" y1={tick.y} y2={tick.y} vectorEffect="non-scaling-stroke" />)}
          <polygon className="ks-dev-area" points={`0,100 ${chart.line} 100,100`} />
          {chart.tags.map((tag) => <line key={tag.key} className={`ks-dev-stem is-${tag.kind}`} x1={tag.x} x2={tag.x} y1="0" y2={tag.y} vectorEffect="non-scaling-stroke" />)}
          <polyline className="ks-dev-line" points={chart.line} vectorEffect="non-scaling-stroke" />
          {point ? <line className="ks-dev-cross" x1={point.x} x2={point.x} y1="0" y2="100" vectorEffect="non-scaling-stroke" /> : null}
        </svg>
        {chart.tags.map((tag) => <i key={tag.key} className={`ks-dev-dot is-${tag.kind}`} style={{ left: `${tag.x}%`, top: `${tag.y}%` }} aria-hidden="true" />)}
        <i className="ks-dev-dot is-active" style={{ left: `${(point ?? points.at(-1)).x}%`, top: `${(point ?? points.at(-1)).y}%` }} aria-hidden="true" />
        <div className="ks-dev-tags" aria-hidden="true">
          {chart.tags.filter((tag) => tag.row >= 0).map((tag) => <span key={tag.key} className={`is-${tag.kind}`} style={{ left: `${tag.left}%`, width: `${tag.width}%`, top: `${tag.row * 24}px` }}>{tag.text}</span>)}
        </div>
        {point ? <PointDetails point={point} /> : null}
      </div>
      <div className="ks-dev-x" aria-hidden="true">{chart.xTicks.map((tick) => <span key={tick.key} style={{ left: `${tick.x}%` }}>{tick.text}</span>)}</div>
      <p className="visually-hidden" aria-live="polite">{point ? `${point.date}: ${point.text}. ${point.events.map((event) => event.title).join('. ')}` : ''}</p>
      {/* Tabela se ne da suziti na 1 px, pa je skriva omotač. */}
      <div className="visually-hidden">
        <table>
          <caption>{chart.label} po potezima</caption>
          <thead><tr><th scope="col">Potez</th><th scope="col">Vrijednost</th><th scope="col">Događaji</th></tr></thead>
          <tbody>{points.map((row) => <tr key={row.turn}><th scope="row">{row.date}, potez {row.turn}</th><td>{row.text}</td><td>{row.events.map((event) => event.title).join('; ')}</td></tr>)}</tbody>
        </table>
      </div>
    </div>
  );
}

export default DevelopmentChart;
