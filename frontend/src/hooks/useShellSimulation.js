import { useCallback, useEffect, useState } from 'react';
import { UN_SNAPSHOT_CHANGED } from '../utils/unDeskUi';
import { fetchSimulationById } from '../api/simulationsApi';

// Simulacija za HUD ljuske partije; `replace` postavlja simulaciju vracenu posle poteza (REQ-SW-572).
function useShellSimulation(simulationId) {
  const [simulation, setSimulation] = useState(null);
  const [loadFailed, setLoadFailed] = useState(false);

  const reload = useCallback(async () => {
    try {
      setSimulation(await fetchSimulationById(simulationId));
      setLoadFailed(false);
    } catch {
      setSimulation(null);
      setLoadFailed(true);
    }
  }, [simulationId]);

  useEffect(() => {
    setSimulation(null);
    setLoadFailed(false);
    reload();
  }, [reload]);

  useEffect(() => {
    const report = (event) => {
      if (String(event.detail?.id) !== String(simulationId)) return;
      setSimulation(event.detail);
      setLoadFailed(false);
    };
    globalThis.addEventListener(UN_SNAPSHOT_CHANGED, report);
    return () => globalThis.removeEventListener(UN_SNAPSHOT_CHANGED, report);
  }, [simulationId]);

  return { simulation, loadFailed, replace: setSimulation, reload };
}

export default useShellSimulation;
