import { useCallback, useEffect, useState } from 'react';
import { fetchSimulationById } from '../api/simulationsApi';

// Simulacija za HUD ljuske partije; `replace` postavlja simulaciju vracenu posle poteza (REQ-SW-572).
function useShellSimulation(simulationId) {
  const [simulation, setSimulation] = useState(null);

  const reload = useCallback(async () => {
    try {
      setSimulation(await fetchSimulationById(simulationId));
    } catch {
      setSimulation(null);
    }
  }, [simulationId]);

  useEffect(() => {
    setSimulation(null);
    reload();
  }, [reload]);

  return { simulation, replace: setSimulation, reload };
}

export default useShellSimulation;
