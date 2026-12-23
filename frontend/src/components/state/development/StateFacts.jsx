import { Link } from 'react-router-dom';
import { formatRoundedNumber } from '../../../utils/displayNumber';
import { largestCities } from '../../../utils/stateDevelopmentUi';

// Lična karta države uz grafikon (REQ-SW-1424): podaci koji su ranije stajali uz kartu teritorije.
function StateFacts({ simulationId, record, occupiedCount, rank }) {
  const { state, cities } = record;
  const capital = cities?.find((city) => city.isCapital);
  return (
    <dl className="ks-dev-facts">
      <div><dt>Glavni grad</dt><dd>{capital ? <Link to={`/simulations/${simulationId}/cities/${capital.id}`}>{capital.name}</Link> : 'Nema'}</dd></div>
      <div><dt>Površina</dt><dd>{formatRoundedNumber(state.territoryKm2 ?? 0)} km²</dd></div>
      <div><dt>Gradovi</dt><dd>{state.cityCount ?? 0}</dd></div>
      <div className={occupiedCount ? 'is-loss' : undefined}><dt>Okupirane zone</dt><dd>{occupiedCount === null ? 'Nije poznato' : occupiedCount || 'Nema'}</dd></div>
      <div><dt>Među susjedima{rank ? <small>{rank.label}</small> : null}</dt><dd>{rank ? `${rank.place}. od ${rank.total}` : 'Nema podatka'}</dd></div>
      <div className="is-list"><dt>Najveći gradovi</dt><dd>
        <ol>{largestCities(cities).map((city) => <li key={city.id}><Link to={`/simulations/${simulationId}/cities/${city.id}`}>{city.name}</Link><span>{city.population}</span></li>)}</ol>
      </dd></div>
    </dl>
  );
}

export default StateFacts;
