import { useRef, useState } from 'react';
import { markPlayerNotReady, markPlayerReady } from '../../api/simulationMultiplayerApi';
import { useMultiplayer } from '../../context/MultiplayerContext';

function MultiplayerReadyButton({ className = 'button primary next-turn-button' }) {
  const { simulationId, player, status, setStatus } = useMultiplayer();
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState('');
  const inFlight = useRef(false);
  const isReady = Boolean(status?.players.find((entry) => entry.id === player?.id)?.ready);
  const readyCount = status?.players.filter((entry) => entry.ready).length ?? 0;
  const total = status?.players.length ?? 0;

  const toggle = async (event) => {
    if (event?.detail > 1 || inFlight.current || isBusy || !player) return;
    inFlight.current = true;
    setIsBusy(true);
    setError('');
    try {
      const result = await (isReady ? markPlayerNotReady(simulationId) : markPlayerReady(simulationId));
      setStatus(result.status);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      inFlight.current = false;
      setIsBusy(false);
    }
  };

  return (
    <span className="multiplayer-ready">
      <button type="button" className={`${className} ${isReady ? 'is-ready' : ''}`} onClick={toggle} disabled={isBusy || !player}>
        {isBusy ? 'Obrada...' : isReady ? `Spreman ✓ (${readyCount}/${total}) · povuci` : `Sledeci potez (${readyCount}/${total} spremno)`}
      </button>
      {error ? <span className="form-message error">{error}</span> : null}
    </span>
  );
}

export default MultiplayerReadyButton;
