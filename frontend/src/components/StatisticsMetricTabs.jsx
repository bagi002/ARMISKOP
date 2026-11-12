// Izbor pokazatelja glavnog grafikona drzava (REQ-SW-121).
function StatisticsMetricTabs({ metrics, activeKey, onChange }) {
  return (
    <div className="stats-metric-tabs" role="tablist" aria-label="Pokazatelj">
      {metrics.map((metric) => (
        <button
          key={metric.key}
          type="button"
          role="tab"
          aria-selected={metric.key === activeKey}
          className={`stats-metric-tab ${metric.key === activeKey ? 'active' : ''}`}
          onClick={() => onChange(metric.key)}
        >
          {metric.label}
        </button>
      ))}
    </div>
  );
}

export default StatisticsMetricTabs;
