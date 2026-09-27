import { Link } from 'react-router-dom';
import { citiesPath, factoriesPath, formatEur, statePath } from '../utils/cityEconomyUi';

function StateEconomyHeader({ simulationId, simulationName, state, onEdit, isOpeningEditor = false }) {
  return (
    <section className="hero-card city-header">
      <div className="city-header-main">
        <nav className="city-breadcrumb muted-text" aria-label="Putanja">
          <Link to={`/simulations/${simulationId}`}>{simulationName}</Link>
          <span aria-hidden="true">/</span>
          <Link to={`/simulations/${simulationId}/states`}>Drzave</Link>
          <span aria-hidden="true">/</span>
          <span>{state.name}</span>
        </nav>
        <div className="city-title-row">
          <span className="map-legend-swatch state-title-swatch" style={{ background: state.color ?? '#6b7a74' }} />
          <h1>{state.name}</h1>
          {state.isConfederation ? <span className="city-rank-badge">Konfederacija</span> : null}
          {state.isUnEntity ? <span className="city-rank-badge">UN</span> : null}
          {onEdit && !state.isUnEntity ? (
            <button type="button" className="button ghost city-rename-button" onClick={onEdit} disabled={isOpeningEditor} title="Ime, boja, tip i clanice drzave">
              {isOpeningEditor ? 'Ucitavanje...' : '✎ Uredi drzavu'}
            </button>
          ) : null}
        </div>
        {state.confederation ? (
          <span className="muted-text">
            Clanica konfederacije{' '}
            <Link to={statePath(simulationId, state.confederation.id)}>{state.confederation.name}</Link>
          </span>
        ) : null}
        {state.members.length > 0 ? (
          <div className="state-member-links">
            <span className="muted-text">Clanice:</span>
            {state.members.map((member) => (
              <Link key={member.id} to={statePath(simulationId, member.id)} className="economy-state-name">
                <span className="map-legend-swatch" style={{ background: member.color ?? '#6b7a74' }} />
                {member.name}
              </Link>
            ))}
          </div>
        ) : null}
      </div>
      <div className="city-header-side">
        <div className="city-budget-chip">
          <span className="muted-text">Budzet drzave</span>
          <strong>{formatEur(state.budget)}</strong>
        </div>
        <div className="hero-actions">
          <Link to={citiesPath(simulationId, state.isConfederation ? null : state.id)} className="button secondary">Svi gradovi</Link>
          <Link to={factoriesPath(simulationId, state.isConfederation ? null : state.id)} className="button secondary">Sve fabrike</Link>
          <Link to={`/simulations/${simulationId}/map`} className="button secondary">Mapa</Link>
          <Link to={`/simulations/${simulationId}/states`} className="button ghost">Sve drzave</Link>
        </div>
      </div>
    </section>
  );
}

export default StateEconomyHeader;
