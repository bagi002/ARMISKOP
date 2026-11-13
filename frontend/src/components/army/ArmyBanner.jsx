import { Link } from 'react-router-dom';
import ArmyDeleteAction from '../ArmyDeleteAction';
import ArmyNameEditor from '../ArmyNameEditor';
import Breadcrumbs from '../Breadcrumbs';
import ArmyBaseCitySelect from './ArmyBaseCitySelect';
import { statePath } from '../../utils/cityEconomyUi';
import { formatRoundedNumber } from '../../utils/displayNumber';
import { describeTurnCosts, resolveArmyTurnCosts } from '../../utils/armyTurnCostsUi';
import { buildSimulationCrumbs } from '../../utils/simulationNavigation';
import { DEFAULT_STATE_COLOR, resolveStateInitials } from '../../utils/stateOverviewUi';

// Kutija novca: budzet vojske (REQ-SW-388) ili, kada ga vojska nema, ukupni troskovi po potezu (REQ-SW-486).
function ArmyBannerTreasury({ army }) {
  if (!army.budget) {
    const costs = resolveArmyTurnCosts(army);
    return (
      <>
        <span className="army-banner-treasury-label">Troskovi / potez</span>
        <strong className="army-banner-treasury-value">{formatRoundedNumber(costs.total)} EUR</strong>
        <span className="army-banner-treasury-hint">{describeTurnCosts(costs)}</span>
      </>
    );
  }
  return (
    <>
      <span className="army-banner-treasury-label">Budzet vojske</span>
      <strong className={`army-banner-treasury-value${army.budget.balance < 0 ? ' negative' : ''}`}>
        {formatRoundedNumber(army.budget.balance)} EUR
      </strong>
      <span className="army-banner-treasury-hint">
        raspolozivo posle obaveza <b>{formatRoundedNumber(army.budget.spendable)} EUR</b>
      </span>
    </>
  );
}

// Baner vojske u boji drzave vlasnika: putanja, identitet, cinjenice, budzet i glavna akcija (REQ-SW-482).
function ArmyBanner({ army, simulation, simulationId, holdingCount, unitCount, onOpenAddWeapon }) {
  const crumbs = buildSimulationCrumbs(simulationId, simulation?.name, 'armies', [{ label: army.name }]);
  return (
    <section className="army-banner" style={{ '--hero-color': army.stateColor || DEFAULT_STATE_COLOR }}>
      <div className="army-banner-top">
        <Breadcrumbs crumbs={crumbs} />
        <div className="army-banner-links">
          <Link to={`/simulations/${simulationId}/armies`}>← Vojske</Link>
          <Link to={statePath(simulationId, army.stateId)}>Drzava</Link>
          {army.hasMap ? <Link to={`/simulations/${simulationId}/map`}>Mapa</Link> : null}
        </div>
      </div>

      <div className="army-banner-body">
        <span className="army-banner-emblem" aria-hidden="true">{resolveStateInitials(army.name)}</span>
        <div className="army-banner-title">
          <ArmyNameEditor key={army.id} army={army} simulationId={simulationId} />
          <p className="army-banner-facts">
            <span>Vojska drzave <Link to={statePath(simulationId, army.stateId)}>{army.stateName}</Link></span>
            <span>{formatRoundedNumber(holdingCount)} grupa · {formatRoundedNumber(unitCount)} jedinica</span>
            <span>{formatRoundedNumber(army.personnel ?? 0)} ljudi</span>
          </p>
          <ArmyBaseCitySelect army={army} simulationId={simulationId} />
        </div>
        <aside className="army-banner-treasury" aria-label="Novac vojske">
          <ArmyBannerTreasury army={army} />
          <div className="army-banner-actions">
            <ArmyDeleteAction army={army} simulationId={simulationId} />
            <button type="button" className="button primary" onClick={onOpenAddWeapon}>Naruci naoruzanje</button>
          </div>
        </aside>
      </div>
    </section>
  );
}

export default ArmyBanner;
