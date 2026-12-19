import { useState } from 'react';
import { fetchAlliedDeployments, returnUnitFromAlly, sendUnitToAlly } from '../../api/simulationAlliedDeploymentApi';
import { buildReturnConfirmation, buildSendConfirmation, describeDeployment, resolveSendBlocker } from '../../utils/alliedDeploymentUi';
import { useConfirm } from '../ui';

// Slanje izabrane jedinice savezniku i povratak na istom mjestu (REQ-SW-936, REQ-SW-937, REQ-SW-939).
function MapUnitDeployment({ simulationId, node, canCommand, isBusy, onRun }) {
  const confirm = useConfirm();
  const [allies, setAllies] = useState(null);
  const [recipientId, setRecipientId] = useState('');
  const { deployment } = node;

  if (deployment) {
    const giveBack = async () => {
      const details = { ...deployment, unitName: node.name, engagedBattleId: node.engagedBattleId };
      if (await confirm(buildReturnConfirmation(details))) onRun(() => returnUnitFromAlly(simulationId, deployment.senderStateId, deployment.id));
    };
    return (
      <div className="map-unit-deployment">
        <p className="muted-text">{describeDeployment(deployment, canCommand)}</p>
        {canCommand ? (
          <div className="map-unit-orders">
            <button type="button" disabled={isBusy} onClick={giveBack} title="Jedinica se odmah vraća u svoju državu, i iz bitke.">Vrati jedinicu</button>
          </div>
        ) : null}
      </div>
    );
  }
  if (!canCommand || node.type !== 'unit') return null;

  const blocker = resolveSendBlocker(node);
  const open = () => onRun(async () => {
    const result = await fetchAlliedDeployments(simulationId, node.stateId);
    setAllies(result.allies);
    setRecipientId(String(result.allies.find((ally) => !ally.blockedReason)?.id ?? ''));
  });
  const send = async () => {
    const ally = allies.find((entry) => String(entry.id) === recipientId);
    if (!ally || !(await confirm(buildSendConfirmation(node.name, ally.name)))) return;
    onRun(() => sendUnitToAlly(simulationId, node.stateId, { groupId: node.id, recipientStateId: ally.id }));
  };

  return (
    <div className="map-unit-deployment">
      {allies === null ? (
        <div className="map-unit-orders">
          <button type="button" disabled={isBusy || Boolean(blocker)} onClick={open}
            title={blocker ?? 'Jedinica ratuje za saveznika pod tvojom komandom, a tvoja država ne ulazi u rat.'}>Pošalji savezniku</button>
        </div>
      ) : null}
      {allies?.length === 0 ? <p className="muted-text">Nema države sa kojom postoji aktivan savez.</p> : null}
      {allies?.length ? (
        <>
          <label>
            Saveznik
            <select value={recipientId} onChange={(event) => setRecipientId(event.target.value)} disabled={isBusy}>
              {recipientId ? null : <option value="">Nijedan saveznik ne može primiti jedinicu</option>}
              {allies.map((ally) => (
                <option key={ally.id} value={ally.id} disabled={Boolean(ally.blockedReason)}>
                  {ally.name}{ally.blockedReason ? ` - ${ally.blockedReason}` : ''}
                </option>
              ))}
            </select>
          </label>
          <div className="map-unit-orders">
            <button type="button" disabled={isBusy || !recipientId || Boolean(blocker)} onClick={send} title={blocker ?? undefined}>Pošalji</button>
            <button type="button" disabled={isBusy} onClick={() => setAllies(null)}>Odustani</button>
          </div>
        </>
      ) : null}
    </div>
  );
}

export default MapUnitDeployment;
