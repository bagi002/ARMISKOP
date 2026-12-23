import { useEffect, useState } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';
import { createPortal } from 'react-dom';
import { useMultiplayer } from '../../context/MultiplayerContext';
import { useTurnReportControls } from '../../context/TurnReportContext';
import { useUiStyle } from '../../context/UiStyleContext';
import useDrawerFocus from '../../hooks/useDrawerFocus';
import usePendingDecisionQueue from '../../hooks/usePendingDecisionQueue';
import { TOUR } from '../../tutorial/tutorialTargets';
import { OPEN_DISPATCH_EVENT, formatDispatchCount } from '../../utils/dispatchUi';
import { UN_DISPATCH_PARAM, unDispatchOrigin, unResolutionHref } from '../../utils/unDeskUi';
import { resolveMandatePostLabel } from '../../utils/governmentEngine';
import DecisionDossier from '../government/DecisionDossier';
import { EmptyState, GameButton } from '../ui';

// Ladica depesa u HUD-u (REQ-SW-575): zlatni brojac, lista odluka mojih drzava desno, odluka kao dosije.
// Portal na document.body: ladica ide ispod HUD-a, preko sadrzaja i trake.
// U partiji sa igracima radi tek kada je izabrano sjediste; red se sam otvara posle novog poteza.
function DispatchTray({ simulationId, unDecisions = [] }) {
  const multiplayer = useMultiplayer();
  const uiStyle = useUiStyle();
  const { pathname, search } = useLocation();
  const [params, setParams] = useSearchParams();
  const enabled = !multiplayer.isLoading && (!multiplayer.usesSeats || Boolean(multiplayer.player));
  const report = useTurnReportControls();
  const queue = usePendingDecisionQueue(simulationId, {
    enabled, turnKey: multiplayer.status?.turnNumber ?? null, isHeld: Boolean(report?.isBlocking), coveredTurn: report?.coveredTurn ?? null
  });
  const [isOpen, setIsOpen] = useState(false);
  const count = queue.decisions.length + unDecisions.length;
  const drawerRef = useDrawerFocus(isOpen && enabled, () => setIsOpen(false));

  // Srediste otvara ladicu ili odmah dosije izabrane odluke (REQ-SW-584, REQ-SW-954).
  useEffect(() => {
    const onOpen = (event) => {
      const { decisionId, isQueue } = event.detail ?? {};
      if (queue.decisions.some((decision) => decision.id === decisionId)) queue.open(decisionId, { isQueue });
      else setIsOpen(true);
    };
    globalThis.addEventListener(OPEN_DISPATCH_EVENT, onOpen);
    return () => globalThis.removeEventListener(OPEN_DISPATCH_EVENT, onOpen);
  }, [queue.decisions, queue.open]);

  const returnsToDrawer = params.get(UN_DISPATCH_PARAM) === '1';
  useEffect(() => {
    if (!returnsToDrawer || !enabled) return;
    setIsOpen(true);
    setParams((current) => {
      const next = new URLSearchParams(current);
      next.delete(UN_DISPATCH_PARAM);
      return next;
    }, { replace: true });
  }, [enabled, returnsToDrawer, setParams]);

  if (!enabled) return null;
  const position = queue.current ? queue.decisions.indexOf(queue.current) + 1 : 0;

  return (
    <>
      <button type="button" className={`ui-button variant-secondary size-small gs-dispatch-button${count ? ' has-items' : ''}`} onClick={() => setIsOpen((value) => !value)}
        aria-expanded={isOpen} aria-controls="gs-dispatch-drawer" aria-label={`Depeše: ${count}`} data-tour={TOUR.dispatch}>
        <svg viewBox="0 0 20 16" width="18" height="14" aria-hidden="true"><path d="M1 1h18v14H1zM1 1l9 7 9-7" fill="none" stroke="currentColor" strokeWidth="1.6" /></svg>
        <span>Depeše</span>
        {count ? <span className="gs-dispatch-count">{formatDispatchCount(count)}</span> : null}
      </button>
      {isOpen ? createPortal(
        <aside ref={drawerRef} id="gs-dispatch-drawer" className="gs-dispatch-drawer" role="dialog"
          data-game-drawer="" data-ui-style={uiStyle ?? undefined} aria-label="Depeše" tabIndex={-1}>
          <header className="gs-dispatch-head">
            <span className="ui-eyebrow">Odluke na čekanju</span>
            <h2 className="ui-title">Depeše</h2>
            <button type="button" className="ui-modal-close" onClick={() => setIsOpen(false)} aria-label="Zatvori">ESC</button>
          </header>
          {queue.error ? <p className="form-message error" role="alert">{queue.error}</p> : null}
          {count === 0 ? <EmptyState title="Nema depeša" message="Sve odluke tvojih država su riješene." /> : (
            <ul className="gs-dispatch-list">
              {unDecisions.map((resolution) => (
                <li key={`un-${resolution.id}`}>
                  <GameButton className="gs-dispatch-un" variant="ghost" onClick={() => setIsOpen(false)}
                    to={unResolutionHref(simulationId, resolution, unDispatchOrigin(pathname, search))}>
                    <strong>#{resolution.resolutionNumber} · {resolution.title}</strong>
                    <span>UN · čeka glas</span>
                  </GameButton>
                </li>
              ))}
              {queue.decisions.map((decision) => (
                <li key={decision.id}>
                  <button type="button" onClick={() => queue.open(decision.id)}>
                    <strong>{decision.summary || decision.kind}</strong>
                    <span>{decision.stateName ?? `Država #${decision.stateId}`} · {resolveMandatePostLabel(decision.post)} · ističe u potezu {decision.expiresTurn}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </aside>,
        document.body
      ) : null}
      {queue.current ? (
        <DecisionDossier simulationId={simulationId} decision={queue.current} position={position} total={queue.decisions.length}
          onResolved={queue.resolve} onClose={queue.close} onNavigate={() => { queue.close(); setIsOpen(false); }} />
      ) : null}
    </>
  );
}

export default DispatchTray;
