import { useCallback, useEffect, useState } from 'react';
import { fetchLatestChronicle } from '../api/simulationChronicleApi';
import { useMultiplayer } from '../context/MultiplayerContext';
import { useTurnReplayControls } from '../context/TurnReplayContext';
import { TURN_ADVANCED_EVENT, readChronicleMarker, writeChronicleMarker } from '../utils/chronicleUi';
import { announceChronicleOpened } from '../utils/turnTransitionUi';

// Najnovije izdanje se otvara kada je novije od procitanog; prva poseta samo pamti trenutno izdanje.
// Potez se objavljuje tek po zavrsenom obracunu, pa se novine otvaraju odmah (REQ-SW-665),
// a kad potez ima promjene na mapi, čim se njihov prikaz završi (REQ-SW-1378). Već otvorene novine se ne sklanjaju.
function useChronicleAutoOpen(simulationId) {
  const multiplayer = useMultiplayer();
  const playerId = multiplayer.player?.id ?? null;
  const statusTurn = multiplayer.status?.turnNumber ?? null;
  const isHolding = Boolean(useTurnReplayControls()?.isHolding);
  const [edition, setEdition] = useState(null);
  const [isOpen, setOpen] = useState(false);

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
    setOpen(false);
    check();
  }, [check, statusTurn]);

  useEffect(() => {
    if (edition && !isHolding) setOpen(true);
  }, [edition, isHolding]);

  useEffect(() => {
    if (edition && isOpen) announceChronicleOpened();
  }, [edition, isOpen]);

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
    setOpen(false);
  }, [edition, playerId, simulationId]);

  return { edition: isOpen ? edition : null, close };
}

export default useChronicleAutoOpen;
