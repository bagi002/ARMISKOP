import { useCallback, useEffect, useState } from 'react';
import { fetchSimulationById } from '../api/simulationsApi';
import { withFetchRetry } from '../utils/fetchRetry.js';

// Zapis partije za Srediste; neuspjeh ne brise vec ucitanu partiju.
function useSimulationRecord(simulationId) {
  const [record, setRecord] = useState({ simulation: null, isLoading: true, error: '' });
  const [version, setVersion] = useState(0);
  const reload = useCallback(() => setVersion((current) => current + 1), []);
  useEffect(() => {
    let isActive = true;
    setRecord((previous) => ({
      simulation: Number(previous.simulation?.id) === Number(simulationId) ? previous.simulation : null, isLoading: true, error: previous.error
    }));
    withFetchRetry(() => fetchSimulationById(simulationId))
      .then((simulation) => isActive && setRecord({ simulation, isLoading: false, error: '' }))
      .catch((error) => isActive && setRecord((previous) => ({
        simulation: previous.simulation, isLoading: false, error: previous.simulation ? '' : error.message
      })));
    return () => { isActive = false; };
  }, [simulationId, version]);
  return { ...record, reload };
}

export default useSimulationRecord;
