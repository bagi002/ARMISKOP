import { StatTile } from '../ui';

// StatTile plocice iz stavki { label, value, negative } (negativna vrijednost je crvena) (REQ-SW-589, REQ-SW-633).
function metricTiles(items) {
  return items.map(({ label, value, negative }) => ({
    key: label, label, value, tone: negative ? 'red' : 'neutral', trend: negative ? 'down' : undefined
  }));
}

function CompanyMetrics({ items }) {
  return (
    <div className="companies-metrics dossier-tiles">
      {metricTiles(items).map((tile) => <StatTile key={tile.key} label={tile.label} value={tile.value} tone={tile.tone} trend={tile.trend} />)}
    </div>
  );
}

export { metricTiles };
export default CompanyMetrics;
