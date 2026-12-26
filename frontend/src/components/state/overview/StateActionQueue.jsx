import { Link } from 'react-router-dom';
import { ErrorState, GameButton, GamePanel, LoadingState } from '../../ui';

function QueueAction({ action, onAction }) {
  if (!action) return null;
  if (action.to) return <GameButton size="small" variant="secondary" to={action.to}>{action.label} ›</GameButton>;
  return <GameButton size="small" variant="secondary" onClick={() => onAction(action)}>{action.label} ›</GameButton>;
}

function QueueRows({ items, onAction }) {
  if (!items.length) return null;
  return <ol className="so-queue-list">
    {items.map((item) => (
      <li key={item.key} className={`so-queue-item tone-${item.tone}`}>
        <span className="so-queue-tag">{item.toneLabel}</span>
        <div className="so-queue-text">
          <strong>{item.title}</strong>
          {item.detail ? <span>{item.detail}</span> : null}
        </div>
        <QueueAction action={item.action} onAction={onAction} />
      </li>
    ))}
  </ol>;
}

// "Odluke i upozorenja" (REQ-SW-622, REQ-SW-956): odluke koje čekaju i upozorenja u jednoj listi, od najhitnijeg,
// svaka stavka sa jednom akcijom; ispod liste je dodatak (npr. preuzimanje republike) kada postoji.
// homeTo: Središte sa odlukama svih mojih država, kada igrač gleda svoju državu.
function StateActionQueue({ items, onAction, error = '', homeTo = null, children = null, loading = false, playerItems = [] }) {
  return (
    <GamePanel main className="so-queue" title="Odluke i upozorenja" accent={items.some((item) => item.tone === 'bad') ? 'red' : 'gold'}>
      {error ? <ErrorState compact title="Odluke nisu dostupne" message={error} /> : null}
      {loading ? <LoadingState message="Učitavanje odluka…" /> : null}
      {!items.length && (!loading && !error && !children && !playerItems.length) ? (
        <div className="so-calm">
          <span className="so-calm-mark" aria-hidden="true">✓</span>
          <p>Nema otvorenih odluka ni upozorenja za ovaj potez.</p>
        </div>
      ) : null}
      <QueueRows items={items} onAction={onAction} />
      {playerItems.length ? <div aria-label="Odluke za sve države koje vodiš">
        <h4>Sve države koje vodiš</h4>
        <QueueRows items={playerItems} onAction={onAction} />
      </div> : null}
      {children}
      {homeTo ? <Link className="so-link" to={homeTo}>Sve odluke u Središtu ›</Link> : null}
    </GamePanel>
  );
}

export default StateActionQueue;
