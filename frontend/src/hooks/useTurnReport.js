import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { fetchTurnReport } from '../api/simulationMultiplayerApi';
import { TURN_ADVANCED_EVENT } from '../utils/chronicleUi';
import { CHRONICLE_SELECTOR } from '../utils/turnTransitionUi';
import {
  CHRONICLE_DEADLINE_MS, CHRONICLE_SETTLED_EVENT, readReportMarker, shouldOpenReport, writeReportMarker
} from '../utils/turnReport/turnReportFlow';

const EMPTY = { status: 'loading', report: null, error: '' };

// Izvještaj posljednjeg poteza za igrača (REQ-SW-1383). Poslije poteza sačeka prikaz na mapi i Hroniku, pa se otvori i
// ostaje dok ga igrač ne zatvori; onLoaded javlja učitan izvještaj velikom trenutku (REQ-SW-1439); zatvoren izvještaj se poslije osvježavanja ne otvara sam.
function useTurnReport(simulationId, multiplayer, { isHolding = false, isAutomatic = true, onLoaded, isMomentHolding = false } = {}) {
  const playerId = multiplayer.usesSeats && !multiplayer.isLoading ? multiplayer.player?.id ?? null : null;
  const isEnabled = playerId !== null;
  const [record, setRecord] = useState(EMPTY);
  const [isChecking, setChecking] = useState(true);
  const [waitingTurn, setWaitingTurn] = useState(null);
  const [isSettled, setSettled] = useState(false);
  const [isOpen, setOpen] = useState(false);
  const run = useRef(0);
  const fresh = useRef(false);
  const automatic = useRef(isAutomatic);
  automatic.current = isAutomatic;
  const announce = useRef(onLoaded);
  announce.current = onLoaded;

  const load = useCallback(async () => {
    run.current += 1;
    const id = run.current;
    setRecord((current) => ({ ...current, status: 'loading', error: '' }));
    try {
      const report = await fetchTurnReport(simulationId);
      if (id !== run.current) return { isLoaded: false, isStale: true };
      setRecord({ status: 'ready', report, error: '' });
      return { isLoaded: true, report };
    } catch (error) {
      if (id === run.current) setRecord((current) => ({ ...current, status: 'error', error: error?.message || 'Izvještaj trenutno nije dostupan.' }));
      return { isLoaded: false, isStale: id !== run.current };
    } finally {
      if (id === run.current) setChecking(false);
    }
  }, [simulationId]);

  const check = useCallback(async () => {
    const { isLoaded, isStale, report } = await load();
    if (!isStale && !isLoaded) announce.current?.(undefined, false);
    if (!isLoaded) return;
    if (!isStale) announce.current?.(report, fresh.current);
    if (!report) {
      // Prije prvog izvještaja pamti se početak, da se prvi otvori i kad se stranica u međuvremenu osvježi.
      if (readReportMarker(simulationId, playerId) === null) writeReportMarker(simulationId, playerId, 0);
      return;
    }
    const isFreshTurn = fresh.current;
    fresh.current = false;
    if (automatic.current && shouldOpenReport({ turnNumber: report.turnNumber, marker: readReportMarker(simulationId, playerId), isFreshTurn })) {
      setWaitingTurn(report.turnNumber);
    } else writeReportMarker(simulationId, playerId, report.turnNumber);
  }, [load, playerId, simulationId]);

  useEffect(() => {
    if (!isEnabled) return undefined;
    setRecord(EMPTY);
    setChecking(true);
    setWaitingTurn(null);
    setSettled(false);
    setOpen(false);
    check();
    const onAdvanced = (event) => {
      if (Number(event.detail?.simulationId) === Number(simulationId)) check();
    };
    const onSettled = (event) => {
      if (Number(event.detail?.simulationId) === Number(simulationId)) setSettled(true);
    };
    globalThis.addEventListener(TURN_ADVANCED_EVENT, onAdvanced);
    globalThis.addEventListener(CHRONICLE_SETTLED_EVENT, onSettled);
    return () => {
      run.current += 1;
      globalThis.removeEventListener(TURN_ADVANCED_EVENT, onAdvanced);
      globalThis.removeEventListener(CHRONICLE_SETTLED_EVENT, onSettled);
    };
  }, [check, isEnabled, simulationId]);

  useEffect(() => {
    if (waitingTurn === null || isHolding) return undefined;
    if (isSettled) {
      setWaitingTurn(null);
      setOpen(true);
      return undefined;
    }
    const timer = setTimeout(() => {
      if (!document.querySelector(CHRONICLE_SELECTOR)) setSettled(true);
    }, CHRONICLE_DEADLINE_MS);
    return () => clearTimeout(timer);
  }, [isHolding, isSettled, waitingTurn]);

  // Ljuska javlja novi potez prije nego što se njegov izvještaj učita, pa se do tada ništa ne otvara preko reda.
  const expect = useCallback(() => {
    fresh.current = true;
    setChecking(true);
    setSettled(false);
    setOpen(false);
  }, []);
  const open = useCallback(() => {
    setOpen(true);
    if (record.status === 'error') load();
  }, [load, record.status]);
  const close = useCallback(() => {
    if (record.report) writeReportMarker(simulationId, playerId, record.report.turnNumber);
    setOpen(false);
  }, [playerId, record.report, simulationId]);

  // U mrežnoj igri novi potez prvo javi stanje partije, a ljuska ga tek onda učita.
  const isTurnLoading = Boolean(multiplayer.turnChanged && !multiplayer.turnLoadFailed);
  const isBlocking = isEnabled && (isTurnLoading || isChecking || waitingTurn !== null || isOpen);
  const coveredTurn = isEnabled ? record.report?.turnNumber ?? null : null;
  const controls = useMemo(() => (isEnabled ? { isBlocking, isOpen, isMomentHolding, coveredTurn, open, record, reload: load } : null), [coveredTurn, isBlocking, isEnabled, isMomentHolding, isOpen, load, open, record]);
  return {
    controls, expect, close, reload: load, record, isOpen: isEnabled && isOpen,
    // Kratki sažetak poteza ostaje samo tamo gdje izvještaja nema: u GM partiji i kad se nije učitao.
    hidesSummary: isEnabled && (isChecking || (record.status === 'ready' && record.report !== null))
  };
}

export default useTurnReport;
