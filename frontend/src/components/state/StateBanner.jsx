import { Link } from 'react-router-dom';
import { cityPath, formatEur, statePath } from '../../utils/cityEconomyUi';
import { resolveStateColor, resolveStateInitials } from '../../utils/stateOverviewUi';
import { buildSimulationCrumbs } from '../../utils/simulationNavigation';
import Breadcrumbs from '../Breadcrumbs';

function StateRelations({ simulationId, state }) {
  if (state.confederation) {
    return (
      <span className="state-banner-relation">
        Clanica konfederacije <Link to={statePath(simulationId, state.confederation.id)}>{state.confederation.name}</Link>
      </span>
    );
  }
  if (state.members.length === 0) return null;
  return (
    <span className="state-banner-relation">
      Clanice:
      {state.members.map((member) => (
        <Link key={member.id} to={statePath(simulationId, member.id)} className="state-banner-member">
          <span className="map-legend-swatch" style={{ background: resolveStateColor(member) }} />
          {member.name}
        </Link>
      ))}
    </span>
  );
}

function Treasury({ state }) {
  const income = state.turnIncome ?? null;
  return (
    <aside className="state-treasury" aria-label="Riznica">
      <span className="state-treasury-label">Riznica</span>
      <strong className="state-treasury-budget">{formatEur(state.budget)}</strong>
      <span className="state-treasury-income">
        {income === null ? 'prihod nepoznat' : <><b className="positive">+{formatEur(income)}</b> / potez</>}
      </span>
      {state.occupiedCityCount > 0 ? <span className="state-treasury-warn">{state.occupiedCityCount} okupiranih gradova umanjuje prihod</span> : null}
    </aside>
  );
}

// Baner drzave: boja drzave, amblem, identitet i riznica; kartice su odmah ispod (REQ-SW-259).
function StateBanner({ simulationId, simulationName, state, onEdit, isOpeningEditor = false }) {
  const territory = Number(state.territoryKm2 ?? 0).toLocaleString('sr-RS');
  return (
    <section className="state-banner" style={{ '--hero-color': resolveStateColor(state) }}>
      <div className="state-banner-top">
        <Breadcrumbs crumbs={buildSimulationCrumbs(simulationId, simulationName, 'states', [{ label: state.name }])} />
        <div className="state-banner-links">
          <Link to={`/simulations/${simulationId}/map`}>Mapa</Link>
          <Link to={`/simulations/${simulationId}/statistics`}>Statistika</Link>
          {onEdit && !state.isUnEntity ? (
            <button type="button" onClick={onEdit} disabled={isOpeningEditor} title="Ime, boja, tip i clanice drzave">
              {isOpeningEditor ? 'Ucitavanje...' : '✎ Uredi'}
            </button>
          ) : null}
        </div>
      </div>
      <div className="state-banner-body">
        <span className="state-banner-emblem" aria-hidden="true">{resolveStateInitials(state.name)}</span>
        <div className="state-banner-title">
          <div className="state-banner-name">
            <h1>{state.name}</h1>
            {state.isConfederation ? <span className="state-banner-badge">Konfederacija</span> : null}
            {state.isUnEntity ? <span className="state-banner-badge">UN</span> : null}
            {state.isExile ? <span className="state-banner-badge danger">U egzilu</span> : null}
          </div>
          <p className="state-banner-facts">
            {state.capital ? (
              <span>★ <Link to={cityPath(simulationId, state.capital.id)}>{state.capital.name}</Link></span>
            ) : <span>bez glavnog grada</span>}
            <span>{state.cityCount ?? 0} gradova</span>
            <span>{territory} km²</span>
            <span>{state.factoryCount ?? 0} fabrika</span>
          </p>
          <StateRelations simulationId={simulationId} state={state} />
        </div>
        <Treasury state={state} />
      </div>
    </section>
  );
}

export default StateBanner;
