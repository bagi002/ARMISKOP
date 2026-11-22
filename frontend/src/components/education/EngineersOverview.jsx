import { buildEngineerTiles } from '../../utils/educationTablesUi';
import { StatTile } from '../ui';

// Zbir inzenjera sveta kao StatTile (REQ-SW-258, REQ-SW-589): broj, zaposlenost, prosjecan nivo i tokovi posljednje godine.
function EngineersOverview({ summary, flows }) {
  return (
    <div className="dossier-tiles">
      {buildEngineerTiles(summary, flows).map((tile) => <StatTile key={tile.key} label={tile.label} value={tile.value} hint={tile.hint} tone={tile.tone} />)}
    </div>
  );
}

export default EngineersOverview;
