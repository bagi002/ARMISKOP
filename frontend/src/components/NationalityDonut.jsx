import { buildDonutArcs } from '../utils/nationalityUi';
import { formatPercent } from '../utils/cityEconomyUi';

const RADIUS = 15.9155;

// Kruzni grafikon nacionalnosti; obim kruga je 100 pa je duzina luka jednaka procentu (REQ-SW-211).
function NationalityDonut({ slices, centerValue, centerLabel }) {
  return (
    <svg className="nationality-donut" viewBox="0 0 42 42" role="img"
      aria-label={slices.map((slice) => `${slice.label} ${formatPercent(slice.percent)}`).join(', ')}>
      <circle className="nationality-donut-track" cx="21" cy="21" r={RADIUS} />
      {buildDonutArcs(slices).map((arc) => (
        <circle key={arc.key} className="nationality-donut-arc" cx="21" cy="21" r={RADIUS}
          stroke={arc.color} strokeDasharray={`${arc.dash} ${100 - arc.dash}`} strokeDashoffset={arc.offset}>
          <title>{`${arc.label}: ${formatPercent(arc.percent)}`}</title>
        </circle>
      ))}
      <text x="21" y="20.5" className="nationality-donut-value">{centerValue}</text>
      <text x="21" y="25.5" className="nationality-donut-label">{centerLabel}</text>
    </svg>
  );
}

export default NationalityDonut;
