import { useRef, useState } from 'react';
import { markPlayerNotReady, markPlayerReady } from '../api/simulationMultiplayerApi';
import { useMultiplayer } from '../context/MultiplayerContext';

// Spremnost igraca (REQ-SW-232, REQ-SW-580): oznaci/povuci spremnost; poslednji spreman pokrece potez na backendu.
function useReadyToggle() {
  const { simulationId, player, status, setStatus } = useMultiplayer();
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState('');
  const inFlight = useRef(false);
  const isReady = Boolean(status?.players.find((entry) => entry.id === player?.id)?.ready);

  const toggle = async () => {
    if (inFlight.current || !player) return;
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

  return {
    toggle, isReady, isBusy, error, canAct: Boolean(player),
    readyCount: status?.players.filter((entry) => entry.ready).length ?? 0,
    total: status?.players.length ?? 0
  };
}

export default useReadyToggle;
