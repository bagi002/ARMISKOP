import { Link } from 'react-router-dom';
import { useMultiplayer } from '../../context/MultiplayerContext';
import { TOUR } from '../../tutorial/tutorialTargets';
import { buildOwnedStateRows, countOpenItems } from '../../utils/headquartersUi';
import { EmptyState, GamePanel } from '../ui';
import OpenItemsList from './OpenItemsList';

// Panel "Moja drzava" na Sredistu (REQ-SW-584, REQ-SW-613): drzave igraca vode na stranicu svoje drzave,
// zatim otvorene stavke sa linkovima i aktivni ratovi.
function MyStatePanel({ simulation, simulationId, summary, error }) {
  const multiplayer = useMultiplayer();
  const ownedIds = (multiplayer.ownedStates ?? []).map((state) => Number(state.id));
  const rows = buildOwnedStateRows(simulation.states, ownedIds, simulationId);
  const openCount = countOpenItems(summary);

  return (
    <GamePanel className="hq-my-state" data-tour={TOUR.hqMyState} eyebrow={summary ? `${openCount} otvorenih stavki` : 'Moja drzava'} title={rows.length > 1 ? 'Moje drzave' : 'Moja drzava'} accent="gold">
      {error ? <p className="form-message error" role="alert">{error}</p> : null}
      {rows.length === 0 ? <EmptyState title="Bez drzave" message="Ovaj igrac jos ne vodi nijednu drzavu." /> : (
        <ul className="hq-state-list">
          {rows.map((row) => (
            <li key={row.id}>
              <Link to={row.to} className="hq-state-name">
                <span className="hq-state-dot" style={{ background: row.color ?? 'var(--ui-gold, #d8b25a)' }} aria-hidden="true" />
                {row.name}
              </Link>
              <span>{row.budget}</span>
              <span>{row.territory}</span>
              <span>{row.points} poena</span>
            </li>
          ))}
        </ul>
      )}
      <OpenItemsList summary={summary} simulationId={simulationId} />
    </GamePanel>
  );
}

export default MyStatePanel;
