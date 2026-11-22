import { useCallback, useEffect, useRef } from 'react';
import { fetchSimulationById } from '../api/simulationsApi';
import { announceTurnAdvanced } from '../utils/chronicleUi';
import { TURN_REFRESH_EVENT } from '../utils/multiplayerSeat';

// Meko osvjezavanje posle poteza u partiji sa igracima (REQ-SW-577, REQ-SW-619), umjesto punog reload-a stranice:
// vlasnistvo -> svjeza simulacija -> ponovo montiran sadrzaj -> potvrda poteza -> hronika i red odluka.
// Ruta, sjediste i otvoren inbox predloga (u kontekstu) ostaju. Ako ucitavanje ne uspije, potez ostaje
// nepotvrdjen i banner "Novi potez" nudi ponovni pokusaj (refresh).
function useSeatTurnRefresh(simulationId, multiplayer, onAdvanced) {
  const running = useRef(false);
  const { turnChanged, acknowledgeTurn, reloadOwnership } = multiplayer;

  const refresh = useCallback(async () => {
    if (running.current) return;
    running.current = true;
    try {
      await reloadOwnership?.();
      onAdvanced(await fetchSimulationById(simulationId));
      acknowledgeTurn?.();
      announceTurnAdvanced(simulationId);
    } catch {
      // Banner ostaje sa dugmetom za ponovni pokusaj.
    } finally {
      running.current = false;
    }
  }, [acknowledgeTurn, onAdvanced, reloadOwnership, simulationId]);

  useEffect(() => {
    if (turnChanged) refresh();
  }, [turnChanged]); // eslint-disable-line react-hooks/exhaustive-deps

  // "Osvjezi odmah" sa bannera (sadrzaj ekrana) trazi ponovni pokusaj preko dogadjaja.
  useEffect(() => {
    globalThis.addEventListener(TURN_REFRESH_EVENT, refresh);
    return () => globalThis.removeEventListener(TURN_REFRESH_EVENT, refresh);
  }, [refresh]);

  return refresh;
}

export default useSeatTurnRefresh;
