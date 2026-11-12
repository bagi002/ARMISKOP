import { useCallback, useEffect, useState } from 'react';
import { fetchLatestChronicle } from '../api/simulationChronicleApi';
import { useMultiplayer } from '../context/MultiplayerContext';
import { TURN_ADVANCED_EVENT, readChronicleMarker, writeChronicleMarker } from '../utils/chronicleUi';

// Najnovije izdanje se otvara kada je novije od procitanog; prva poseta samo pamti trenutno izdanje.
function useChronicleAutoOpen(simulationId) {
  const multiplayer = useMultiplayer();
  const playerId = multiplayer.player?.id ?? null;
  const statusTurn = multiplayer.status?.turnNumber ?? null;
  const [edition, setEdition] = useState(null);

  const check = useCallback(async () => {
    try {
      const latest = await fetchLatestChronicle(simulationId);
      if (!latest) return;
      const marker = readChronicleMarker(simulationId, playerId);
      if (marker === null) {
        writeChronicleMarker(simulationId, playerId, latest.turnNumber);
        return;
      }
      if (latest.turnNumber > marker) setEdition(latest);
    } catch {
      // Hronika je dopunska; neuspelo citanje ne prekida igru.
    }
  }, [playerId, simulationId]);

  useEffect(() => {
    setEdition(null);
    check();
  }, [check, statusTurn]);

  useEffect(() => {
    const onAdvanced = (event) => {
      if (event.detail.simulationId === Number(simulationId)) check();
    };
    globalThis.addEventListener(TURN_ADVANCED_EVENT, onAdvanced);
    return () => globalThis.removeEventListener(TURN_ADVANCED_EVENT, onAdvanced);
  }, [check, simulationId]);

  const close = useCallback(() => {
    if (edition) writeChronicleMarker(simulationId, playerId, edition.turnNumber);
    setEdition(null);
  }, [edition, playerId, simulationId]);

  return { edition, close };
}

export default useChronicleAutoOpen;
