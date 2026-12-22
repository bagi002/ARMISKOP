import { useState } from 'react';
import { takeOverConfederationMember } from '../../api/simulationMultiplayerApi';
import { GameButton, GameModal } from '../ui';

// Jednokratni prelaz KF -> AI republika u SP/MP (REQ-SW-612); sklopljen red na dnu Pregleda uz potvrdu (REQ-SW-1367).
function ConfederationTakeoverPanel({ simulationId, takeover, onDone }) {
  const members = takeover?.available ? takeover.members ?? [] : [];
  const [memberStateId, setMemberStateId] = useState(String(members[0]?.stateId ?? ''));
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (!members.length) return null;

  const selectedMember = members.find((member) => String(member.stateId) === memberStateId) ?? members[0];
  const selectedId = String(selectedMember.stateId);

  function openConfirm() {
    setError('');
    setConfirmOpen(true);
  }

  function closeConfirm() {
    if (!busy) setConfirmOpen(false);
  }

  async function submit() {
    setBusy(true);
    setError('');
    try {
      const result = await takeOverConfederationMember(simulationId, Number(selectedId));
      setConfirmOpen(false);
      await onDone?.(result);
    } catch (err) {
      setError(err.message || 'Preuzimanje nije uspjelo.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <details className="player-state-takeover ks-takeover-row">
      <summary>Preuzmi republiku (jednom u partiji)</summary>
      <div className="ks-takeover-body">
        <p className="player-state-takeover-copy">
          Vodiš {takeover.confederationName}. Možeš jednom preći na republiku kojom upravlja njena vlada; konfederaciju tada preuzima njena vlada i to se ne može vratiti.
        </p>
        <label className="player-state-takeover-label">
          Republika
          <select value={selectedId} onChange={(event) => setMemberStateId(event.target.value)} disabled={busy}>
            {members.map((member) => (
              <option key={member.stateId} value={member.stateId}>{member.name}</option>
            ))}
          </select>
        </label>
        {error && !confirmOpen ? <p className="form-message error" role="alert">{error}</p> : null}
        <div className="ks-takeover-actions">
          <GameButton variant="secondary" disabled={busy || !selectedId} onClick={openConfirm}>
            Preuzmi republiku
          </GameButton>
        </div>
      </div>
      <GameModal
        isOpen={confirmOpen}
        eyebrow="Jednom u partiji"
        title={`Preuzmi ${selectedMember.name}?`}
        onClose={closeConfirm}
        footer={(
          <>
            <GameButton variant="ghost" disabled={busy} onClick={closeConfirm} data-autofocus>
              Odustani
            </GameButton>
            <GameButton variant="danger" disabled={busy} onClick={submit}>
              {busy ? 'Preuzimanje…' : 'Potvrdi preuzimanje'}
            </GameButton>
          </>
        )}
      >
        <p className="ks-takeover-confirm-copy">
          Prelaziš na republiku <strong>{selectedMember.name}</strong>. Konfederaciju <strong>{takeover.confederationName}</strong> tada preuzima njena vlada i to se ne može vratiti.
        </p>
        {error ? <p className="form-message error" role="alert">{error}</p> : null}
      </GameModal>
    </details>
  );
}

export default ConfederationTakeoverPanel;
