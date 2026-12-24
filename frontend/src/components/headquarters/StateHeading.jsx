import { Link } from 'react-router-dom';
import { TOUR } from '../../tutorial/tutorialTargets';
import { formatRoundedCurrency } from '../../utils/displayNumber';
import ScreenHelp from '../tutorial/ScreenHelp';
import { formatSignedCurrency } from '../../utils/stateCommandHeaderUi';

// Izabrana drzava je naslov Sredista (REQ-SW-954). Ostale drzave igraca su linkovi sa brojem onoga sto ih ceka,
// a desno je budzet poslije obracuna kada je dostupan. Trenutni budzet, datum i potez su u HUD-u.
function StateHeading({ title, color = null, otherStates = [], settlement = null, economyTo = null }) {
  return (
    <header className={`hq-head${title.length > 40 ? ' is-long' : ''}`} data-tour={TOUR.hqHero}>
      <div className="hq-head-text">
        <h1 className="ui-title">
          {color ? <span className="hq-state-dot" style={{ background: color }} aria-hidden="true" /> : null}
          {title}
        </h1>
        <ScreenHelp />
        {otherStates.length ? (
          <ul className="hq-other-states" aria-label="Ostale države koje vodiš">
            {otherStates.map((state) => (
              <li key={state.id}>
                <Link to={state.to}>
                  {state.color ? <span className="hq-state-dot" style={{ background: state.color }} aria-hidden="true" /> : null}
                  <span>{state.name}</span>
                  {state.waiting ? <strong>čeka: {state.waiting}</strong> : null}
                </Link>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
      {settlement ? (
        <Link className={`hq-settlement${settlement.after < 0 ? ' is-negative' : ''}`} to={economyTo}>
          <span>Budžet poslije obračuna</span>
          <strong>{formatRoundedCurrency(settlement.after)}</strong>
          <small>{formatSignedCurrency(settlement.inflow - settlement.outflow)}</small>
        </Link>
      ) : null}
    </header>
  );
}

export default StateHeading;
