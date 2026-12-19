import { useState } from 'react';
import { takeOverConfederationMember } from '../../api/simulationMultiplayerApi';
import { GameButton, GamePanel } from '../ui';

// Jednokratni prelaz KF -> AI republika u SP/MP (REQ-SW-612); prikazuje se u traci igraca na stranici drzave (REQ-SW-613).
function ConfederationTakeoverPanel({ simulationId, takeover, onDone }) {
  const [memberStateId, setMemberStateId] = useState(String(takeover?.members?.[0]?.stateId ?? ''));
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (!takeover?.available || !takeover.members?.length) return null;

  async function submit() {
    setBusy(true);
    setError('');
    try {
      const result = await takeOverConfederationMember(simulationId, Number(memberStateId));
      await onDone?.(result);
    } catch (err) {
      setError(err.message || 'Preuzimanje nije uspjelo.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <GamePanel className="player-state-takeover" eyebrow="Jednom u partiji" title="Preuzmi republiku" accent="copper" chamfered={false}>
      <p className="player-state-takeover-copy">
        Vodiš {takeover.confederationName}. Možeš jednom preći na republiku kojom upravlja njena vlada; konfederaciju tada preuzima njena vlada.
      </p>
      <label className="player-state-takeover-label">
        Republika
        <select value={memberStateId} onChange={(event) => setMemberStateId(event.target.value)} disabled={busy}>
          {takeover.members.map((member) => (
            <option key={member.stateId} value={member.stateId}>{member.name}</option>
          ))}
        </select>
      </label>
      {error ? <p className="form-message error" role="alert">{error}</p> : null}
      <GameButton variant="primary" disabled={busy || !memberStateId} onClick={submit}>
        {busy ? 'Preuzimanje…' : 'Preuzmi republiku'}
      </GameButton>
    </GamePanel>
  );
}

export default ConfederationTakeoverPanel;
