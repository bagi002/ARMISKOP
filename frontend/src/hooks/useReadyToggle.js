import { useRef, useState } from 'react';
import { markPlayerNotReady, markPlayerReady } from '../api/simulationMultiplayerApi';
import { useMultiplayer } from '../context/MultiplayerContext';

// Spremnost igraca (REQ-SW-232, REQ-SW-580): oznaci/povuci spremnost; poslednji spreman pokrece potez na backendu.
// markReady uvijek salje spremnost: SP njime ponavlja potez ciji obracun nije uspio (REQ-SW-953).
function useReadyToggle() {
  const { simulationId, player, status, setStatus } = useMultiplayer();
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState('');
  const inFlight = useRef(false);
  const isReady = Boolean(status?.players.find((entry) => entry.id === player?.id)?.ready);

  const send = async (nextReady) => {
    if (inFlight.current || !player) return;
    inFlight.current = true;
    setIsBusy(true);
    setError('');
    try {
      const result = await (nextReady ? markPlayerReady(simulationId) : markPlayerNotReady(simulationId));
      setStatus(result.status);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      inFlight.current = false;
      setIsBusy(false);
    }
  };

  return {
    toggle: () => send(!isReady),
    markReady: () => send(true),
    isProcessing: Boolean(status?.processing),
    isReady, isBusy, error, canAct: Boolean(player),
    readyCount: status?.players.filter((entry) => entry.ready).length ?? 0,
    total: status?.players.length ?? 0
  };
}

export default useReadyToggle;
