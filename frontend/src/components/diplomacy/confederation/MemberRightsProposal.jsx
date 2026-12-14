import { useState } from 'react';
import { openConfederationRightsProposal } from '../../../api/simulationConfederationMembershipApi';
import { answerPendingDecision } from '../../../api/simulationGovernmentApi';
import RightsProposeActions from '../../government/RightsProposeActions';
import { GameButton, GameModal } from '../../ui';

function MemberRightsProposal({ simulationId, stateId, pending, onChanged }) {
  const [decision, setDecision] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function open() {
    setBusy(true);
    setError('');
    try {
      setDecision(await openConfederationRightsProposal(simulationId, stateId));
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  }

  async function answer(action, extras) {
    setBusy(true);
    setError('');
    try {
      const result = await answerPendingDecision(simulationId, stateId, decision.id, action, extras);
      const resolved = result.recent?.find(({ id }) => id === decision.id);
      setDecision(null);
      if (resolved?.status === 'failed') setError(resolved.resultNote);
      await onChanged?.();
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <GameButton disabled={busy || pending} onClick={open}>Predloži uslove konfederaciji</GameButton>
      {!decision && error ? <p className="form-message error" role="alert">{error}</p> : null}
      {decision ? (
        <GameModal isOpen title="Predlog uslova konfederaciji" onClose={busy ? undefined : () => setDecision(null)}>
          <RightsProposeActions decision={decision} busy={busy} onAnswer={answer} />
          {error ? <p className="form-message error" role="alert">{error}</p> : null}
        </GameModal>
      ) : null}
    </>
  );
}

export default MemberRightsProposal;
