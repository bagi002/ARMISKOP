import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchSimulationById } from '../api/simulationsApi';
import { createRecordPoller } from '../utils/recordPoller';
import { SIMULATION_TIMEOUT_MS } from '../utils/softRefreshUi';
import { UN_SNAPSHOT_CHANGED } from '../utils/unDeskUi';
import { SIMULATION_CHANGED_EVENT } from '../utils/simulationChangeEvents';

// Više radnji zaredom (npr. više ulaganja) daje jedno očitavanje.
const CHANGE_REFRESH_DELAY_MS = 400;

// Potvrđeni potez ili radnja UN-a zamjenjuju ranije čitanje HUD-a (REQ-SW-572, REQ-SW-1306); svaka druga izmjena partije
// ponovo učitava zapis, pa novac u HUD-u prati potrošnju tokom poteza (REQ-SW-1323).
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
    let changeTimer = null;
    const onChange = (event) => {
      if (String(event.detail?.simulationId) !== String(simulationId)) return;
      clearTimeout(changeTimer);
      changeTimer = setTimeout(() => active.refresh(), CHANGE_REFRESH_DELAY_MS);
    };
    loader.current = active;
    globalThis.addEventListener(UN_SNAPSHOT_CHANGED, report);
    globalThis.addEventListener(SIMULATION_CHANGED_EVENT, onChange);
    active.refresh();

    return () => {
      active.stop();
      clearTimeout(changeTimer);
      loader.current = null;
      globalThis.removeEventListener(UN_SNAPSHOT_CHANGED, report);
      globalThis.removeEventListener(SIMULATION_CHANGED_EVENT, onChange);
    };
  }, [replace, simulationId]);

  const reload = useCallback(() => loader.current?.refresh(), []);
  return { simulation, loadFailed, replace, reload };
}

export default useShellSimulation;
