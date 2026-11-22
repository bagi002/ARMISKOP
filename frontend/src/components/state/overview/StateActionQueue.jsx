import { describeQueue } from '../../../utils/stateCommandUi';
import { GameButton, GamePanel } from '../../ui';

function QueueAction({ action, onAction }) {
  if (!action) return null;
  if (action.to) return <GameButton size="small" variant="secondary" to={action.to}>{action.label} ›</GameButton>;
  return <GameButton size="small" variant="secondary" onClick={() => onAction(action)}>{action.label} ›</GameButton>;
}

// "Odluke i upozorenja" (REQ-SW-622): jedna lista umjesto "Ceka me" + "Sta trazi paznju", od najhitnijeg,
// svaka stavka sa jednom akcijom; ispod liste je dodatak (npr. preuzimanje republike) kada postoji.
function StateActionQueue({ items, onAction, error = '', children = null }) {
  return (
    <GamePanel className="so-queue" eyebrow={describeQueue(items)} title="Odluke i upozorenja" accent={items.some((item) => item.tone === 'bad') ? 'red' : 'gold'} chamfered={false}>
      {error ? <p className="so-note is-error" role="alert">{error}</p> : null}
      {items.length === 0 ? (
        <div className="so-calm">
          <span className="so-calm-mark" aria-hidden="true">✓</span>
          <p><strong>Drzava je stabilna.</strong> Nema otvorenih odluka ni upozorenja za ovaj potez.</p>
        </div>
      ) : (
        <ol className="so-queue-list">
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
        </ol>
      )}
      {children}
    </GamePanel>
  );
}

export default StateActionQueue;
