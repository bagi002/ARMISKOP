import { formatMultiplier, formatPercent, formatPopulation } from '../utils/cityEconomyUi';
import { buildEmployment, buildPopulationFlow } from '../utils/cityPageUi';
// Kartica "Stanovnistvo" na stranici grada: zaposlenost, privlacnost i tok prethodnog poteza (REQ-SW-214).
function CityPopulationCard({ city }) {
  const employment = buildEmployment(city);
  const flow = buildPopulationFlow(city);
  const attraction = Number(city.infrastructureAttraction ?? 0) * Number(city.employmentAttraction ?? 0);

  return (
    <section className="panel-card economy-card city-panel city-population-card">
      <div className="city-panel-heading">
        <h2>Stanovnistvo</h2>
        <span className="city-population-total">{formatPopulation(city.population)}</span>
      </div>

      <div className="city-employment">
        <div className="city-employment-bar" role="img" aria-label={`Zaposleno ${formatPercent(employment.employedPercent)}`}>
          <span className="employed" style={{ width: `${employment.employedPercent}%` }} />
          <span className="unemployed" style={{ width: `${employment.unemployedPercent}%` }} />
        </div>
        <ul className="city-employment-legend">
          <li><i className="employed" />Zaposleni <strong>{formatPopulation(employment.employed)}</strong></li>
          <li><i className="unemployed" />Nezaposleni <strong>{formatPopulation(employment.unemployed)}</strong></li>
          <li><i className="vacant" />Slobodna mesta <strong>{formatPopulation(employment.vacancies)}</strong></li>
        </ul>
      </div>

      <div className="city-attraction" title="Udeo novorodjenih stanovnika sveta koji dolazi u grad zavisi od ovog mnozioca">
        <span className="muted-text">Privlacnost za nove stanovnike</span>
        <strong className={city.employmentAttraction >= 0.8 ? 'positive' : ''}>{formatMultiplier(attraction)}</strong>
        <small className="muted-text">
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
    </section>
  );
}

export default CityPopulationCard;
