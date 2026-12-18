import { useCallback, useEffect, useState } from 'react';
import { fetchAlliedDeployments, returnUnitFromAlly } from '../../api/simulationAlliedDeploymentApi';
import { buildReturnConfirmation } from '../../utils/alliedDeploymentUi';
import { GameButton, useConfirm } from '../ui';
import DashCard from './DashCard';

// Spisak jedinica poslatih saveznicima na stranici vojske (REQ-SW-937, REQ-SW-939, REQ-SW-940).
function AlliedDeploymentsList({ simulationId, active, ended, busy, onReturn }) {
  return (
    <>
      {active.length ? (
        <ul className="allied-deployment-list">
          {active.map((deployment) => (
            <li key={deployment.id}>
              <div>
                <strong>{deployment.unitName}</strong>
                <span className="ui-muted">
                  Ratuje za: {deployment.recipientName} · {Number(deployment.personnel).toLocaleString('sr-RS')} ljudi
                  {deployment.engagedBattleId ? ' · u bici' : ''}
                </span>
              </div>
              <GameButton variant="ghost" to={`/simulations/${simulationId}/map?unit=${deployment.groupId}`}>Na mapi</GameButton>
              <GameButton variant="ghost" disabled={busy} onClick={() => onReturn(deployment)}>Vrati jedinicu</GameButton>
            </li>
          ))}
        </ul>
      ) : <p className="ui-muted">Trenutno nema poslatih jedinica.</p>}
      {ended.length ? (
        <p className="ui-muted">
          Zavrseno: {ended.slice(0, 5).map((deployment) => `${deployment.unitName} (${deployment.recipientName}, potez ${deployment.endedTurn}: ${deployment.endReasonLabel})`).join('; ')}
        </p>
      ) : null}
    </>
  );
}

function AlliedDeploymentsCard({ simulationId, stateId, onDone }) {
  const confirm = useConfirm();
  const [data, setData] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      setData(await fetchAlliedDeployments(simulationId, stateId));
    } catch (err) {
      setError(err.message);
    }
  }, [simulationId, stateId]);
  useEffect(() => { load(); }, [load]);

  const giveBack = async (deployment) => {
    if (!(await confirm(buildReturnConfirmation(deployment)))) return;
    setBusy(true);
    setError('');
    try {
      await returnUnitFromAlly(simulationId, stateId, deployment.id);
      await load();
      onDone?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  if (!error && !data?.active.length && !data?.ended.length) return null;
  return (
    <DashCard title="Jedinice kod saveznika" meta={data?.active.length ? `${data.active.length} poslato` : null}>
      {data ? <AlliedDeploymentsList simulationId={simulationId} active={data.active} ended={data.ended} busy={busy} onReturn={giveBack} /> : null}
      {error ? <p className="so-note is-error" role="alert">{error}</p> : null}
    </DashCard>
  );
}

export { AlliedDeploymentsList };
export default AlliedDeploymentsCard;
