import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchLatestChronicle } from '../api/simulationChronicleApi';
import { useMultiplayer } from '../context/MultiplayerContext';
import { useTurnReplayControls } from '../context/TurnReplayContext';
import { TURN_ADVANCED_EVENT, readChronicleMarker, writeChronicleMarker } from '../utils/chronicleUi';
import { chronicleOpening } from '../utils/screenPreferences';
import { invalidateSimulationCache, readSharedRecord, writeSharedRecord } from '../utils/simulationSharedCache';
import { useTurnReportControls } from '../context/TurnReportContext';
import { announceChronicleSettled } from '../utils/turnReport/turnReportFlow';
import { announceChronicleOpened } from '../utils/turnTransitionUi';

// Najnovije izdanje se otvara kada je novije od procitanog; prva poseta samo pamti trenutno izdanje.
// Potez se objavljuje tek po zavrsenom obracunu, pa se novine otvaraju odmah (REQ-SW-665),
// a kad potez ima promjene na mapi, čim se njihov prikaz završi (REQ-SW-1378) i zatvori veliki trenutak (REQ-SW-1439). Već otvorene novine se ne sklanjaju.
// Kad su zatvorene ili novog izdanja nema, javljaju izvještaju poteza da može da se otvori (REQ-SW-1383).
// Uz izbor „Samo obavijesti“ novine se ne otvaraju: `onNotice(edition)` dobija novo izdanje jednom (REQ-SW-1456).
function useChronicleAutoOpen(simulationId, { onNotice } = {}) {
  const notice = useRef(onNotice);
  notice.current = onNotice;
  const multiplayer = useMultiplayer();
  const playerId = multiplayer.player?.id ?? null;
  const statusTurn = multiplayer.status?.turnNumber ?? null;
  const isReplayHolding = Boolean(useTurnReplayControls()?.isHolding);
  const report = useTurnReportControls();
  const isHolding = Boolean(report?.isOpen || report?.isMomentHolding) || isReplayHolding;
  const run = useRef(0);
  const prevTurn = useRef(statusTurn);
  const [edition, setEdition] = useState(null);
  const [isOpen, setOpen] = useState(false);

  const check = useCallback(async ({ force = false } = {}) => {
    run.current += 1;
    const id = run.current;
    if (force) invalidateSimulationCache(simulationId, ['latestChronicle']);
    let latest = null;
    const cached = force ? null : readSharedRecord('latestChronicle', simulationId, playerId);
    if (cached) {
      latest = cached.edition;
    } else {
      try {
        latest = await fetchLatestChronicle(simulationId);
        writeSharedRecord('latestChronicle', simulationId, { edition: latest ?? null }, playerId);
      } catch {
        // Hronika je dopunska; neuspelo citanje ne prekida igru.
      }
    }
    if (id !== run.current) return;
    const marker = readChronicleMarker(simulationId, playerId);
    if (latest && marker === null) writeChronicleMarker(simulationId, playerId, latest.turnNumber);
    const isNew = Boolean(latest) && marker !== null && latest.turnNumber > marker;
    if (isNew && chronicleOpening.get() === 'open') {
      setEdition(latest);
      return;
    }
    if (isNew) {
      writeChronicleMarker(simulationId, playerId, latest.turnNumber);
      notice.current?.(latest);
    }
    announceChronicleSettled(simulationId);
  }, [playerId, simulationId]);

  useEffect(() => {
    const turnChanged = prevTurn.current !== null && statusTurn !== null && prevTurn.current !== statusTurn;
    prevTurn.current = statusTurn;
    setEdition(null);
    setOpen(false);
    check({ force: turnChanged });
  }, [check, statusTurn]);

  useEffect(() => {
    if (edition && !isHolding) setOpen(true);
  }, [edition, isHolding]);

  useEffect(() => {
    if (edition && isOpen) announceChronicleOpened();
  }, [edition, isOpen]);

  useEffect(() => {
    const onAdvanced = (event) => {
      if (event.detail.simulationId === Number(simulationId)) check({ force: true });
    };
    globalThis.addEventListener(TURN_ADVANCED_EVENT, onAdvanced);
    return () => globalThis.removeEventListener(TURN_ADVANCED_EVENT, onAdvanced);
  }, [check, simulationId]);

  useEffect(() => () => {
    invalidateSimulationCache(simulationId, ['latestChronicle']);
  }, [simulationId]);

  const close = useCallback(() => {
    if (edition) writeChronicleMarker(simulationId, playerId, edition.turnNumber);
    setEdition(null);
    setOpen(false);
    announceChronicleSettled(simulationId);
  }, [edition, playerId, simulationId]);

  return { edition: isOpen ? edition : null, close };
}

export default useChronicleAutoOpen;
