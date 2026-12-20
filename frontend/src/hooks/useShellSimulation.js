import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchSimulationById } from '../api/simulationsApi';
import { createRecordPoller } from '../utils/recordPoller';
import { SIMULATION_TIMEOUT_MS } from '../utils/softRefreshUi';
import { UN_SNAPSHOT_CHANGED } from '../utils/unDeskUi';

// Potvrđeni potez ili radnja UN-a zamjenjuju ranije čitanje HUD-a (REQ-SW-572, REQ-SW-1306).
function useShellSimulation(simulationId) {
  const [simulation, setSimulation] = useState(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const loader = useRef(null);

  const replace = useCallback((snapshot) => {
    if (String(snapshot?.id) === String(simulationId)) loader.current?.accept(snapshot);
  }, [simulationId]);

  useEffect(() => {
    setSimulation(null);
    setLoadFailed(false);
    const active = createRecordPoller({
      load: (signal) => fetchSimulationById(simulationId, { signal }),
      timeoutMs: SIMULATION_TIMEOUT_MS,
      onData: (snapshot) => {
        setSimulation(snapshot);
        setLoadFailed(false);
      },
      onError: () => setLoadFailed(true)
    });
    const report = (event) => replace(event.detail);
    loader.current = active;
    globalThis.addEventListener(UN_SNAPSHOT_CHANGED, report);
    active.refresh();

    return () => {
      active.stop();
      loader.current = null;
      globalThis.removeEventListener(UN_SNAPSHOT_CHANGED, report);
    };
  }, [replace, simulationId]);

  const reload = useCallback(() => loader.current?.refresh(), []);
  return { simulation, loadFailed, replace, reload };
}

export default useShellSimulation;
