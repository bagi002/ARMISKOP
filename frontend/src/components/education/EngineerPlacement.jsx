import { Link } from 'react-router-dom';
import { useMultiplayer } from '../../context/MultiplayerContext';
import { buildPlacement, describeFreeByProfession, describeOffer, describeOpenSeats } from '../../utils/engineerPlacementUi';
import JobOpeningRules from './JobOpeningRules';
import { EmptyState, GameButton } from '../ui';

// Gdje su inženjeri države i šta donose slobodni (REQ-SW-1448). Svaki dio otvara svoj spisak u registru.
function EngineerPlacement({ simulationId, state, placement }) {
  const { ownsState } = useMultiplayer();
  if (!placement) return null;
  const isMine = ownsState(state.id);
  const { total, parts, republics } = buildPlacement({ simulationId, stateId: state.id, placement, isMine });
  const territory = `/simulations/${simulationId}/states/${state.id}?tab=cities`;
  const openingLinks = { factory: territory, science: territory, development: territory };
  if (!total) {
    return <EmptyState title="Još nema inženjera"
      message="Inženjere školuju univerziteti. Izgradi univerzitet u gradu: već od prvog nivoa povremeno daje diplomca, a viši nivo daje više inženjera." />;
  }
  return (
    <section className="ks-people-placement" aria-labelledby="ks-placement-heading">
      <div className="ks-people-subhead">
        <h4 id="ks-placement-heading">Gdje su inženjeri</h4>
        <span className="ks-people-hint">ukupno {total}</span>
      </div>
      <div className="ks-people-place-bar" aria-hidden="true">
        {parts.filter((part) => part.count > 0).map((part) => <i key={part.key} className={`is-${part.key}`} style={{ flexGrow: part.count }} />)}
      </div>
      <ul className="ks-people-places">
        {parts.map((part) => (
          <li key={part.key}>
            <Link to={part.href} title={`Otvori spisak: ${part.label}`}>
              <span><i className={`is-${part.key}`} aria-hidden="true" />{part.label}</span>
              <strong>{part.count}</strong>
            </Link>
          </li>
        ))}
      </ul>
      {isMine && placement.unemployed > 0 ? (
        <div className="ks-people-offer">
          <p>{describeOffer(placement)}</p>
          <GameButton size="small" to={parts.find((part) => part.key === 'unemployed').href}>Prikaži slobodne</GameButton>
        </div>
      ) : null}
      {isMine && placement.unemployed > 0 && placement.openSeats ? (
        <div className="ks-people-openings">
          {describeFreeByProfession(placement.freeByProfession)
            ? <p>Slobodni po struci: {describeFreeByProfession(placement.freeByProfession)}.</p> : null}
          <p>{describeOpenSeats(placement.openSeats)}</p>
          <JobOpeningRules links={openingLinks} />
        </div>
      ) : null}
      {republics.length ? (
        <div className="ks-people-republics">
          <span>Po republikama</span>
          <ul>{republics.map((entry) => <li key={entry.stateId}><Link to={entry.href}>{entry.name} <strong>{entry.count}</strong></Link></li>)}</ul>
        </div>
      ) : null}
    </section>
  );
}

export default EngineerPlacement;
