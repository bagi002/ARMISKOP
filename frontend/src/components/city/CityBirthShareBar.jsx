import { nationalityColor } from '../../utils/nationalityUi';
import { formatPercent } from '../../utils/cityEconomyUi';

// Traka udjela rodjenih u bojama nacionalnosti (REQ-SW-642).
function CityBirthShareBar({ entries }) {
  let cursor = 0;
  return (
    <svg className="birth-share-bar" viewBox="0 0 100 8" preserveAspectRatio="none" role="img"
      aria-label={`Udio rodjenih: ${entries.map((entry) => `${entry.name} ${formatPercent(entry.percent)}`).join(', ')}`}>
      {entries.map((entry, index) => {
        const x = cursor;
        cursor += entry.percent;
        return (
          <rect key={entry.nationalityId} x={x} width={entry.percent} height="8" fill={nationalityColor(entry, index)}>
            <title>{`${entry.name}: ${formatPercent(entry.percent)}`}</title>
          </rect>
        );
      })}
    </svg>
  );
}

export default CityBirthShareBar;
