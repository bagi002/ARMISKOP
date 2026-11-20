import { useState } from 'react';
import { answerPendingDecision } from '../../api/simulationGovernmentApi';
import { resolveMandatePostLabel } from '../../utils/governmentEngine';
import PendingDecisionActions from './PendingDecisionActions';

// Traka "Odluke koje cekaju potvrdu" (REQ-SW-378, REQ-SW-380, REQ-SW-524).
function PendingDecisionsBar({ simulationId, stateId, decisions, canEdit, onAnswered }) {
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState('');
  if (!decisions?.length) return null;

  const answer = async (decision, kind, extras = {}) => {
    setBusyId(decision.id);
    try {
      await answerPendingDecision(simulationId, stateId, decision.id, kind, extras);
      setError('');
      onAnswered?.();
    } catch (answerError) {
      setError(answerError.message);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section className="gov-pending">
      <h3>Odluke koje cekaju potvrdu</h3>
      <ul>
        {decisions.map((decision) => (
          <li key={decision.id}>
            <div>
              <strong>{decision.summary || decision.kind}</strong>
              <small>{resolveMandatePostLabel(decision.post)} · istice u obracunu poteza {decision.expiresTurn}</small>
            </div>
            <PendingDecisionActions
              decision={decision}
              busy={busyId !== null}
              canEdit={canEdit}
              onAnswer={(kind, extras) => answer(decision, kind, extras)}
            />
          </li>
        ))}
      </ul>
      {error ? <p className="form-message error">{error}</p> : null}
    </section>
  );
}

export default PendingDecisionsBar;
