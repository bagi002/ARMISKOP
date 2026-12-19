import { useCallback, useEffect, useState } from 'react';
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

  return { simulation, loadFailed, replace: setSimulation, reload };
}

export default useShellSimulation;
