import { useState } from 'react';
import { answerPendingDecision } from '../../api/simulationGovernmentApi';
import { resolveMandatePostLabel } from '../../utils/governmentEngine';

// Traka "Odluke koje cekaju potvrdu" na vrhu kartice Vlada (REQ-SW-378, REQ-SW-380); prikazuje se samo kada ima zapisa.
function PendingDecisionsBar({ simulationId, stateId, decisions, canEdit, onAnswered }) {
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState('');
  if (!decisions?.length) return null;

  const answer = async (decision, kind) => {
    setBusyId(decision.id);
    try {
      await answerPendingDecision(simulationId, stateId, decision.id, kind);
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
            {canEdit ? (
              <div className="gov-pending-actions">
                <button type="button" className="button primary" disabled={busyId !== null} onClick={() => answer(decision, 'confirm')}>Potvrdi</button>
                <button type="button" className="button ghost" disabled={busyId !== null} onClick={() => answer(decision, 'reject')}>Odbij</button>
              </div>
            ) : null}
          </li>
        ))}
      </ul>
      {error ? <p className="form-message error">{error}</p> : null}
    </section>
  );
}

export default PendingDecisionsBar;
