import { formatPercent } from '../../utils/cityEconomyUi';
import { GameButton, GamePanel } from '../ui';
import CityBirthShareBar from './CityBirthShareBar';

const SUMMARY_LIMIT = 3;

// Kratak prikaz sheme rodjenih ispod nacionalnog sastava (REQ-SW-642).
function CityBirthSummary({ scheme, onOpen }) {
  if (!scheme?.entries.length) return null;
  return (
    <GamePanel chamfered={false} className="economy-card city-panel birth-share-summary" title="Udio rodjenih">
      <CityBirthShareBar entries={scheme.entries} />
      <p className="ui-muted">
        {scheme.entries.slice(0, SUMMARY_LIMIT).map((entry) => `${entry.name} ${formatPercent(entry.percent, 0)}`).join(' · ')}
      </p>
      <GameButton size="small" onClick={onOpen}>Ulozi u udio rodjenih</GameButton>
    </GamePanel>
  );
}

export default CityBirthSummary;
