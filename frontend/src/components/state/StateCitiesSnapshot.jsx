import { Link } from 'react-router-dom';
import { useCityLink } from '../../context/ConfederationViewContext';
import { formatEur, formatPopulation } from '../../utils/cityEconomyUi';
import { CITY_SORTS, withIncome } from '../../utils/stateCityDirectory';
import DashCard from './DashCard';

const VISIBLE_CITIES = 3;

function CityName({ simulationId, city, canOpen }) {
  const { cityHref } = useCityLink();
  const label = <>{city.isCapital ? <span className="state-summary-star" title="Glavni grad">★</span> : null}{city.name}</>;
  return canOpen ? <Link to={cityHref(simulationId, city.id)}>{label}</Link> : <span>{label}</span>;
}

// Tri najveca grada u po jednom redu (stanovnici, prihod); "Svi gradovi" otvara imenik gradova (REQ-SW-259).
function StateCitiesSnapshot({ simulationId, cities, onShowAll }) {
  const { canOpenCity } = useCityLink();
  const sorted = cities.map(withIncome).sort(CITY_SORTS.population.compare);
  const action = cities.length > 0
    ? <button type="button" className="button ghost" onClick={onShowAll}>Svi ({cities.length}) →</button>
    : null;

  return (
    <DashCard title="Najveci gradovi" action={action} className="state-summary-card">
      {sorted.length === 0 ? <p className="muted-text">Drzava nema gradove (nema teritoriju na mapi).</p> : (
        <ul className="state-summary-list cities">
          {sorted.slice(0, VISIBLE_CITIES).map((city) => (
            <li key={city.id} className={city.isOccupied ? 'is-warn' : ''} title={city.isOccupied ? 'Okupiran grad' : undefined}>
              <span className="state-summary-name"><CityName simulationId={simulationId} city={city} canOpen={canOpenCity(city.stateId)} /></span>
              <span className="state-summary-amount muted-text">{formatPopulation(city.population)} st.</span>
              <span className="state-summary-amount">{formatEur(city.projectedIncome)}</span>
            </li>
          ))}
        </ul>
      )}
    </DashCard>
  );
}

export default StateCitiesSnapshot;
