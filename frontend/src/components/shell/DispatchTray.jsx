import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useMultiplayer } from '../../context/MultiplayerContext';
import usePendingDecisionQueue from '../../hooks/usePendingDecisionQueue';
import { TOUR } from '../../tutorial/tutorialTargets';
import { OPEN_DISPATCH_EVENT, formatDispatchCount } from '../../utils/dispatchUi';
import { resolveMandatePostLabel } from '../../utils/governmentEngine';
import DecisionDossier from '../government/DecisionDossier';
import { EmptyState } from '../ui';

// Ladica depesa u HUD-u (REQ-SW-575): zlatni brojac, lista odluka mojih drzava desno, odluka kao dosije.
// Portal na document.body: .gs-hud ima backdrop-filter pa bi fixed ladica inace bila visoka samo ~HUD.
// U partiji sa igracima radi tek kada je izabrano sjediste; red se sam otvara posle novog poteza.
function DispatchTray({ simulationId }) {
  const multiplayer = useMultiplayer();
  const enabled = !multiplayer.isLoading && (!multiplayer.usesSeats || Boolean(multiplayer.player));
  const queue = usePendingDecisionQueue(simulationId, { enabled, turnKey: multiplayer.status?.turnNumber ?? null });
  const [isOpen, setIsOpen] = useState(false);
  const count = queue.decisions.length;

  // Panel "Moja drzava" na Stabu otvara ladicu (REQ-SW-584).
  useEffect(() => {
    const onOpen = () => setIsOpen(true);
    globalThis.addEventListener(OPEN_DISPATCH_EVENT, onOpen);
    return () => globalThis.removeEventListener(OPEN_DISPATCH_EVENT, onOpen);
  }, []);

  useEffect(() => {
    if (!isOpen || queue.current) return undefined;
    const onKey = (event) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      setIsOpen(false);
    };
    globalThis.addEventListener('keydown', onKey);
    return () => globalThis.removeEventListener('keydown', onKey);
  }, [isOpen, queue.current]);

  if (!enabled) return null;
  const position = queue.current ? queue.decisions.indexOf(queue.current) + 1 : 0;

  return (
    <>
      <button type="button" className={`gs-dispatch-button${count ? ' has-items' : ''}`} onClick={() => setIsOpen((value) => !value)}
        aria-expanded={isOpen} aria-controls="gs-dispatch-drawer" aria-label={`Depese: ${count}`} data-tour={TOUR.dispatch}>
        <svg viewBox="0 0 20 16" width="18" height="14" aria-hidden="true"><path d="M1 1h18v14H1zM1 1l9 7 9-7" fill="none" stroke="currentColor" strokeWidth="1.6" /></svg>
        {count ? <span className="gs-dispatch-count">{formatDispatchCount(count)}</span> : null}
      </button>
      {isOpen ? createPortal(
        <aside id="gs-dispatch-drawer" className="gs-dispatch-drawer" role="dialog" aria-label="Depese">
          <header className="gs-dispatch-head">
            <span className="ui-eyebrow">Odluke na cekanju</span>
            <h2 className="ui-title">Depese</h2>
            <button type="button" className="ui-modal-close" onClick={() => setIsOpen(false)} aria-label="Zatvori">ESC</button>
          </header>
          {queue.error ? <p className="form-message error" role="alert">{queue.error}</p> : null}
          {count === 0 ? <EmptyState title="Nema depesa" message="Sve odluke tvojih drzava su rijesene." /> : (
            <ul className="gs-dispatch-list">
              {queue.decisions.map((decision) => (
                <li key={decision.id}>
                  <button type="button" onClick={() => queue.open(decision.id)}>
                    <strong>{decision.summary || decision.kind}</strong>
                    <span>{decision.stateName ?? `Drzava #${decision.stateId}`} · {resolveMandatePostLabel(decision.post)} · istice u potezu {decision.expiresTurn}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </aside>,
        document.body
      ) : null}
      {queue.current ? (
        <DecisionDossier simulationId={simulationId} decision={queue.current} position={position} total={count}
          onResolved={queue.resolve} onClose={queue.close} />
      ) : null}
    </>
  );
}

export default DispatchTray;
