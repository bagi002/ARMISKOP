import { useState } from 'react';
import {
  answerPendingDecision,
  deferPendingDecision
} from '../../api/simulationGovernmentApi';
import { resolveMandatePostLabel } from '../../utils/governmentEngine';
import PendingDecisionActions from './PendingDecisionActions';

// Jedna po jedna odluka posle sledeceg poteza za drzave bez AI saglasnosti (REQ-SW-534).
function PendingDecisionQueueModal({ simulationId, queue, onResolved, onClose }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const decision = queue[0] ?? null;
  if (!decision) return null;

  const remaining = queue.length;

  const finishCurrent = () => {
    onResolved(decision.id);
    setError('');
  };

  const answer = async (kind, extras = {}) => {
    setBusy(true);
    try {
      await answerPendingDecision(simulationId, decision.stateId, decision.id, kind, extras);
      finishCurrent();
    } catch (answerError) {
      setError(answerError.message);
    } finally {
      setBusy(false);
    }
  };

  const defer = async () => {
    setBusy(true);
    try {
      await deferPendingDecision(simulationId, decision.stateId, decision.id);
      finishCurrent();
    } catch (deferError) {
      setError(deferError.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="modal-overlay" role="presentation" onClick={busy ? undefined : onClose}>
      <section
        className="panel-card modal-card pending-decision-queue-modal"
        role="dialog"
        aria-modal="true"
        aria-label="Odluka na cekanju"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="modal-header">
          <h2>Odluka na cekanju</h2>
          <span className="muted-text">{remaining > 1 ? `Preostalo ${remaining}` : 'Poslednja'}</span>
        </div>
        <p className="muted-text">
          {decision.stateName ?? `Drzava #${decision.stateId}`} · {resolveMandatePostLabel(decision.post)}
          {' '}· istice u potezu {decision.expiresTurn}
        </p>
        <p><strong>{decision.summary || decision.kind}</strong></p>
        <PendingDecisionActions
          decision={decision}
          busy={busy}
          canEdit
          showDefer
          onAnswer={answer}
          onDefer={defer}
        />
        {error ? <p className="form-message error">{error}</p> : null}
      </section>
    </div>
  );
}

export default PendingDecisionQueueModal;
