import { barShares, formatChartValue, lineGeometry } from '../../utils/newspaper/paperChart';

function BarRows({ chart }) {
  return (
    <ol className="paper-bars">
      {barShares(chart.rows).map((row) => (
        <li key={row.id} className={row.isSubject ? 'is-subject' : undefined}>
          <span className="paper-bar-name">{row.label}</span>
          <span className="paper-bar-track"><span style={{ '--share': row.share }} /></span>
          <span className="paper-bar-value">{formatChartValue(row.value, chart.unit)}</span>
        </li>
      ))}
    </ol>
  );
}

function LinePlot({ chart }) {
  const { marks, line, area, startsAtZero, low, high } = lineGeometry(chart.points);
  const last = marks.at(-1);
  return (
    <div className="paper-line">
      <div className="paper-line-plot">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <path className="paper-line-area" d={area} />
          <path className="paper-line-stroke" d={line} vectorEffect="non-scaling-stroke" />
        </svg>
        {marks.map((mark, index) => (
          <span key={mark.turn} className={index === marks.length - 1 ? 'paper-line-dot is-last' : 'paper-line-dot'}
            style={{ '--x': `${mark.x}%`, '--y': `${mark.y}%` }} title={`Potez ${mark.turn}: ${formatChartValue(mark.value, chart.unit)}`} />
        ))}
      </div>
      <p className="paper-line-axis">
        <span>Potez {marks[0].turn}</span>
        {startsAtZero ? null : <span>od {formatChartValue(low, chart.unit)} do {formatChartValue(high, chart.unit)}</span>}
        <span>Potez {last.turn}</span>
      </p>
    </div>
  );
}

// Grafikon u listu: poredak država ili kretanje kroz izdanja. Naslov kaže šta se mjeri i u čemu, a uz kretanje stoji sadašnja vrijednost.
function PaperChart({ chart, height }) {
  return (
    <figure className={`paper-chart is-${chart.kind}`} style={{ '--paper-picture': `${height}px` }}>
      <figcaption>
        <strong>{chart.title}</strong> <span>{chart.unit}</span>
        {chart.kind === 'line' ? <b>{formatChartValue(chart.points.at(-1).value, chart.unit)}</b> : null}
      </figcaption>
      {chart.kind === 'bars' ? <BarRows chart={chart} /> : <LinePlot chart={chart} />}
    </figure>
  );
}

export default PaperChart;
