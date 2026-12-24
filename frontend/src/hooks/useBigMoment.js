import { useCallback, useEffect, useMemo, useState } from 'react';
import { resolveCurrentMonthName } from '../utils/simulationDate';
import { MARKER_NAME, MOMENT_DEADLINE_MS } from '../utils/turnReport/bigMomentUi';
import { readReportMarker, shouldOpenReport, writeReportMarker } from '../utils/turnReport/turnReportFlow';
import { CHRONICLE_SELECTOR } from '../utils/turnTransitionUi';

// Veliki trenutak poteza (REQ-SW-1439): najviše jedan po potezu, poslije prikaza na mapi i prije Hronike. Podatak stiže sa
// izvještajem poteza (`offer`). Potez se pamti čim je trenutak ponuđen, pa ga osvježavanje stranice ne ponavlja.
function useBigMoment(simulationId, multiplayer, { isHolding = false, isAutomatic = true } = {}) {
  const playerId = multiplayer.usesSeats && !multiplayer.isLoading ? multiplayer.player?.id ?? null : null;
  const isEnabled = playerId !== null && isAutomatic;
  const [isWaiting, setWaiting] = useState(false);
  const [pending, setPending] = useState(null);

  const expect = useCallback(() => {
    setPending(null);
    setWaiting(true);
  }, []);
  useEffect(expect, [expect, playerId, simulationId]);
  useEffect(() => {
    if (!isWaiting) return undefined;
    const timer = setTimeout(() => setWaiting(false), MOMENT_DEADLINE_MS);
    return () => clearTimeout(timer);
  }, [isWaiting]);

  const offer = useCallback((report, isFreshTurn) => {
    setWaiting(false);
    // Bez izvještaja (undefined) nema ni trenutka; null znači da nijedan potez još nije obračunat.
    if (playerId === null || report === undefined) return;
    const marker = readReportMarker(simulationId, playerId, MARKER_NAME);
    if (!report) {
      if (marker === null) writeReportMarker(simulationId, playerId, 0, MARKER_NAME);
      return;
    }
    const isNew = shouldOpenReport({ turnNumber: report.turnNumber, marker, isFreshTurn });
    if (marker !== report.turnNumber) writeReportMarker(simulationId, playerId, report.turnNumber, MARKER_NAME);
    // Preko već otvorenih novina se ne otvara; isti događaj je u izvještaju.
    if (isEnabled && isNew && report.moment && !document.querySelector(CHRONICLE_SELECTOR)) {
      setPending({ ...report.moment, dateLabel: report.month ? `${resolveCurrentMonthName(report.month)} ${report.year}` : '' });
    }
  }, [isEnabled, playerId, simulationId]);
  const close = useCallback(() => setPending(null), []);

  const isTurnLoading = Boolean(multiplayer.turnChanged && !multiplayer.turnLoadFailed);
  const isBusy = isEnabled && (isTurnLoading || isWaiting || pending !== null);
  return useMemo(() => ({ expect, offer, close, isHolding: isBusy, shown: isEnabled && !isHolding ? pending : null }),
    [close, expect, isBusy, isEnabled, isHolding, offer, pending]);
}

export default useBigMoment;
