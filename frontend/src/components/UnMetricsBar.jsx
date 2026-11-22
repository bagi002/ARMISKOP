import { toUnStatTiles } from '../utils/unScreenUi';
import { StatTile } from './ui';

// Metrike UN-a (trezor, nadzor) kao StatTile plocice dizajn sistema (REQ-SW-208, REQ-SW-591).
function UnMetricsBar({ metrics }) {
  return (
    <div className="dossier-tiles un-metric-tiles">
      {toUnStatTiles(metrics).map((tile) => <StatTile key={tile.key} label={tile.label} value={tile.value} hint={tile.hint} tone={tile.tone} />)}
    </div>
  );
}

export default UnMetricsBar;
