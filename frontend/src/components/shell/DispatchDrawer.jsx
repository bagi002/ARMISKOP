import { useLocation } from 'react-router-dom';
import { useUiStyle } from '../../context/UiStyleContext';
import { resolveMandatePostLabel } from '../../utils/governmentEngine';
import { buildTaskRows, describeRowDeadline } from '../../utils/headquartersDecisionUi';
import { unDispatchOrigin, unResolutionHref } from '../../utils/unDeskUi';
import { FailedSources, TaskTarget } from '../headquarters/TaskQueue';
import { EmptyState, ExitMotion, GameButton } from '../ui';

const WAITING_GROUPS = new Set(['now', 'waiting']);

// Isti redovi kao na Središtu, bez savjeta „Može bolje“ i bez ratova koji ne traže odgovor.
function TaskList({ tasks, simulationId, origin, onOpenInbox, onClose }) {
  const groups = tasks.groups.filter((group) => WAITING_GROUPS.has(group.key));
  const rows = buildTaskRows(groups, { simulationId, turnNumber: tasks.summary.tasks.turnNumber, getReturn: () => origin });
  const { failedSources } = tasks.summary.tasks;
  return (
    <>
      <FailedSources sources={failedSources} onRetry={tasks.reloadSummary} />
      {!rows.length && !failedSources?.length ? <EmptyState title="Ništa ne čeka" message="Nijedna stavka ne traži tvoj odgovor u ovom potezu." /> : null}
      <ul className="gs-dispatch-list">
        {rows.map((row) => (
          <li key={row.key}>
            <TaskTarget to={row.to} action={row.action} onOpenInbox={onOpenInbox}
              onOpen={row.action?.type === 'dispatch' ? undefined : onClose}>
              <strong>{row.title}</strong>
              <span>{[...row.states.map((state) => state.name), describeRowDeadline(row) || row.detail, row.label].filter(Boolean).join(' · ')}</span>
            </TaskTarget>
          </li>
        ))}
      </ul>
    </>
  );
}

function DecisionList({ simulationId, origin, groups, unDecisions, onOpenDecision, onClose }) {
  return (
    <ul className="gs-dispatch-list">
      {unDecisions.map((resolution) => (
        <li key={`un-${resolution.id}`}>
          <GameButton className="gs-dispatch-un" variant="ghost" onClick={onClose} to={unResolutionHref(simulationId, resolution, origin)}>
            <strong>#{resolution.resolutionNumber} · {resolution.title}</strong>
            <span>UN · čeka glas</span>
          </GameButton>
        </li>
      ))}
      {groups.map(([decision, ...others]) => (
        <li key={decision.id}>
          <button type="button" onClick={() => onOpenDecision(decision.id)}>
            <strong>{others.length ? `Zahtjevi republika: ${others.length + 1}` : decision.summary || decision.kind}</strong>
            <span>{decision.stateName ?? `Država #${decision.stateId}`} · {resolveMandatePostLabel(decision.post)} · ističe u potezu {decision.expiresTurn}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}

function DispatchDrawer({ drawerRef, simulationId, tasks, count, groups, unDecisions, error, onOpenDecision, onOpenInbox, onClose }) {
  const uiStyle = useUiStyle();
  const { pathname, search } = useLocation();
  const origin = unDispatchOrigin(pathname, search);
  return (
    <aside ref={drawerRef} id="gs-dispatch-drawer" className="gs-dispatch-drawer" role="dialog"
      data-game-drawer="" data-ui-style={uiStyle ?? undefined} aria-label="Depeše" tabIndex={-1}>
      <ExitMotion target={drawerRef} kind="drawer" />
      <header className="gs-dispatch-head">
        <span className="ui-eyebrow">{tasks ? 'Za ovaj potez' : 'Odluke na čekanju'}</span>
        <h2 className="ui-title">Depeše</h2>
        <button type="button" className="ui-modal-close" onClick={onClose} aria-label="Zatvori">ESC</button>
      </header>
      {error ? <p className="form-message error" role="alert">{error}</p> : null}
      {tasks ? <TaskList tasks={tasks} simulationId={simulationId} origin={origin} onOpenInbox={onOpenInbox} onClose={onClose} /> : null}
      {!tasks && count === 0 ? <EmptyState title="Nema depeša" message="Sve odluke tvojih država su riješene." /> : null}
      {!tasks && count > 0 ? (
        <DecisionList simulationId={simulationId} origin={origin} groups={groups} unDecisions={unDecisions} onOpenDecision={onOpenDecision} onClose={onClose} />
      ) : null}
    </aside>
  );
}

export default DispatchDrawer;
