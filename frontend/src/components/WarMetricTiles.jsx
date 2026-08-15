function WarMetricTile({ label, value, hint, tone = 'neutral' }) {
  return (
    <div className={`war-metric-tile tone-${tone}`}>
      <span className="war-metric-label">{label}</span>
      <strong className="war-metric-value">{value}</strong>
      {hint ? <span className="war-metric-hint">{hint}</span> : null}
    </div>
  );
}

function WarMetricTiles({ tiles, ariaLabel }) {
  return (
    <section className="war-metrics-grid" aria-label={ariaLabel}>
      {tiles.map((tile) => (
        <WarMetricTile key={tile.label} {...tile} />
      ))}
    </section>
  );
}

export default WarMetricTiles;
