import { formatPercent, formatPopulation } from '../utils/cityEconomyUi';
import { buildEmployment } from '../utils/cityPageUi';
import { SegmentFillBar } from './ui';

// Stanovništvo na Pregledu (REQ-SW-1582): broj stanovnika i radna mjesta. Nezaposleni su u zaglavlju grada,
// a kretanje, privlačnost i sastav na kartici Stanovništvo.
function CityPopulationCard({ city }) {
  const employment = buildEmployment(city);
  return (
    <div className="city-population-card">
      <p className="ks-city-figure"><span>Stanovnika</span><strong>{formatPopulation(city.population)}</strong></p>
      <div className="city-employment">
        <strong className="city-flow-title">Radna mjesta</strong>
        <SegmentFillBar
          className="city-employment-bar"
          label={`Zaposleno ${formatPercent(employment.employedPercent)}`}
          segments={[
            { key: 'employed', className: 'employed', width: employment.employedPercent },
            { key: 'unemployed', className: 'unemployed', width: employment.unemployedPercent }
          ]}
        />
        <ul className="city-employment-legend">
          <li><i className="employed" />Zaposleni <strong>{formatPopulation(employment.employed)}</strong></li>
          <li><i className="vacant" />Slobodna mjesta <strong>{formatPopulation(employment.vacancies)}</strong></li>
        </ul>
      </div>
    </div>
  );
}

export default CityPopulationCard;
