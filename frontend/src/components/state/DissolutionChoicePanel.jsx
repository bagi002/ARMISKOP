import { useState } from 'react';
import { chooseDissolutionState } from '../../api/simulationMultiplayerApi';
import { GameButton, GamePanel } from '../ui';

// Izbor republike poslije mirnog raspuštanja KF koju je igrač vodio (REQ-SW-1319): jednom, do isteka roka.
function DissolutionChoicePanel({ simulationId, choice, onDone }) {
  const [stateId, setStateId] = useState(String(choice?.options?.[0]?.stateId ?? ''));
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [isClosed, setClosed] = useState(false);

  if (isClosed || !choice?.available || !choice.options?.length) return null;

  async function submit(target) {
    setBusy(true);
    setError('');
    try {
      const result = await chooseDissolutionState(simulationId, target);
      setClosed(true);
      await onDone?.(result);
    } catch (err) {
      setError(err.message || 'Izbor republike nije sačuvan.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <GamePanel className="player-state-takeover dissolution-choice" eyebrow={`Do poteza ${choice.expiresTurn}`}
      title="Izaberi republiku" accent="copper" chamfered={false}>
      <p className="player-state-takeover-copy">
        {choice.confederationName} je mirno raspuštena i sada vodiš pravnog nasljednika. Možeš jednom preći na drugu
        bivšu republiku kojom upravlja njena vlada; država koju ostavljaš prelazi na svoju vladu.
      </p>
      <label className="player-state-takeover-label">
        Republika
        <select value={stateId} onChange={(event) => setStateId(event.target.value)} disabled={busy}>
          {choice.options.map((option) => <option key={option.stateId} value={option.stateId}>{option.name}</option>)}
        </select>
      </label>
      {error ? <p className="form-message error" role="alert">{error}</p> : null}
      <div className="dissolution-choice-actions">
        <GameButton variant="primary" disabled={busy || !stateId} onClick={() => submit(Number(stateId))}>
          {busy ? 'Prelazak…' : 'Preuzmi republiku'}
        </GameButton>
        <GameButton variant="ghost" disabled={busy} onClick={() => submit(null)}>Ostajem</GameButton>
      </div>
    </GamePanel>
  );
}

export default DissolutionChoicePanel;
