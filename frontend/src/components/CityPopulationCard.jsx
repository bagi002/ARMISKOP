import { formatMultiplier, formatPercent, formatPopulation } from '../utils/cityEconomyUi';
import { buildEmployment, buildPopulationFlow } from '../utils/cityPageUi';
import { GamePanel, SegmentFillBar } from './ui';

// Kartica "Stanovnistvo" na stranici grada: zaposlenost, privlacnost i tok prethodnog poteza (REQ-SW-214).
function CityPopulationCard({ city, desk = false }) {
  const employment = buildEmployment(city);
  const flow = buildPopulationFlow(city);
  const attraction = Number(city.infrastructureAttraction ?? 0) * Number(city.employmentAttraction ?? 0);

  return (
    <GamePanel className="city-panel city-population-card" eyebrow={desk ? undefined : "Stanovništvo"} title={desk ? "Radna mjesta i kretanje stanovništva" : formatPopulation(city.population)}>

      <div className="city-employment">
        {desk ? <strong className="city-flow-title">Radna mjesta</strong> : null}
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
          <li><i className="unemployed" />Nezaposleni <strong>{formatPopulation(employment.unemployed)}</strong></li>
          <li><i className="vacant" />Slobodna mjesta <strong>{formatPopulation(employment.vacancies)}</strong></li>
        </ul>
      </div>

      <div className="city-attraction" title="Udio novorođenih stanovnika svijeta koji dolazi u grad zavisi od ovog množioca">
        <span className="ui-muted">Privlačnost za nove stanovnike</span>
        <strong className={city.employmentAttraction >= 0.8 ? 'positive' : ''}>{formatMultiplier(attraction)}</strong>
        <small className="ui-muted">
          infrastruktura {formatMultiplier(city.infrastructureAttraction)} × zaposlenost {formatMultiplier(city.employmentAttraction)}
        </small>
      </div>

      <div className="city-flow">
        <span className="city-flow-title">Prethodni potez</span>
        <dl>
          {flow.items.map((item) => (
            <div key={item.key}>
              <dt>{item.label}</dt>
              <dd className={item.tone}>{item.text}</dd>
            </div>
          ))}
          <div className="total">
            <dt>Ukupno</dt>
            <dd className={flow.total.tone}>{flow.total.text}</dd>
          </div>
        </dl>
      </div>
    </GamePanel>
  );
}

export default CityPopulationCard;
