import { toWarStatTiles } from '../utils/warRoomUi';
import { StatTile } from './ui';

// Pokazatelji ratova i bitaka kao StatTile (REQ-SW-590): tonovi rata (aktivno, napad, gubici) u bojama dizajn sistema.
function WarMetricTiles({ tiles, ariaLabel, className = 'dossier-tiles' }) {
  return (
    <section className={className} aria-label={ariaLabel}>
      {toWarStatTiles(tiles).map((tile) => <StatTile key={tile.key} label={tile.label} value={tile.value} hint={tile.hint} tone={tile.tone} />)}
    </section>
  );
}

export default WarMetricTiles;
