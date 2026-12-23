import { useCallback, useEffect, useRef } from 'react';
import { fetchSimulationById } from '../api/simulationsApi';
import { announceTurnAdvanced } from '../utils/chronicleUi';
import { playSound } from '../utils/gameSound';
import { TURN_REFRESH_EVENT } from '../utils/multiplayerSeat';
import { loadWithDeadline } from '../utils/recordPoller';
import { SIMULATION_TIMEOUT_MS } from '../utils/softRefreshUi';

// Meko osvjezavanje posle poteza u partiji sa igracima (REQ-SW-577, REQ-SW-619), umjesto punog reload-a stranice:
// vlasnistvo -> svjeza simulacija -> ponovo montiran sadrzaj -> potvrda poteza -> hronika i red odluka.
// Ruta, sjediste i otvoren inbox predloga (u kontekstu) ostaju. Dok potez nije potvrdjen kontrola poteza ne salje novi;
// greska ili istek roka (turnLoadFailed) nude ponovni pokusaj na kontroli i u baneru "Novi potez" (REQ-SW-1213).
function useSeatTurnRefresh(simulationId, multiplayer, onAdvanced) {
  const running = useRef(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  const { turnChanged, acknowledgeTurn, reloadOwnership, setTurnLoadFailed } = multiplayer;
  const latest = useRef(null);
  latest.current = { turnNumber: multiplayer.status?.turnNumber ?? null, onAdvanced };

  const refresh = useCallback(async () => {
    if (running.current) return;
    running.current = true;
    setTurnLoadFailed?.(false);
    try {
      let turnNumber;
      // Potez koji stigne tokom ucitavanja (npr. odigran u drugom prozoru) ucitava se odmah poslije ovog.
      do {
        turnNumber = latest.current.turnNumber;
        const simulation = await loadWithDeadline(async (signal) => {
          await reloadOwnership?.();
          if (signal.aborted || !mounted.current) throw new Error('Zahtjev je prekinut.');
          return fetchSimulationById(simulationId, { signal });
        }, { timeoutMs: SIMULATION_TIMEOUT_MS });
        if (!mounted.current) return;
        latest.current.onAdvanced(simulation);
        acknowledgeTurn?.(turnNumber);
        announceTurnAdvanced(simulationId);
      } while (latest.current.turnNumber !== turnNumber);
    } catch {
      setTurnLoadFailed?.(true);
    } finally {
      running.current = false;
    }
  }, [acknowledgeTurn, reloadOwnership, setTurnLoadFailed, simulationId]);

  useEffect(() => {
    if (!turnChanged) return;
    // Igrač je u drugoj kartici pregledača: novi potez u Mrežnoj igri javlja sat (REQ-SW-1413).
    if (globalThis.document?.hidden) playSound('turn');
    refresh();
  }, [turnChanged]); // eslint-disable-line react-hooks/exhaustive-deps

  // "Osvjezi odmah" sa bannera (sadrzaj ekrana) trazi ponovni pokusaj preko dogadjaja.
  useEffect(() => {
    globalThis.addEventListener(TURN_REFRESH_EVENT, refresh);
    return () => globalThis.removeEventListener(TURN_REFRESH_EVENT, refresh);
  }, [refresh]);

  return refresh;
}

export default useSeatTurnRefresh;
