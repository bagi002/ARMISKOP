import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { createPortal } from 'react-dom';
import { useMultiplayer } from '../../context/MultiplayerContext';
import { useTurnReportControls } from '../../context/TurnReportContext';
import useArrivalSound from '../../hooks/useArrivalSound';
import useDrawerFocus from '../../hooks/useDrawerFocus';
import useMusicMood from '../../hooks/useMusicMood';
import usePendingDecisionQueue from '../../hooks/usePendingDecisionQueue';
import { useBumpOnIncrease } from '../../hooks/useTabMotion';
import useTurnTasks from '../../hooks/useTurnTasks';
import { TOUR } from '../../tutorial/tutorialTargets';
import { OPEN_DISPATCH_EVENT, formatDispatchCount } from '../../utils/dispatchUi';
import { countAwaiting } from '../../utils/headquartersTasksUi';
import { UN_DISPATCH_PARAM } from '../../utils/unDeskUi';
import DecisionDossier from '../government/DecisionDossier';
import JointDemandDossier from '../government/JointDemandDossier';
import DispatchDrawer from './DispatchDrawer';

// Ladica depesa u HUD-u (REQ-SW-575): zlatni brojac, lista desno, odluka kao dosije. Igrac sa sjedistem vidi isti spisak
// i isti broj kao "Za ovaj potez" na Sredistu (REQ-SW-1401); GM i dalje vidi odluke i glasanja svih drzava.
// Portal na document.body: ladica ide ispod HUD-a, preko sadrzaja i trake.
// U partiji sa igracima radi tek kada je izabrano sjediste; red se sam otvara posle novog poteza.
function DispatchTray({ simulationId, unDecisions = [] }) {
  const multiplayer = useMultiplayer();
  const [params, setParams] = useSearchParams();
  const enabled = !multiplayer.isLoading && (!multiplayer.usesSeats || Boolean(multiplayer.player));
  const report = useTurnReportControls();
  const queue = usePendingDecisionQueue(simulationId, {
    enabled, turnKey: multiplayer.status?.turnNumber ?? null, isHeld: Boolean(report?.isBlocking), coveredTurn: report?.coveredTurn ?? null
  });
  const [isOpen, setIsOpen] = useState(false);
  const turnTasks = useTurnTasks(simulationId, { withLists: false });
  const tasks = turnTasks.summary?.tasks ? turnTasks : null;
  useArrivalSound(enabled && tasks ? tasks.groups : null);
  useMusicMood(enabled && tasks ? tasks.groups : null);
  const count = tasks ? countAwaiting(tasks.groups) : queue.groups.length + unDecisions.length;
  const countRef = useBumpOnIncrease(count);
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
  const isJoint = queue.currentGroup.length > 1;

  return (
    <>
      <button type="button" className={`ui-button variant-secondary size-small gs-dispatch-button${count ? ' has-items' : ''}`} onClick={() => setIsOpen((value) => !value)}
        aria-expanded={isOpen} aria-controls="gs-dispatch-drawer" aria-label={`Depeše: ${count}`} data-tour={TOUR.dispatch}>
        <svg viewBox="0 0 20 16" width="18" height="14" aria-hidden="true"><path d="M1 1h18v14H1zM1 1l9 7 9-7" fill="none" stroke="currentColor" strokeWidth="1.6" /></svg>
        <span>Depeše</span>
        {count ? <span ref={countRef} className="gs-dispatch-count">{formatDispatchCount(count)}</span> : null}
      </button>
      {isOpen ? createPortal(
        <DispatchDrawer drawerRef={drawerRef} simulationId={simulationId} tasks={tasks} count={count} groups={queue.groups} unDecisions={unDecisions}
          error={queue.error} onOpenDecision={queue.open} onOpenInbox={(id) => multiplayer.setInboxOpen(true, id)} onClose={() => setIsOpen(false)} />,
        document.body
      ) : null}
      {queue.current && isJoint ? (
        <JointDemandDossier key={queue.current.id} simulationId={simulationId} decisions={queue.currentGroup} position={queue.position} total={queue.groups.length}
          onResolved={queue.resolve} onClose={queue.close} />
      ) : null}
      {queue.current && !isJoint ? (
        <DecisionDossier simulationId={simulationId} decision={queue.current} position={queue.position} total={queue.groups.length}
          onResolved={queue.resolve} onClose={queue.close} onNavigate={() => { queue.close(); setIsOpen(false); }} />
      ) : null}
    </>
  );
}

export default DispatchTray;
