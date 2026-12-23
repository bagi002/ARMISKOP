import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchSimulationById } from '../api/simulationsApi';
import { createRecordPoller } from '../utils/recordPoller';
import { SIMULATION_TIMEOUT_MS } from '../utils/softRefreshUi';
import { UN_SNAPSHOT_CHANGED } from '../utils/unDeskUi';
import { SIMULATION_CHANGED_EVENT } from '../utils/simulationChangeEvents';
import { writeScreenRecord } from '../utils/screenMemory';
import { screenRecords } from '../utils/screenRecords';
import { invalidateSimulationCache, readSharedRecord, writeSharedRecord } from '../utils/simulationSharedCache';

// Više radnji zaredom (npr. više ulaganja) daje jedno očitavanje.
const CHANGE_REFRESH_DELAY_MS = 400;

// Potvrđeni potez ili radnja UN-a zamjenjuju ranije čitanje HUD-a (REQ-SW-572, REQ-SW-1306); svaka druga izmjena partije
// ponovo učitava zapis, pa novac u HUD-u prati potrošnju tokom poteza (REQ-SW-1323). Na ulasku dijeli već učitani zapis (#924).
function useShellSimulation(simulationId) {
  const [simulation, setSimulation] = useState(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const loader = useRef(null);

  const replace = useCallback((snapshot) => {
    if (String(snapshot?.id) === String(simulationId)) {
      writeSharedRecord('simulation', simulationId, snapshot);
      loader.current?.accept(snapshot);
    }
  }, [simulationId]);

  useEffect(() => {
    setSimulation(null);
    setLoadFailed(false);
    const active = createRecordPoller({
      load: async (signal) => {
        const snapshot = await fetchSimulationById(simulationId, { signal });
        writeSharedRecord('simulation', simulationId, snapshot);
        // Ekrani koji čitaju isti zapis (vojske, države, UN) otvaraju se bez čekanja i traže svjež u pozadini.
        writeScreenRecord(screenRecords.simulation(simulationId), snapshot, { recent: false });
        return snapshot;
      },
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
      invalidateSimulationCache(simulationId, ['simulation', 'map']);
      clearTimeout(changeTimer);
      changeTimer = setTimeout(() => active.refresh(), CHANGE_REFRESH_DELAY_MS);
    };
    loader.current = active;
    globalThis.addEventListener(UN_SNAPSHOT_CHANGED, report);
    globalThis.addEventListener(SIMULATION_CHANGED_EVENT, onChange);
    const cached = readSharedRecord('simulation', simulationId);
    if (cached && String(cached.id) === String(simulationId)) active.accept(cached);
    else active.refresh();

    return () => {
      active.stop();
      clearTimeout(changeTimer);
      loader.current = null;
      globalThis.removeEventListener(UN_SNAPSHOT_CHANGED, report);
      globalThis.removeEventListener(SIMULATION_CHANGED_EVENT, onChange);
      invalidateSimulationCache(simulationId, ['simulation']);
    };
  }, [replace, simulationId]);

  const reload = useCallback(() => {
    invalidateSimulationCache(simulationId, ['simulation']);
    return loader.current?.refresh();
  }, [simulationId]);
  return { simulation, loadFailed, replace, reload };
}

export default useShellSimulation;
