// Kartice metrika u zaglavlju UN stranice (REQ-SW-208).
function UnMetricsBar({ metrics }) {
  return (
    <dl className="un-metric-tiles">
      {metrics.map((metric) => (
        <div key={metric.key} className={`un-metric-tile${metric.tone ? ` is-${metric.tone}` : ''}`}>
          <dt>{metric.label}</dt>
          <dd>{metric.value}</dd>
          {metric.hint ? <small>{metric.hint}</small> : null}
        </div>
      ))}
    </dl>
  );
}

export default UnMetricsBar;
